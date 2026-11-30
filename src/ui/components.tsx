import type { ComponentProps, ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { AgencyConfig, Deck, Item } from '../data/types';
import { MASTERY_COPY, MASTERY_LEVELS, solidCount, type MasteryCounts, type MasteryLevel } from '../srs/stats';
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

/** Fill color tracks proficiency: red → amber → green. `neutral` is for plain progress, where low isn't bad. */
export function ProgressBar({ value, className = '', neutral = false }: { value: number; className?: string; neutral?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const color = neutral ? 'bg-ink' : pct >= 85 ? 'bg-good' : pct >= 60 ? 'bg-warn' : 'bg-bad';
  return (
    <div className={`h-2.5 w-full overflow-hidden rounded-sm bg-sunken ${className}`}>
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

/** Shared proficiency colors: gray → red → amber → green. */
const MASTERY_MARK: Record<MasteryLevel, string> = {
  new: 'bg-faint',
  learning: 'bg-bad',
  familiar: 'bg-warn',
  strong: 'bg-good',
};

const MASTERY_TEXT: Record<MasteryLevel, string> = {
  new: 'text-faint',
  learning: 'text-bad',
  familiar: 'text-warn',
  strong: 'text-good',
};

const MASTERY_BADGE: Record<MasteryLevel, string> = {
  new: 'border border-line bg-sunken text-muted',
  learning: 'bg-bad-soft text-bad',
  familiar: 'border border-warn/30 bg-sunken text-warn',
  strong: 'bg-good-soft text-good',
};

const MASTERY_BAR: Record<MasteryLevel, string> = {
  new: 'bg-faint',
  learning: 'bg-bad',
  familiar: 'bg-warn',
  strong: 'bg-good',
};

/** Compact status for list rows — color is the proficiency signal. */
export function MasteryDot({ level, showLabel = false }: { level: MasteryLevel; showLabel?: boolean }) {
  const copy = MASTERY_COPY[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${MASTERY_TEXT[level]}`}
      title={`${copy.label}: ${copy.short}`}
    >
      <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${MASTERY_MARK[level]}`} />
      {showLabel ? copy.label : <span className="sr-only">{copy.label}</span>}
    </span>
  );
}

/** Uncolored label with a mastery dot, for filters (the selected state colors the text). */
export function MasteryOption({ level }: { level: MasteryLevel }) {
  return (
    <span className="inline-flex items-center justify-center gap-1">
      <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${MASTERY_MARK[level]}`} />
      {MASTERY_COPY[level].label}
    </span>
  );
}

/** Readable chip for detail views. */
export function MasteryBadge({ level, detail = false }: { level: MasteryLevel; detail?: boolean }) {
  const copy = MASTERY_COPY[level];
  return (
    <span className={`inline-flex flex-col gap-0.5 rounded-[3px] px-2 py-1 ${MASTERY_BADGE[level]}`}>
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
        <span className={`inline-block h-2 w-2 rounded-full ${MASTERY_MARK[level]}`} />
        {copy.label}
      </span>
      {detail && <span className="text-[11px] font-normal normal-case opacity-90">{copy.short}</span>}
    </span>
  );
}

/** Stacked bar of New / Learning / Familiar / Strong counts. */
export function MasteryStrip({
  counts,
  total,
  className = '',
}: {
  counts: MasteryCounts;
  total?: number;
  className?: string;
}) {
  const n = total ?? MASTERY_LEVELS.reduce((s, l) => s + counts[l], 0);
  if (!n) return <div className={`h-2.5 w-full rounded-sm bg-sunken ${className}`} />;
  return (
    <div
      className={`flex h-2.5 w-full overflow-hidden rounded-sm bg-sunken ${className}`}
      role="img"
      aria-label={masterySummary(counts, n)}
    >
      {MASTERY_LEVELS.map((level) => {
        const c = counts[level];
        if (!c) return null;
        return (
          <span
            key={level}
            className={`h-full ${MASTERY_BAR[level]}`}
            style={{ width: `${(c / n) * 100}%` }}
            title={`${MASTERY_COPY[level].label}: ${c}`}
          />
        );
      })}
    </div>
  );
}

export function MasteryLegend({ className = '' }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium ${className}`}>
      {MASTERY_LEVELS.map((level) => (
        <li key={level} className={`inline-flex items-center gap-1.5 ${MASTERY_TEXT[level]}`}>
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${MASTERY_MARK[level]}`} />
          {MASTERY_COPY[level].label}
        </li>
      ))}
    </ul>
  );
}

export function masterySummary(counts: MasteryCounts, total: number): string {
  const solid = solidCount(counts);
  if (!total) return 'No items';
  if (solid === 0 && counts.learning === 0) return `0 of ${total} started`;
  if (solid === total) return `All ${total} remembered both ways`;
  return `${solid} of ${total} remembered both ways`;
}

/** Shared definition of “remembered both ways” (Familiar or Strong). */
export const SOLID_EXPLAINER =
  'Remembered both ways means Familiar or Strong: you got the number and the meaning right after a gap of days, not just in the sitting you first learned it.';

/** `historyBack`: return to wherever the learner came from, falling back to `back` when the page was opened directly. */
export function PageHeader({ title, back, right, historyBack = false }: { title: string; back?: string; right?: ReactNode; historyBack?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const cls = '-ml-2 p-1.5 text-muted hover:text-ink';
  return (
    <header className="mb-2 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        {back &&
          (historyBack && location.key !== 'default' ? (
            <button type="button" onClick={() => navigate(-1)} className={cls} aria-label="Back">
              <ChevronLeftIcon size={22} />
            </button>
          ) : (
            <Link to={back} className={cls} aria-label="Back">
              <ChevronLeftIcon size={22} />
            </Link>
          ))}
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
  compact = false,
  disabled = false,
}: {
  value: T;
  options: { value: T; label: ReactNode; sub?: string }[];
  onChange: (v: T) => void;
  cols?: number;
  /** Tighter padding and smaller text, for five or more options at phone width. */
  compact?: boolean;
  disabled?: boolean;
}) {
  return (
    <div
      className={`grid gap-px overflow-hidden rounded-md border border-line bg-line ${disabled ? 'opacity-40' : ''}`}
      aria-disabled={disabled || undefined}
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
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`${compact ? 'px-0.5 py-2.5 text-xs' : 'px-2 py-2.5 text-sm'} ${on ? 'bg-ink font-semibold text-paper' : 'bg-surface text-ink hover:bg-sunken'}`}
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

/** Scrolls a control up until it sits fully inside the scrolling column, above the tab bar. */
export function reveal(el: HTMLElement | null) {
  const scroller = el?.closest('main');
  if (!el || !(scroller instanceof HTMLElement)) return;
  const overflow = el.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom + 16;
  if (overflow > 0) scroller.scrollTop += overflow;
}

/** "3:40 PM" today, otherwise the date. */
export function formatWhen(d: Date, now = new Date()): string {
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return formatDate(d);
}
