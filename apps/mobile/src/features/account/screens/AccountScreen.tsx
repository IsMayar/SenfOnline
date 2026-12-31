import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { type Account, type Profile, type Session } from '@senfonline/api-client';
import { courseCopy, teacherCopy } from '@senfonline/i18n';
import { auth } from '@/lib/api/native-api-client';
import { Button, Field, Label } from '@/components/ui';
import { Screen } from '@/components/layout/Screen';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
import { errorMessage } from '@/lib/api/api-error-message';
export default function AccountScreen() {
  const router = useRouter();
  const { t, locale, mode, setLocale, setMode } = usePreferences();
  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [msg, setMsg] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  function clear() { setAccount(null); setProfile(null); setSessions([]); setCurrent(''); setNext(''); setConfirm(''); }
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setMsg('');
    try { await task(); } catch (e) { setMsg(errorMessage(e, t)); if (!auth.hasSession) clear(); }
    finally { lock.current = false; setBusy(false); }
  }
  async function load() {
    if (!auth.hasSession) { clear(); return; }
    const a = await auth.getAccount();
    const p = await auth.profile();
    const s = await auth.sessions();
    setAccount(a); setProfile(p); setSessions(s.items); setLocale(p.locale); setMode(p.theme);
  }
  const loadRef = useRef(load);
  loadRef.current = load;
  const runRef = useRef(run);
  runRef.current = run;
  useFocusEffect(useCallback(() => { void runRef.current(() => loadRef.current()); }, []));
  return <Screen>
    <Label heading>{t.account}</Label>
    {busy && <Label muted>{t.busy}</Label>}
    {!!msg && <Label>{msg}</Label>}
    {!account && !auth.hasSession && <>
      <Button disabled={!auth.enabled || busy} title={t.signIn} onPress={() => router.push('/sign-in')} />
      <Button secondary disabled={!auth.enabled || busy} title={t.create} onPress={() => router.push('/sign-up')} />
      {!auth.enabled && <Label muted>{t.unavailable}</Label>}
      <PreferencesControls />
    </>}
    {!account && auth.hasSession && <Button title={t.retry} disabled={busy} onPress={() => void run(load)} />}
    {account && profile && <>
      <Label>{account.displayName}</Label><Label muted>{t.pending}</Label>
      {auth.teacherEnabled && <Button secondary disabled={busy} title={teacherCopy[locale].continue} onPress={() => router.push('/teacher-application')} />}
      {auth.coursesEnabled && account.roles.includes('TEACHER') && account.eligibilityState==='ELIGIBLE' && <Button secondary disabled={busy} title={courseCopy[locale].title} onPress={() => router.push('/courses')} />}
      <Label heading>{t.profile}</Label>
      <Field label={t.name} value={profile.displayName} onChangeText={displayName => setProfile({ ...profile, displayName })} maxLength={120} editable={!busy} />
      <Field label={t.timeZone} value={profile.timeZone} onChangeText={timeZone => setProfile({ ...profile, timeZone })} maxLength={80} editable={!busy} />
      <PreferencesControls />
      <Button title={t.save} disabled={busy} onPress={() => void run(async () => {
        const { id: _id, ...fields } = profile;
        const updated = await auth.updateProfile({ ...fields, locale, theme: mode });
        setProfile(updated); setMsg(t.saved);
      })} />
      <Label heading>{t.security}</Label>
      <Field label={t.currentPassword} value={current} onChangeText={setCurrent} secureTextEntry maxLength={128} editable={!busy} />
      <Field label={t.newPassword} value={next} onChangeText={setNext} secureTextEntry maxLength={128} editable={!busy} />
      <Field label={t.confirm} value={confirm} onChangeText={setConfirm} secureTextEntry maxLength={128} editable={!busy} />
      <Label muted>{t.passwordHint}</Label>
      <Button title={t.changePassword} disabled={busy} onPress={() => void run(async () => {
        if (next.length < 15 || next !== confirm) { setMsg(next !== confirm ? t.mismatch : t.passwordHint); return; }
        await auth.changePassword(current, next); clear(); setMsg(t.signedOut);
      })} />
      <Label heading>{t.sessions}</Label>
      {!sessions.length && <Label muted>{t.noSessions}</Label>}
      {sessions.map((s, i) => <SessionRow key={s.id} session={s} index={i} busy={busy} onRevoke={() => void run(async () => {
        await auth.revoke(s.id, s.currentSession); if (!auth.hasSession) clear(); else setSessions((await auth.sessions()).items); setMsg(t.signedOut);
      })} />)}
    </>}
    {auth.hasSession && <Button secondary disabled={busy} title={t.signOut} onPress={() => void run(async () => { await auth.logout(); clear(); setMsg(t.signedOut); })} />}
    <Button secondary disabled={busy} title={t.back} onPress={() => router.replace('/')} />
  </Screen>;
}
function SessionRow({ session, index, busy, onRevoke }: { session: Session; index: number; busy: boolean; onRevoke: () => void }) {
  const { t } = usePreferences();
  return <><Label>{session.currentSession ? t.current : session.deviceLabel || t.session + ' ' + (index + 1)}</Label><Button secondary disabled={busy} title={t.revoke} onPress={onRevoke} /></>;
}
