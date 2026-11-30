import { playSound, speechSupported } from '../audio/speech';
import type { Settings } from '../state/settings';
import { SpeakerIcon } from './icons';

/** Speaks `text` with the Clear / Radio choice, speaker, and speed from Settings. */
export function HearButton({
  text,
  settings,
  className = 'inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink',
  iconSize = 16,
  showLabel = true,
}: {
  text: string;
  settings: Pick<Settings, 'sound' | 'speechRate' | 'speaker'>;
  className?: string;
  iconSize?: number;
  showLabel?: boolean;
}) {
  if (!speechSupported()) return null;
  return (
    <button
      type="button"
      data-no-swipe
      aria-label="Hear it"
      className={className}
      onClick={(e) => {
        e.stopPropagation();
        void playSound(text, { sound: settings.sound, rate: settings.speechRate, speaker: settings.speaker });
      }}
    >
      <SpeakerIcon size={iconSize} />
      {showLabel ? 'Hear it' : null}
    </button>
  );
}
