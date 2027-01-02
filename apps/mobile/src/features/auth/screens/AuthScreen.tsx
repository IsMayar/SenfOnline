import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { auth } from '@/lib/api/native-api-client';
import { rememberEmail, rememberedEmail } from '../lib/remembered-email';
import { Text, View } from 'react-native';
import { NativeAuthLayout, NativeAuthHeading, NativeAuthField, NativeAuthButton, NativeAuthLink } from '../components/NativeAuthLayout';
import { errorMessage } from '@/lib/api/api-error-message';
import { recoveryFlow } from '../lib/recovery-flow';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';

export type Flow = 'sign-in' | 'sign-up' | 'verify-email' | 'forgot-password' | 'verify-recovery-token' | 'reset-password';
export function AuthScreen({ flow, preview = false }: { flow: Flow; preview?: boolean }) {
  const router = useRouter();
  const { t, locale, colors, rtl, dark } = usePreferences();
  const [email, setEmail] = useState(() => preview ? '' : rememberedEmail());
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const signup = flow === 'sign-up', signin = flow === 'sign-in', verify = flow === 'verify-email', forgot = flow === 'forgot-password', reset = flow === 'reset-password', recovery = flow === 'verify-recovery-token';
  const canReset = preview || !reset || done || recoveryFlow.getToken() !== null;
  useEffect(() => { if (!canReset) router.replace('/verify-recovery-token'); }, [canReset, router]);
  const english = locale === 'en';
  const title = signup ? t.create : signin ? t.welcome : verify || recovery ? english ? 'Check your email' : verify ? t.verify : t.verifyRecovery : forgot ? t.forgotTitle : english ? 'Set a new password' : t.newPassword;
  const header = signup ? t.create : signin ? t.signIn : verify ? t.verify : forgot ? t.reset : recovery ? t.recovery : t.newPassword;
  const subtitle = signup ? t.registerSub : signin ? english ? 'Sign in to access your classes.' : t.signInSub : verify ? t.verifySub : forgot ? t.forgotSub : recovery ? t.verifyRecoverySub : t.resetSub;
  async function run(task: () => Promise<void>) {
    if (preview) { setMessage('Design preview only. No account request was sent.'); return; }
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
  function navigate(target: Flow, replace = false) {
    if (preview) {
      router.replace({ pathname: '/native-auth-preview/[screen]', params: { screen: target, theme: dark ? 'dark' : 'light' } });
      return;
    }
    const path = ('/' + target) as '/sign-in' | '/sign-up' | '/verify-email' | '/forgot-password' | '/verify-recovery-token' | '/reset-password';
    if (replace) router.replace(path); else router.push(path);
  }
  function back() {
    if (busy) return;
    if (preview) { router.replace('/'); return; }
    if (recovery || reset) recoveryFlow.clear();
    if (router.canGoBack()) router.back();
    else router.replace(signin ? '/account' : '/sign-in');
  }
  const mask = email.replace(/^(.)([^@]*)(@.*)$/, '$1•••$3');
  const placeholder = (value: string) => english ? value : undefined;
  return <NativeAuthLayout title={header} onBack={back} logo={signin}>
    <NativeAuthHeading title={title} subtitle={subtitle} />
    {(verify || recovery) && !!mask && <Text style={{ color: colors.text, fontSize: 14, marginBottom: 14, textAlign: rtl ? 'right' : 'left' }}>{mask}</Text>}
    {!auth.enabled && !preview ? <Text style={{ color: colors.text }}>{t.unavailable}</Text> : !done && canReset && <View style={{ gap: 10 }}>
      {signup && <NativeAuthField label={t.name} placeholder={placeholder('Enter full name')} value={name} onChangeText={setName} maxLength={120} editable={!busy} />}
      {(signin || signup || forgot) && <NativeAuthField label={t.email} placeholder={placeholder('Enter your email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={320} editable={!busy} />}
      {(verify || recovery) && <><NativeAuthField label={verify ? t.token : t.recovery} placeholder={placeholder('Paste token from email')} value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} maxLength={100} editable={!busy} /><Text style={{ color: colors.secondaryText, fontSize: 12 }}>{t.codeHint}</Text></>}
      {(signin || signup || reset) && <NativeAuthField key={flow+'-password'} label={reset ? t.newPassword : t.password} placeholder={placeholder(signup ? 'Create password' : 'Enter password')} value={password} onChangeText={setPassword} secret maxLength={128} autoCapitalize="none" autoCorrect={false} editable={!busy} />}
      {signin && <NativeAuthLink end title={t.forgot} disabled={busy} onPress={() => navigate('forgot-password')} />}
      {(signup || reset) && <><NativeAuthField key={flow+'-confirm'} label={t.confirm} placeholder={placeholder('Re-enter password')} value={confirm} onChangeText={setConfirm} secret maxLength={128} editable={!busy} /><Text style={{ color: colors.secondaryText, fontSize: 12 }}>{t.passwordHint}</Text></>}
      <NativeAuthButton title={busy ? t.busy : signup ? t.create : signin ? t.signIn : verify ? t.verify : forgot ? t.send : recovery ? t.continueRecovery : english ? 'Save new password' : t.reset} onPress={submit} disabled={busy} />
      {(verify || recovery) && (preview || rememberedEmail() !== '') && <NativeAuthLink title={t.resend} disabled={busy} onPress={() => void run(async () => { if (verify) await auth.resend(rememberedEmail()); else await auth.forgot(rememberedEmail()); setToken(''); setMessage(t.emailSent); })} />}
    </View>}
    {!!message && <Text accessibilityLiveRegion="polite" style={{ color: colors.text, fontSize: 14, marginTop: 12, textAlign: rtl ? 'right' : 'left' }}>{message}</Text>}
    {signin && <View style={{ marginTop: 8 }}><NativeAuthLink title={t.newHere + ' ' + t.create} disabled={busy} onPress={() => navigate('sign-up')} />{message !== '' && !preview && <NativeAuthLink title={t.verify} disabled={busy} onPress={() => navigate('verify-email')} />}</View>}
    {signup && <NativeAuthLink title={t.already + ' ' + t.signIn} disabled={busy} onPress={() => navigate('sign-in', true)} />}
    {done && <NativeAuthLink title={t.backSignIn} onPress={() => navigate('sign-in', true)} />}
    {!done && (verify || recovery) && <NativeAuthLink title={verify ? t.backSignIn : t.forgotTitle} disabled={busy} onPress={() => { if (!preview) recoveryFlow.clear(); navigate(verify ? 'sign-in' : 'forgot-password', true); }} />}
    {!preview && <Text style={{ color: colors.secondaryText, fontSize: 11, marginTop: 'auto', paddingTop: 24 }}>{t.stage}</Text>}
  </NativeAuthLayout>;
}
