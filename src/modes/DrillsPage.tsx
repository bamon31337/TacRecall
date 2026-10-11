import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { introducedItemIds } from '../srs/queue';
import { useAgencyData } from '../state/hooks';
import { lookalikeGroups } from './ConfusablesDrill';
import { Loading, PageHeader, Section } from '../ui/components';
import { FamilyIcon, RadioIcon, ScaleIcon, StopwatchIcon } from '../ui/icons';

function DrillCard({
  to,
  icon,
  title,
  body,
  badge,
  disabled = false,
}: {
  to: string;
  icon: ReactNode;
  title: string;
  body: string;
  badge?: string;
  disabled?: boolean;
}) {
  const inner = (
    <>
      <span className="mt-0.5 text-muted">{icon}</span>
      <span className="flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-[16px] font-semibold text-ink">{title}</span>
          {badge && <span className="font-mono text-xs text-muted">{badge}</span>}
        </span>
        <span className="mt-1 block text-sm text-muted">{body}</span>
      </span>
    </>
  );
  if (disabled) return <div className="flex gap-4 rounded-md border border-dashed border-line p-4 opacity-70">{inner}</div>;
  return (
    <Link to={to} className="flex gap-4 rounded-md border border-line bg-surface p-4 hover:border-muted">
      {inner}
    </Link>
  );
}

export function DrillsPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  const { deck, cardList } = data;
  const introduced = introducedItemIds(cardList);
  const families = [...deck.families.values()].filter((f) => f.itemIds.length >= 2);
  const familiesReady = families.filter((f) => f.itemIds.some((id) => introduced.has(id))).length;
  const groups = lookalikeGroups(deck);
  const groupsReady = groups.filter((g) => g.some((id) => introduced.has(id))).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Drills" />
        <p className="text-[15px] text-muted">
          Practice Review doesn&apos;t already cover: telling similar items apart, then answering through radio noise or on a clock. Typing,
          weak spots, and exam misses stay on Review. Answers here still count toward the same schedule.
        </p>
      </div>

      <Section title="Tell them apart">
        <div className="flex flex-col gap-2">
          <DrillCard
            to="/drills/families"
            icon={<FamilyIcon size={24} />}
            title="Letter families"
            body="28 vs 28A–D, 7 vs 7A, and the other letter variants. Every family is listed. The quiz only uses ones you've started."
            badge={families.length ? `${familiesReady} of ${families.length}` : undefined}
          />
          <DrillCard
            to="/drills/confusables"
            icon={<ScaleIcon size={24} />}
            title="Look-alikes"
            body="Mix-ups that aren't just a letter family (7 / 7A / 11 / 11A, 53 / 76 Mental). Every set is listed. The quiz only asks items you've started."
            badge={groups.length ? `${groupsReady} of ${groups.length}` : undefined}
          />
        </div>
      </Section>

      <Section title="Under pressure">
        <div className="flex flex-col gap-2">
          <DrillCard
            to="/drills/audio"
            icon={<RadioIcon size={24} />}
            title="Radio ear training"
            body="Hear the call and answer. Clear is this phone's voice. Radio is a dispatcher through a handheld speaker. Female or male is in Settings."
          />
          <DrillCard
            to="/drills/speed"
            icon={<StopwatchIcon size={24} />}
            title="Speed drill"
            body="60 seconds, three strikes, multiple choice. Always open. If the set isn't solid yet, the page warns you — a miss still counts as a review."
          />
        </div>
      </Section>
    </div>
  );
}
