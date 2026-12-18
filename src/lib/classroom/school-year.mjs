// School years and the IDs built from them. The server, the screens and the operator scripts all take them from here,
// so a class or an account of one school year can never be addressed with another year's ID.

/** @typedef {{ classCount: number, maxNumber: number }} GradeClasses */
/** One school year: the grades taught and each grade's classes. @typedef {{ grades: Record<string, GradeClasses> }} SchoolYear */
/** @typedef {{ revision: number, activeYear: number, years: Record<string, SchoolYear> }} SchoolSettings */

// Records made before IDs carried a school year. They keep their IDs (`2-1`, `student-20101`), so nothing stored moves.
export const LEGACY_YEAR = 2026;
// A student number has two digits for the class and two for the number, and number 99 is each class's trial account.
export const SCHOOL_YEAR_LIMITS = Object.freeze({ year: [LEGACY_YEAR, 2100], grade: [1, 3], classCount: [1, 20], maxNumber: [1, 50] });
export const SCHOOL_YEAR_COUNT_LIMIT = 20;

/** What `csSettings/school` means while the document does not exist. @returns {SchoolSettings} */
export function defaultSchoolSettings() {
  return { revision: 0, activeYear: LEGACY_YEAR, years: { [LEGACY_YEAR]: { grades: { 2: { classCount: 11, maxNumber: 27 } } } } };
}

/** @param {unknown} value @param {readonly number[]} range */
const within = (value, [low, high]) => Number.isInteger(value) && /** @type {number} */ (value) >= low && /** @type {number} */ (value) <= high;
/** @param {unknown} value @returns {value is Record<string, unknown>} */
const isRecord = (value) => !!value && typeof value === "object" && !Array.isArray(value);
/** @param {Record<string, unknown>} value @param {readonly string[]} keys */
const onlyKeys = (value, keys) => Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));

/** @param {unknown} value @returns {value is GradeClasses} */
export function isGradeClasses(value) {
  return isRecord(value) && onlyKeys(value, ["classCount", "maxNumber"]) && within(value.classCount, SCHOOL_YEAR_LIMITS.classCount) && within(value.maxNumber, SCHOOL_YEAR_LIMITS.maxNumber);
}

/** @param {unknown} value @returns {value is SchoolYear} */
export function isSchoolYear(value) {
  if (!isRecord(value) || !onlyKeys(value, ["grades"]) || !isRecord(value.grades)) return false;
  const grades = Object.entries(value.grades);
  return grades.length > 0 && grades.every(([grade, classes]) => /^[1-9]$/.test(grade) && within(Number(grade), SCHOOL_YEAR_LIMITS.grade) && isGradeClasses(classes));
}

/**
 * Reads the stored settings document. Only a missing document means the defaults: a document that does not fit
 * throws, so a damaged one can never quietly reopen another school year.
 * @param {unknown} data @returns {SchoolSettings}
 */
export function parseSchoolSettings(data) {
  if (data === undefined) return defaultSchoolSettings();
  const invalid = () => new Error("SCHOOL_SETTINGS_INVALID");
  if (!isRecord(data) || !onlyKeys(data, ["revision", "activeYear", "years"]) || !isRecord(data.years)) throw invalid();
  const { revision, activeYear, years } = data;
  if (!Number.isSafeInteger(revision) || /** @type {number} */ (revision) < 0) throw invalid();
  const entries = Object.entries(years);
  if (!entries.length || entries.length > SCHOOL_YEAR_COUNT_LIMIT || !entries.every(([year, value]) => /^\d{4}$/.test(year) && within(Number(year), SCHOOL_YEAR_LIMITS.year) && isSchoolYear(value))) throw invalid();
  if (!within(activeYear, SCHOOL_YEAR_LIMITS.year) || !Object.hasOwn(years, String(activeYear))) throw invalid();
  // The legacy year's classes exist under their old IDs, so its entry can only be what those IDs were made from.
  if (Object.hasOwn(years, String(LEGACY_YEAR)) && JSON.stringify(sortedYear(/** @type {SchoolYear} */ (years[LEGACY_YEAR]))) !== JSON.stringify(sortedYear(defaultSchoolSettings().years[LEGACY_YEAR]))) throw invalid();
  return { revision: /** @type {number} */ (revision), activeYear: /** @type {number} */ (activeYear), years: /** @type {Record<string, SchoolYear>} */ (years) };
}

/** @param {SchoolYear} config @returns {[string, number, number][]} */
const sortedYear = (config) => gradesOf(config).map((grade) => [String(grade), config.grades[grade].classCount, config.grades[grade].maxNumber]);

