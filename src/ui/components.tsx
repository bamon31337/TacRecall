import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { AgencyConfig, Deck, Item } from '../data/types';
import type { MasteryLevel } from '../srs/stats';
import { ChevronLeftIcon } from './icons';

type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-ink text-paper hover:opacity-90 disabled:opacity-35',
  accent: 'bg-accent text-on-accent hover:opacity-90 disabled:opacity-35',
  secondary: 'border border-line bg-surface text-ink hover:border-muted disabled:opacity-45',
  ghost: 'text-muted hover:text-ink disabled:opacity-45',
  danger: 'bg-bad text-surface hover:opacity-90 disabled:opacity-45',
};

const BASE = 'rounded-md px-4 py-3 text-[15px] font-semibold transition active:translate-y-px';

export function Button({ variant = 'primary', className = '', ...props }: ComponentProps<'button'> & { variant?: Variant }) {
  return <button type="button" className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />;
}

export function LinkButton({
  to,
  variant = 'primary',
  className = '',
  children,
}: {
  to: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={`block text-center ${BASE} ${VARIANTS[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-md border border-line bg-surface p-4 ${className}`}>{children}</section>;
}

/** A labelled block: small caps title over a hairline, then content. */
export function Section({ title, right, children, className = '' }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-2 flex items-baseline justify-between gap-2 border-b border-line pb-1.5">
        <h2 className="label">{title}</h2>
        {right && <span className="text-xs text-muted">{right}</span>}
      </div>
      {children}
    </section>
  );
}

export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const color = pct >= 85 ? 'bg-good' : pct >= 60 ? 'bg-warn' : 'bg-bad';
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-[1px] bg-sunken ${className}`}>
      <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function KindBadge({ item, agency }: { item: Item; agency: AgencyConfig }) {
  return (
    <span className="rounded-[3px] border border-line px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
      {agency.kindLabels[item.kind].singular}
    </span>
  );
}

export function ItemNumber({
  item,
  agency,
  size = 'md',
  showKind = true,
}: {
  item: Item;
  agency: AgencyConfig;
  size?: 'md' | 'xl';
  showKind?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      {showKind && <KindBadge item={item} agency={agency} />}
      <span className={`font-mono font-semibold tracking-tight text-ink ${size === 'xl' ? 'text-6xl' : 'text-lg'}`}>{item.number}</span>
    </span>
  );
}

export function CategoryTag({ item, deck }: { item: Item; deck: Deck }) {
  return <span className="text-sm text-muted">{deck.categoriesById.get(item.categoryId)!.name}</span>;
}

/** The item's picture, if pictures are on and one exists. */
export function ItemImage({ item, agency, show, className = 'w-full' }: { item: Item; agency: AgencyConfig; show: boolean; className?: string }) {
  const src = show ? agency.imageFor(item) : undefined;
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      className={`aspect-[4/3] rounded-[3px] border border-line bg-sunken object-cover ${className}`}
    />
  );
}

const MASTERY_STYLE: Record<MasteryLevel, { label: string; cls: string }> = {
  new: { label: 'New', cls: 'border border-faint' },
  learning: { label: 'Learning', cls: 'bg-bad' },
  familiar: { label: 'Familiar', cls: 'bg-warn' },
  strong: { label: 'Strong', cls: 'bg-good' },
};

export function MasteryDot({ level, showLabel = false }: { level: MasteryLevel; showLabel?: boolean }) {
  const s = MASTERY_STYLE[level];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className={`inline-block h-2 w-2 rounded-full ${s.cls}`} title={s.label} />
      {showLabel && s.label}
    </span>
  );
}

export function PageHeader({ title, back, right }: { title: string; back?: string; right?: ReactNode }) {
  return (
    <header className="mb-2 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        {back && (
          <Link to={back} className="-ml-2 p-1.5 text-muted hover:text-ink" aria-label="Back">
            <ChevronLeftIcon size={22} />
          </Link>
        )}
        <h1 className="text-[22px] font-bold tracking-tight text-ink">{title}</h1>
      </div>
      {right}
    </header>
  );
}

/** A row of mutually exclusive options. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  cols,
}: {
  value: T;
  options: { value: T; label: string; sub?: string }[];
  onChange: (v: T) => void;
  cols?: number;
}) {
  return (
    <div
      className="grid gap-px overflow-hidden rounded-md border border-line bg-line"
      style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}
      role="radiogroup"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`px-2 py-2.5 text-sm ${on ? 'bg-ink font-semibold text-paper' : 'bg-surface text-ink hover:bg-sunken'}`}
          >
            <span className="block">{o.label}</span>
            {o.sub && <span className={`block text-[11px] ${on ? 'opacity-75' : 'text-muted'}`}>{o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span>
        <span className="block text-[15px] text-ink">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative h-6 w-10 shrink-0 rounded-full border border-line bg-sunken transition peer-checked:border-ink peer-checked:bg-ink after:absolute after:top-0.5 after:left-0.5 after:h-[18px] after:w-[18px] after:rounded-full after:bg-surface after:transition peer-checked:after:translate-x-4"
      />
    </label>
  );
}

export const inputCls =
  'w-full rounded-md border border-line bg-surface px-3 py-3 text-ink placeholder:text-faint focus:border-ink focus:outline-none disabled:opacity-70';

export function Loading() {
  return <div className="flex min-h-[40vh] items-center justify-center p-8 text-muted">Loading…</div>;
}

export function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "3:40 PM" today, otherwise the date. */
export function formatWhen(d: Date, now = new Date()): string {
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return formatDate(d);
}
