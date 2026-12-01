import { useState } from 'react';
import type { Video } from '../types';

export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1) || null;
    if (u.hostname.endsWith('youtube.com')) {
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/\/(embed|shorts|live)\/([\w-]+)/);
      return m ? m[2] : null;
    }
  } catch {
    /* not a URL */
  }
  return null;
}

function fmt(sec: number) {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/**
 * The player only loads when tapped (saves data and keeps the page fast).
 * "Open in YouTube" is always shown because some uploads block embedding, and an embedded
 * player cannot reliably tell us that it was blocked.
 */
export default function VideoCard({ video }: { video: Video }) {
  const id = youtubeId(video.url);
  const [start, setStart] = useState<number | null>(null);
  const openUrl = (s?: number) => (s ? `https://www.youtube.com/watch?v=${id}&t=${s}s` : video.url);

  return (
    <div className="video-card">
      {id && start !== null ? (
        <div className="video-frame">
          <iframe
            key={start}
            src={`https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0&autoplay=1&start=${start}`}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      ) : id ? (
        <button className="video-poster" onClick={() => setStart(0)} aria-label={`Play ${video.title}`}>
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
          <span className="play">▶</span>
        </button>
      ) : null}
      <div className="video-info">
        <div className="video-title">{video.title}</div>
        <div className="muted small">
          {video.organization}
          {video.note && ` · ${video.note}`}
        </div>
        {video.timestamps && video.timestamps.length > 0 && (
          <div className="chips">
            {video.timestamps.map((t) => (
              <button key={t.count} className="chip" onClick={() => setStart(t.seconds)}>
                {t.count}: {fmt(t.seconds)}
              </button>
            ))}
          </div>
        )}
        <a className="btn small" href={openUrl(start ?? undefined)} target="_blank" rel="noopener noreferrer">
          Open in YouTube ↗
        </a>
      </div>
    </div>
  );
}
