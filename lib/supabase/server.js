import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * A Supabase client for Route Handlers and Server Components, reading and
 * writing the session through Next's cookie store.
 *
 * Async because `cookies()` is async from Next 15 on and synchronous access
 * was removed in Next 16 — calling it without `await` hands back a Promise,
 * and every cookie read silently fails.
 *
 * @returns {Promise<import('@supabase/supabase-js').SupabaseClient>}
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component without a writable cookie store — safe to ignore
            // because the middleware refreshes the session on every request.
          }
        },
      },
    }
  );
}
