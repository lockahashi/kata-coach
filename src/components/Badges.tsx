import type { Kata } from '../types';

export function StatusBadges({ kata, compact = false }: { kata: Kata; compact?: boolean }) {
  return (
    <span className="badges">
      {kata.status === 'unverified' && (
        <span className="badge warn" title="Compiled from public sources. Check with your sensei.">
          {compact ? 'Unverified' : 'Unverified, check with your sensei'}
        </span>
      )}
      {kata.status === 'verified' && <span className="badge ok">Verified</span>}
      {kata.needsSource && kata.moves.length === 0 && <span className="badge muted">Needs source</span>}
      {kata.organizationSpecific && <span className="badge info">Organization-specific</span>}
    </span>
  );
}
