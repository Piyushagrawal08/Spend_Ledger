-- Migration 006 — "does this email have an account?" for the sign-in pages
--
-- Supabase Auth deliberately answers a wrong password and an unknown email
-- with the same error. The sign-in page wants to tell them apart, so an
-- unknown email can be sent straight to "Create account" and an unconfirmed
-- one can be told to open its confirmation link — without spending an email
-- to find out.
--
-- The trade-off, accepted on purpose: anyone can call this and learn whether
-- an address has a SpendLedger account. It reveals that and nothing else —
-- no id, no name, no ledger data — and the answer is one of three words.
--
-- Additive only: one new function and its grants. No table is created or
-- altered, no row is read except by this function, nothing is rewritten, and
-- re-running this file changes nothing.
--
--   Dashboard -> SQL Editor -> New query -> paste -> Run

create or replace function public.email_account_status(p_email text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1 from auth.users u
      where lower(u.email) = lower(trim(p_email))
        and u.deleted_at is null
        and u.email_confirmed_at is not null
    ) then 'confirmed'
    when exists (
      select 1 from auth.users u
      where lower(u.email) = lower(trim(p_email))
        and u.deleted_at is null
    ) then 'unconfirmed'
    else 'none'
  end;
$$;

comment on function public.email_account_status(text) is
  'none | unconfirmed | confirmed — whether an email has a SpendLedger account. Used by /login, /signup and /forgot-password.';

-- Callable from the sign-in pages (signed out = anon) and nowhere wider.
revoke all on function public.email_account_status(text) from public;
grant execute on function public.email_account_status(text) to anon, authenticated;

-- ── Verify ─────────────────────────────────────────────────────────────
--   select public.email_account_status('nobody@example.com');   -- 'none'
--   select public.email_account_status('<your sign-in email>'); -- 'confirmed'
