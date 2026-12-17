import { z } from "zod";
import { TIMETABLE_SCHOOL, type TimetableEvent } from "./planner";
import { classIdFor, defaultSchoolSettings, gradesOf, schoolYear, schoolYearOfDate, type SchoolSettings } from "./school-year.mjs";

const date = z.string().regex(/^20\d{2}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
});
const updatedAtPattern = /^20\d{2}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const weekSchema = z.object({
  시작일: date,
  학년도: z.number().int(),
  학급수: z.array(z.number().int().min(0).max(150)).length(4),
  가상학급수: z.array(z.number().int().min(0).max(150)).length(4),
  일과시간: z.array(z.string().max(30)).max(9),
  열람제한일: z.string().max(30),
  변경알림: z.number().int(),
  분리: z.union([z.literal(100), z.literal(1000)]).default(100),
  일자자료: z.array(z.tuple([z.number().int().min(1).max(100), z.string().regex(/^\d{2}-\d{2}-\d{2} ~ \d{2}-\d{2}-\d{2}$/)])).min(1).max(4),
});
const subjectsSchema = z.array(z.union([z.string().max(80), z.number()])).max(1000);
const gridSchema = z.array(z.unknown()).length(4);
const cells = z.array(z.union([z.number().int().nonnegative().safe(), z.string().regex(/^>?\d{1,15}$/)])).min(1).max(9);

export interface TimetableFields { subjects: string; current: string; original: string; start?: string; times?: string; weeks?: string }
// The synthetic local server keeps these names; the live page states its own (readTimetableFields).
const FIXTURE_FIELDS: TimetableFields = { subjects: "자료492", current: "자료147", original: "자료481" };

// `decode` opens the values the live page hides one by one (readFieldCipher); without it every value is read as it is.
// A week belongs to the school year its start date falls in (from 1 March) and gets that year's class IDs; until that
// year is prepared, its lessons stay with the operating year's classes. The response's own 학년도 is not used: what it
// holds in January and February has never been observed.
export function parseTimetableWeek(input: unknown, fields: TimetableFields = FIXTURE_FIELDS, decode?: (value: string) => string, settings: SchoolSettings = defaultSchoolSettings()) {
  // Only school dates, subjects and periods leave this parser. Teacher fields are discarded.
  const raw = z.record(z.string(), z.unknown()).parse(input);
  const open = (item: unknown) => decode && typeof item === "string" ? decode(item) : item;
  const weeks = raw[fields.weeks ?? "일자자료"];
  const value = weekSchema.parse({
    ...raw, 시작일: open(raw[fields.start ?? "시작일"]), 일과시간: raw[fields.times ?? "일과시간"],
    일자자료: Array.isArray(weeks) ? weeks.map((week) => Array.isArray(week) ? [week[0], open(week[1])] : week) : weeks,
  });
  // The render code never shows the revision time and its field has no fixed name, so it is the one value holding a timestamp.
  const stamps = Object.values(raw).flatMap((item) => {
    if (typeof item !== "string") return [];
    let text: unknown;
    try { text = open(item); } catch { return []; }
    return typeof text === "string" && updatedAtPattern.test(text) ? [text] : [];
  });
  if (stamps.length !== 1) throw new Error("TIMETABLE_STRUCTURE");
  const updatedAt = stamps[0];
  const subjects = subjectsSchema.parse(raw[fields.subjects]).map(open);
  const currentGrid = gridSchema.parse(raw[fields.current]);
  const originalGrid = gridSchema.optional().parse(raw[fields.original]);
  if (!subjects.includes("정보")) throw new Error("TIMETABLE_SUBJECT");
  const dated = schoolYearOfDate(value.시작일), year = schoolYear(settings, dated) ? dated : settings.activeYear;
  const config = schoolYear(settings, year)!;
  const items: TimetableEvent[] = [];
  const limit = new Date(value.열람제한일);
  for (const gradeNumber of gradesOf(config)) {
    const classCount = config.grades[gradeNumber].classCount;
    // The school's class count must be the one the year was set up with, or classes would get another class's lessons.
    if (value.학급수[gradeNumber] - value.가상학급수[gradeNumber] !== classCount) throw new Error("TIMETABLE_CLASS_COUNT");
    const grade = z.array(z.unknown()).length(value.학급수[gradeNumber] + 1).parse(currentGrid[gradeNumber]);
    for (let classroom = 1; classroom <= classCount; classroom++) {
      const classId = classIdFor(year, gradeNumber, classroom);
      const days = z.array(z.unknown()).min(6).max(8).parse(grade[classroom]);
      for (let weekday = 1; weekday <= 5; weekday++) {
        const periods = cells.parse(days[weekday]);
        const day = new Date(`${value.시작일}T00:00:00Z`);
        day.setUTCDate(day.getUTCDate() + weekday - 1);
        if (!Number.isNaN(limit.valueOf()) && limit.getUTCFullYear() >= 2014 && day >= limit) continue;
        const dayString = day.toISOString().slice(0, 10);
        for (let period = 1; period < periods.length; period++) {
          const raw = periods[period];
          const packed = Number(String(raw).replace(/^>/, ""));
          if (!Number.isSafeInteger(packed)) throw new Error("TIMETABLE_CELL");
          const subject = subjects[Math.floor(packed / 1000) % value.분리];
          if (packed % 1000 === 0 || subject !== "정보") continue;
          const time = /^(\d+)\((([01]\d|2[0-3]):[0-5]\d)\)$/.exec(value.일과시간[period - 1] ?? "");
          if (!time || Number(time[1]) !== period) throw new Error("TIMETABLE_PERIOD");
          let changed = String(raw).startsWith(">");
          if (value.변경알림 === 0) {
            const originalGrade = z.array(z.unknown()).parse(originalGrid?.[gradeNumber]);
            const originalDays = z.array(z.unknown()).parse(originalGrade[classroom]);
            const originalPeriods = cells.parse(originalDays[weekday]);
            changed = packed !== Number(String(originalPeriods[period] ?? 0).replace(/^>/, ""));
          }
          items.push({ id: `comci-${TIMETABLE_SCHOOL.code}-${classId}-${dayString}-${period}`, classId, date: dayString, period, startsAt: time[2], changed });
        }
      }
    }
  }
  const published = value.일자자료.find(([, label]) => `20${label.slice(0, 8)}` === value.시작일);
  if (!published) throw new Error("TIMETABLE_RANGE");
  const end = date.parse(`20${published[1].slice(-8)}`);
  const duration = new Date(`${end}T00:00:00Z`).valueOf() - new Date(`${value.시작일}T00:00:00Z`).valueOf();
  if (duration < 0 || duration > 6 * 86400_000) throw new Error("TIMETABLE_RANGE");
  return { start: value.시작일, end, updatedAt, weeks: value.일자자료, items };
}
