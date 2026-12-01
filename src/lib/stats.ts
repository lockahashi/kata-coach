import { useEffect, useState } from 'react';
import type { PracticeSession } from '../types';
import { getSessions, subscribe } from './db';

export function useSessions(): PracticeSession[] | null {
  const [s, setS] = useState<PracticeSession[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => getSessions().then((x) => alive && setS(x));
    load();
    const unsub = subscribe(load);
    return () => {
      alive = false;
      unsub();
    };
  }, []);
  return s;
}

export interface KataStats {
  sessions: number;
  reps: number;
  lastPracticed?: number;
  seconds: number;
}

export function statsByKata(sessions: PracticeSession[]): Map<string, KataStats> {
  const m = new Map<string, KataStats>();
  for (const s of sessions) {
    const k = m.get(s.kataId) ?? { sessions: 0, reps: 0, seconds: 0 };
    k.sessions += 1;
    k.reps += s.reps;
    k.seconds += s.durationSec;
    k.lastPracticed = Math.max(k.lastPracticed ?? 0, s.startedAt);
    m.set(s.kataId, k);
  }
  return m;
}

export function dayKey(t: number | Date): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface DayActivity {
  key: string;
  date: Date;
  sessions: number;
  reps: number;
}

export function lastNDays(sessions: PracticeSession[], n = 30): DayActivity[] {
  const byDay = new Map<string, { sessions: number; reps: number }>();
  for (const s of sessions) {
    const k = dayKey(s.startedAt);
    const v = byDay.get(k) ?? { sessions: 0, reps: 0 };
    v.sessions += 1;
    v.reps += s.reps;
    byDay.set(k, v);
  }
  const out: DayActivity[] = [];
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const k = dayKey(d);
    out.push({ key: k, date: d, ...(byDay.get(k) ?? { sessions: 0, reps: 0 }) });
  }
  return out;
}

/** Consecutive days with practice, counting back from today (or yesterday if today is empty). */
export function streak(sessions: PracticeSession[]): number {
  const days = new Set(sessions.map((s) => dayKey(s.startedAt)));
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function formatDate(t?: number): string {
  if (!t) return 'Never';
  const today = dayKey(Date.now());
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const k = dayKey(t);
  if (k === today) return 'Today';
  if (k === dayKey(y)) return 'Yesterday';
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDuration(sec: number): string {
  if (sec < 60) return `${Math.round(sec)}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ${Math.round(sec % 60)}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
