import { describeEnglish, isEdited, useKata } from '../lib/kata';
import { formatDate, formatDuration, statsByKata, useSessions } from '../lib/stats';
import { go } from '../lib/router';
import { StatusBadges } from '../components/Badges';
import VideoCard from '../components/VideoCard';

export default function KataDetail({ kataId }: { kataId: string }) {
  const { kata, override } = useKata(kataId);
  const sessions = useSessions();
  if (!kata) return <p>Kata not found.</p>;
  const st = statsByKata((sessions ?? []).filter((s) => s.kataId === kataId)).get(kataId);
  const sourceName = (id: string) => kata.sources.find((s) => s.id === id)?.title ?? id;

  return (
    <div className="detail">
      <button className="link-back" onClick={() => go('/')}>
        ‹ Kata
      </button>
      <header className="page-header">
        <div className="eyebrow">{kata.series}</div>
        <h1>{kata.name}</h1>
        {kata.englishMeaning && <p className="muted">“{kata.englishMeaning}”</p>}
        <StatusBadges kata={kata} />
        <p className="small muted">Version: {kata.organizationVariant}</p>
      </header>

      <div className="row">
        <button className="btn big primary grow" onClick={() => go(`/practice/${kata.id}`)} disabled={kata.moves.length === 0}>
          Practice
        </button>
        <button className="btn big" onClick={() => go(`/edit/${kata.id}`)}>
          Edit moves
        </button>
      </div>

      <div className="stat-row">
        <div className="stat">
          <div className="stat-num">{st?.sessions ?? 0}</div>
          <div className="stat-label">sessions</div>
        </div>
        <div className="stat">
          <div className="stat-num">{st?.reps ?? 0}</div>
          <div className="stat-label">reps</div>
        </div>
        <div className="stat">
          <div className="stat-num small-num">{formatDate(st?.lastPracticed)}</div>
          <div className="stat-label">last practiced</div>
        </div>
        <div className="stat">
          <div className="stat-num small-num">{formatDuration(st?.seconds ?? 0)}</div>
          <div className="stat-label">total time</div>
        </div>
      </div>

      <section>
        <h2>Moves</h2>
        {kata.moves.length === 0 ? (
          <p className="muted">
            Needs source: no reliable count-by-count sequence has been compiled for this kata yet. Nothing has been
            guessed. You can add moves from your own notes in the editor.
          </p>
        ) : (
          <>
            {kata.readyPosition && (
              <p className="small">
                <strong>Ready:</strong> {kata.readyPosition}
              </p>
            )}
            <ol className="move-list">
              {kata.moves.map((m) => (
                <li key={m.count} className={m.kiai ? 'kiai' : ''}>
                  <span className="ml-count">{m.count}</span>
                  <div className="ml-body">
                    <div>
                      {describeEnglish(m)}
                      {m.kiai && <span className="kiai-pill">Kiai</span>}
                      {isEdited(override, m.count) && <span className="edited-pill">Edited</span>}
                    </div>
                    <div className="muted small">
                      {[m.stance.jp, m.technique.jp].filter(Boolean).join(', ')} · facing {m.facing}
                    </div>
                    {m.note && <div className="small note">{m.note}</div>}
                  </div>
                </li>
              ))}
            </ol>
            {kata.closing && (
              <p className="small">
                <strong>Closing:</strong> {kata.closing}
              </p>
            )}
          </>
        )}
      </section>

      {kata.variants.length > 0 && (
        <section>
          <h2>Where sources differ</h2>
          <ul className="variant-list">
            {kata.variants.map((v, i) => (
              <li key={i}>
                <div className="small muted">
                  {v.counts.length ? `Count${v.counts.length > 1 ? 's' : ''} ${v.counts.join(', ')}` : 'General'} ·{' '}
                  {v.organization}
                </div>
                <div>{v.description}</div>
                <div className="small muted">Source: {v.sourceIds.map(sourceName).join('; ')}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Videos</h2>
        {kata.videos.length === 0 ? (
          <p className="muted">No reference video yet.</p>
        ) : (
          <div className="video-grid">
            {kata.videos.map((v) => (
              <VideoCard key={v.url} video={v} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2>Sources</h2>
        {kata.sources.length === 0 ? (
          <p className="muted">None yet.</p>
        ) : (
          <ul className="source-list">
            {kata.sources.map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.title}
                </a>
                <div className="small muted">
                  {s.organization}
                  {s.note && ` · ${s.note}`}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="small muted">
          Descriptions are written in our own words from these sources. Organizations teach slightly different
          versions; check with your sensei.
        </p>
      </section>
    </div>
  );
}
