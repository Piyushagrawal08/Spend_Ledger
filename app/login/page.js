'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, Lock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  ACCOUNT_STATUS, RESEND_COOLDOWN_SECONDS, friendlyAuthError, loginPageError,
  normaliseEmail, readAccountStatus,
} from '@/lib/authHelpers';
import { useCooldown } from '@/lib/useCooldown';
import { AuthButton, AuthCard, AuthField, AuthLink, AuthNotice, AuthTextButton, enterApp } from '@/components/auth/AuthCard';

/**
 * /login — sign in with email and password. Nothing on this page sends an
 * email except "Resend the link" for an account still awaiting confirmation.
 *
 * Before trying the password it asks the database whether the email has an
 * account at all (migration 006). No account → straight to /signup with the
 * email filled in. Not yet confirmed → say so and offer to resend the link.
 * If that check is unavailable it just tries the password.
 */
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [supabase] = useState(() => createClient());

  const [email, setEmail] = useState(params.get('email') || '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => loginPageError(params.get('error')));
  const [info, setInfo] = useState('');
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [cooldown, startCooldown] = useCooldown(RESEND_COOLDOWN_SECONDS);

  async function handleSignIn(e) {
    e.preventDefault();
    setError(''); setInfo(''); setAwaitingConfirmation(false); setLoading(true);
    const address = normaliseEmail(email);

    const status = readAccountStatus(
      await supabase.rpc('email_account_status', { p_email: address }),
    );

    if (status === ACCOUNT_STATUS.NONE) {
      router.push(`/signup?from=login&email=${encodeURIComponent(address)}`);
      return;
    }
    if (status === ACCOUNT_STATUS.UNCONFIRMED) {
      setLoading(false);
      setAwaitingConfirmation(true);
      setError('This account is not confirmed yet. Open the link we emailed you, then sign in.');
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email: address, password });
    if (signInError) {
      setLoading(false);
      if (signInError.code === 'email_not_confirmed') setAwaitingConfirmation(true);
      setError(friendlyAuthError(signInError));
      return;
    }
    enterApp();
  }

  async function resendConfirmation() {
    setError(''); setInfo('');
    startCooldown();
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email: normaliseEmail(email),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    if (resendError) { setError(friendlyAuthError(resendError)); return; }
    setInfo(`We sent a new confirmation link to ${normaliseEmail(email)}.`);
  }

  return (
    <AuthCard
      title="Sign in"
      subtitle="Use the email and password you signed up with."
      footer={
        <>
          <AuthLink href="/forgot-password">Forgot password?</AuthLink>
          <AuthLink href="/signup">New here? Create an account</AuthLink>
        </>
      }
    >
      <form onSubmit={handleSignIn} className="space-y-3">
        <AuthField icon={Mail} type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} required autoFocus />
        <AuthField icon={Lock} type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={setPassword} required />
        <AuthButton loading={loading} label="Sign in" />
      </form>

      <AuthNotice tone="error">{error}</AuthNotice>
      {awaitingConfirmation && (
        <AuthTextButton onClick={resendConfirmation} disabled={cooldown > 0}>
          {cooldown > 0 ? `Resend the link (wait ${cooldown}s)` : 'Resend the confirmation link'}
        </AuthTextButton>
      )}
      <AuthNotice tone="info">{!error && info}</AuthNotice>
    </AuthCard>
  );
}
