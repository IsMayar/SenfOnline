export type TeacherApplicationStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
export type TeacherDraft = {
  headline: string | null; biography: string | null; qualificationsSummary: string | null;
  yearsExperience: number | null; subjects: string[]; languages: string[];
};
export type TeacherApplication = TeacherDraft & {
  id: string; status: TeacherApplicationStatus; version: number; createdAt: string; updatedAt: string;
  submittedAt: string | null; decidedAt: string | null; withdrawnAt: string | null; decisionCode: string | null;
};
export type TeacherProfile = TeacherDraft & {
  id: string; status: 'ACTIVE' | 'REVOKED'; version: number; displayName: string;
  activatedAt: string; revokedAt: string | null; revocationReason: string | null;
  stagingOnly: boolean; publicVisible: boolean;
};
