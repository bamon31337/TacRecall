import { Link } from 'react-router-dom';
import { introducedItemIds } from '../srs/queue';
import { speedDrillUnlocked, weakCards } from '../srs/stats';
import { useAgencyData } from '../state/hooks';
import { Loading, PageHeader } from '../ui/components';

function DrillCard({ to, icon, title, body, badge }: { to: string; icon: string; title: string; body: string; badge?: string }) {
  return (
    <Link to={to} className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 hover:border-slate-600">
      <span className="text-3xl" aria-hidden>
        {icon}
      </span>
      <span className="flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="font-semibold text-white">{title}</span>
          {badge && <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">{badge}</span>}
        </span>
        <span className="mt-1 block text-sm text-slate-400">{body}</span>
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
      <PageHeader title="Drills" />
      <p className="text-sm text-slate-400">Extra practice. Every drill updates the same memory schedule as your reviews.</p>
      <DrillCard
        to="/drills/confusables"
        icon="⚖️"
        title="Look-alikes"
        body="Practice items that are easy to mix up, side by side, until you can tell them apart."
        badge={`${groups} sets`}
      />
      <DrillCard
        to="/review?weak=1"
        icon="🩹"
        title="Weak spots"
        body="Your most-missed and most-forgotten cards, right now."
        badge={`${weak}`}
      />
      <DrillCard
        to="/drills/audio"
        icon="📻"
        title="Radio ear training"
        body="Hear the call over the radio and answer. Adjustable speed and static."
      />
      <DrillCard
        to="/drills/speed"
        icon="⏱️"
        title="Speed drill"
        body="60 seconds, three strikes. Unlocks per category once you know it well, so speed builds on accuracy."
        badge={`${unlocked}/${deck.categories.length} unlocked`}
      />
    </div>
  );
}
