import { expect, test } from "@playwright/test";
import { parseTimetableWeek } from "../src/lib/classroom/timetable";
import { classIdFor, classIdsFor, classLabel, defaultSchoolSettings, fitsSchoolYear, isClassId, isTrialStudentId, parseClassId, parseSchoolSettings, parseStudentId, schoolYearOfDate, studentEmail, studentIdFor, studentUid, studentYear, withYearClasses, type SchoolSettings } from "../src/lib/classroom/school-year.mjs";
import { timetableWeek } from "../scripts/timetable-fixture.mjs";

const next = { grades: { 2: { classCount: 9, maxNumber: 30 } } };
const settings = (activeYear: number, years: SchoolSettings["years"] = { ...defaultSchoolSettings().years, 2027: next }): SchoolSettings => ({ revision: 1, activeYear, years });

test("2026학년도 ID는 예전 그대로이고 그 뒤 학년도는 학년도를 품음", () => {
  expect([classIdFor(2026, 2, 1), studentUid(2026, "20101"), studentEmail(2026, "20101")]).toEqual(["2-1", "student-20101", "s-20101@cs-class.invalid"]);
  expect([classIdFor(2027, 2, 1), studentUid(2027, "20101"), studentEmail(2027, "20101")]).toEqual(["2027-2-1", "student-2027-20101", "s-2027-20101@cs-class.invalid"]);
  expect(classIdsFor(2026, defaultSchoolSettings().years[2026])).toEqual(Array.from({ length: 11 }, (_, index) => `2-${index + 1}`));
  expect(classIdsFor(2028, { grades: { 3: { classCount: 1, maxNumber: 20 }, 1: { classCount: 2, maxNumber: 20 } } })).toEqual(["2028-1-1", "2028-1-2", "2028-3-1"]);
  expect(parseClassId("2-11")).toEqual({ year: 2026, grade: 2, classroom: 11 });
  expect(parseClassId("2027-2-9")).toEqual({ year: 2027, grade: 2, classroom: 9 });
  // One ID per class: 2026 has no prefixed form, and nothing else passes as a class.
  for (const wrong of ["2026-2-1", "2025-2-1", "2101-2-1", "2-0", "2-21", "4-1", "02-1", "2-01", "2027-2", "2027-2-1-1", "", "2-1/x"]) expect(isClassId(wrong), wrong).toBe(false);
  expect([classLabel("2-3"), classLabel("2027-1-12"), classLabel("guest")]).toEqual(["2학년 3반", "1학년 12반", "guest"]);
  expect(parseStudentId("21099")).toEqual({ grade: 2, classroom: 10, number: 99 });
  for (const wrong of ["2101", "210100", "40101", "20001", "22101", "20100", "2010a"]) expect(parseStudentId(wrong), wrong).toBeNull();
  expect(studentIdFor(2, 9, 7)).toBe("20907");
  expect([isTrialStudentId("20199"), isTrialStudentId("20927"), isTrialStudentId("29999")]).toEqual([true, false, false]);
  expect([studentYear({}), studentYear({ year: null }), studentYear({ year: 2027 })]).toEqual([2026, 2026, 2027]);
  expect(fitsSchoolYear(next, { grade: 2, classroom: 9, number: 30 })).toBe(true);
  for (const row of [{ grade: 1, classroom: 1, number: 1 }, { grade: 2, classroom: 10, number: 1 }, { grade: 2, classroom: 1, number: 31 }, { grade: 2, classroom: 0, number: 1 }, { grade: 2, classroom: 1, number: 0 }]) expect(fitsSchoolYear(next, row)).toBe(false);
});

