import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Move } from '../types';
import { describe, describeEnglish, useKata } from '../lib/kata';
import { usePrefs } from '../lib/prefs';
import { cancelSpeech, countWord, speak, speechSupported, unlockSpeech } from '../lib/speech';
import { acquireWakeLock, releaseWakeLock, wakeLockSupported } from '../lib/wakeLock';
import { KeyboardSource, TouchSource, type AdvanceCommand, type AdvanceSource } from '../lib/advance';
import { addSession } from '../lib/db';
import { back, go } from '../lib/router';
import { StatusBadges } from '../components/Badges';

type Phase = 'setup' | 'countin' | 'running' | 'done';

const TEMPO_PRESETS = [2, 3, 4, 6, 8];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export default function Practice({ kataId }: { kataId: string }) {
  const { kata } = useKata(kataId);
  const moves = kata?.moves ?? [];
  const [prefs, setPrefs] = usePrefs();

  const [phase, setPhase] = useState<Phase>('setup');
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [countInLeft, setCountInLeft] = useState(0);
  const [reps, setReps] = useState(0);
  const [showSettings, setShowSettings] = useState(false);

  // Refs mirror state for async callbacks (auto timer, speech promises).
  const r = useRef({ index: 0, paused: false, phase: 'setup' as Phase, token: 0, reps: 0, startedAt: 0 });
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const movesRef = useRef<Move[]>(moves);
  movesRef.current = moves;

  const setPhaseBoth = (p: Phase) => {
    r.current.phase = p;
    setPhase(p);
  };

  const say = useCallback((text: string) => {
    if (!prefsRef.current.voice) return Promise.resolve();
    return speak(text, prefsRef.current.speechRate);
  }, []);

  const sayMove = useCallback(
    (m: Move) => {
      const body = prefsRef.current.speakJapanese ? describe(m) : describeEnglish(m);
      return say(`${countWord(m.count)}. ${body}${m.kiai ? '. Kiai!' : ''}`);
    },
    [say]
  );

  // ---- engine ----
  const advanceRef = useRef<(delta: number) => void>(() => {});
  const scheduleAuto = useCallback((speech: Promise<void>) => {
    const token = ++r.current.token;
    // Wait for BOTH the tempo and the end of speech, so long descriptions are never cut off.
    Promise.all([sleep(prefsRef.current.tempo * 1000), speech]).then(() => {
      if (token !== r.current.token || r.current.paused || r.current.phase !== 'running') return;
      advanceRef.current(1);
    });
  }, []);

  const show = useCallback(
    (i: number) => {
      const m = movesRef.current[i];
      if (!m) return;
      r.current.index = i;
      setIndex(i);
      const speech = sayMove(m);
      if (prefsRef.current.mode === 'auto' && !r.current.paused) scheduleAuto(speech);
      else r.current.token++;
    },
    [sayMove, scheduleAuto]
  );

  const finishRep = useCallback(() => {
    r.current.token++;
    r.current.reps += 1;
    setReps(r.current.reps);
    setPhaseBoth('done');
    say(`Naore. Repetition ${r.current.reps} complete.`);
  }, [say]);

  const advance = useCallback(
    (delta: number) => {
      const next = r.current.index + delta;
      if (next >= movesRef.current.length) finishRep();
      else show(Math.max(0, next));
    },
    [finishRep, show]
  );
  advanceRef.current = advance;

  const runCountIn = useCallback(async () => {
    const token = ++r.current.token;
    setPhaseBoth('countin');
    const n = prefsRef.current.countIn;
    say('Ready');
    for (let s = n; s > 0; s--) {
      if (token !== r.current.token) return;
      setCountInLeft(s);
      await sleep(1000);
    }
    if (token !== r.current.token) return;
    setPhaseBoth('running');
    show(0);
  }, [say, show]);

  const begin = useCallback(() => {
    // Must run inside the tap handler: iOS only allows speech after a user gesture.
    unlockSpeech();
    acquireWakeLock();
    if (!r.current.startedAt) r.current.startedAt = Date.now();
    r.current.paused = false;
    setPaused(false);
    r.current.index = 0;
    setIndex(0);
    if (prefsRef.current.mode === 'auto' && prefsRef.current.countIn > 0) {
      runCountIn();
    } else {
      setPhaseBoth('running');
      show(0);
    }
  }, [runCountIn, show]);

  const setPausedBoth = useCallback(
    (p: boolean) => {
      r.current.paused = p;
      setPaused(p);
      if (p) {
        r.current.token++;
        cancelSpeech();
      } else if (r.current.phase === 'running' && prefsRef.current.mode === 'auto') {
        // Resume: give a full tempo on the current count before moving on.
        scheduleAuto(Promise.resolve());
      }
    },
    [scheduleAuto]
  );

  const handle = useCallback(
    (cmd: AdvanceCommand) => {
      const phase = r.current.phase;
      if (phase === 'setup' || phase === 'done') {
        if (cmd === 'next' || cmd === 'toggle') begin();
        return;
      }
      if (phase === 'countin') {
        if (cmd === 'toggle' || cmd === 'next') {
          r.current.token++;
          setPhaseBoth('running');
          show(0);
        }
        return;
      }
      const auto = prefsRef.current.mode === 'auto';
      switch (cmd) {
        case 'next':
          advance(1);
          break;
        case 'back':
          advance(-1);
          break;
        case 'repeat':
          show(r.current.index);
          break;
        case 'toggle':
          if (auto) setPausedBoth(!r.current.paused);
          else advance(1);
          break;
      }
    },
    [advance, begin, setPausedBoth, show]
  );

  // ---- advance sources (touch + keyboard today; voice can be added here later) ----
  const touch = useMemo(() => new TouchSource(), []);
  const handleRef = useRef(handle);
  handleRef.current = handle;
  useEffect(() => {
    const sources: AdvanceSource[] = [touch, new KeyboardSource()];
    sources.forEach((s) => s.start((cmd) => handleRef.current(cmd)));
    return () => sources.forEach((s) => s.stop());
  }, [touch]);

  // ---- session logging + cleanup ----
  useEffect(() => {
    const state = r.current;
    return () => {
      state.token++;
      cancelSpeech();
      releaseWakeLock();
      if (!state.startedAt) return;
      const durationSec = Math.round((Date.now() - state.startedAt) / 1000);
      if (state.reps > 0 || durationSec >= 20) {
        addSession({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          kataId,
          startedAt: state.startedAt,
          endedAt: Date.now(),
          mode: prefsRef.current.mode,
          reps: state.reps,
          durationSec
        });
      }
      state.startedAt = 0;
    };
  }, [kataId]);

  // Switching mode mid-run: stop or start the auto timer.
  useEffect(() => {
    if (r.current.phase !== 'running') return;
    if (prefs.mode === 'auto' && !r.current.paused) scheduleAuto(Promise.resolve());
    else r.current.token++;
  }, [prefs.mode, scheduleAuto]);

  if (!kata) {
    return (
      <div className="practice empty-state">
        <p>Kata not found.</p>
        <button className="btn" onClick={() => go('/')}>
          Back to library
        </button>
      </div>
    );
  }

  if (moves.length === 0) {
    return (
      <div className="practice empty-state">
        <h2>{kata.name}</h2>
        <p>
          This kata has no moves yet (needs source). You can add moves yourself in the editor, or wait for the
          next content update.
        </p>
        <div className="row">
          <button className="btn" onClick={() => back(`/kata/${kata.id}`)}>
            Back
          </button>
          <button className="btn primary" onClick={() => go(`/edit/${kata.id}`)}>
            Open editor
          </button>
        </div>
      </div>
    );
  }

  const move = moves[index];
  const auto = prefs.mode === 'auto';
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div className={`practice ${move?.kiai && phase === 'running' ? 'is-kiai' : ''}`}>
      <header className="practice-bar" onClick={stop}>
        <button className="icon-btn" aria-label="Exit practice" onClick={() => back(`/kata/${kata.id}`)}>
          ✕
        </button>
        <div className="practice-title">
          <div className="practice-name">{kata.name}</div>
          <div className="practice-sub">
            {phase === 'running' || phase === 'countin' ? `${index + 1} / ${moves.length}` : `${moves.length} counts`}
            {reps > 0 && ` · ${reps} rep${reps > 1 ? 's' : ''}`}
          </div>
        </div>
        <button
          className={`icon-btn ${prefs.voice ? 'on' : ''}`}
          aria-pressed={prefs.voice}
          aria-label={prefs.voice ? 'Voice on' : 'Voice off'}
          onClick={() => {
            if (prefs.voice) cancelSpeech();
            else unlockSpeech();
            setPrefs({ voice: !prefs.voice });
          }}
        >
          {prefs.voice ? '🔊' : '🔇'}
        </button>
        <button className="icon-btn" aria-label="Practice settings" onClick={() => setShowSettings((s) => !s)}>
          ⚙
        </button>
      </header>

      {showSettings && (
        <PracticeSettings onClose={() => setShowSettings(false)} />
      )}

      <section
        className="stage"
        role="button"
        tabIndex={-1}
        aria-label={auto ? 'Tap to pause or resume' : 'Tap to advance'}
        onClick={() => touch.emit(phase === 'running' ? (auto ? 'toggle' : 'next') : 'next')}
      >
        {phase === 'setup' && (
          <div className="stage-intro">
            <StatusBadges kata={kata} />
            <div className="stage-label">Ready position</div>
            <div className="stage-desc">{kata.readyPosition ?? 'Yoi'}</div>
            <p className="hint">
              {auto
                ? `Auto mode: ${prefs.tempo}s per count, ${prefs.countIn}s count-in.`
                : 'Manual mode: tap anywhere or press Next to advance.'}
              {!speechSupported && ' Speech is not supported in this browser.'}
              {!wakeLockSupported && ' Screen wake lock is not available here; turn on Auto-Lock “Never” if the screen dims.'}
            </p>
          </div>
        )}

        {phase === 'countin' && (
          <div className="stage-countin">
            <div className="stage-label">Get ready</div>
            <div className="countin-number">{countInLeft}</div>
            <p className="hint">Tap to skip</p>
          </div>
        )}

        {phase === 'running' && move && (
          <div className="stage-move" aria-live="polite">
            <div className="count-row">
              <div className="count-number">{move.count}</div>
              {move.kiai && <div className="kiai-tag">KIAI</div>}
            </div>
            <div className="facing">
              Facing <strong>{move.facing}</strong>
            </div>
            <div className="move-en">{describeEnglish(move)}</div>
            <div className="move-jp">
              ({[move.stance.jp, move.technique.jp].filter(Boolean).join(', ')})
            </div>
            {move.note && <div className="move-note">{move.note}</div>}
            {auto && paused && <div className="paused-tag">Paused · tap to resume</div>}
          </div>
        )}

        {phase === 'done' && (
          <div className="stage-intro">
            <div className="stage-label">Naore</div>
            <div className="stage-desc">{kata.closing ?? 'Return to the ready position.'}</div>
            <p className="hint">
              {reps} repetition{reps > 1 ? 's' : ''} this session.
            </p>
          </div>
        )}
      </section>

      <footer className="controls" onClick={stop}>
        {phase === 'setup' || phase === 'done' ? (
          <>
            <ModeSwitch />
            <div className="row grow">
              {phase === 'done' && (
                <button className="btn big" onClick={() => back(`/kata/${kata.id}`)}>
                  Finish
                </button>
              )}
              <button className="btn big primary" onClick={() => touch.emit('next')}>
                {phase === 'done' ? 'Again' : 'Start'}
              </button>
            </div>
          </>
        ) : (
          <div className="row grow">
            <button className="btn big" onClick={() => touch.emit('back')} disabled={phase !== 'running'}>
              ◀ Back
            </button>
            <button className="btn big" onClick={() => touch.emit('repeat')} disabled={phase !== 'running'}>
              ↻ Repeat
            </button>
            {auto ? (
              <button className="btn big primary" onClick={() => touch.emit('toggle')}>
                {phase === 'countin' ? 'Skip' : paused ? '▶ Play' : '❚❚ Pause'}
              </button>
            ) : null}
            <button className={`btn big ${auto ? '' : 'primary'}`} onClick={() => touch.emit('next')}>
              Next ▶
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}

function ModeSwitch() {
  const [prefs, setPrefs] = usePrefs();
  return (
    <div className="mode-block">
      <div className="segmented" role="radiogroup" aria-label="Practice mode">
        {(['manual', 'auto'] as const).map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={prefs.mode === m}
            className={prefs.mode === m ? 'active' : ''}
            onClick={() => setPrefs({ mode: m })}
          >
            {m === 'manual' ? 'Manual' : 'Auto'}
          </button>
        ))}
      </div>
      {prefs.mode === 'auto' && <TempoControl />}
    </div>
  );
}

