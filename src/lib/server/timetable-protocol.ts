import { createDecipheriv, createHash, createHmac } from "node:crypto";
import type { TimetableFields } from "../classroom/timetable";

// Pure Comcigan v2 helpers, kept apart from timetable.ts so its "server-only" import does not block unit tests.
export function deobfuscate(array: [number, string][], key: number): string {
  let s = "";
  for (let i = 0; i < array.length; i++) {
    const [flag, str] = array[i];
    if (flag) {
      s += str;
      continue;
    }
    for (let j = 0; j < str.length; j += 4) {
      const code = parseInt(str.slice(j, j + 4), 16) ^ ((key + (j / 4) * 13) & 255);
      s += String.fromCharCode(code);
    }
  }
  return s;
}

export function extractPayload(source: string, marker: string): { array: [number, string][]; key: number; nextIdx: number } | null {
  try {
    const markerIdx = source.indexOf(marker);
    if (markerIdx === -1) return null;
    const startParen = source.indexOf("})([", markerIdx);
    if (startParen === -1) return null;
    const arrayStart = startParen + 3;
    // Plain segments are JS source and may hold ");", so anchor on the array's end and the numeric key.
    const end = /\]\s*,\s*(\d+)\s*\)\s*;/.exec(source.slice(arrayStart));
    if (!end) return null;
    const array = JSON.parse(source.slice(arrayStart, arrayStart + end.index + 1)) as [number, string][];
    if (!Array.isArray(array)) return null;
    return { array, key: Number(end[1]), nextIdx: arrayStart + end.index + end[0].length };
  } catch {
    return null;
  }
}

// `label` marks a base64 envelope. The page chooses it (readProtocol); "enc1" marks a hex one.
export function decryptPayload(raw: string, aesKey?: Buffer, label = "enc5"): string {
  const trimmed = raw.replace(/\x00+$/, "");
  if (!trimmed.startsWith(`${label}:`) && !trimmed.startsWith("enc1:")) return trimmed;
  if (!aesKey) throw new Error("TIMETABLE_CRYPTO");
  const parts = trimmed.split(":");
  if (parts.length !== 4) throw new Error("TIMETABLE_CRYPTO");
  const isBase64 = parts[0] !== "enc1";
  const iv = Buffer.from(parts[1], isBase64 ? "base64" : "hex");
  const ciphertext = Buffer.from(parts[2], isBase64 ? "base64" : "hex");
  const tag = parts[3];

  const hmacKey = createHash("sha256").update(aesKey).digest();
  const computedTag = createHmac("sha256", hmacKey).update(parts.slice(0, 3).join(":")).digest(isBase64 ? "base64" : "hex");
  if (computedTag !== tag) throw new Error("TIMETABLE_AUTH");

  const decipher = createDecipheriv("aes-256-cbc", aesKey, iv);
  decipher.setAutoPadding(true);
  let decrypted = decipher.update(ciphertext, undefined, "utf8");
  decrypted += decipher.final("utf8");
  return decrypted.replace(/\x00+$/, "");
}

// Comcigan renames its functions, variables and fields at random, so each value is read from the code that uses it.
const ID = String.raw`[\p{L}\p{N}_$]+`;
const NAME_START = String.raw`(?<![\p{L}\p{N}_$.])`;
const named = (name: string) => `${NAME_START}${name.replace(/\$/g, "\\$")}`;
// Either quote: a reformatted page should not look like an unknown one.
const Q = `['"]`;
// Wherever the page states a value it must state the same one; otherwise the page is unknown and nothing is guessed.
// Patterns start with fixed text: one that starts with a name rescans the page's long hex runs from every character.
function only(source: string, pattern: string): string[] | null {
  const found = new Map([...source.matchAll(new RegExp(pattern, "gu"))].map((match) => [match.slice(1).join("\0"), match.slice(1)]));
  return found.size === 1 ? [...found.values()][0] : null;
}

