import type { TeacherApplication, TeacherDraft, TeacherProfile } from '@senfonline/api-client';
import { api } from '@/features/auth/api/web-auth-client';
const path = 'auth/web/me/teacher-application';
export const teacher = {
  read: () => api<TeacherApplication>(path),
  create: () => api<TeacherApplication>(path, 'POST', {}, true),
  save: (draft: TeacherDraft, version: number) => api<TeacherApplication>(path, 'PUT', {...draft, version}, true),
  submit: (version: number) => api<TeacherApplication>(path + '/submit', 'POST', {version}, true),
  withdraw: (version: number) => api<TeacherApplication>(path + '/withdraw', 'POST', {version}, true),
  profile: () => api<TeacherProfile>('auth/web/me/teacher-profile'),
};
