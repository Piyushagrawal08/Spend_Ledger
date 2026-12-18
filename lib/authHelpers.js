/**
 * Sign-in helpers shared by the auth pages, the /auth/confirm route and the
 * middleware. Pure functions only — no Supabase client, no browser APIs — so
 * the decisions that guard real accounts can be unit-tested directly.
 *
 * The flow they serve (see docs/STRUCTURE.md §1):
 *   sign up (email + password) → one confirmation email → /auth/confirm
 *   sign in with email + password only — no email codes, no magic links
 *   forgot password → one reset email → /auth/confirm → /reset-password
 *
 * Email is the scarce resource: the only two things that ever send one are
 * confirming a new account and resetting a password, and every button that
 * sends one waits RESEND_COOLDOWN_SECONDS before it can be pressed again.
 */

/** Shortest password accepted when one is created or changed. Sign-in does not
 *  enforce it, so an older, shorter password still works until it is changed. */
export const MIN_PASSWORD_LENGTH = 8;

/** Seconds a "send email" button stays disabled after it is pressed. */
export const RESEND_COOLDOWN_SECONDS = 60;

/** Pages a signed-out visitor may open. Everything else needs a session. */
export const SIGNED_OUT_PAGES = ['/login', '/signup', '/forgot-password'];

/** Email-link `type` values /auth/confirm will verify. */
export const EMAIL_LINK_TYPES = ['email', 'signup', 'recovery'];

/**
 * What `public.email_account_status()` can answer (migration 006).
 * Anything else — including the call failing because the migration has not
 * been run — is treated as UNKNOWN, and the pages fall back to a plain
 * password attempt rather than blocking sign-in.
 */
export const ACCOUNT_STATUS = Object.freeze({
  NONE: 'none',
  UNCONFIRMED: 'unconfirmed',
  CONFIRMED: 'confirmed',
  UNKNOWN: 'unknown',
});

/**
 * Normalises an email for lookups and requests.
 *
 * @param {string} email - The address as typed.
 * @returns {string} Trimmed and lower-cased; '' for a missing value.
 */
export function normaliseEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

/**
 * Reads the answer of `email_account_status` into one of ACCOUNT_STATUS.
 *
 * @param {{ data?: unknown, error?: unknown }} result - The `supabase.rpc()` result.
 * @returns {string} One of the ACCOUNT_STATUS values.
 */
export function readAccountStatus(result) {
  if (!result || result.error) return ACCOUNT_STATUS.UNKNOWN;
  const known = [ACCOUNT_STATUS.NONE, ACCOUNT_STATUS.UNCONFIRMED, ACCOUNT_STATUS.CONFIRMED];
  return known.includes(result.data) ? result.data : ACCOUNT_STATUS.UNKNOWN;
}

/**
 * Checks a new password and its confirmation before it is sent anywhere.
 *
 * @param {string} password - The new password.
 * @param {string} confirm - The same password typed a second time.
 * @returns {string} A message to show, or '' when the pair is acceptable.
 */
export function validateNewPassword(password, confirm) {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`;
  }
  if (password !== confirm) return 'The two passwords do not match.';
  return '';
}

/**
 * Keeps a post-login redirect inside this app.
 *
 * A link's `next` value is attacker-controllable; following it blindly would
 * let a crafted email link bounce a freshly signed-in user to another site.
 * Only same-origin absolute paths pass: '/x' yes, '//evil.com', '/\\evil.com',
 * 'https://evil.com' and 'javascript:' no.
 *
 * @param {string | null | undefined} next - The requested destination.
 * @param {string} [fallback='/'] - Where to go when `next` is unusable.
 * @returns {string} A path beginning with a single '/'.
 */
export function safeNextPath(next, fallback = '/') {
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback;
  if (next.startsWith('//') || next.startsWith('/\\')) return fallback;
  // Control characters (tab, newline…) are stripped by browsers in ways that
  // can turn '/\t/evil.com' into '//evil.com', so any of them disqualifies.
  if ([...next].some((ch) => ch.charCodeAt(0) < 32)) return fallback;
  return next;
}

/**
 * Where an email link should land once its token has been verified.
 *
 * @param {string} type - The link's `type` (see EMAIL_LINK_TYPES).
 * @param {string | null} next - The link's optional `next` path.
 * @returns {string} '/reset-password' for a recovery link, else a safe path.
 */
export function destinationAfterEmailLink(type, next) {
  if (type === 'recovery') return '/reset-password';
  return safeNextPath(next);
}

/**
 * Decides whether the middleware should redirect a request.
 *
 * @param {object} args
 * @param {string} args.pathname - The requested path.
 * @param {URLSearchParams} args.searchParams - The requested query.
 * @param {boolean} args.signedIn - Whether a valid session came with it.
 * @returns {{ pathname: string, search: string } | null} The redirect target,
 *   or null to let the request through.
 */
export function authRedirectFor({ pathname, searchParams, signedIn }) {
  // An email link whose redirect was not on Supabase's allow-list falls back
  // to the Site URL, so its token arrives on '/' instead of /auth/confirm.
  // Forward it rather than losing it to the sign-in redirect below.
  if (searchParams.has('token_hash') && !pathname.startsWith('/auth/')) {
    return { pathname: '/auth/confirm', search: `?${searchParams.toString()}` };
  }

  if (pathname.startsWith('/auth/')) return null;

  const signedOutPage = SIGNED_OUT_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!signedIn && !signedOutPage) {
    // A reset link verified into a session; arriving here without one means
    // the link expired or was opened in a way that dropped it.
    const search = pathname.startsWith('/reset-password') ? '?error=reset-expired' : '';
    return { pathname: '/login', search };
  }

  if (signedIn && signedOutPage) return { pathname: '/', search: '' };

  return null;
}

const LOGIN_PAGE_ERRORS = {
  'link-invalid': 'That link has expired or has already been used. Request a new one below.',
  'reset-expired': 'Your password reset link has expired. Request a new one with “Forgot password?”.',
  'auth-failed': 'That sign-in link did not work. Sign in with your email and password.',
};

/**
 * Turns the `?error=` code a redirect leaves on /login into a sentence.
 *
 * @param {string | null} code - The query value.
 * @returns {string} The message, or '' for no or an unknown code.
 */
export function loginPageError(code) {
  return (code && LOGIN_PAGE_ERRORS[code]) || '';
}

/**
 * Turns a Supabase auth error into plain English.
 *
 * Matches on the stable `code` first and the message second, because older
 * responses carry only a message.
 *
 * @param {{ code?: string, message?: string } | null} error - The error returned.
 * @returns {string} A message suitable to show, or '' for no error.
 */
export function friendlyAuthError(error) {
  if (!error) return '';
  const code = error.code || '';
  const message = error.message || '';

  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return 'Wrong password. Try again, or use “Forgot password?” to set a new one.';
  }
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return 'Please confirm your email first — use the link we emailed you.';
  }
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit'
      || /rate limit|you can only request this after/i.test(message)) {
    return 'Too many emails requested. Wait a few minutes, then try again.';
  }
  if (code === 'same_password') return 'Your new password must be different from your current one.';
  if (code === 'weak_password') return message || 'Choose a stronger password.';
  if (code === 'otp_expired' || /expired|invalid.*(token|link)/i.test(message)) {
    return 'That link has expired or has already been used. Request a new one.';
  }
  if (/error sending .*email/i.test(message)) {
    return 'We could not send the email right now. Please try again later.';
  }
  return message || 'Something went wrong. Please try again.';
}