/** @param {SchoolSettings} settings @param {number} year @returns {SchoolYear | undefined} */
export function schoolYear(settings, year) {
  return Object.hasOwn(settings.years, String(year)) ? settings.years[String(year)] : undefined;
}

/** The grades a school year teaches, lowest first. @param {SchoolYear} config @returns {number[]} */
export function gradesOf(config) {
  return Object.keys(config.grades).map(Number).sort((a, b) => a - b);
}

/** @param {number} year @param {number} grade @param {number} classroom */
export function classIdFor(year, grade, classroom) {
  return year === LEGACY_YEAR ? `${grade}-${classroom}` : `${year}-${grade}-${classroom}`;
}

/** Every class of a school year, by grade and class number. @param {number} year @param {SchoolYear} config @returns {string[]} */
export function classIdsFor(year, config) {
  return gradesOf(config).flatMap((grade) => Array.from({ length: config.grades[grade].classCount }, (_, index) => classIdFor(year, grade, index + 1)));
}

/** @param {string} id @returns {{ year: number, grade: number, classroom: number } | null} */
export function parseClassId(id) {
  const match = /^(?:(\d{4})-)?([1-3])-([1-9]|1\d|20)$/.exec(id);
  if (!match) return null;
  const year = match[1] ? Number(match[1]) : LEGACY_YEAR;
  // The legacy year has no prefixed form, so each class has exactly one ID.
  if (match[1] && (year === LEGACY_YEAR || !within(year, SCHOOL_YEAR_LIMITS.year))) return null;
  return { year, grade: Number(match[2]), classroom: Number(match[3]) };
}

/** @param {string} id */
export const isClassId = (id) => parseClassId(id) !== null;

/**
 * A staff account's stored classes after one school year's share is replaced. Classes of other years stay as stored,
 * and every class of this year that is not chosen leaves, one the year no longer has included.
 * @param {readonly string[]} stored @param {number} year @param {readonly string[]} chosen the year's classes to hold, in class order
 * @returns {string[]}
 */
export function withYearClasses(stored, year, chosen) {
  return [...stored.filter((id) => parseClassId(id)?.year !== year), ...chosen];
}

/** The name shown for a class, e.g. "2학년 3반". @param {string} id */
export function classLabel(id) {
  const parsed = parseClassId(id);
  return parsed ? `${parsed.grade}학년 ${parsed.classroom}반` : id;
}

/** A student number: grade, two-digit class, two-digit number. @param {string} studentId */
export function parseStudentId(studentId) {
  const match = /^([1-3])(0[1-9]|1\d|20)(0[1-9]|[1-9]\d)$/.exec(studentId);
  return match ? { grade: Number(match[1]), classroom: Number(match[2]), number: Number(match[3]) } : null;
}

/** @param {number} grade @param {number} classroom @param {number} number */
export function studentIdFor(grade, classroom, number) {
  return `${grade}${String(classroom).padStart(2, "0")}${String(number).padStart(2, "0")}`;
}

// Each class's approved trial account uses number 99 (PRD §6.3); no real student has it, whatever the class count.
/** @param {string} studentId */
export const isTrialStudentId = (studentId) => parseStudentId(studentId)?.number === 99;

/** @param {number} year @param {string} studentId */
export function studentUid(year, studentId) {
  return year === LEGACY_YEAR ? `student-${studentId}` : `student-${year}-${studentId}`;
}

// Firebase Auth keeps e-mail addresses unique across the project, so the address carries the year like the UID.
/** @param {number} year @param {string} studentId */
export function studentEmail(year, studentId) {
  return year === LEGACY_YEAR ? `s-${studentId}@cs-class.invalid` : `s-${year}-${studentId}@cs-class.invalid`;
}

/** A student account without `year` was registered before the field existed. @param {{ year?: number | null }} account */
export const studentYear = (account) => account.year ?? LEGACY_YEAR;

/** Whether a roster row can belong to this school year. @param {SchoolYear} config @param {{ grade: number, classroom: number, number: number }} row */
export function fitsSchoolYear(config, row) {
  const classes = Object.hasOwn(config.grades, String(row.grade)) ? config.grades[String(row.grade)] : undefined;
  return !!classes && row.classroom >= 1 && row.classroom <= classes.classCount && row.number >= 1 && row.number <= classes.maxNumber;
}

/** The school year a date falls in: it starts on 1 March. @param {string} date `YYYY-MM-DD` */
export function schoolYearOfDate(date) {
  return Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 3 ? 1 : 0);
}
