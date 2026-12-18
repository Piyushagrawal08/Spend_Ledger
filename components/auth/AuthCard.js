'use client';

import Link from 'next/link';
import { Gauge as GaugeIcon, ArrowRight, Loader2 } from 'lucide-react';
import { classNames } from '@/lib/utils';

/**
 * The frame every sign-in page shares: logo, title, and the card.
 *
 * @param {object} props
 * @param {string} props.title - The card heading, e.g. "Sign in".
 * @param {string} [props.subtitle] - One line under the heading.
 * @param {import('react').ReactNode} props.children - The card body.
 * @param {import('react').ReactNode} [props.footer] - Links under the card.
 * @returns {import('react').JSX.Element}
 */
export function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm animate-rise">
        <div className="flex flex-col items-center mb-8">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-signal-amber to-signal-amberDim flex items-center justify-center mb-3">
            <GaugeIcon size={20} className="text-ink-950" strokeWidth={2.5} />
          </div>
          <h1 className="font-display text-xl font-semibold text-paper-100">SpendLedger</h1>
          <p className="text-xs text-paper-500 font-mono mt-1">your daily spend cockpit</p>
        </div>

        <div className="rounded-2xl border border-ink-border bg-ink-800/70 shadow-panel p-5">
          <h2 className="font-display text-base font-semibold text-paper-100">{title}</h2>
          {subtitle && <p className="text-[11px] text-paper-500 mt-1 leading-relaxed">{subtitle}</p>}
          <div className="mt-4">{children}</div>
        </div>

        {footer && <div className="mt-4 space-y-2 text-center">{footer}</div>}

        <p className="text-[10px] text-paper-500 text-center mt-6 font-mono">
          your data is private to your account, secured by Supabase auth
        </p>
      </div>
    </div>
  );
}

/**
 * A labelled-by-icon text input in the sign-in style.
 *
 * @param {object} props - Any <input> prop, plus:
 * @param {import('react').ComponentType<{size:number,className:string}>} props.icon - Leading icon.
 * @param {(value: string) => void} props.onChange - Receives the new value, not the event.
 * @returns {import('react').JSX.Element}
 */
export function AuthField({ icon: Icon, onChange, ...props }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-ink-border bg-ink-850 px-3 py-2.5 focus-within:border-signal-amber/60 transition-colors">
      <Icon size={14} className="text-paper-500 shrink-0" />
      <input
        {...props}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent outline-none text-sm text-paper-100 placeholder:text-paper-500"
      />
    </div>
  );
}

/**
 * The amber full-width button. Submits its form unless given another `type`.
 *
 * @param {object} props
 * @param {boolean} [props.loading] - Shows a spinner and disables the button.
 * @param {boolean} [props.disabled] - Disables the button.
 * @param {string} props.label - The button text.
 * @param {'submit' | 'button'} [props.type='submit'] - The button type.
 * @param {() => void} [props.onClick] - Click handler for a non-submit button.
 * @returns {import('react').JSX.Element}
 */
export function AuthButton({ loading, disabled, label, type = 'submit', onClick }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={loading || disabled}
      className="w-full flex items-center justify-center gap-2 rounded-xl bg-signal-amber hover:bg-amber-400 disabled:opacity-60 disabled:hover:bg-signal-amber text-ink-950 font-display font-semibold text-sm py-3 transition-colors"
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
      {label}
    </button>
  );
}

/**
 * A one-line message under a form: red for a problem, green for news.
 *
 * @param {object} props
 * @param {'error' | 'info'} props.tone - Which colour.
 * @param {import('react').ReactNode} props.children - The message.
 * @returns {import('react').JSX.Element | null}
 */
export function AuthNotice({ tone, children }) {
  if (!children) return null;
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={classNames(
        'text-[11px] mt-3 text-center leading-relaxed',
        tone === 'error' ? 'text-signal-red' : 'text-signal-green',
      )}
    >
      {children}
    </p>
  );
}

/**
 * A small grey link under the card, e.g. "Forgot password?".
 *
 * @param {object} props
 * @param {string} props.href - Where it goes.
 * @param {import('react').ReactNode} props.children - The link text.
 * @returns {import('react').JSX.Element}
 */
export function AuthLink({ href, children }) {
  return (
    <Link href={href} className="block text-[11px] text-paper-500 hover:text-paper-100">
      {children}
    </Link>
  );
}

/**
 * A text-style button for secondary actions such as "Resend the link".
 *
 * @param {object} props
 * @param {() => void} props.onClick - Click handler.
 * @param {boolean} [props.disabled] - Disables the button.
 * @param {import('react').ReactNode} props.children - The button text.
 * @returns {import('react').JSX.Element}
 */
export function AuthTextButton({ onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full text-[11px] text-signal-amber hover:text-amber-300 disabled:text-paper-500 text-center mt-2"
    >
      {children}
    </button>
  );
}

/**
 * Leaves the sign-in pages for the app with a full page load, not a client
 * transition. Deliberate: the middleware and the finance store must both start
 * from the new session cookie, and a soft navigation would carry the signed-out
 * state across.
 */
export function enterApp() {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = '/';
}
