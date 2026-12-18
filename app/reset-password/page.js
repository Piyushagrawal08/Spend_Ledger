'use client';

import { useState } from 'react';
import { Lock, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { MIN_PASSWORD_LENGTH, friendlyAuthError, validateNewPassword } from '@/lib/authHelpers';
import { AuthButton, AuthCard, AuthField, AuthNotice, enterApp } from '@/components/auth/AuthCard';

/**
 * /reset-password — choose a new password.
 *
 * Reached from the reset email via /auth/confirm, which has already verified
 * the link and opened a session; the middleware sends anyone without a
 * session back to /login. The new password is saved by Supabase Auth in its
 * own user table (stored hashed) — none of the app's own tables are touched.
 */
export default function ResetPasswordPage() {
  const [supabase] = useState(() => createClient());
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const problem = validateNewPassword(password, confirm);
    if (problem) { setError(problem); return; }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) { setError(friendlyAuthError(updateError)); return; }
    setDone(true);
  }

  if (done) {
    return (
      <AuthCard title="Password updated">
        <div className="flex flex-col items-center text-center gap-3 mb-4">
          <CheckCircle2 size={28} className="text-signal-green" />
          <p className="text-sm text-paper-100 leading-relaxed">
            Your new password is saved. Use it the next time you sign in.
          </p>
        </div>
        <AuthButton type="button" label="Continue to SpendLedger" onClick={enterApp} />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Set a new password" subtitle={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <AuthField icon={Lock} type="password" autoComplete="new-password" placeholder="New password" value={password} onChange={setPassword} required minLength={MIN_PASSWORD_LENGTH} autoFocus />
        <AuthField icon={Lock} type="password" autoComplete="new-password" placeholder="Confirm new password" value={confirm} onChange={setConfirm} required minLength={MIN_PASSWORD_LENGTH} />
        <AuthButton loading={loading} label="Save new password" />
      </form>
      <AuthNotice tone="error">{error}</AuthNotice>
    </AuthCard>
  );
}
