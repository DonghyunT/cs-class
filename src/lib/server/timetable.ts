import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Transaction } from "firebase-admin/firestore";
import { parseTimetableWeek } from "../classroom/timetable";
import { decryptPayload, OBFUSCATED_PAGE, readProtocol, type TimetableProtocol } from "./timetable-protocol";
import { seoulToday, TIMETABLE_SCHOOL, type ClassTimetable, type TimetableSnapshot } from "../classroom/planner";
import { admin } from "./firebase";
import { requireCondition, ServiceError } from "./errors";
import { schoolSettings } from "./school-year";

interface Cache extends Partial<TimetableSnapshot> {
  lease?: string | null; leaseUntil?: number; attemptedAt?: number; cronDay?: string; error?: string | null;
}
const cacheRef = () => admin().db.collection("csTimetables").doc(TIMETABLE_SCHOOL.code);
const refreshFailure = "학교 시간표를 갱신하지 못했어요. 마지막으로 확인한 시간표를 표시합니다.";

export async function readClassTimetable(tx: Transaction, classId: string): Promise<ClassTimetable> {
  const cached = (await tx.get(cacheRef())).data() as Cache | undefined;
  return {
    checkedAt: cached?.checkedAt ?? null, sourceUpdatedAt: cached?.sourceUpdatedAt ?? null,
    rangeStart: cached?.rangeStart ?? null, rangeEnd: cached?.rangeEnd ?? null, error: cached?.error ?? null,
    refreshing: (cached?.leaseUntil ?? 0) > Date.now(), scheduled: Boolean(process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 16 && process.env.VERCEL_ENV === "production"),
    stale: Boolean(cached?.checkedAt && Date.now() - cached.checkedAt > 36 * 60 * 60_000),
    items: (cached?.items ?? []).filter((item) => item.classId === classId),
  };
}

