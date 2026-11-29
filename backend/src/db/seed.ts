import type { Pool, PoolClient } from 'pg';
import { abilities } from '@game/content/abilities.js';
import { narrativeCharacters, STARTER_UNIT_IDS, units } from '@game/content/units.js';
import { campaigns } from '@game/content/campaigns.js';
import { encounters } from '@game/content/encounters.js';
import { synchronizeCharacterUnlocks } from './character-unlocks.js';
import type { PlayerProgress } from '@game/contracts.js';
import { battleUnlockRules } from '@game/content/unlocks.js';

export async function seedCatalog(client: PoolClient): Promise<void> {
  const overrides = await client.query<{ entity: string; id: string }>('SELECT entity, id FROM cms_content_overrides');
  const managed = new Set(overrides.rows.map((row) => `${row.entity}:${row.id}`));
  for (const campaign of campaigns) {
    if (managed.has(`campaigns:${campaign.id}`)) continue;
    await client.query(`INSERT INTO campaigns (id, chapter_number, title, description, background_path, sort_order, released, map_background_path)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title, description = EXCLUDED.description, background_path = EXCLUDED.background_path,
      map_background_path = COALESCE(campaigns.map_background_path, EXCLUDED.map_background_path)`,
    [campaign.id, campaign.chapterNumber, campaign.title, campaign.description, campaign.background, campaign.sortOrder, campaign.released, campaign.mapBackground]);
  }
  for (const character of Object.values(narrativeCharacters)) {
    if (managed.has(`narrative:${character.id}`)) continue;
    await client.query('INSERT INTO narrative_characters (id, name) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name', [character.id, character.name]);
  }
  for (const ability of Object.values(abilities)) {
    if (managed.has(`abilities:${ability.id}`)) continue;
    // Reexecução atualiza apresentação, mas não reescreve custos/efeitos aprovados.
    await client.query(`INSERT INTO abilities (id, name, description, energy_cost, target, effects, icon_path)
      VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, description = EXCLUDED.description, icon_path = EXCLUDED.icon_path`,
    [ability.id, ability.name, ability.description, ability.energyCost, ability.target, JSON.stringify(ability.effects), ability.icon]);
  }
  // Libera somente as posições do catálogo gerenciado antes de reordená-lo.
  // A transação do seed impede estados intermediários visíveis e conflitos UNIQUE em trocas de posição.
  await client.query('UPDATE units SET roster_order = NULL WHERE id = ANY($1::text[])', [units.filter((unit) => !managed.has(`characters:${unit.id}`)).map((unit) => unit.id)]);
  // Posições de autoria (incluindo personagens adicionais) ficam reservadas.
  // A expansão do catálogo não pode disputar esses índices UNIQUE com o CMS.
  const reserved = await client.query<{ roster_order: number }>('SELECT roster_order FROM units WHERE roster_order IS NOT NULL');
  const occupied = new Set(reserved.rows.map((row) => row.roster_order));
  const rosterOrders = new Map<string, number>();
  let nextOrder = 0;
  for (const unit of units.filter((entry) => !managed.has(`characters:${entry.id}`))
    .sort((a, b) => (a.rosterOrder ?? Infinity) - (b.rosterOrder ?? Infinity))) {
    let order = Math.max(unit.rosterOrder ?? nextOrder, nextOrder);
    while (occupied.has(order)) order++;
    rosterOrders.set(unit.id, order);
    occupied.add(order);
    nextOrder = order + 1;
  }
  for (const unit of units) {
    if (managed.has(`characters:${unit.id}`)) continue;
    await client.query(`INSERT INTO units (id, character_id, name, version, description, max_hp, portrait_path, illustration_path, unlock_condition, roster_order, enabled, unlock_rule)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name, version = EXCLUDED.version, description = EXCLUDED.description,
      portrait_path = EXCLUDED.portrait_path, illustration_path = EXCLUDED.illustration_path, roster_order = EXCLUDED.roster_order,
       unlock_condition = EXCLUDED.unlock_condition, unlock_rule = COALESCE(units.unlock_rule,EXCLUDED.unlock_rule)`,
    [unit.id, unit.characterId, unit.name, unit.version, unit.description, unit.maxHp, unit.portrait, unit.illustration, JSON.stringify(unit.unlock), rosterOrders.get(unit.id), unit.enabled ?? true,
      JSON.stringify(battleUnlockRules.find((rule) => rule.unitId === unit.id) ?? null)]);
    for (const [slot, abilityId] of unit.abilityIds.entries()) {
      await client.query('INSERT INTO unit_abilities (unit_id, slot_index, ability_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [unit.id, slot, abilityId]);
    }
  }
  for (const encounter of encounters) {
    if (managed.has(`encounters:${encounter.id}`)) continue;
    await client.query(`INSERT INTO encounters (id, campaign_id, position, title, story, map_x, map_y)
      VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title,
      story = EXCLUDED.story, map_x = EXCLUDED.map_x, map_y = EXCLUDED.map_y`,
    [encounter.id, encounter.campaignId, encounter.position, encounter.title, encounter.story, encounter.mapX, encounter.mapY]);
    await client.query('DELETE FROM encounter_enemies WHERE encounter_id = $1', [encounter.id]);
    for (const [slot, unitId] of encounter.enemyUnitIds.entries()) {
      await client.query('INSERT INTO encounter_enemies (encounter_id, slot_index, unit_id) SELECT $1,$2,id FROM units WHERE id=$3 AND enabled', [encounter.id, slot, unitId]);
    }
  }
  // Em banco vazio, os encontros da campanha 1 só existem após o seed acima.
  // Completa o default ausente sem substituir pré-requisitos ou autoria do CMS.
  for (const campaign of campaigns) {
    if (!campaign.prerequisiteEncounterId || managed.has(`campaigns:${campaign.id}`)) continue;
    await client.query(`UPDATE campaigns SET prerequisite_encounter_id=$2, released=$3
      WHERE id=$1 AND prerequisite_encounter_id IS NULL`, [campaign.id, campaign.prerequisiteEncounterId, campaign.released]);
  }
}

export async function seedDatabase(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(72583619)');
    await seedCatalog(client);
    const legacy = await client.query<{ user_id: string; data: { selectedTeam: (string | null)[] } }>(
      "SELECT user_id, data FROM player_progress WHERE data ? 'selectedTeam' FOR UPDATE",
    );
    for (const row of legacy.rows) {
      // A equipe automática do protótipo vira vazia; configurações personalizadas são preservadas.
      const previous = row.data.selectedTeam;
      const automatic = JSON.stringify(previous) === JSON.stringify(STARTER_UNIT_IDS);
      if (!automatic && Array.isArray(previous)) {
        for (let slot = 0; slot < 3; slot++) {
          const id = previous[slot];
          if (typeof id === 'string' && units.some((unit) => unit.id === id)) {
            await client.query('UPDATE player_team_slots SET unit_id = $3 WHERE user_id = $1 AND slot_index = $2', [row.user_id, slot, id]);
          }
        }
      }
      await client.query("UPDATE player_progress SET data = data - 'selectedTeam' WHERE user_id = $1", [row.user_id]);
    }
    const winners = await client.query<{ user_id: string; data: PlayerProgress }>(`SELECT p.user_id, p.data FROM player_progress p
      WHERE EXISTS (SELECT 1 FROM battles b WHERE b.user_id = p.user_id AND b.status = 'victory' AND b.mode IN ('quick', 'multiplayer'))
      FOR UPDATE`);
    for (const row of winners.rows) await synchronizeCharacterUnlocks(client, row.user_id, row.data);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