export function TempoControl() {
  const [prefs, setPrefs] = usePrefs();
  return (
    <div className="tempo">
      <label className="tempo-label" htmlFor="tempo">
        Tempo <strong>{prefs.tempo}s</strong> per count
      </label>
      <input
        id="tempo"
        type="range"
        min={1}
        max={10}
        step={0.5}
        value={prefs.tempo}
        onChange={(e) => setPrefs({ tempo: Number(e.target.value) })}
      />
      <div className="chips">
        {TEMPO_PRESETS.map((t) => (
          <button key={t} className={`chip ${prefs.tempo === t ? 'active' : ''}`} onClick={() => setPrefs({ tempo: t })}>
            {t}s
          </button>
        ))}
      </div>
      <p className="hint small">If the spoken description takes longer than the tempo, the next count waits for it.</p>
    </div>
  );
}

function PracticeSettings({ onClose }: { onClose: () => void }) {
  const [prefs, setPrefs] = usePrefs();
  return (
    <div className="sheet" role="dialog" aria-label="Practice settings">
      <div className="sheet-body">
        <ModeSwitch />
        <label className="toggle-row">
          <span>Speak Japanese terms too</span>
          <input
            type="checkbox"
            checked={prefs.speakJapanese}
            onChange={(e) => setPrefs({ speakJapanese: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>Count-in before auto mode</span>
          <select value={prefs.countIn} onChange={(e) => setPrefs({ countIn: Number(e.target.value) })}>
            {[0, 3, 5, 10].map((n) => (
              <option key={n} value={n}>
                {n === 0 ? 'Off' : `${n} s`}
              </option>
            ))}
          </select>
        </label>
        <label className="toggle-row">
          <span>Speech speed</span>
          <select value={prefs.speechRate} onChange={(e) => setPrefs({ speechRate: Number(e.target.value) })}>
            {[0.8, 0.9, 1, 1.1, 1.25].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
        <button className="btn" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
