# SpendLedger — Daily Finance Cockpit

A personal, daily-use finance dashboard with real accounts: sign in with your email and password, and your categories, transactions, and budgets are stored privately in your own database — accessible from any device. Built with Next.js (App Router) + Tailwind + Recharts + Supabase (Auth + Postgres).

## Features

- **Accounts** — email + password. A new account confirms its email once by link; after that you sign in with your password only. Signing in with an email that has no account takes you to **Create account** with the email filled in. **Forgot password?** emails a reset link that opens a new-password page. The app sends only these two emails, and each send button waits 60 seconds before it can be pressed again.
- **Per-user data** — every category, transaction, and budget is scoped to your account via Postgres Row Level Security; nobody else can read or write your rows, even with the same database.
- **Add spend (front page)** — the app opens straight into the quick daily-entry form, tuned for mobile: amount, category (icon grid), date, payment method, optional note.
- **Overview cockpit** — total spent this month, remaining balance, daily average, projected month-end total, category breakdown donut chart, daily spend bar chart, budget gauges, recent entries, and an auto-generated insight on your top spend category.
- **Ledger (Transactions)** — full searchable, filterable transaction history grouped by day with daily subtotals; inline edit and delete.
- **Budgets** — set one total monthly budget, then split it across categories: add a new category budget line or delete an existing one right from this screen, with a circular gauge + progress bar per category, and an "unallocated" figure.
- **Categories** — create, edit, and delete your own categories with custom color and icon; 11 sensible defaults are seeded automatically for every new account.
- **Dark / light mode** — toggle in the sidebar (desktop) or top bar (mobile); remembers your choice.
- **Settings** — account info + sign out, optional monthly income field, JSON/CSV export, and a way to clear your transactions & budgets without deleting your account.

## 1. Create your Supabase project

1. Go to https://supabase.com, sign in, and click **New project** (the free tier is enough for personal use).
2. Once it's created, open **SQL Editor** in the left sidebar, click **New query**, paste in the entire contents of `supabase/schema.sql` from this repo, and click **Run**.
   This creates all the tables, locks them down with Row Level Security so users can only ever see their own data, and sets up a trigger that automatically gives every new signup a starter set of 11 categories.
3. Go to **Project Settings → API**. You'll need two values from here in a moment: the **Project URL** and the **anon public** key.
4. Go to **Authentication → Providers → Email**: make sure **Email** is enabled and **Confirm email** is on.
5. Go to **Authentication → Emails → Templates** and paste in the two templates from `supabase/email-templates/` — `confirm-signup.html` into **Confirm signup** and `reset-password.html` into **Reset password**. Their links point at the app's `/auth/confirm` page, which is what makes them sign people in.
6. Go to **Authentication → URL Configuration**. Set **Site URL** to your live address, and add both `http://localhost:3000/**` and `https://<your-app>.vercel.app/**` to **Redirect URLs**. A link whose address is not on that list falls back to the Site URL.
7. **Email sending.** Supabase's built-in sender only delivers a few emails an hour, so set up your own under **Authentication → Emails → SMTP Settings**. Without a domain of your own, Gmail works: turn on 2-Step Verification, create an app password at myaccount.google.com/apppasswords, then use host `smtp.gmail.com`, port `465`, your Gmail address as username and sender, and the app password. (Resend's `onboarding@resend.dev` sender only delivers to your own Resend account address, so sign-ups for anyone else fail with "Error sending confirmation email".) Then set a small cap under **Authentication → Rate Limits**.

**Existing project?** Run `supabase/migrations/006_email_account_status.sql` in the SQL Editor; it adds the lookup that tells the sign-in page whether an email has an account.

## 2. Configure environment variables

Copy `.env.local.example` to `.env.local` and fill in the two values from step 1.3:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
```

These are safe to expose to the browser — Supabase's Row Level Security is what actually protects the data, not secrecy of this key.

## 3. Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 — you'll be redirected to `/login`. Choose **New here? Create an account**, confirm your email from the link we send, and you'll land on the Add Spend screen with your 11 starter categories ready to go.

## 4. Deploy to Vercel

**Via GitHub (recommended)**
1. Push this repo to GitHub (see below if you haven't already).
2. Go to https://vercel.com/new and import the repository.
3. Framework preset: Next.js (auto-detected).
4. Under **Environment Variables**, add the same two keys from step 2 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
5. Click **Deploy**.

**Via Vercel CLI**
```bash
npm i -g vercel
vercel
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel --prod
```

One more thing in Supabase once you have your live URL: go to **Authentication → URL Configuration** and add your Vercel domain (e.g. `https://spendledger.vercel.app`) to **Site URL** and **Redirect URLs** (as `https://spendledger.vercel.app/**`), so the confirmation and reset links work in production.

## Project structure

```
app/                    Next.js App Router entry
app/login/page.js        Sign in (email + password)
app/signup/page.js       Create an account (sends the one confirmation email)
app/forgot-password/page.js  Emails a password-reset link
app/reset-password/page.js   New + confirm password, after the reset link
app/auth/confirm/route.js    Verifies both emails' links and signs the user in
app/auth/callback/route.js   Older ?code= links, kept so they still work
components/auth/          The shared sign-in card, fields and buttons
lib/authHelpers.js        Sign-in rules: which pages need a session, safe redirects, password checks
supabase/email-templates/ The two email templates to paste into Supabase
middleware.js             Refreshes the Supabase session + protects routes
components/AppShell.js    Navigation shell (sidebar/bottom nav) + view routing
components/views/         Overview, AddEntry, Transactions, Budgets, Categories, SettingsView
components/ui/            Reusable primitives: Panel, Gauge, Modal, MonthSwitcher, Toast, ThemeToggle
lib/supabase/client.js    Browser Supabase client
lib/supabase/server.js    Server-side Supabase client (Server Components, route handlers)
lib/useFinanceStore.js    Central state — reads/writes Supabase, exposes the same API to every view
lib/ThemeContext.js       Dark/light mode state
supabase/schema.sql       Run this once in the Supabase SQL editor to set up your database
```

## How the data model works

- `categories`, `transactions`, `budgets`, `monthly_totals`, `user_settings` — every table has a `user_id` column and a Row Level Security policy restricting all reads/writes to `auth.uid() = user_id`.
- When someone signs up, Supabase creates their `auth.users` row (that *is* their user ID — no separate ID system needed). A Postgres trigger (`on_auth_user_created` in `supabase/schema.sql`) fires immediately after and inserts their starter categories + a settings row, so every new user lands on a populated app rather than an empty one.
- Deleting a category doesn't delete its transactions — the foreign key is `ON DELETE SET NULL`, so those transactions become "Uncategorized" instead of disappearing.

## Pushing to GitHub

```bash
git init
git add .
git commit -m "SpendLedger with accounts"
git remote add origin https://github.com/yourusername/spendledger.git
git branch -M main
git push -u origin main
```

`.env.local` is already in `.gitignore`, so your Supabase keys won't be committed — set them in Vercel's dashboard instead (step 4 above).
