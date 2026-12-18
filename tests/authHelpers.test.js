import { describe, it, expect } from 'vitest';
import {
  ACCOUNT_STATUS, MIN_PASSWORD_LENGTH, authRedirectFor, destinationAfterEmailLink,
  friendlyAuthError, loginPageError, normaliseEmail, readAccountStatus, safeNextPath,
  validateNewPassword,
} from '@/lib/authHelpers';

// These guard real accounts: who reaches the app without a session, where an
// email link may send a freshly signed-in user, and what a new password must be.

const route = (pathname, signedIn, query = '') =>
  authRedirectFor({ pathname, searchParams: new URLSearchParams(query), signedIn });

describe('who may open which page', () => {
  it('sends a signed-out visitor to /login from any app page', () => {
    expect(route('/', false)).toEqual({ pathname: '/login', search: '' });
    expect(route('/anything', false)).toEqual({ pathname: '/login', search: '' });
  });

  it('lets a signed-out visitor open the sign-in pages and the email-link routes', () => {
    for (const p of ['/login', '/signup', '/forgot-password', '/auth/confirm', '/auth/callback']) {
      expect(route(p, false)).toBeNull();
    }
  });

  it('does not treat a lookalike path as a sign-in page', () => {
    expect(route('/signupx', false)).toEqual({ pathname: '/login', search: '' });
    expect(route('/login-admin', false)).toEqual({ pathname: '/login', search: '' });
  });

  it('sends a signed-in user away from the sign-in pages to the app', () => {
    for (const p of ['/login', '/signup', '/forgot-password']) {
      expect(route(p, true)).toEqual({ pathname: '/', search: '' });
    }
  });

  it('keeps /reset-password behind a session and explains why on /login', () => {
    expect(route('/reset-password', true)).toBeNull();
    expect(route('/reset-password', false)).toEqual({ pathname: '/login', search: '?error=reset-expired' });
  });

  it('forwards an email-link token that landed on the wrong page to /auth/confirm', () => {
    const target = route('/', false, 'token_hash=abc&type=email');
    expect(target.pathname).toBe('/auth/confirm');
    expect(new URLSearchParams(target.search).get('token_hash')).toBe('abc');
    expect(new URLSearchParams(target.search).get('type')).toBe('email');
  });

  it('leaves a token already on /auth/confirm alone', () => {
    expect(route('/auth/confirm', false, 'token_hash=abc&type=recovery')).toBeNull();
  });
});

describe('email-link destinations stay inside the app', () => {
  it('accepts same-site paths', () => {
    expect(safeNextPath('/')).toBe('/');
    expect(safeNextPath('/reset-password')).toBe('/reset-password');
  });

  it('rejects anything that could leave the site', () => {
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', '/\t/evil.com', '', null, undefined]) {
      expect(safeNextPath(bad)).toBe('/');
    }
  });

  it('sends a recovery link to /reset-password whatever `next` says', () => {
    expect(destinationAfterEmailLink('recovery', '//evil.com')).toBe('/reset-password');
    expect(destinationAfterEmailLink('recovery', null)).toBe('/reset-password');
  });

  it('sends a confirmation link to the app, or a safe `next`', () => {
    expect(destinationAfterEmailLink('email', null)).toBe('/');
    expect(destinationAfterEmailLink('email', 'https://evil.com')).toBe('/');
  });
});

describe('new passwords', () => {
  const ok = 'a'.repeat(MIN_PASSWORD_LENGTH);

  it('accepts a long-enough matching pair', () => {
    expect(validateNewPassword(ok, ok)).toBe('');
  });

  it('rejects a short one before checking the match', () => {
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1);
    expect(validateNewPassword(short, short)).toMatch(/at least/);
    expect(validateNewPassword('', '')).toMatch(/at least/);
  });

  it('rejects a pair that does not match', () => {
    expect(validateNewPassword(ok, `${ok}x`)).toMatch(/do not match/);
  });
});

describe('the account lookup answer', () => {
  it('passes the three known answers through', () => {
    expect(readAccountStatus({ data: 'none' })).toBe(ACCOUNT_STATUS.NONE);
    expect(readAccountStatus({ data: 'unconfirmed' })).toBe(ACCOUNT_STATUS.UNCONFIRMED);
    expect(readAccountStatus({ data: 'confirmed' })).toBe(ACCOUNT_STATUS.CONFIRMED);
  });

  it('treats a failed or odd answer as unknown, so sign-in still gets tried', () => {
    expect(readAccountStatus({ data: null, error: { message: 'function does not exist' } })).toBe(ACCOUNT_STATUS.UNKNOWN);
    expect(readAccountStatus({ data: 'maybe' })).toBe(ACCOUNT_STATUS.UNKNOWN);
    expect(readAccountStatus(undefined)).toBe(ACCOUNT_STATUS.UNKNOWN);
  });

  it('normalises the email it looks up', () => {
    expect(normaliseEmail('  Me@Example.COM ')).toBe('me@example.com');
    expect(normaliseEmail(undefined)).toBe('');
  });
});

describe('messages people actually see', () => {
  it('explains a wrong password and points at the reset', () => {
    expect(friendlyAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toMatch(/Forgot password/);
  });

  it('explains an unconfirmed email', () => {
    expect(friendlyAuthError({ message: 'Email not confirmed' })).toMatch(/confirm your email/);
  });

  it('explains the email rate limit', () => {
    expect(friendlyAuthError({ code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' })).toMatch(/Too many emails/);
  });

  it('hides the raw SMTP failure behind a plain sentence', () => {
    expect(friendlyAuthError({ message: 'Error sending confirmation email' })).toMatch(/could not send the email/);
  });

  it('says nothing when there is no error', () => {
    expect(friendlyAuthError(null)).toBe('');
  });

  it('maps the /login ?error= codes, and ignores unknown ones', () => {
    expect(loginPageError('link-invalid')).toMatch(/expired/);
    expect(loginPageError('reset-expired')).toMatch(/Forgot password/);
    expect(loginPageError('<script>')).toBe('');
    expect(loginPageError(null)).toBe('');
  });
});
