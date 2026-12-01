import { useRef, useState } from 'react';
import { usePrefs } from '../lib/prefs';
import { exportBackup, importBackup } from '../lib/backup';
import { speak, speechSupported, unlockSpeech } from '../lib/speech';
import { TempoControl } from './Practice';

export default function Settings() {
  const [prefs, setPrefs] = usePrefs();
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="settings">
      <header className="page-header">
        <h1>Settings</h1>
      </header>

      <section className="card">
        <h2>Voice</h2>
        <label className="toggle-row">
          <span>Speak counts and moves</span>
          <input type="checkbox" checked={prefs.voice} onChange={(e) => setPrefs({ voice: e.target.checked })} />
        </label>
        <label className="toggle-row">
          <span>Speak Japanese terms too</span>
          <input
            type="checkbox"
            checked={prefs.speakJapanese}
            onChange={(e) => setPrefs({ speakJapanese: e.target.checked })}
          />
        </label>
        <button
          className="btn"
          disabled={!speechSupported}
          onClick={() => {
            unlockSpeech();
            speak('One. Left front stance, low block.', prefs.speechRate);
          }}
        >
          Test voice
        </button>
        {!speechSupported && <p className="small muted">Speech is not available in this browser.</p>}
        <p className="small muted">On iPhone, the ring/silent switch does not mute speech, but the volume buttons do.</p>
      </section>

      <section className="card">
        <h2>Auto mode</h2>
        <TempoControl />
      </section>

      <section className="card">
        <h2>Appearance</h2>
        <div className="segmented" role="radiogroup" aria-label="Theme">
          {(['dark', 'light', 'system'] as const).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={prefs.theme === t}
              className={prefs.theme === t ? 'active' : ''}
              onClick={() => setPrefs({ theme: t })}
            >
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Backup</h2>
        <p className="small">
          Your practice log and move edits live only on this device. iOS can delete storage for web apps that
          aren’t opened for a while, so export a backup now and then (save it to Files or iCloud Drive).
        </p>
        <div className="row wrap">
          <button
            className="btn primary"
            onClick={async () => {
              try {
                setMsg(await exportBackup());
              } catch (e) {
                setMsg(`Export failed: ${(e as Error).message}`);
              }
            }}
          >
            Export backup
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Import backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                setMsg(await importBackup(f));
              } catch (err) {
                setMsg(`Import failed: ${(err as Error).message}`);
              }
            }}
          />
        </div>
        {msg && (
          <p className="small" role="status">
            {msg}
          </p>
        )}
      </section>

      <section className="card">
        <h2>About</h2>
        <p className="small">
          Kata Coach is a personal practice aid. Move lists are compiled from public sources, written in our own
          words, and marked “unverified”. Organizations teach slightly different versions; your sensei is the
          authority.
        </p>
        <p className="small muted">Version {__APP_VERSION__}</p>
      </section>
    </div>
  );
}
