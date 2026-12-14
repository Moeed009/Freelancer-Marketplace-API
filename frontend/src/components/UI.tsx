import type { ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';

export function Badge({
  children,
  variant = 'neutral',
}: {
  children: ReactNode;
  variant?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const styles = {
    neutral:
      'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] border-[var(--border-hairline)]',
    success:
      'bg-[var(--accent-forest-soft)] text-[var(--accent-forest)] border-emerald-700/20',
    warning:
      'bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)] border-amber-700/20',
    danger:
      'bg-[var(--accent-vermilion-soft)] text-[var(--accent-vermilion)] border-orange-700/25',
    info:
      'bg-teal-900/10 dark:bg-teal-400/10 text-teal-800 dark:text-teal-300 border-teal-700/20',
  };
  return (
    <span
      className={`font-mono-data inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-wide uppercase border ${styles[variant]}`}
    >
      {children}
    </span>
  );
}

export function statusVariant(status: string): 'neutral' | 'success' | 'warning' | 'danger' | 'info' {
  switch (status) {
    case 'PUBLISHED':
    case 'ACCEPTED':
    case 'APPROVED':
    case 'COMPLETED':
    case 'PAID':
    case 'SENT':
    case 'AVAILABLE':
    case 'RESOLVED_FREELANCER':
    case 'RESOLVED_CLIENT':
      return 'success';
    case 'ACTIVE':
    case 'SUBMITTED':
    case 'PROCESSING':
    case 'UNDER_REVIEW':
      return 'info';
    case 'PENDING':
    case 'DRAFT':
    case 'BUSY':
      return 'warning';
    case 'REJECTED':
    case 'CANCELLED':
    case 'CLOSED':
    case 'FAILED':
    case 'WITHDRAWN':
    case 'NOT_AVAILABLE':
    case 'OPEN':
    case 'DECLINED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function Spinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-14 text-[var(--ink-secondary)] text-sm">
      <Loader2 className="w-5 h-5 animate-spin text-[var(--accent-forest)]" />
      <span className="font-mono-data text-xs uppercase tracking-wider">{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="atelier-card border-dashed p-12 text-center reveal">
      <div className="w-10 h-0.5 bg-[var(--accent-vermilion)] mx-auto mb-4 rounded-full" />
      <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">{title}</h3>
      <p className="mt-2 text-sm text-[var(--ink-secondary)] max-w-md mx-auto">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
      <div className="atelier-card w-full max-w-lg max-h-[90vh] flex flex-col reveal">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)]">
          <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">{title}</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  accent = false,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`atelier-card atelier-card-hover p-5 relative overflow-hidden ${
        accent ? 'border-l-4 border-l-[var(--accent-vermilion)]' : ''
      }`}
    >
      <p className="font-mono-data text-[11px] font-medium uppercase tracking-widest text-[var(--ink-muted)]">
        {label}
      </p>
      <p className="font-display mt-2 text-3xl font-semibold text-[var(--ink-primary)]">
        {value}
      </p>
      {sub && <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">{sub}</p>}
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="atelier-card p-6 space-y-3">
          <div className="h-5 w-1/3 bg-[var(--bg-subtle)] rounded-lg" />
          <div className="h-3.5 w-2/3 bg-[var(--bg-subtle)] rounded-lg opacity-75" />
          <div className="h-3.5 w-1/2 bg-[var(--bg-subtle)] rounded-lg opacity-50" />
        </div>
      ))}
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-3">
      <p className="font-mono-data text-xs text-[var(--ink-muted)]">
        PAGE {page} / {totalPages}
      </p>
      <div className="flex gap-2">
        <button
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="btn-ghost px-3.5 py-1.5 text-xs disabled:opacity-40"
        >
          Previous
        </button>
        <button
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="btn-ghost px-3.5 py-1.5 text-xs disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
