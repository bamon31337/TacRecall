import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { introducedItemIds } from '../srs/queue';
import { speedDrillUnlocked, weakCards } from '../srs/stats';
import { useAgencyData } from '../state/hooks';
import { Loading, PageHeader } from '../ui/components';
import { BandageIcon, RadioIcon, ScaleIcon, StopwatchIcon } from '../ui/icons';

function DrillCard({ to, icon, title, body, badge }: { to: string; icon: ReactNode; title: string; body: string; badge?: string }) {
  return (
    <Link to={to} className="flex gap-4 rounded-md border border-line bg-surface p-4 hover:border-muted">
      <span className="mt-0.5 text-muted">{icon}</span>
      <span className="flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-[16px] font-semibold text-ink">{title}</span>
          {badge && <span className="font-mono text-xs text-muted">{badge}</span>}
        </span>
        <span className="mt-1 block text-sm text-muted">{body}</span>
      </span>
    </Link>
  );
}

export function DrillsPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  const { deck, cards, cardList, reviews } = data;
  const now = new Date();
  const unlocked = deck.categories.filter((c) => speedDrillUnlocked(deck, c.id, cards, now)).length;
  const introduced = introducedItemIds(cardList);
  const groups = deck.confusableGroups.filter((g) => g.some((id) => introduced.has(id))).length;
  const weak = weakCards(cardList, reviews, now).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="mb-1">
        <PageHeader title="Drills" />
        <p className="text-[15px] text-muted">Focused extra practice. Every drill updates the same review schedule.</p>
      </div>
      <DrillCard
        to="/drills/confusables"
        icon={<ScaleIcon size={24} />}
        title="Look-alikes"
        body="Items that are easy to mix up, side by side, until you can tell them apart."
        badge={`${groups} sets`}
      />
      <DrillCard
        to="/review/session?weak=1"
        icon={<BandageIcon size={24} />}
        title="Weak spots"
        body="Your most-missed and most-forgotten cards, right now."
        badge={`${weak}`}
      />
      <DrillCard
        to="/drills/audio"
        icon={<RadioIcon size={24} />}
        title="Radio ear training"
        body="Hear the call over the radio and answer. Adjustable speed and static."
      />
      <DrillCard
        to="/drills/speed"
        icon={<StopwatchIcon size={24} />}
        title="Speed drill"
        body="60 seconds, three strikes. Unlocks per category once you know it well, so speed builds on accuracy."
        badge={`${unlocked}/${deck.categories.length} open`}
      />
    </div>
  );
}
