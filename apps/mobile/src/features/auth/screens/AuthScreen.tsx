import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { auth } from '@/lib/api/native-api-client';
import { rememberEmail, rememberedEmail } from '../lib/remembered-email';
import { Button, Field, Label } from '@/components/ui';
import { Screen } from '@/components/layout/Screen';
import { errorMessage } from '@/lib/api/api-error-message';
import { recoveryFlow } from '../lib/recovery-flow';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';

type Flow = 'sign-in' | 'sign-up' | 'verify-email' | 'forgot-password' | 'verify-recovery-token' | 'reset-password';
export function AuthScreen({ flow }: { flow: Flow }) {
  const router = useRouter();
  const { t, locale } = usePreferences();
  const [email, setEmail] = useState(rememberedEmail);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const signup = flow === 'sign-up', signin = flow === 'sign-in', verify = flow === 'verify-email', forgot = flow === 'forgot-password', reset = flow === 'reset-password', recovery = flow === 'verify-recovery-token';
  const canReset = !reset || done || recoveryFlow.getToken() !== null;
  useEffect(() => { if (!canReset) router.replace('/verify-recovery-token'); }, [canReset, router]);
  const title = signup ? t.create : signin ? t.welcome : verify ? t.verify : forgot ? t.forgotTitle : recovery ? t.verifyRecovery : t.newPassword;
  const subtitle = signup ? t.registerSub : signin ? t.signInSub : verify ? t.verifySub : forgot ? t.forgotSub : recovery ? t.verifyRecoverySub : t.resetSub;
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage('');
    try { await task(); } catch (e) { setMessage(errorMessage(e, t)); }
    finally { lock.current = false; setBusy(false); }
  }
  function submit() {
    void run(async () => {
      if ((signin || signup || forgot) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setMessage(t.invalid); return; }
      if ((signup || reset) && (password.length < 15 || password.length > 128)) { setMessage(t.passwordHint); return; }
      if ((signup || reset) && password !== confirm) { setMessage(t.mismatch); return; }
      if ((verify || recovery) && !/^[\w-]{43}$/.test(token.trim())) { setMessage(t.invalid); return; }
      if (signin) { await auth.login(email.trim(), password); setPassword(''); router.replace('/account'); }
      if (signup) { if (!name.trim()) { setMessage(t.invalid); return; } await auth.register({ email: email.trim(), displayName: name.trim(), password, locale, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }); rememberEmail(email.trim()); setPassword(''); setConfirm(''); router.replace('/verify-email'); }
      if (verify) { await auth.verify(token.trim()); setToken(''); setMessage(t.verified); setDone(true); }
      if (forgot) { recoveryFlow.clear(); await auth.forgot(email.trim()); rememberEmail(email.trim()); router.replace('/verify-recovery-token'); }
      if (recovery) { if (await recoveryFlow.verify(token.trim(), value => auth.verifyResetToken(value))) { setToken(''); router.replace('/reset-password'); } }
      if (reset) { const verified = recoveryFlow.getToken(); if (!verified) { router.replace('/verify-recovery-token'); return; } await auth.reset(verified, password); recoveryFlow.clear(); setToken(''); setPassword(''); setConfirm(''); setMessage(t.resetDone); setDone(true); }
    });
  }
  return <Screen>
    <Label heading>{title}</Label><Label muted>{subtitle}</Label>
    {!auth.enabled ? <Label>{t.unavailable}</Label> : !done && canReset && <>
      {signup && <Field label={t.name} value={name} onChangeText={setName} maxLength={120} editable={!busy} />}
      {(signin || signup || forgot) && <Field label={t.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={320} editable={!busy} />}
      {(verify || recovery) && <><Field label={verify ? t.token : t.recovery} value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} maxLength={100} editable={!busy} /><Label muted>{t.codeHint}</Label></>}
      {(signin || signup || reset) && <Field label={reset ? t.newPassword : t.password} value={password} onChangeText={setPassword} secureTextEntry maxLength={128} autoCapitalize="none" autoCorrect={false} editable={!busy} />}
      {(signup || reset) && <><Field label={t.confirm} value={confirm} onChangeText={setConfirm} secureTextEntry maxLength={128} editable={!busy} /><Label muted>{t.passwordHint}</Label></>}
      <Button title={busy ? t.busy : signup ? t.create : signin ? t.signIn : verify ? t.verify : forgot ? t.send : recovery ? t.continueRecovery : t.reset} onPress={submit} disabled={busy} />
      {verify && rememberedEmail() !== '' && <Button secondary title={t.resend} disabled={busy} onPress={() => void run(async () => { await auth.resend(rememberedEmail()); setMessage(t.emailSent); })} />}
    </>}
    {!!message && <Label>{message}</Label>}
    {signin && <><Button secondary title={t.forgot} disabled={busy} onPress={() => router.push('/forgot-password')} /><Button secondary title={t.create} disabled={busy} onPress={() => router.push('/sign-up')} /><Button secondary title={t.verify} disabled={busy} onPress={() => router.push('/verify-email')} /></>}
    {(recovery || reset) && !done && <Button secondary title={t.forgotTitle} disabled={busy} onPress={() => { recoveryFlow.clear(); router.replace('/forgot-password'); }} />}
    {reset && !done && <Button secondary title={t.verifyRecovery} disabled={busy} onPress={() => { recoveryFlow.clear(); router.replace('/verify-recovery-token'); }} />}
    {!signin && <Button secondary title={t.backSignIn} disabled={busy} onPress={() => { if (recovery || reset) recoveryFlow.clear(); router.replace('/sign-in'); }} />}
    <Button secondary title={t.back} disabled={busy} onPress={() => { if (recovery || reset) recoveryFlow.clear(); router.replace('/'); }} />
  </Screen>;
}
