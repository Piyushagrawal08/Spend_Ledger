import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { authRedirectFor } from '@/lib/authHelpers';

export async function middleware(request) {
  // /demo renders fabricated data with no session of its own. Returning before
  // the Supabase client is even built keeps it working with no credentials
  // configured, and means the demo can never read a real user's cookies.
  if (request.nextUrl.pathname.startsWith('/demo')) {
    return NextResponse.next({ request: { headers: request.headers } });
  }

  let response = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: request.headers } });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Which pages need a session, which are for signed-out visitors only, and
  // where a stray email-link token goes — all decided in lib/authHelpers.js
  // so the rules are unit-tested rather than only exercised by hand.
  const target = authRedirectFor({
    pathname: request.nextUrl.pathname,
    searchParams: request.nextUrl.searchParams,
    signedIn: Boolean(user),
  });

  if (target) {
    const url = request.nextUrl.clone();
    url.pathname = target.pathname;
    url.search = target.search;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
