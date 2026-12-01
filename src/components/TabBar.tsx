import { go } from '../lib/router';

const TABS = [
  { id: 'library', label: 'Kata', path: '/', icon: '◉' },
  { id: 'stats', label: 'Progress', path: '/stats', icon: '▦' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: '⚙' }
] as const;

export default function TabBar({ active }: { active: string }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`tab ${active === t.id ? 'active' : ''}`}
          aria-current={active === t.id ? 'page' : undefined}
          onClick={() => go(t.path)}
        >
          <span className="tab-icon" aria-hidden>
            {t.icon}
          </span>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
