import type { Pool, PoolClient } from 'pg';
import type { PlayerProgress } from '@game/contracts.js';
import { QUICK_BATTLE_ALWAYS_UNIT_IDS } from '@game/content/units.js';
import { FINAL_ENCOUNTER_ID } from '@game/content/campaign-rules.js';

const finalReveals = ['legendary-beast-premium', 'rival-b-final-mode', 'protagonist-main-transformed'];
export async function readRosterDiscovery(client: Pool | PoolClient, userId: string,
  progress: Pick<PlayerProgress, 'completedEncounters' | 'unlockedUnitIds'>) {
  const defeated = await client.query<{ id: string; completedAt: string | null }>(`WITH won AS (
    SELECT encounter_id,updated_at,state,summary FROM battles WHERE user_id=$1 AND status='victory' AND encounter_id IS NOT NULL
  ), known AS (
    SELECT CASE WHEN jsonb_typeof(fighter)='string' THEN fighter#>>'{}' ELSE fighter->>'unitId' END AS id,
      updated_at AS completed_at FROM won CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(state#>'{teams,enemy,units}')='array' THEN state#>'{teams,enemy,units}'
          WHEN jsonb_typeof(summary->'enemyUnitIds')='array' THEN summary->'enemyUnitIds'
          ELSE '[]'::jsonb END) AS fighter
    UNION ALL
    SELECT ee.unit_id,NULL::timestamptz FROM encounter_enemies ee WHERE ee.encounter_id=ANY($2::text[])
      AND NOT EXISTS (SELECT 1 FROM won WHERE won.encounter_id=ee.encounter_id)
  ) SELECT id,to_char(MIN(completed_at) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "completedAt"
    FROM known WHERE id IS NOT NULL GROUP BY id`, [userId, progress.completedEncounters]);
  const completedFirstCampaign = progress.completedEncounters.includes(FINAL_ENCOUNTER_ID);
  const candidates = new Set<string>([...QUICK_BATTLE_ALWAYS_UNIT_IDS, ...progress.unlockedUnitIds]);
  for (const unit of defeated.rows) if (!finalReveals.includes(unit.id) || completedFirstCampaign) candidates.add(unit.id);
  if (completedFirstCampaign) for (const id of finalReveals) candidates.add(id);
  const visible = await client.query<{ id: string }>('SELECT id FROM units WHERE enabled AND id=ANY($1::text[]) ORDER BY id', [[...candidates]]);
  return { revealedUnitIds: visible.rows.map((unit) => unit.id),
    revealedAtByUnitId: Object.fromEntries(defeated.rows.filter((unit) => unit.completedAt && !finalReveals.includes(unit.id)
      && !(QUICK_BATTLE_ALWAYS_UNIT_IDS as readonly string[]).includes(unit.id)).map((unit) => [unit.id, unit.completedAt!])) };
}
