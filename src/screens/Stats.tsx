import { SEED } from '../lib/kata';
import { formatDate, formatDuration, lastNDays, statsByKata, streak, useSessions } from '../lib/stats';
import { go } from '../lib/router';

export default function Stats() {
  const sessions = useSessions();
  if (!sessions) return null;

  const days = lastNDays(sessions, 30);
  const maxReps = Math.max(1, ...days.map((d) => d.sessions));
  const byKata = statsByKata(sessions);
  const totalReps = sessions.reduce((a, s) => a + s.reps, 0);
  const totalTime = sessions.reduce((a, s) => a + s.durationSec, 0);
  const activeDays = days.filter((d) => d.sessions > 0).length;
  const practiced = SEED.filter((k) => byKata.has(k.id)).sort(
    (a, b) => (byKata.get(b.id)!.lastPracticed ?? 0) - (byKata.get(a.id)!.lastPracticed ?? 0)
  );

  return (
    <div className="stats">
      <header className="page-header">
        <h1>Progress</h1>
      </header>

      <div className="stat-row">
        <div className="stat">
          <div className="stat-num">{streak(sessions)}</div>
          <div className="stat-label">day streak</div>
        </div>
        <div className="stat">
          <div className="stat-num">{sessions.length}</div>
          <div className="stat-label">sessions</div>
        </div>
        <div className="stat">
          <div className="stat-num">{totalReps}</div>
          <div className="stat-label">reps</div>
        </div>
        <div className="stat">
          <div className="stat-num small-num">{formatDuration(totalTime)}</div>
          <div className="stat-label">total time</div>
        </div>
      </div>

      <section>
        <h2>Last 30 days</h2>
        <p className="small muted">
          {activeDays} of 30 days practiced. Darker squares mean more sessions.
        </p>
        <div className="heat" role="img" aria-label={`Practice on ${activeDays} of the last 30 days`}>
          {days.map((d) => {
            const level = d.sessions === 0 ? 0 : Math.min(4, Math.ceil((d.sessions / maxReps) * 4));
            return (
              <div
                key={d.key}
                className={`heat-cell l${level}`}
                title={`${d.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: ${d.sessions} session${d.sessions === 1 ? '' : 's'}, ${d.reps} rep${d.reps === 1 ? '' : 's'}`}
              >
                <span>{d.date.getDate()}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2>By kata</h2>
        {practiced.length === 0 ? (
          <p className="muted">No sessions yet. Practice a kata and it will show up here.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Kata</th>
                <th>Last</th>
                <th className="num">Sessions</th>
                <th className="num">Reps</th>
              </tr>
            </thead>
            <tbody>
              {practiced.map((k) => {
                const s = byKata.get(k.id)!;
                return (
                  <tr key={k.id} onClick={() => go(`/kata/${k.id}`)}>
                    <td>{k.name}</td>
                    <td>{formatDate(s.lastPracticed)}</td>
                    <td className="num">{s.sessions}</td>
                    <td className="num">{s.reps}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
