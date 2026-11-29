import { QUICK_BATTLE_ALWAYS_UNIT_IDS } from '@game/content/units';
import type { PlayerProgress } from '@game/contracts';

/** A revelação do elenco é independente da aquisição ou dos requisitos das missões. */
export function visibleRosterUnits<T extends { id: string; enabled?: boolean }>(units: readonly T[], progress?: Pick<PlayerProgress, 'unlockedUnitIds' | 'revealedUnitIds'> | null): T[] {
  const known = new Set<string>([...QUICK_BATTLE_ALWAYS_UNIT_IDS, ...(progress?.revealedUnitIds ?? []), ...(progress?.unlockedUnitIds ?? [])]);
  return units.filter((unit) => unit.enabled !== false && known.has(unit.id));
}
