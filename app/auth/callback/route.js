import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeNextPath } from '@/lib/authHelpers';

/**
 * GET /auth/callback?code=…[&next=/path]
 *
 * The older link style: exchanges a PKCE code for a session. New emails use
 * /auth/confirm instead; this stays so links already sitting in inboxes
 * still work. A code only exchanges in the browser that requested it.
 *
 * @param {Request} request - The incoming request.
 * @returns {Promise<NextResponse>} A redirect.
 */
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNextPath(searchParams.get('next'))}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=link-invalid`);
}
