import { useEffect, useState } from 'react';
import type { Kata, KataOverride, Move } from '../types';
import { getOverrides, subscribe } from './db';

const modules = import.meta.glob<{ default: Kata }>('../data/kata/*.json', { eager: true });

export const SEED: Kata[] = Object.values(modules)
  .map((m) => m.default)
  .sort((a, b) => a.order - b.order);

export const SERIES_ORDER = ['Taikyoku', 'Sokugi Taikyoku', 'Pinan', 'Advanced kata', 'Organization-specific'];

export function seedKata(id: string): Kata | undefined {
  return SEED.find((k) => k.id === id);
}

export function applyOverride(kata: Kata, o?: KataOverride): Kata {
  if (!o) return kata;
  const removed = new Set(o.removed);
  const moves: Move[] = kata.moves
    .filter((m) => !removed.has(m.count))
    .map((m) => (o.patches[m.count] ? { ...m, ...o.patches[m.count] } : m));
  for (const a of o.added) {
    if (!moves.some((m) => m.count === a.count)) moves.push(a);
  }
  moves.sort((a, b) => a.count - b.count);
  return { ...kata, moves };
}

export function isEdited(o: KataOverride | undefined, count: number): boolean {
  if (!o) return false;
  return count in o.patches || o.added.some((a) => a.count === count);
}

/** The display/speech description: English first, Japanese in parentheses. */
export function describe(m: Move): string {
  const en = [m.stance.en, m.technique.en].filter(Boolean).join(', ');
  const jp = [m.stance.jp, m.technique.jp].filter(Boolean).join(', ');
  return jp ? `${en} (${jp})` : en;
}

export function describeEnglish(m: Move): string {
  return [m.stance.en, m.technique.en].filter(Boolean).join(', ');
}

export function useOverrides(): Map<string, KataOverride> {
  const [map, setMap] = useState<Map<string, KataOverride>>(new Map());
  useEffect(() => {
    let alive = true;
    const load = () =>
      getOverrides().then((list) => alive && setMap(new Map(list.map((o) => [o.kataId, o]))));
    load();
    const unsub = subscribe(load);
    return () => {
      alive = false;
      unsub();
    };
  }, []);
  return map;
}

export function useKata(id: string): { kata?: Kata; override?: KataOverride } {
  const overrides = useOverrides();
  const seed = seedKata(id);
  const override = overrides.get(id);
  return { kata: seed ? applyOverride(seed, override) : undefined, override };
}
