import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { migrate } from './migrations.js';
import { seedDatabase } from './seed.js';
import { CmsRepository } from '../../../cms/server/repository.js';

const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test') || url === process.env.DATABASE_URL) throw new Error('Banco exclusivo _test obrigatório.');
const schema = 'ability_rebalance_' + randomUUID().replaceAll('-', '');
const admin = new pg.Pool({ connectionString: url });
const pool = new pg.Pool({ connectionString: url, options: `-c search_path=${schema}` });
const cms = new CmsRepository(pool);
beforeAll(async () => { await admin.query(`CREATE SCHEMA ${schema}`); await migrate(pool); await seedDatabase(pool); });
afterAll(async () => { await pool.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await admin.end(); });

it('publica o balanceamento no CMS e atualiza autoria anterior preservando efeitos extras e edições posteriores', async () => {
  const catalog = await cms.catalog();
  const reflection = catalog.abilities.find((a) => a.id === 'damage-reflection')!;
  const retaliation = catalog.abilities.find((a) => a.id === 'retaliation')!;
  const strike = catalog.abilities.find((a) => a.id === 'simple-strike-ii')!;
  expect(reflection).toMatchObject({ energyCost: 30, effects: [{ kind: 'damage-reflection', percent: 50, teamTurns: 5 }] });
  expect(retaliation.effects).toEqual([{ kind: 'dispel-shields' }, { kind: 'shield-block', teamTurns: 2 }]);
  expect(strike.effects).toEqual([{ kind: 'damage', amount: 25 }]);

  await cms.save('abilities', { ...reflection, name: 'Reflexão personalizada', energyCost: 35, effects: [
    { kind: 'damage-reflection', percent: 30, teamTurns: 1 }, { kind: 'heal', amount: 5 },
  ] }, false);
  await cms.save('abilities', { ...retaliation, effects: [{ kind: 'dispel-shields' }, { kind: 'attack-block', teamTurns: 1 }] }, false);
  await cms.save('abilities', { ...strike, effects: [{ kind: 'damage', amount: 30 }, { kind: 'bleed', amount: 2, turns: 1 }] }, false);
  await pool.query('DELETE FROM schema_migrations WHERE name=$1', ['058_reflection_retaliation_and_simple_strike_balance.sql']);
  await migrate(pool); await seedDatabase(pool); await migrate(pool);
  const next = await cms.catalog();
  expect(next.abilities.find((a) => a.id === reflection.id)).toMatchObject({ name: 'Reflexão personalizada', energyCost: 30, effects: [
    { kind: 'damage-reflection', percent: 50, teamTurns: 1 }, { kind: 'heal', amount: 5 },
  ] });
  expect(next.abilities.find((a) => a.id === retaliation.id)?.effects).toEqual([
    { kind: 'dispel-shields' }, { kind: 'attack-block', teamTurns: 1 }, { kind: 'shield-block', teamTurns: 2 },
  ]);
  expect(next.abilities.find((a) => a.id === strike.id)?.effects).toEqual([{ kind: 'damage', amount: 25 }, { kind: 'bleed', amount: 2, turns: 1 }]);
  await cms.save('abilities', { ...next.abilities.find((a) => a.id === reflection.id)!, energyCost: 42 }, false);
  await seedDatabase(pool); await migrate(pool);
  expect((await cms.catalog()).abilities.find((a) => a.id === reflection.id)?.energyCost).toBe(42);
});

it('migra a duração de Repelir dano para dois turnos preservando custo e efeitos extras do CMS', async () => {
  const before = (await cms.catalog()).abilities.find((a) => a.id === 'damage-reflection')!;
  await cms.save('abilities', { ...before, name: 'Reflexão personalizada', energyCost: 42, effects: [
    { kind: 'damage-reflection', percent: 50, teamTurns: 1 }, { kind: 'heal', amount: 5 },
  ] }, false);
  await pool.query('DELETE FROM schema_migrations WHERE name=$1', ['059_reflection_two_turns_and_shield_bypass.sql']);
  await migrate(pool); await seedDatabase(pool);
  const reflection = (await cms.catalog()).abilities.find((a) => a.id === 'damage-reflection')!;
  expect(reflection).toMatchObject({ name: 'Reflexão personalizada', energyCost: 42, effects: [
    { kind: 'damage-reflection', percent: 50, teamTurns: 2 }, { kind: 'heal', amount: 5 },
  ] });
  await cms.save('abilities', { ...reflection, effects: [{ kind: 'damage-reflection', percent: 50, teamTurns: 3 }] }, false);
  await migrate(pool); await seedDatabase(pool);
  expect((await cms.catalog()).abilities.find((a) => a.id === reflection.id)?.effects).toEqual([
    { kind: 'damage-reflection', percent: 50, teamTurns: 3 },
  ]);
});

it('atualiza as três habilidades existentes e preserva autoria posterior ao novo balanceamento', async () => {
  const catalog = await cms.catalog();
  const reflection = catalog.abilities.find((a) => a.id === 'damage-reflection')!;
  const concentration = catalog.abilities.find((a) => a.id === 'deep-concentration')!;
  const drain = catalog.abilities.find((a) => a.id === 'soul-drain')!;
  await cms.save('abilities', { ...reflection, name: 'Reflexão personalizada', energyCost: 42, effects: [
    { kind: 'damage-reflection', percent: 40, teamTurns: 2 }, { kind: 'heal', amount: 5 },
  ] }, false);
  await cms.save('abilities', { ...concentration, name: 'Limpeza personalizada', energyCost: 45, target: 'self', effects: [
    { kind: 'concentration', teamTurns: 2 },
  ] }, false);
  await cms.save('abilities', { ...drain, name: 'Dreno personalizado', effects: [
    { kind: 'drain', amount: 25 }, { kind: 'bleed', amount: 2, turns: 1 },
  ] }, false);
  await pool.query('DELETE FROM schema_migrations WHERE name=$1', ['060_reflection_cleanse_and_piercing_drain.sql']);
  await migrate(pool); await seedDatabase(pool);
  const next = await cms.catalog();
  expect(next.abilities.find((a) => a.id === reflection.id)).toMatchObject({ name: 'Reflexão personalizada', energyCost: 42, effects: [
    { kind: 'damage-reflection', percent: 40, teamTurns: 5 }, { kind: 'heal', amount: 5 },
  ] });
  expect(next.abilities.find((a) => a.id === concentration.id)).toMatchObject({ name: 'Limpeza personalizada', energyCost: 25, target: 'ally', effects: [
    { kind: 'cleanse-debuffs' },
  ] });
  expect(next.abilities.find((a) => a.id === drain.id)).toMatchObject({ name: 'Dreno personalizado', energyCost: 35, effects: [
    { kind: 'drain', amount: 25, ignoreShields: true }, { kind: 'bleed', amount: 2, turns: 1 },
  ] });
  await cms.save('abilities', { ...next.abilities.find((a) => a.id === concentration.id)!, energyCost: 28 }, false);
  await migrate(pool); await seedDatabase(pool);
  expect((await cms.catalog()).abilities.find((a) => a.id === concentration.id)?.energyCost).toBe(28);
});
