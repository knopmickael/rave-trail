import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { migrate } from './test-migrations.js';
import { seedDatabase } from './seed.js';
import { PostgresAuthRepository } from './auth-repository.js';
import { PostgresGameRepository } from './game-repository.js';
import { compactCompletedBattles } from './battle-compaction.js';

const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test') || url === process.env.DATABASE_URL) throw new Error('Banco exclusivo _test obrigatório.');
const schema = 'discovery_' + randomUUID().replaceAll('-', '');
const admin = new pg.Pool({ connectionString: url });
const pool = new pg.Pool({ connectionString: url, options: `-c search_path=${schema}` });
const auth = new PostgresAuthRepository(pool), game = new PostgresGameRepository(pool);
beforeAll(async () => { await admin.query(`CREATE SCHEMA ${schema}`); await migrate(pool); await seedDatabase(pool); });
afterAll(async () => { await pool.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await admin.end(); });
const player = () => auth.register(`${randomUUID()}@example.com`, 'hash', { tokenHash: randomUUID(), expiresAt: new Date(Date.now() + 60000) });

it('uma conta nova conhece somente os iniciais e Kalis/Ridan, e Ártemis fica desabilitada', async () => {
  const user = await player();
  expect((await auth.getProgress(user.id))?.revealedUnitIds?.slice().sort()).toEqual([
    'capitao-da-guarda-kalis-base', 'capitao-da-guarda-ridan-base', 'protagonist-female-base', 'protagonist-main-base', 'protagonist-secondary-base',
  ]);
  expect((await game.getCatalog()).units.some((u) => u.id === 'maga-artemis')).toBe(false);
});

it('descobre os inimigos realmente vencidos por conta, mantém a descoberta após compactação e revela suas metas', async () => {
  const user = await player(), other = await player();
  await pool.query(`UPDATE player_progress SET data=jsonb_set(data,'{completedEncounters}','["path-1-encounter-1"]') WHERE user_id=$1`, [user.id]);
  await pool.query(`INSERT INTO battles(id,user_id,encounter_id,state,status,mode,updated_at)
    VALUES($1,$2,'path-1-encounter-1',$3,'victory','campaign','2026-11-01T10:00:00Z')`,
  [randomUUID(), user.id, JSON.stringify({ status: 'victory', turn: 3, activeSide: 'player', teams: {
    player: { turns: 2, units: [{ unitId: 'protagonist-main-base', hp: 100 }] }, enemy: { turns: 1, units: [{ unitId: 'rival-a-base', hp: 0 }] },
  } })]);
  const first = await auth.getProgress(user.id);
  expect(first?.revealedUnitIds).toContain('rival-a-base');
  expect(first?.revealedUnitIds).not.toContain('road-raider-1-base');
  expect((await auth.getProgress(other.id))?.revealedUnitIds).not.toContain('rival-a-base');
  expect((await game.getCharacterUnlocks(user.id)).characters.find((u) => u.id === 'rival-a-base')?.campaignAvailable).toBe(false);
  await compactCompletedBattles(pool, new Date('2027-01-01'));
  expect((await auth.getProgress(user.id))?.revealedUnitIds).toEqual(first?.revealedUnitIds);
});

it('descobrir antes da batalha configurada não antecipa a missão nem conta vitórias anteriores à habilitação', async () => {
  const user = await player();
  const id = 'road-raider-1-base';
  await pool.query('UPDATE units SET unlock_rule=$2 WHERE id=$1', [id, JSON.stringify({ unitId: id, description: 'Uma vitória após habilitar.',
    availableAfterEncounterId: 'path-1-encounter-2', requirements: [{ kind: 'battle-wins', mode: 'quick', target: 1, description: 'Vença uma rápida.' }] })]);
  const state = JSON.stringify({ teams: { player: { units: [{ unitId: 'protagonist-main-base', hp: 100 }] }, enemy: { units: [{ unitId: id, hp: 0 }] } } });
  const win = async (encounter: string | null, hour: number) => pool.query(`INSERT INTO battles(id,user_id,encounter_id,state,status,mode,updated_at)
    VALUES($1,$2,$3,$4,'victory',$5,$6)`, [randomUUID(), user.id, encounter, state, encounter ? 'campaign' : 'quick', `2026-11-01T${hour}:00:00Z`]);
  await win('path-1-encounter-1', 10); await win(null, 11);
  await pool.query(`UPDATE player_progress SET data=jsonb_set(data,'{completedEncounters}','["path-1-encounter-1"]') WHERE user_id=$1`, [user.id]);
  const mission = async () => (await game.getCharacterUnlocks(user.id)).characters.find((u) => u.id === id)!;
  expect((await auth.getProgress(user.id))?.revealedUnitIds).toContain(id);
  expect(await mission()).toMatchObject({ campaignAvailable: false, requirements: [{ current: 0 }] });
  expect((await auth.getProgress(user.id))?.unlockedUnitIds).not.toContain(id);
  await win('path-1-encounter-2', 12);
  await pool.query(`UPDATE player_progress SET data=jsonb_set(data,'{completedEncounters}',data->'completedEncounters'||'["path-1-encounter-2"]') WHERE user_id=$1`, [user.id]);
  expect(await mission()).toMatchObject({ campaignAvailable: true, requirements: [{ current: 0 }] });
  expect((await auth.getProgress(user.id))?.unlockedUnitIds).not.toContain(id);
  await win(null, 13);
  expect((await auth.getProgress(user.id))?.unlockedUnitIds).toContain(id);
});

it('revela só o próximo grupo em contas legadas e mantém as três exceções após a campanha 1', async () => {
  const user = await player();
  await pool.query(`UPDATE player_progress SET data=jsonb_set(data,'{completedEncounters}','["path-1-encounter-1"]') WHERE user_id=$1`, [user.id]);
  const first = (await auth.getProgress(user.id))!;
  expect(first.revealedUnitIds).toEqual(expect.arrayContaining(['road-raider-1-base', 'road-raider-2-base', 'road-raider-3-base']));
  expect(first.revealedUnitIds).not.toContain('rival-a-base');
  expect(first.revealedUnitIds).not.toContain('legendary-beast-premium');
  await pool.query(`UPDATE player_progress SET data=jsonb_set(data,'{completedEncounters}',data->'completedEncounters'||'["path-1-encounter-7"]') WHERE user_id=$1`, [user.id]);
  const final = (await auth.getProgress(user.id))!;
  expect(final.revealedUnitIds).toEqual(expect.arrayContaining(['legendary-beast-premium', 'rival-b-final-mode', 'protagonist-main-transformed']));
  expect(final.revealedUnitIds).not.toContain('general-abel');
  expect(final.revealedUnitIds).not.toContain('maga-artemis');
});