test("설정 문서는 없을 때만 기본값이고, 어긋난 문서는 다른 학년도를 열지 않고 실패", () => {
  expect(parseSchoolSettings(undefined)).toEqual({ revision: 0, activeYear: 2026, years: { 2026: { grades: { 2: { classCount: 11, maxNumber: 27 } } } } });
  const stored = settings(2027);
  expect(parseSchoolSettings(stored)).toEqual(stored);
  const wrong: unknown[] = [
    null, {}, [], "2026", { ...stored, extra: 1 }, { ...stored, revision: -1 }, { ...stored, revision: 1.5 }, { ...stored, activeYear: 2028 }, { ...stored, activeYear: "2027" },
    { ...stored, years: {} }, { ...stored, years: [] }, { ...stored, years: { ...stored.years, 2025: next } }, { ...stored, years: { ...stored.years, "02027": next } },
    { ...stored, years: { ...stored.years, 2027: { grades: {} } } }, { ...stored, years: { ...stored.years, 2027: { grades: { 4: next.grades[2] } } } },
    { ...stored, years: { ...stored.years, 2027: { grades: { 2: { classCount: 21, maxNumber: 30 } } } } }, { ...stored, years: { ...stored.years, 2027: { grades: { 2: { classCount: 9, maxNumber: 30, extra: 1 } } } } },
    { ...stored, years: { ...stored.years, 2027: { ...next, extra: 1 } } },
    // The 2026 classes exist under their old IDs, so its entry can only be what those IDs were made from.
    { ...stored, years: { ...stored.years, 2026: { grades: { 2: { classCount: 12, maxNumber: 27 } } } } },
    { ...stored, years: { ...stored.years, 2026: { grades: { 2: { classCount: 11, maxNumber: 27 }, 1: { classCount: 1, maxNumber: 27 } } } } },
  ];
  for (const value of wrong) expect(() => parseSchoolSettings(value), JSON.stringify(value)).toThrow("SCHOOL_SETTINGS_INVALID");
});

test("학년도는 3월 1일에 시작", () => {
  expect(["2026-03-01", "2026-12-31", "2027-01-04", "2027-02-28", "2027-03-01"].map(schoolYearOfDate)).toEqual([2026, 2026, 2026, 2026, 2027]);
});

test("시간표의 한 주는 시작일의 학년도 반에 붙고, 그 학년도가 준비되기 전에는 운영 학년도 반에 남음", () => {
  const week = (start: string, classes: number) => { const source = timetableWeek(start); source.학급수[2] = classes; (source.자료147[2] as unknown[]).length = classes + 1; return source; };
  const classIds = (start: string, classes: number, value?: SchoolSettings) => [...new Set(parseTimetableWeek(week(start, classes), undefined, undefined, value).items.map((item) => item.classId))];
  // January and February belong to the year that began the March before, with or without a settings document.
  expect(classIds("2027-01-04", 11)).toHaveLength(11);
  expect(classIds("2027-02-22", 11, settings(2026))[0]).toBe("2-1");
  expect(parseTimetableWeek(week("2027-01-04", 11)).items[0].id).toBe("comci-74022-2-1-2027-01-04-1");
  // From March the prepared year's classes get the lessons, whichever year operates.
  expect(classIds("2027-03-01", 9, settings(2026))).toEqual(Array.from({ length: 9 }, (_, index) => `2027-2-${index + 1}`));
  expect(classIds("2027-03-01", 9, settings(2027))[0]).toBe("2027-2-1");
  expect(classIds("2027-02-22", 11, settings(2027))[0]).toBe("2-1");
  // Until that year is prepared the lessons stay with the operating year, as before school years existed.
  expect(classIds("2027-03-01", 11)[10]).toBe("2-11");
  expect(classIds("2028-03-06", 9, settings(2027))[0]).toBe("2027-2-1");
  // A class count other than the year's would hand classes another class's lessons.
  expect(() => classIds("2027-03-01", 11, settings(2027))).toThrow("TIMETABLE_CLASS_COUNT");
  expect(() => classIds("2027-03-01", 9)).toThrow("TIMETABLE_CLASS_COUNT");
});

test("강사 담당 반은 한 학년도 몫만 바뀌고 다른 학년도 몫은 저장된 그대로 남음", () => {
  const stored = ["2-10", "2-11", "2027-2-2", "2027-2-9"];
  expect(withYearClasses(stored, 2027, ["2027-2-1", "2027-2-3"])).toEqual(["2-10", "2-11", "2027-2-1", "2027-2-3"]);
  expect(withYearClasses(stored, 2026, ["2-1"])).toEqual(["2027-2-2", "2027-2-9", "2-1"]);
  expect(withYearClasses(stored, 2026, [])).toEqual(["2027-2-2", "2027-2-9"]);
  expect(withYearClasses(stored, 2028, ["2028-2-1"])).toEqual([...stored, "2028-2-1"]);
  // An ID that names no class of any year is not this year's to remove.
  expect(withYearClasses(["old", "2-1"], 2026, [])).toEqual(["old"]);
  expect(withYearClasses([], 2026, [])).toEqual([]);
});