async function fetchSchoolTimetable(): Promise<TimetableSnapshot> {
  // The fixture is available only to the exact local demo runtime, never a deployment.
  const fixture = process.env.CS_TIMETABLE_FIXTURE === "1" && !process.env.VERCEL && process.env.FIREBASE_PROJECT_ID === "demo-cs-class"
    && process.env.FIREBASE_AUTH_EMULATOR_HOST === "127.0.0.1:9099" && process.env.FIRESTORE_EMULATOR_HOST === "127.0.0.1:8080";
  const base = fixture ? "http://127.0.0.1:4781" : "http://comci.net:4082";
  const signal = AbortSignal.timeout(45_000);

  // A body makes the request a POST, the way the live page sends its queries.
  async function text(path: string, encoding = "utf-8", headers?: Record<string, string>, body?: string) {
    const response = await fetch(`${base}${path}`, {
      signal,
      redirect: "error",
      cache: "no-store",
      ...(body === undefined ? {} : { method: "POST", body }),
      headers: { Referer: `${base}/st`, "X-Requested-With": "XMLHttpRequest", ...(body === undefined ? {} : { "Content-Type": "text/plain; charset=UTF-8" }), ...headers },
    });
    if (!response.ok || !response.body) throw new Error("TIMETABLE_RESPONSE");
    const cookie = response.headers.getSetCookie?.()?.[0]?.split(";")?.[0]
      ?? response.headers.get("set-cookie")?.split(";")?.[0] ?? "";
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.byteLength;
      if (length > 1_000_000) { await reader.cancel(); throw new Error("TIMETABLE_SIZE"); }
      chunks.push(part.value);
    }
    const decoded = new TextDecoder(encoding, { fatal: true }).decode(Buffer.concat(chunks));
    return { text: decoded, cookie };
  }

  const { text: page, cookie } = await text("/st", "euc-kr");

  let school: { path: string; body?: string };
  let week: (index: number) => { path: string; body?: string };
  let live: TimetableProtocol | null = null;
  let apiHeaders: Record<string, string> = {};

  if (page.includes(OBFUSCATED_PAGE)) {
    live = readProtocol(page);
    if (!live) throw new Error("TIMETABLE_PROTOCOL");
    const protocol = live;
    school = protocol.school(TIMETABLE_SCHOOL.name.slice(0, 2));
    week = (index) => protocol.week(TIMETABLE_SCHOOL.code, index);
    apiHeaders = {
      ...(protocol.token ? { "X-Hour-Token": protocol.token } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    };
  } else {
    // The plain page the synthetic local server keeps.
    const ep = /url:['"]\.\/(\d+)\?17384l/.exec(page)?.[1];
    const prefix = /sc_data\('(\d+)_',sc,/.exec(page)?.[1];
    if (!ep || !prefix) throw new Error("TIMETABLE_PROTOCOL");
    school = { path: `/${ep}?17384l%B1%DD%BF%C1` };
    week = (index) => ({ path: `/${ep}?${Buffer.from(`${prefix}_${TIMETABLE_SCHOOL.code}_0_${index}`).toString("base64")}` });
  }

  async function json(request: { path: string; body?: string }) {
    const { text: source } = await text(request.path, "utf-8", apiHeaders, request.body);
    const decrypted = decryptPayload(source, live?.aesKey, live?.label);
    const end = decrypted.lastIndexOf("}");
    if (end < 0 || !/^[\x00 \t\r\n]*$/.test(decrypted.slice(end + 1))) throw new Error("TIMETABLE_JSON");
    return JSON.parse(decrypted.slice(0, end + 1)) as unknown;
  }

  const schools = z.object({
    학교검색: z.array(z.array(z.union([z.number(), z.string()]))).max(50),
  }).parse(await json(school));

  const found = schools.학교검색.some((row) => {
    if (!live) return row[1] === "서울" && row[2] === TIMETABLE_SCHOOL.name && row.slice(3).some((code) => String(code) === TIMETABLE_SCHOOL.code);
    const { decode, codeDivisor } = live;
    const text = (item: unknown) => typeof item === "string" ? decode(item) : "";
    return row[0] !== 0 && text(row[1]) === "서울" && text(row[2]) === TIMETABLE_SCHOOL.name
      && text(row[Math.floor(Number(row[0]) / codeDivisor) + 2]) === TIMETABLE_SCHOOL.code;
  });
  if (!found) throw new Error("TIMETABLE_SCHOOL");

  // Read once for the whole refresh, so every week is checked against the same school years.
  const settings = await schoolSettings();
  const read = async (index: number) => parseTimetableWeek(await json(week(index)), live?.fields, live?.decode, settings);
  const first = await read(1);
  const results = [first];
  if (!first.weeks.some(([index]) => index === 1) || new Set(first.weeks.map(([index]) => index)).size !== first.weeks.length) throw new Error("TIMETABLE_WEEKS");
  for (const [index] of first.weeks) if (index !== 1) results.push(await read(index));
  if (results.some((result) => result.updatedAt !== first.updatedAt)) throw new Error("TIMETABLE_CHANGED_DURING_REFRESH");
  const starts = results.map((result) => result.start).sort();
  if (new Set(starts).size !== results.length) throw new Error("TIMETABLE_WEEKS");
  const items = results.flatMap((result) => result.items).sort((a, b) => a.date.localeCompare(b.date) || a.period - b.period || a.classId.localeCompare(b.classId));
  return { checkedAt: Date.now(), sourceUpdatedAt: first.updatedAt, rangeStart: starts[0], rangeEnd: results.map((result) => result.end).sort().at(-1)!, items };
}

export async function refreshTimetable(cron = false) {
  requireCondition(!process.env.VERCEL || process.env.VERCEL_ENV === "production", 403, "PREVIEW_DISABLED", "시간표 갱신은 운영 환경에서 사용할 수 있어요.");
  const { db } = admin(); const ref = cacheRef(); const lease = randomUUID(); const now = Date.now(); const day = seoulToday();
  const acquired = await db.runTransaction(async (tx) => {
    const previous = (await tx.get(ref)).data() as Cache | undefined;
    if (cron && previous?.cronDay === day) return false;
    requireCondition((previous?.leaseUntil ?? 0) <= now, 409, "TIMETABLE_BUSY", "학교 시간표를 갱신하고 있어요. 잠시 후 다시 시도해 주세요.");
    if (cron && previous?.checkedAt && now - previous.checkedAt < 5 * 60_000 && !previous.error) {
      tx.set(ref, { cronDay: day }, { merge: true }); return false;
    }
    requireCondition(now - (previous?.attemptedAt ?? 0) >= 5 * 60_000, 429, "TIMETABLE_COOLDOWN", "최근에 시간표 갱신을 요청했어요. 5분 뒤 다시 시도해 주세요.");
    tx.set(ref, { lease, leaseUntil: now + 90_000, attemptedAt: now }, { merge: true }); return true;
  });
  if (!acquired) return { refreshed: false };
  try {
    const snapshot = await fetchSchoolTimetable();
    await db.runTransaction(async (tx) => {
      const current = (await tx.get(ref)).data() as Cache;
      requireCondition(current.lease === lease, 409, "TIMETABLE_BUSY", "다른 갱신 결과를 확인해 주세요.");
      tx.set(ref, { ...snapshot, lease: null, leaseUntil: 0, error: null, ...(cron ? { cronDay: day } : {}) }, { merge: true });
    });
    return { refreshed: true };
  } catch {
    await db.runTransaction(async (tx) => {
      const current = (await tx.get(ref)).data() as Cache;
      if (current.lease === lease) tx.set(ref, { lease: null, leaseUntil: 0, error: refreshFailure }, { merge: true });
    });
    throw new ServiceError(503, "TIMETABLE_UNAVAILABLE", refreshFailure);
  }
}
