'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Mail, Lock, MailCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  ACCOUNT_STATUS, MIN_PASSWORD_LENGTH, RESEND_COOLDOWN_SECONDS, friendlyAuthError,
  normaliseEmail, readAccountStatus, validateNewPassword,
} from '@/lib/authHelpers';
import { useCooldown } from '@/lib/useCooldown';
import { AuthButton, AuthCard, AuthField, AuthLink, AuthNotice, AuthTextButton, enterApp } from '@/components/auth/AuthCard';

/**
 * /signup — create an account with email + password + confirm password.
 *
 * Sends exactly one email: the confirmation link, which lands on
 * /auth/confirm and signs the new user straight in. /login sends people here
 * (with ?from=login&email=…) when the email they tried has no account.
 */
export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const params = useSearchParams();
  const [supabase] = useState(() => createClient());
  const cameFromLogin = params.get('from') === 'login';

  const [email, setEmail] = useState(params.get('email') || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [alreadyExists, setAlreadyExists] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [cooldown, startCooldown] = useCooldown(RESEND_COOLDOWN_SECONDS);

  function confirmLinkTarget() {
    return `${window.location.origin}/auth/confirm`;
  }

  async function handleSignup(e) {
    e.preventDefault();
    setError(''); setInfo(''); setAlreadyExists(false); setAwaitingConfirmation(false);

    const problem = validateNewPassword(password, confirm);
    if (problem) { setError(problem); return; }

    setLoading(true);
    const address = normaliseEmail(email);

    const status = readAccountStatus(
      await supabase.rpc('email_account_status', { p_email: address }),
    );
    if (status === ACCOUNT_STATUS.CONFIRMED) {
      setLoading(false);
      setAlreadyExists(true);
      setError('This email already has an account.');
      return;
    }
    if (status === ACCOUNT_STATUS.UNCONFIRMED) {
      setLoading(false);
      setAwaitingConfirmation(true);
      setError('This email signed up already but has not been confirmed. Open the link we emailed, or get a new one.');
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: address,
      password,
      options: { emailRedirectTo: confirmLinkTarget() },
    });
    setLoading(false);
    if (signUpError) { setError(friendlyAuthError(signUpError)); return; }

    // Supabase answers a sign-up for an existing confirmed address with a user
    // that has no identities instead of an error. Covers the case where the
    // check above was unavailable.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setAlreadyExists(true);
      setError('This email already has an account.');
      return;
    }

    // Only if "Confirm email" is switched off in Supabase.
    if (data.session) { enterApp(); return; }

    startCooldown();
    setSentTo(address);
  }

  async function resendConfirmation() {
    const address = sentTo || normaliseEmail(email);
    setError(''); setInfo('');
    startCooldown();
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email: address,
      options: { emailRedirectTo: confirmLinkTarget() },
    });
    if (resendError) { setError(friendlyAuthError(resendError)); return; }
    setInfo(`We sent a new confirmation link to ${address}.`);
  }

  const resendLabel = cooldown > 0 ? `Resend the link (wait ${cooldown}s)` : 'Resend the confirmation link';

  if (sentTo) {
    return (
      <AuthCard
        title="Check your inbox"
        footer={<AuthLink href="/login">Back to sign in</AuthLink>}
      >
        <div className="flex flex-col items-center text-center gap-3">
          <MailCheck size={28} className="text-signal-green" />
          <p className="text-sm text-paper-100 leading-relaxed">
            We sent a confirmation link to <span className="font-semibold break-all">{sentTo}</span>.
          </p>
          <p className="text-[11px] text-paper-500 leading-relaxed">
            Open it to confirm your email — it signs you straight in. After that you sign in with
            your email and password. Not there? Check your spam folder.
          </p>
        </div>
        <AuthTextButton onClick={resendConfirmation} disabled={cooldown > 0}>{resendLabel}</AuthTextButton>
        <AuthNotice tone="error">{error}</AuthNotice>
        <AuthNotice tone="info">{!error && info}</AuthNotice>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create an account"
      subtitle={`Choose a password of at least ${MIN_PASSWORD_LENGTH} characters. We'll email you one link to confirm it's you.`}
      footer={<AuthLink href="/login">Already have an account? Sign in</AuthLink>}
    >
      {cameFromLogin && (
        <p role="status" className="mb-3 rounded-xl border border-signal-amber/40 bg-signal-amber/10 px-3 py-2 text-[11px] text-paper-100 leading-relaxed">
          No account found for <span className="font-semibold break-all">{params.get('email') || 'that email'}</span>. Please create an account.
        </p>
      )}

      <form onSubmit={handleSignup} className="space-y-3">
        <AuthField icon={Mail} type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} required autoFocus={!email} />
        <AuthField icon={Lock} type="password" autoComplete="new-password" placeholder="Password" value={password} onChange={setPassword} required minLength={MIN_PASSWORD_LENGTH} autoFocus={!!email} />
        <AuthField icon={Lock} type="password" autoComplete="new-password" placeholder="Confirm password" value={confirm} onChange={setConfirm} required minLength={MIN_PASSWORD_LENGTH} />
        <AuthButton loading={loading} label="Create account" />
      </form>

      <AuthNotice tone="error">{error}</AuthNotice>
      {alreadyExists && (
        <div className="mt-2 space-y-1 text-center">
          <AuthLink href={`/login?email=${encodeURIComponent(normaliseEmail(email))}`}>Sign in instead</AuthLink>
          <AuthLink href="/forgot-password">Forgot password?</AuthLink>
        </div>
      )}
      {awaitingConfirmation && (
        <AuthTextButton onClick={resendConfirmation} disabled={cooldown > 0}>{resendLabel}</AuthTextButton>
      )}
      <AuthNotice tone="info">{!error && info}</AuthNotice>
    </AuthCard>
  );
}
