import type { KataOverride, PracticeSession } from '../types';
import { addSession, getOverrides, getSessions, putOverride } from './db';

export interface Backup {
  app: 'kata-coach';
  version: 1;
  exportedAt: string;
  sessions: PracticeSession[];
  overrides: KataOverride[];
}

export async function buildBackup(): Promise<Backup> {
  return {
    app: 'kata-coach',
    version: 1,
    exportedAt: new Date().toISOString(),
    sessions: await getSessions(),
    overrides: await getOverrides()
  };
}

/** Share sheet on iOS (save to Files, AirDrop, Mail); falls back to a download link. */
export async function exportBackup(): Promise<string> {
  const data = await buildBackup();
  const name = `kata-coach-backup-${data.exportedAt.slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Kata Coach backup' });
      return `Shared ${name}`;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'Export cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return `Saved ${name}`;
}

/** Merges a backup: sessions are added by id (no duplicates), overrides replace per kata. */
export async function importBackup(file: File): Promise<string> {
  const data = JSON.parse(await file.text()) as Partial<Backup>;
  if (data.app !== 'kata-coach' || !Array.isArray(data.sessions) || !Array.isArray(data.overrides)) {
    throw new Error('This file is not a Kata Coach backup.');
  }
  const existing = new Set((await getSessions()).map((s) => s.id));
  let added = 0;
  for (const s of data.sessions) {
    if (s && s.id && s.kataId && !existing.has(s.id)) {
      await addSession(s);
      added++;
    }
  }
  for (const o of data.overrides) {
    if (o && o.kataId) {
      await putOverride({
        kataId: o.kataId,
        patches: o.patches ?? {},
        added: o.added ?? [],
        removed: o.removed ?? [],
        updatedAt: o.updatedAt ?? Date.now()
      });
    }
  }
  return `Imported ${added} new session${added === 1 ? '' : 's'} and ${data.overrides.length} kata edit set${data.overrides.length === 1 ? '' : 's'}.`;
}
