// A worksheet practice: sections of questions the student picks an option for or writes about.
// Field and option IDs are saved with the student's work, so a released ID is never reused or renamed.
export interface WorksheetLink { label: string; url: string; note?: string }
export type WorksheetField = {
  id: string;
  label: string;
  required: boolean;
  // Taken out of a released worksheet: hidden from students and not asked for, but what was written stays readable.
  retired?: true;
} & (
  | { type: "choice"; options: { id: string; label: string }[]; multiple?: { min: number; max: number } }
  | { type: "text"; minChars: number; maxChars: number; placeholder?: string }
);
export interface WorksheetSection { id: string; title: string; guide?: string; links?: WorksheetLink[]; fields: WorksheetField[] }
export interface WorksheetDef { sections: WorksheetSection[] }
export type WorksheetAnswer = string | string[];
export interface Worksheet { answers: Record<string, WorksheetAnswer> }

export const allFields = (def: WorksheetDef) => def.sections.flatMap((section) => section.fields);
export const askedFields = (def: WorksheetDef) => allFields(def).filter((field) => !field.retired);
export const requiredFields = (def: WorksheetDef) => askedFields(def).filter((field) => field.required);

// Characters as a student counts them: outer spaces do not count and a run of spaces or line breaks counts as one.
export const writtenLength = (text: string) => Array.from(text.trim().replace(/\s+/g, " ")).length;
export const isBlank = (answer: WorksheetAnswer | undefined) => !answer || (typeof answer === "string" ? !answer.trim() : !answer.length);

// Whether an answer can be stored for the field. Too little text may still be saved, just not submitted.
export function worksheetAnswerFits(field: WorksheetField | undefined, answer: WorksheetAnswer): boolean {
  if (!field) return false;
  if (field.type === "text") return typeof answer === "string" && answer.length <= field.maxChars;
  const known = (id: string) => field.options.some((option) => option.id === id);
  return field.multiple ? Array.isArray(answer) && answer.length <= field.multiple.max && new Set(answer).size === answer.length && answer.every(known)
    : typeof answer === "string" && (answer === "" || known(answer));
}
// Drops what a later edit of the lesson no longer has, which a save would refuse.
export function currentWorksheet(def: WorksheetDef, worksheet: Worksheet | undefined): Worksheet {
  const fields = allFields(def);
  return { answers: Object.fromEntries(Object.entries(worksheet?.answers ?? {}).filter(([id, answer]) => worksheetAnswerFits(fields.find((field) => field.id === id), answer))) };
}

export type WorksheetGap = { id: string; label: string; message: string };
// What still keeps the worksheet from being submitted, in the order of its questions. The screen and the server both ask this.
export function worksheetGaps(def: WorksheetDef, worksheet: Worksheet | undefined): WorksheetGap[] {
  return askedFields(def).flatMap((field) => {
    const answer = worksheet?.answers[field.id], gap = (message: string) => [{ id: field.id, label: field.label, message }];
    if (isBlank(answer)) return field.required ? gap(field.type === "text" ? "아직 쓰지 않았어요." : "아직 고르지 않았어요.") : [];
    // An optional question left empty is fine; one that was started is held to its rule.
    if (field.type === "text") {
      const short = field.minChars - writtenLength(answer as string);
      return short > 0 ? gap(`${short}자를 더 써 주세요.`) : [];
    }
    return field.multiple && answer!.length < field.multiple.min ? gap(`${field.multiple.min}개 이상 골라 주세요.`) : [];
  });
}

// Empty answers and the order of keys or picks are not content: clearing a box returns to the untouched worksheet.
export function worksheetContent(worksheet: Worksheet | undefined): [string, WorksheetAnswer][] {
  return Object.entries(worksheet?.answers ?? {}).filter(([, answer]) => answer.length > 0)
    .map(([id, answer]): [string, WorksheetAnswer] => [id, Array.isArray(answer) ? [...answer].sort() : answer]).sort(([a], [b]) => a < b ? -1 : 1);
}
export function sameWorksheet(a: Worksheet | undefined, b: Worksheet | undefined): boolean {
  return !!a && !!b && JSON.stringify(worksheetContent(a)) === JSON.stringify(worksheetContent(b));
}
export function worksheetAnswerText(field: WorksheetField, answer: WorksheetAnswer | undefined): string {
  if (isBlank(answer)) return "";
  if (field.type === "text") return answer as string;
  return [answer!].flat().map((id) => field.options.find((option) => option.id === id)?.label ?? "지금은 없는 보기").join(", ");
}
