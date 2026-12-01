import { SEED, SERIES_ORDER, applyOverride, useOverrides } from '../lib/kata';
import { formatDate, statsByKata, useSessions } from '../lib/stats';
import { go } from '../lib/router';
import { StatusBadges } from '../components/Badges';

export default function Library() {
  const overrides = useOverrides();
  const sessions = useSessions();
  const stats = statsByKata(sessions ?? []);
  const kata = SEED.map((k) => applyOverride(k, overrides.get(k.id)));

  const series = SERIES_ORDER.filter((s) => kata.some((k) => k.series === s));

  return (
    <div className="library">
      <header className="page-header">
        <h1>Kata Coach</h1>
        <p className="muted">Kyokushin kata, count by count.</p>
      </header>
      {series.map((s) => (
        <section key={s} className="series">
          <h2 className="series-title">{s}</h2>
          <ul className="kata-list">
            {kata
              .filter((k) => k.series === s)
              .map((k) => {
                const st = stats.get(k.id);
                return (
                  <li key={k.id}>
                    <button className="kata-card" onClick={() => go(`/kata/${k.id}`)}>
                      <div className="kata-card-main">
                        <div className="kata-name">{k.name}</div>
                        <div className="kata-meta">
                          {k.moves.length > 0 ? `${k.moves.length} counts` : 'No moves yet'}
                          {' · '}
                          {st ? `${st.sessions} session${st.sessions > 1 ? 's' : ''} · ${formatDate(st.lastPracticed)}` : 'Not practiced'}
                        </div>
                        <StatusBadges kata={k} compact />
                      </div>
                      <span className="chev" aria-hidden>
                        ›
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