export function readTimetableFields(client: string): TimetableFields | null {
  const field = (pattern: string) => only(client, pattern)?.[0];
  // The field a variable is read from: `name = fn(data.FIELD[`.
  const source = (name: string) => field(`${named(name)}\\s*=\\s*${ID}\\(${ID}\\.(${ID})\\[`);
  // The cell splitter takes today's cell and the original one. A changed cell starts with ">" (parseTimetableWeek reads it
  // the same way), so the parameter the splitter tests for ">" is today's; argument order alone would be a guess.
  const splitter = only(client, `function (${ID})\\((${ID}),\\s*(${ID}),\\s*${ID}\\)\\s*\\{[^}]*?String\\((${ID})\\)\\.startsWith\\(${Q}>${Q}\\)`);
  const today = splitter ? splitter.slice(1, 3).indexOf(splitter[3]) : -1;
  const cells = splitter && today >= 0 ? only(client, `${named(splitter[0])}\\((${ID}),\\s*(${ID}),\\s*${ID}\\.변경알림\\)`) : null;
  const subjects = source("과목명"), current = cells && source(cells[today]), original = cells && source(cells[1 - today]);
  if (!subjects || !original || !current) return null;
  // Since 2026-11 the week's start, period times and week list are renamed fields too; older pages keep their plain names.
  const start = field(`new Date\\(${ID}\\(${ID}\\.(${ID})\\)\\)`);
  const times = field(`class=${Q}교시${Q}>${Q}\\s*\\+\\s*${ID}\\.(${ID})\\[`);
  const weeks = field(`일자설정하기\\(${ID}\\.(${ID}),`);
  return { subjects, original, current, ...(start ? { start } : {}), ...(times ? { times } : {}), ...(weeks ? { weeks } : {}) };
}

// Comcigan hides single values (school names and codes, dates, subjects) behind a second layer:
// base64, XOR with a key spelled out in one function, then EUC-KR. Read the key from that function.
export function readFieldCipher(client: string): ((value: string) => string) | null {
  const codes = only(client, `function ${ID}\\(${ID}\\)\\s*\\{[^{}]*?String\\.fromCharCode\\(([\\d,\\s]+)\\)[^{}]*?atob\\(`)?.[0];
  const key = codes?.split(",").map(Number);
  if (!key?.length || key.some((code) => !Number.isInteger(code) || code < 0 || code > 255)) return null;
  return (value) => {
    if (value === "") return "";
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) throw new Error("TIMETABLE_FIELD");
    const bytes = Buffer.from(value, "base64");
    for (let i = 0; i < bytes.length; i++) bytes[i] ^= key[i % key.length];
    return new TextDecoder("euc-kr", { fatal: true }).decode(bytes);
  };
}

// The school code sits in a column that depends on the row's first number. The page divides it by a number written
// in place (`[0]/6347)+2`) or held in a variable set just before (`var k=1877;var r=Math.floor(…[0]/k)+2`).
export function readSchoolCodeDivisor(client: string): number | null {
  const column = String.raw`Math\.floor\([^()]*\[0\]\s*/\s*`, plusTwo = String.raw`\s*\)\s*\+\s*2`;
  const stated = [
    ...client.matchAll(new RegExp(`${column}(\\d+)${plusTwo}`, "g")),
    ...client.matchAll(new RegExp(`var (${ID})\\s*=\\s*(\\d+)\\s*;\\s*var ${ID}\\s*=\\s*${column}\\1${plusTwo}`, "gu")),
  ].map((match) => Number(match.at(-1)));
  const [divisor] = stated;
  // A column computed any other way is one this code cannot follow.
  if (stated.length !== [...client.matchAll(new RegExp(`${column}${ID}${plusTwo}`, "gu"))].length || stated.some((value) => value !== divisor)) return null;
  return Number.isSafeInteger(divisor) && divisor > 0 ? divisor : null;
}

export const OBFUSCATED_PAGE = "/* hour-obfuscated-v2 */";
export interface TimetableRequest { path: string; body: string }
export interface TimetableProtocol {
  token: string; aesKey: Buffer; label: string; fields: TimetableFields; decode: (value: string) => string; codeDivisor: number;
  school: (name: string) => TimetableRequest; week: (schoolCode: string, index: number) => TimetableRequest;
}

