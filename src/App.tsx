import { useEffect } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { Dashboard } from './modes/Dashboard';
import { Dictionary, DictionaryItem } from './modes/Dictionary';
import { AudioDrill } from './modes/AudioDrill';
import { ConfusablesDrill } from './modes/ConfusablesDrill';
import { DrillsPage } from './modes/DrillsPage';
import { LearnPage } from './modes/LearnPage';
import { ReviewPage } from './modes/ReviewPage';
import { SettingsPage } from './modes/SettingsPage';
import { SpeedDrill } from './modes/SpeedDrill';
import { requestPersistentStorage } from './state/storage';

const TABS = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/learn', label: 'Learn', icon: '📘' },
  { to: '/review', label: 'Review', icon: '🔁' },
  { to: '/drills', label: 'Drills', icon: '🎯' },
  { to: '/lookup', label: 'Lookup', icon: '🔎' },
];

export default function App() {
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <main className="pt-safe mx-auto max-w-md px-4 pb-28">
        <div className="pt-4">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/review" element={<ReviewPage />} />
            <Route path="/drills" element={<DrillsPage />} />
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
      <nav className="pb-safe fixed inset-x-0 bottom-0 border-t border-slate-800 bg-slate-950/95 backdrop-blur">
        <ul className="mx-auto flex max-w-md justify-around">
          {TABS.map((t) => (
            <li key={t.to}>
              <NavLink
                to={t.to}
                end={t.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center px-3 py-2 text-xs ${isActive ? 'text-amber-300' : 'text-slate-400'}`
                }
              >
                <span className="text-xl" aria-hidden>
                  {t.icon}
                </span>
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
