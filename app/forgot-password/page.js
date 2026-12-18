'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, MailCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  ACCOUNT_STATUS, RESEND_COOLDOWN_SECONDS, friendlyAuthError, normaliseEmail, readAccountStatus,
} from '@/lib/authHelpers';
import { useCooldown } from '@/lib/useCooldown';
import { AuthButton, AuthCard, AuthField, AuthLink, AuthNotice, AuthTextButton } from '@/components/auth/AuthCard';

/**
 * /forgot-password — email a reset link.
 *
 * The link lands on /auth/confirm, which opens a short-lived session and
 * forwards to /reset-password. Like /login it checks the email first, so an
 * address with no account goes to /signup and no email is spent on it.
 */
export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordForm />
    </Suspense>
  );
}

function ForgotPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [supabase] = useState(() => createClient());

  const [email, setEmail] = useState(params.get('email') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [cooldown, startCooldown] = useCooldown(RESEND_COOLDOWN_SECONDS);

  async function sendResetLink(address) {
    startCooldown();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/auth/confirm`,
    });
    return resetError;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(''); setInfo(''); setLoading(true);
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
      setError('This account is not confirmed yet, so it has no password to reset. Open the confirmation link we emailed you first.');
      return;
    }

    const resetError = await sendResetLink(address);
    setLoading(false);
    if (resetError) { setError(friendlyAuthError(resetError)); return; }
    setSentTo(address);
  }

  async function resend() {
    setError(''); setInfo('');
    const resetError = await sendResetLink(sentTo);
    if (resetError) { setError(friendlyAuthError(resetError)); return; }
    setInfo(`We sent a new reset link to ${sentTo}.`);
  }

  if (sentTo) {
    return (
      <AuthCard title="Check your inbox" footer={<AuthLink href="/login">Back to sign in</AuthLink>}>
        <div className="flex flex-col items-center text-center gap-3">
          <MailCheck size={28} className="text-signal-green" />
          <p className="text-sm text-paper-100 leading-relaxed">
            We sent a password reset link to <span className="font-semibold break-all">{sentTo}</span>.
          </p>
          <p className="text-[11px] text-paper-500 leading-relaxed">
            Open it to choose a new password. The link works once and expires after an hour.
            Not there? Check your spam folder.
          </p>
        </div>
        <AuthTextButton onClick={resend} disabled={cooldown > 0}>
          {cooldown > 0 ? `Resend the link (wait ${cooldown}s)` : 'Resend the reset link'}
        </AuthTextButton>
        <AuthNotice tone="error">{error}</AuthNotice>
        <AuthNotice tone="info">{!error && info}</AuthNotice>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a link to set a new password."
      footer={<AuthLink href="/login">Back to sign in</AuthLink>}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <AuthField icon={Mail} type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={setEmail} required autoFocus />
        <AuthButton loading={loading} disabled={cooldown > 0} label={cooldown > 0 ? `Wait ${cooldown}s` : 'Send reset link'} />
      </form>
      <AuthNotice tone="error">{error}</AuthNotice>
    </AuthCard>
  );
}
