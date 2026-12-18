import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { EMAIL_LINK_TYPES, destinationAfterEmailLink } from '@/lib/authHelpers';

/**
 * GET /auth/confirm?token_hash=…&type=email|signup|recovery[&next=/path]
 *
 * Where both emails' links land (templates in supabase/email-templates/).
 * Verifies the one-time token server-side and sets the session cookie, so a
 * link works in any browser or device — unlike a PKCE `?code=` link, which
 * only works in the browser that asked for the email.
 *
 *   confirm-signup link  → the account is confirmed and signed in → '/'
 *   reset-password link  → signed in for the reset → '/reset-password'
 *
 * A bad, used or expired link goes to /login with a message.
 *
 * @param {Request} request - The incoming request.
 * @returns {Promise<NextResponse>} A redirect.
 */
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');

  if (tokenHash && EMAIL_LINK_TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      return NextResponse.redirect(`${origin}${destinationAfterEmailLink(type, searchParams.get('next'))}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=link-invalid`);
}
