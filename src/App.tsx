import { useEffect, useRef, type ComponentType } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSettings } from './state/hooks';
import { AudioDrill } from './modes/AudioDrill';
import { ConfusablesDrill } from './modes/ConfusablesDrill';
import { Dashboard } from './modes/Dashboard';
import { Dictionary, DictionaryItem } from './modes/Dictionary';
import { DrillsPage } from './modes/DrillsPage';
import { ExamPage } from './modes/ExamPage';
import { FamiliesDrill } from './modes/FamiliesDrill';
import { FlashcardsPage } from './modes/Flashcards';
import { LearnNewPage, LearnPage } from './modes/LearnPage';
import { ReviewPage, ReviewSessionPage } from './modes/ReviewPage';
import { SettingsPage } from './modes/SettingsPage';
import { SpeedDrill } from './modes/SpeedDrill';
import { TestBuilderPage, TestRunPage } from './modes/TestPage';
import { requestPersistentStorage } from './state/storage';
import { BookIcon, HomeIcon, RepeatIcon, SearchIcon, TargetIcon } from './ui/icons';

const TABS: { to: string; label: string; Icon: ComponentType<{ size?: number; className?: string }> }[] = [
  { to: '/', label: 'Home', Icon: HomeIcon },
  { to: '/learn', label: 'Learn', Icon: BookIcon },
  { to: '/review', label: 'Review', Icon: RepeatIcon },
  { to: '/drills', label: 'Drills', Icon: TargetIcon },
  { to: '/lookup', label: 'Lookup', Icon: SearchIcon },
];

function ThemeSync() {
  const settings = useSettings();
  useEffect(() => {
    document.documentElement.dataset.theme = settings?.theme ?? 'system';
  }, [settings?.theme]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    void requestPersistentStorage();
  }, []);
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <ThemeSync />
      {/* Centered phone column: scrollable main + always-visible tab bar. */}
      <div className="mx-auto grid h-dvh w-full max-w-md grid-rows-[1fr_auto] bg-paper">
        <main ref={mainRef} className="pt-safe overflow-y-auto overscroll-y-contain px-4">
          <div className="pb-6 pt-5">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/learn" element={<LearnPage />} />
              <Route path="/learn/new" element={<LearnNewPage />} />
              <Route path="/learn/cards" element={<FlashcardsPage />} />
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/review/session" element={<ReviewSessionPage />} />
              <Route path="/review/weak" element={<ReviewSessionPage kind="weak" />} />
              <Route path="/review/misses" element={<ReviewSessionPage kind="misses" />} />
              <Route path="/test" element={<TestRunPage />} />
              <Route path="/test/new" element={<TestBuilderPage />} />
              <Route path="/exam" element={<ExamPage />} />
              <Route path="/drills" element={<DrillsPage />} />
              <Route path="/drills/weak" element={<Navigate to="/review/weak" replace />} />
              <Route path="/drills/misses" element={<Navigate to="/review/misses" replace />} />
              <Route path="/drills/typed" element={<Navigate to="/review" replace />} />
              <Route path="/drills/families" element={<FamiliesDrill />} />
              <Route path="/drills/confusables" element={<ConfusablesDrill />} />
              <Route path="/drills/speed" element={<SpeedDrill />} />
              <Route path="/drills/audio" element={<AudioDrill />} />
              <Route path="/lookup" element={<Dictionary />} />
              <Route path="/lookup/:itemId" element={<DictionaryItem />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>

        <nav className="pb-safe border-t border-line bg-surface" aria-label="Main">
          <ul className="flex">
            {TABS.map(({ to, label, Icon }) => (
              <li key={to} className="min-w-0 flex-1">
                <NavLink
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold ${
                      isActive
                        ? 'text-accent after:absolute after:inset-x-4 after:top-0 after:h-0.5 after:bg-accent'
                        : 'text-muted'
                    }`
                  }
                >
                  <Icon size={22} />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