// Everything a refresh needs from the page: how the page itself asks for the school list and a week, and how it opens the answers.
export function readProtocol(page: string): TimetableProtocol | null {
  const pair = (source: string, marker: string) => {
    const first = extractPayload(source, marker), second = first && extractPayload(source.slice(first.nextIdx), marker);
    return first && second ? [deobfuscate(first.array, first.key), deobfuscate(second.array, second.key)] : null;
  };
  const outer = pair(page, OBFUSCATED_PAGE), inner = outer && pair(outer[0], "/* hour-ajax-obfuscated-v1 */");
  if (!outer || !inner) return null;
  const [client, startup] = outer, [requests, crypto] = inner;

  // Each $.ajax call: where it posts and how it builds its body.
  const calls = [...requests.matchAll(/\$\.ajax\(\{([^{}]*)/g)].map(([, options]) => {
    const method = new RegExp(`\\bmethod:\\s*(?:${Q}(\\w+)${Q}|(${ID}))`, "u").exec(options);
    return {
      path: /\burl:\s*['"]\.\/(\d+)['"]/.exec(options)?.[1],
      method: method?.[1] ?? (method?.[2] ? only(requests, `${named(method[2])}\\s*=\\s*${Q}(\\w+)${Q}`)?.[0] : undefined),
      // btoa(text + '_label'), percent-encoded: the school search.
      search: new RegExp(`\\bdata:\\s*encodeURIComponent\\(btoa\\((${ID})\\s*\\+\\s*${Q}(_\\w+)${Q}\\)\\)`, "u").exec(options),
      // btoa(text + '_' + week + '_label'): one week of the timetable.
      week: new RegExp(`\\bdata:\\s*btoa\\(${ID}\\s*\\+\\s*${Q}_${Q}\\s*\\+\\s*${ID}\\s*\\+\\s*${Q}(_\\w+)${Q}\\)`, "u").exec(options),
    };
  });
  const searches = calls.filter((call) => call.search), weeks = calls.filter((call) => call.week);
  const search = searches[0], week = weeks[0];
  if (searches.length !== 1 || weeks.length !== 1 || !search.path || !week.path || search.method !== "POST" || week.method !== "POST") return null;
  const searchPrefix = only(requests, `${named(search.search![1])}\\s*=\\s*${Q}(\\d+l)${Q}\\s*\\+\\s*encodeURIComponent\\(${ID}\\)`)?.[0];
  // The page asks for a week as fn('12345_', schoolCode, week, …), at startup and after a school is picked.
  const weekPrefix = only(client + startup, `\\(${Q}(\\d+_)${Q},\\s*(?:${ID}\\.)?${ID},`)?.[0];

  const order = /return\s+a\[(\d)\]\s*\+\s*a\[(\d)\]\s*\+\s*a\[(\d)\]\s*\+\s*a\[(\d)\]/.exec(crypto);
  const parts = /\(\[\s*['"]([0-9a-f]+)['"]\s*,\s*['"]([0-9a-f]+)['"]\s*,\s*['"]([0-9a-f]+)['"]\s*,\s*['"]([0-9a-f]+)['"]\s*\]\)/.exec(crypto)?.slice(1);
  const aesKey = order && parts ? Buffer.from(order.slice(1).map((index) => parts[Number(index)] ?? "").join(""), "hex") : null;
  const label = only(crypto, `\\[0\\]\\s*===?\\s*${Q}(\\w+)${Q}`)?.[0];
  const fields = readTimetableFields(client), decode = readFieldCipher(crypto), codeDivisor = readSchoolCodeDivisor(client);
  if (!searchPrefix || !weekPrefix || aesKey?.length !== 32 || !label || !fields || !decode || !codeDivisor) return null;

  const searchLabel = search.search![2], weekLabel = week.week![1];
  const base64 = (text: string) => Buffer.from(text).toString("base64");
  return {
    token: /window\.__HourRequestToken\s*=\s*['"]([^'"]+)['"]/.exec(page)?.[1] ?? "", aesKey, label, fields, decode, codeDivisor,
    school: (name) => ({ path: `/${search.path}`, body: encodeURIComponent(base64(`${searchPrefix}${encodeURIComponent(name)}${searchLabel}`)) }),
    // The third part is the revision the browser already holds; "0" asks for the data whatever the revision.
    week: (schoolCode, index) => ({ path: `/${week.path}`, body: base64(`${weekPrefix}${schoolCode}_0_${index}${weekLabel}`) }),
  };
}
