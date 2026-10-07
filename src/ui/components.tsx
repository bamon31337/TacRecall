import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { AgencyConfig, Deck, Item } from '../data/types';
import type { MasteryLevel } from '../srs/stats';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400',
  secondary: 'bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700 disabled:opacity-50',
  ghost: 'text-slate-300 hover:bg-slate-800 disabled:opacity-50',
  danger: 'bg-red-600 text-white hover:bg-red-500 disabled:opacity-50',
};

export function Button({ variant = 'primary', className = '', ...props }: ComponentProps<'button'> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`rounded-xl px-4 py-3 font-semibold transition active:scale-[0.98] ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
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
    <Link
      to={to}
      className={`block rounded-xl px-4 py-3 text-center font-semibold transition active:scale-[0.98] ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-800 bg-slate-900/80 p-4 ${className}`}>{children}</section>;
}

export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const color = pct >= 85 ? 'bg-emerald-400' : pct >= 60 ? 'bg-amber-400' : 'bg-rose-400';
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-800 ${className}`}>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function KindBadge({ item, agency }: { item: Item; agency: AgencyConfig }) {
  const cls = item.kind === 'signal' ? 'bg-sky-900 text-sky-200' : 'bg-violet-900 text-violet-200';
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${cls}`}>
      {agency.kindLabels[item.kind].singular}
    </span>
  );
}

export function ItemNumber({ item, agency, size = 'md' }: { item: Item; agency: AgencyConfig; size?: 'md' | 'xl' }) {
  return (
    <span className="inline-flex items-center gap-2">
      <KindBadge item={item} agency={agency} />
      <span className={`font-mono font-bold text-white ${size === 'xl' ? 'text-5xl' : 'text-lg'}`}>{item.number}</span>
    </span>
  );
}

export function CategoryTag({ item, deck }: { item: Item; deck: Deck }) {
  const cat = deck.categoriesById.get(item.categoryId)!;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-slate-400">
      <span aria-hidden>{cat.icon}</span>
      {cat.name}
    </span>
  );
}

const MASTERY_STYLE: Record<MasteryLevel, { label: string; cls: string }> = {
  new: { label: 'New', cls: 'bg-slate-600' },
  learning: { label: 'Learning', cls: 'bg-rose-400' },
  familiar: { label: 'Familiar', cls: 'bg-amber-400' },
  strong: { label: 'Strong', cls: 'bg-emerald-400' },
};

export function MasteryDot({ level, showLabel = false }: { level: MasteryLevel; showLabel?: boolean }) {
  const s = MASTERY_STYLE[level];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
      <span className={`inline-block h-2.5 w-2.5 rounded-full ${s.cls}`} title={s.label} />
      {showLabel && s.label}
    </span>
  );
}

export function PageHeader({ title, back, right }: { title: string; back?: string; right?: ReactNode }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {back && (
          <Link to={back} className="-ml-2 rounded-lg px-2 py-1 text-2xl text-slate-400 hover:text-white" aria-label="Back">
            ‹
          </Link>
        )}
        <h1 className="text-2xl font-bold text-white">{title}</h1>
      </div>
      {right}
    </header>
  );
}

export function Loading() {
  return <div className="p-8 text-center text-slate-500">Loading…</div>;
}

export function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
