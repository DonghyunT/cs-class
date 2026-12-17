import "server-only";
import type { Transaction } from "firebase-admin/firestore";
import { parseSchoolSettings, type SchoolSettings } from "../classroom/school-year.mjs";
import { admin } from "./firebase";

// csSettings/school: the operating school year and each year's classes. No document means the 2026 defaults.
export const settingsRef = () => admin().db.collection("csSettings").doc("school");

// A signed-in student's requests may act on this server's last read of the settings for this long, so they cost
// no settings read each. Sign-in and every staff request read the document themselves.
export const SETTINGS_MEMORY_MS = 60_000;
let remembered: { value: SchoolSettings; at: number } | null = null;

// Remembers only what the database holds: a read inside a transaction that later fails is still a committed value.
// A read that started before a change can arrive after it; the revision only grows, so an older one is not kept.
function keep(value: SchoolSettings) {
  if (!remembered || Date.now() - remembered.at >= SETTINGS_MEMORY_MS || value.revision >= remembered.value.revision) remembered = { value, at: Date.now() };
  return value;
}
// A failed read or a document that does not fit throws; it never falls back to the defaults or to an older value.
export async function schoolSettings(tx?: Transaction): Promise<SchoolSettings> {
  const snapshot = await (tx ? tx.get(settingsRef()) : settingsRef().get());
  return keep(parseSchoolSettings(snapshot.data()));
}
export async function rememberedSettings(): Promise<SchoolSettings> {
  return remembered && Date.now() - remembered.at < SETTINGS_MEMORY_MS ? remembered.value : schoolSettings();
}
// After this server saved the settings, so its own students follow the change at once.
export function rememberSettings(value: SchoolSettings) { remembered = { value, at: Date.now() }; }
