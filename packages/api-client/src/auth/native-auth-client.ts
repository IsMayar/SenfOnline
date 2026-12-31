import type { CatalogEntry, CourseDetail, CourseDraft, CoursePage, CourseSummary } from '../course/types.ts';
import type { TeacherApplication, TeacherDraft, TeacherProfile } from '../teacher/types.ts';
import type { Account, Profile, Session } from './types.ts';
export type { Account, Profile, Session } from './types.ts';
export class NativeAuthError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(status: number, code?: string) { super('Account request failed'); this.status = status; this.code = code; }
}
type Tokens = { accessToken: string; refreshToken: string; expiresIn: number; refreshExpiresAt: string };
type Transport = typeof fetch;
function parseTokens(data: unknown): Tokens {
  if (!data || typeof data !== 'object') throw new NativeAuthError(503);
  const t = data as Partial<Tokens>;
  if (typeof t.accessToken !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(t.accessToken) ||
      typeof t.refreshToken !== 'string' || !/^[\w-]{43}$/.test(t.refreshToken) ||
      typeof t.expiresIn !== 'number' || !Number.isFinite(t.expiresIn) || t.expiresIn <= 0 ||
      typeof t.refreshExpiresAt !== 'string' || !(Date.parse(t.refreshExpiresAt) > Date.now())) throw new NativeAuthError(503);
  return t as Tokens;
}
// Deliberately memory-only until a vetted native secure-storage dependency is available.
export class NativeAuthClient {
  private tokens: Tokens | null = null;
  private tail: Promise<unknown> = Promise.resolve();
  readonly enabled: boolean;
  readonly teacherEnabled: boolean;
  readonly coursesEnabled: boolean;
  private readonly origin: string;
  private readonly transport: Transport;
  constructor(origin: string, enabled: boolean, transport: Transport = fetch, teacherEnabled = false, coursesEnabled = false) {
    this.origin = origin; this.transport = transport;
    try { const url = new URL(origin); this.enabled = enabled && url.protocol === 'https:' && url.origin === origin; }
    catch { this.enabled = false; }
    this.teacherEnabled = this.enabled && teacherEnabled;
    this.coursesEnabled = this.teacherEnabled && coursesEnabled;
  }
  get hasSession() { return this.tokens !== null; }
  private queue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.tail.then(task);
    this.tail = next.catch(() => undefined);
    return next;
  }
  private async request<T>(path: string, method = 'GET', body?: unknown, access?: string): Promise<T> {
    if (!this.enabled) throw new NativeAuthError(503);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (access) headers.Authorization = 'Bearer ' + access;
    let response: Response;
    try {
      response = await this.transport(this.origin + '/api/v1/' + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        credentials: 'omit', cache: 'no-store', redirect: 'error',
      });
    } catch { throw new NativeAuthError(503); }
    if (!response.ok) {
      let code: string | undefined;
      try {
        const problem = await response.json() as { code?: unknown };
        if (typeof problem?.code === 'string' && /^[A-Z_]{1,64}$/.test(problem.code)) code = problem.code;
      } catch { /* Never expose upstream error messages. */ }
      throw new NativeAuthError(response.status, code);
    }
    if (response.status === 204) return undefined as T;
    try { return await response.json() as T; } catch { throw new NativeAuthError(503); }
  }
  private async authenticated<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    if (!this.tokens) throw new NativeAuthError(401);
    try { return await this.request<T>(path, method, body, this.tokens.accessToken); }
    catch (e) {
      if (!(e instanceof NativeAuthError) || e.status !== 401) throw e;
      // Never automatically repeat mutations. Refresh first only for safe reads.
      try { this.tokens = parseTokens(await this.request('auth/refresh', 'POST', { refreshToken: this.tokens.refreshToken })); }
      catch (refreshError) { this.tokens = null; throw refreshError; }
      if (method !== 'GET') throw e;
      try { return await this.request<T>(path, method, body, this.tokens.accessToken); }
      catch (retryError) { if (retryError instanceof NativeAuthError && retryError.status === 401) this.tokens = null; throw retryError; }
    }
  }
  private teacherRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    if (!this.teacherEnabled) return Promise.reject(new NativeAuthError(503));
    return this.queue(() => this.authenticated<T>(path, method, body));
  }
  teacherApplication() { return this.teacherRequest<TeacherApplication>('me/teacher-application'); }
  createTeacherApplication() { return this.teacherRequest<TeacherApplication>('me/teacher-application', 'POST', {}); }
  saveTeacherApplication(draft: TeacherDraft, version: number) {
    return this.teacherRequest<TeacherApplication>('me/teacher-application', 'PUT', {...draft, version});
  }
  submitTeacherApplication(version: number) {
    return this.teacherRequest<TeacherApplication>('me/teacher-application/submit', 'POST', {version});
  }
  withdrawTeacherApplication(version: number) {
    return this.teacherRequest<TeacherApplication>('me/teacher-application/withdraw', 'POST', {version});
  }
  teacherProfile() { return this.teacherRequest<TeacherProfile>('me/teacher-profile'); }
  private courseRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    if (!this.coursesEnabled) return Promise.reject(new NativeAuthError(503));
    return this.queue(() => this.authenticated<T>(path, method, body));
  }
  private courseById<T>(id: string, suffix = '', method = 'GET', body?: unknown): Promise<T> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
      return Promise.reject(new NativeAuthError(400));
    return this.courseRequest<T>('me/courses/' + id + suffix, method, body);
  }
  listCourses(offset = 0) {
    if (!Number.isInteger(offset) || offset < 0 || offset > 10000) return Promise.reject(new NativeAuthError(400));
    return this.courseRequest<CoursePage<CourseSummary>>('me/courses?limit=25&offset=' + offset);
  }
  courseDetail(id: string) { return this.courseById<CourseDetail>(id); }
  createCourse(draft: CourseDraft) { return this.courseRequest<CourseDetail>('me/courses', 'POST', draft); }
  updateCourse(id: string, version: number, draft: CourseDraft) {
    return this.courseById<CourseDetail>(id, '', 'PUT', {...draft, version});
  }
  submitCourse(id: string, version: number) { return this.courseById<CourseDetail>(id, '/submit', 'POST', {version}); }
  discardCourse(id: string, version: number) { return this.courseById<void>(id, '/discard', 'POST', {version}); }
  private taxonomy(path: string, locale: Account['locale']): Promise<CatalogEntry[]> {
    if (!this.coursesEnabled) return Promise.reject(new NativeAuthError(503));
    if (!['en','fa-AF','ps-AF','ar'].includes(locale)) return Promise.reject(new NativeAuthError(400));
    // Serialize the full paginated read with the same session, not a different account between pages.
    return this.queue(async () => {
      const items: CatalogEntry[] = [];
      let offset: number | null = 0;
      while (offset !== null) {
        const result: CoursePage<CatalogEntry> = await this.authenticated(path + '?locale=' + locale + '&limit=100&offset=' + offset);
        if (!Array.isArray(result.items) || (result.nextOffset !== null &&
          (!Number.isInteger(result.nextOffset) || result.nextOffset <= offset || result.nextOffset > 10000))) throw new NativeAuthError(503);
        items.push(...result.items);
        offset = result.nextOffset;
      }
      return items;
    });
  }
  courseCategories(locale: Account['locale']) { return this.taxonomy('me/catalog/categories', locale); }
  courseSubjects(category: string, locale: Account['locale']) {
    if (category.length > 64 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(category)) return Promise.reject(new NativeAuthError(400));
    return this.taxonomy('me/catalog/categories/' + category + '/subjects', locale);
  }
  register(input: { displayName: string; email: string; password: string; locale: Account['locale']; timeZone: string }) { return this.request('auth/register', 'POST', input); }
  verify(token: string) { return this.request('auth/verify-email', 'POST', { token }); }
  resend(email: string) { return this.request('auth/resend-verification', 'POST', { email }); }
  forgot(email: string) { return this.request('auth/password/forgot', 'POST', { email }); }
  verifyResetToken(token: string) { return this.request<void>('auth/password/verify-reset-token', 'POST', { token }); }
  reset(token: string, newPassword: string) { return this.queue(async () => { await this.request('auth/password/reset', 'POST', { token, newPassword }); this.tokens = null; }); }
  login(email: string, password: string) { return this.queue(async () => {
    if (this.tokens) throw new NativeAuthError(409);
    this.tokens = parseTokens(await this.request('auth/login', 'POST', { email, password }));
  }); }
  logout() { return this.queue(async () => {
    if (this.tokens) await this.request('auth/logout', 'POST', { refreshToken: this.tokens.refreshToken });
    this.tokens = null;
  }); }
  getAccount() { return this.queue(() => this.authenticated<Account>('me')); }
  profile() { return this.queue(() => this.authenticated<Profile>('me/profile')); }
  updateProfile(profile: Omit<Profile, 'id'>) { return this.queue(() => this.authenticated<Profile>('me/profile', 'PUT', profile)); }
  sessions() { return this.queue(() => this.authenticated<{ items: Session[] }>('me/sessions')); }
  revoke(id: string, current: boolean) { return this.queue(async () => {
    await this.authenticated('me/sessions/' + encodeURIComponent(id), 'DELETE');
    if (current) this.tokens = null;
  }); }
  changePassword(currentPassword: string, newPassword: string) { return this.queue(async () => {
    await this.authenticated('me/password', 'POST', { currentPassword, newPassword }); this.tokens = null;
  }); }
}
