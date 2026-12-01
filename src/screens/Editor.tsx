import { useState } from 'react';
import type { KataOverride, Move, Side } from '../types';
import { describeEnglish, isEdited, seedKata, useKata } from '../lib/kata';
import { deleteOverride, putOverride } from '../lib/db';
import { go } from '../lib/router';

const FIELDS: (keyof Move)[] = ['facing', 'stance', 'technique', 'side', 'kiai', 'note'];

function emptyOverride(kataId: string): KataOverride {
  return { kataId, patches: {}, added: [], removed: [], updatedAt: Date.now() };
}

export default function Editor({ kataId }: { kataId: string }) {
  const { kata, override } = useKata(kataId);
  const seed = seedKata(kataId);
  const [editing, setEditing] = useState<number | null>(null);
  if (!kata || !seed) return <p>Kata not found.</p>;

  const base = override ?? emptyOverride(kataId);
  const seedMove = (count: number) => seed.moves.find((m) => m.count === count);

  const save = async (m: Move) => {
    const o: KataOverride = { ...base, patches: { ...base.patches }, added: [...base.added], updatedAt: Date.now() };
    const s = seedMove(m.count);
    if (s) {
      const patch: Partial<Move> = {};
      for (const f of FIELDS) {
        if (JSON.stringify(s[f]) !== JSON.stringify(m[f])) (patch as Record<string, unknown>)[f] = m[f];
      }
      if (Object.keys(patch).length) o.patches[m.count] = patch;
      else delete o.patches[m.count];
    } else {
      o.added = o.added.filter((a) => a.count !== m.count).concat(m);
    }
    await putOverride(o);
    setEditing(null);
  };

  const resetMove = async (count: number) => {
    const o = { ...base, patches: { ...base.patches }, updatedAt: Date.now() };
    delete o.patches[count];
    await putOverride(o);
    setEditing(null);
  };

  const remove = async (count: number) => {
    if (!confirm(`Delete count ${count}? (Seed moves can be restored later.)`)) return;
    const o = { ...base, patches: { ...base.patches }, updatedAt: Date.now() };
    if (seedMove(count)) o.removed = [...new Set([...o.removed, count])];
    o.added = o.added.filter((a) => a.count !== count);
    delete o.patches[count];
    await putOverride(o);
    setEditing(null);
  };

  const add = async () => {
    const count = Math.max(0, ...kata.moves.map((m) => m.count), ...base.removed) + 1;
    const m: Move = {
      count,
      facing: 'front',
      stance: { en: '', jp: '' },
      technique: { en: '', jp: '' },
      side: 'none',
      kiai: false,
      note: 'Added by me',
      sourceIds: ['user']
    };
    await putOverride({ ...base, added: [...base.added, m], updatedAt: Date.now() });
    setEditing(count);
  };

  const resetAll = async () => {
    if (!confirm('Remove all your edits to this kata and go back to the built-in moves?')) return;
    await deleteOverride(kataId);
  };

  return (
    <div className="editor">
      <button className="link-back" onClick={() => go(`/kata/${kataId}`)}>
        ‹ {kata.name}
      </button>
      <header className="page-header">
        <h1>Edit moves</h1>
        <p className="small muted">
          Your edits are stored on this device on top of the built-in data, so app updates won’t overwrite them.
          Include them in your JSON backup.
        </p>
      </header>

      <ol className="move-list editable">
        {kata.moves.map((m) =>
          editing === m.count ? (
            <li key={m.count} className="editing">
              <MoveForm
                move={m}
                isSeed={!!seedMove(m.count)}
                edited={isEdited(override, m.count)}
                onSave={save}
                onCancel={() => setEditing(null)}
                onReset={() => resetMove(m.count)}
                onDelete={() => remove(m.count)}
              />
            </li>
          ) : (
            <li key={m.count} className={m.kiai ? 'kiai' : ''}>
              <button className="ml-edit" onClick={() => setEditing(m.count)}>
                <span className="ml-count">{m.count}</span>
                <span className="ml-body">
                  {describeEnglish(m) || <em className="muted">(empty)</em>}
                  {m.kiai && <span className="kiai-pill">Kiai</span>}
                  {isEdited(override, m.count) && <span className="edited-pill">Edited</span>}
                </span>
                <span className="chev">✎</span>
              </button>
            </li>
          )
        )}
      </ol>

      <div className="row wrap">
        <button className="btn" onClick={add}>
          + Add move
        </button>
        {base.removed.length > 0 && (
          <button className="btn" onClick={() => putOverride({ ...base, removed: [], updatedAt: Date.now() })}>
            Restore {base.removed.length} deleted
          </button>
        )}
        {override && (
          <button className="btn danger" onClick={resetAll}>
            Reset all edits
          </button>
        )}
      </div>
    </div>
  );
}

function MoveForm(props: {
  move: Move;
  isSeed: boolean;
  edited: boolean;
  onSave: (m: Move) => void;
  onCancel: () => void;
  onReset: () => void;
  onDelete: () => void;
}) {
  const [m, setM] = useState<Move>(props.move);
  const set = (patch: Partial<Move>) => setM((x) => ({ ...x, ...patch }));

  return (
    <form
      className="move-form"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSave(m);
      }}
    >
      <div className="form-title">Count {m.count}</div>
      <label>
        Facing
        <input value={m.facing} onChange={(e) => set({ facing: e.target.value })} placeholder="front, left, back-right…" />
      </label>
      <div className="form-grid">
        <label>
          Stance (English)
          <input value={m.stance.en} onChange={(e) => set({ stance: { ...m.stance, en: e.target.value } })} />
        </label>
        <label>
          Stance (Japanese)
          <input value={m.stance.jp} onChange={(e) => set({ stance: { ...m.stance, jp: e.target.value } })} />
        </label>
        <label>
          Technique (English)
          <input value={m.technique.en} onChange={(e) => set({ technique: { ...m.technique, en: e.target.value } })} />
        </label>
        <label>
          Technique (Japanese)
          <input value={m.technique.jp} onChange={(e) => set({ technique: { ...m.technique, jp: e.target.value } })} />
        </label>
      </div>
      <div className="form-grid">
        <label>
          Side
          <select value={m.side} onChange={(e) => set({ side: e.target.value as Side })}>
            {['left', 'right', 'both', 'none'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={m.kiai} onChange={(e) => set({ kiai: e.target.checked })} />
          Kiai
        </label>
      </div>
      <label>
        Note
        <textarea rows={2} value={m.note} onChange={(e) => set({ note: e.target.value })} />
      </label>
      <div className="row wrap">
        <button type="submit" className="btn primary">
          Save
        </button>
        <button type="button" className="btn" onClick={props.onCancel}>
          Cancel
        </button>
        {props.isSeed && props.edited && (
          <button type="button" className="btn" onClick={props.onReset}>
            Reset to original
          </button>
        )}
        <button type="button" className="btn danger" onClick={props.onDelete}>
          Delete
        </button>
      </div>
    </form>
  );
}
