import { Loader2 } from 'lucide-react';
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'soft' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-onaccent font-semibold hover:brightness-110',
  soft: 'bg-elevated text-ink border border-line hover:border-accent',
  ghost: 'text-muted hover:text-ink',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  busy?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = 'soft', busy = false, icon, children, className = '', disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : icon}
      {busy ? 'Los goblins trabajan…' : children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  busy?: boolean;
}

export function IconButton({ label, busy = false, children, className = '', ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={busy}
      className={`grid size-9 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-elevated hover:text-ink disabled:opacity-60 ${className}`}
      {...rest}
    >
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-surface p-5 sm:p-6 ${className}`}>{children}</section>;
}

export const fieldClass =
  'w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none';

export function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
      {children}
    </label>
  );
}

/** Says plainly whether a tool is running on AI or on the built-in rules. */
export function ModeBadge({ ai }: { ai: boolean }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
        ai ? 'border-accent text-accent' : 'border-line text-muted'
      }`}
    >
      {ai ? 'Con IA' : 'Modo básico'}
    </span>
  );
}

/** Tracks a pending async action so its button can show a spinner. */
export function useBusy(): [boolean, (fn: () => Promise<void>) => Promise<void>] {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  return [busy, run];
}

export function GoblinMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M2 12 L13 17 L13 23 Z" fill="currentColor" />
      <path d="M38 12 L27 17 L27 23 Z" fill="currentColor" />
      <ellipse cx="20" cy="21" rx="9.5" ry="10.5" fill="currentColor" />
      <ellipse cx="16.3" cy="19" rx="2.1" ry="2.5" fill="#fde047" />
      <ellipse cx="23.7" cy="19" rx="2.1" ry="2.5" fill="#fde047" />
      <circle cx="16.3" cy="19.3" r="1" fill="#0c100b" />
      <circle cx="23.7" cy="19.3" r="1" fill="#0c100b" />
      <path d="M15 26 Q20 29.5 25 26" stroke="#0c100b" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M17 26.7 L17.8 28.6 L18.6 27 Z M21.4 27 L22.2 28.6 L23 26.7 Z" fill="#fff" />
    </svg>
  );
}
