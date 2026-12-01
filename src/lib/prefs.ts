import { useEffect, useState } from 'react';
import type { PracticeMode } from '../types';

export interface Prefs {
  voice: boolean;
  speakJapanese: boolean;
  speechRate: number;
  mode: PracticeMode;
  tempo: number; // seconds per count in auto mode
  countIn: number; // seconds of count-in before auto mode starts
  theme: 'dark' | 'light' | 'system';
}

const DEFAULTS: Prefs = {
  voice: true,
  speakJapanese: false,
  speechRate: 1,
  mode: 'manual',
  tempo: 4,
  countIn: 3,
  theme: 'dark'
};

const KEY = 'kata-coach.prefs';
const listeners = new Set<(p: Prefs) => void>();

function read(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

let current = read();

export function getPrefs() {
  return current;
}

export function setPrefs(patch: Partial<Prefs>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode: keep in memory */
  }
  applyTheme(current.theme);
  listeners.forEach((fn) => fn(current));
}

export function usePrefs(): [Prefs, (p: Partial<Prefs>) => void] {
  const [p, setP] = useState(current);
  useEffect(() => {
    listeners.add(setP);
    return () => {
      listeners.delete(setP);
    };
  }, []);
  return [p, setPrefs];
}

export function applyTheme(theme: Prefs['theme']) {
  const t =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : theme;
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f6f4ef' : '#0f1115');
}
