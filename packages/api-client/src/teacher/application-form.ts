import type { TeacherDraft } from './types.ts';
export type TeacherApplicationFields = { headline: string; biography: string; qualificationsSummary: string; experience: string; subjects: string; languages: string };
export const toTeacherApplicationFields = (draft: TeacherDraft): TeacherApplicationFields => ({
  headline: draft.headline ?? '', biography: draft.biography ?? '', qualificationsSummary: draft.qualificationsSummary ?? '',
  experience: draft.yearsExperience===null?'':String(draft.yearsExperience),
  subjects: draft.subjects.join('\n'), languages: draft.languages.join('\n'),
});
export function parseTeacherApplicationDraft(fields: TeacherApplicationFields): TeacherDraft | null {
  const text = (value: string) => value.trim() || null;
  const labels = (value: string) => value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const subjects=labels(fields.subjects), languages=labels(fields.languages);
  const validLabels=(values:string[])=>values.length<=20 && values.every(x=>x.length<=120&&!Array.from(x).some(c=>c.charCodeAt(0)<32||(c.charCodeAt(0)>=127&&c.charCodeAt(0)<=159)))
    && new Set(values.map(x=>x.toLowerCase())).size===values.length;
  // Empty draft fields are allowed; only submission requires completeness.
  if(fields.headline.length>160||fields.biography.length>2000||fields.qualificationsSummary.length>2000
    ||!validLabels(subjects)||!validLabels(languages))return null;
  if(fields.experience!==''&&(!/^\d{1,2}$/.test(fields.experience)||Number(fields.experience)>80))return null;
  return {headline:text(fields.headline),biography:text(fields.biography),qualificationsSummary:text(fields.qualificationsSummary),
    yearsExperience:fields.experience===''?null:Number(fields.experience),subjects,languages};
}
export function isTeacherApplicationComplete(draft: TeacherDraft): boolean {
  return !!(draft.headline&&draft.biography&&draft.qualificationsSummary&&draft.yearsExperience!==null
    &&draft.subjects.length&&draft.languages.length);
}
