import { expect, it } from 'vitest';
import { abilities, type AbilityDefinition } from '@game/content/abilities.js';
import { units } from '@game/content/units.js';
import { createBattle, executeTurn, previewActions, type BattleAction, type BattleState } from '@game/core/battle.js';

const fixtures = [
  { id: 'hit', target: 'enemy', energyCost: 0, effects: [{ kind: 'damage', amount: 40 }] },
  { id: 'curse', target: 'enemy', energyCost: 50, effects: [{ kind: 'death-curse', teamTurns: 5 }] },
  { id: 'bazooka', target: 'all-enemies', energyCost: 40, effects: [{ kind: 'damage', amount: 25, energyDrain: 10 }] },
  { id: 'shield', target: 'self', energyCost: 0, effects: [{ kind: 'guard', reduction: 10, teamTurns: 2 }] },
  { id: 'divine', target: 'all-allies', energyCost: 0, effects: [{ kind: 'guard', reduction: 10, teamTurns: 3, healPerTurn: 10 }] },
  { id: 'immune', target: 'self', energyCost: 0, effects: [{ kind: 'invulnerable', teamTurns: 1 }] },
  { id: 'reflect', target: 'ally', energyCost: 0, effects: [{ kind: 'damage-reflection', percent: 30, teamTurns: 1 }] },
  { id: 'healing', target: 'ally', energyCost: 0, effects: [{ kind: 'heal', amount: 25 }] },
  { id: 'boost', target: 'ally', energyCost: 0, effects: [{ kind: 'damage-boost', amount: 10, teamTurns: 2 }] },
  { id: 'ward', target: 'ally', energyCost: 0, effects: [{ kind: 'prevent-defeat' }] },
  { id: 'concentrate', target: 'self', energyCost: 0, effects: [{ kind: 'concentration', teamTurns: 2 }] },
  { id: 'revive', target: 'defeated-ally', energyCost: 0, effects: [{ kind: 'revive', hpRatio: 1 }] },
  { id: 'burning', target: 'enemy', energyCost: 0, effects: [{ kind: 'burn', teamTurns: 3 }] },
].map((a) => ({ name: a.id, description: a.id, icon: '/media/abilities/guard.jpg', ...a })) as AbilityDefinition[];
function battle() {
  const state = createBattle(units.slice(0, 2), units.slice(3, 6), fixtures);
  for (const team of Object.values(state.teams)) {
    team.energy = 100;
    for (const unit of team.units) unit.abilityIds = fixtures.map((a) => a.id);
  }
  return state;
}
const action = (actorId: string, abilityId: string, targetId?: string): BattleAction => ({ actorId, abilityId, ...(targetId ? { targetId } : {}) });
const skip = (state: BattleState) => executeTurn(state, []).state;

it('adiciona Maldição da Fenix e Impacto Bazooka com custos e assets corretos', () => {
  expect(abilities['fenix-curse']).toMatchObject({ energyCost: 50, target: 'enemy', effects: [{ kind: 'death-curse', teamTurns: 5 }], icon: '/media/abilities/fenix-curse.png' });
  expect(abilities['bazooka-impact']).toMatchObject({ energyCost: 40, target: 'all-enemies', effects: [{ kind: 'damage', amount: 25, energyDrain: 10 }], icon: '/media/abilities/bazooka-impact.png' });
});

it('a maldição executa no fim do quinto turno do alvo, ignorando HP, invulnerabilidade e Benção', () => {
  const initial = battle();
  Object.assign(initial.teams.enemy.units[0], { hp: 79, guardExpiresAt: 99, guardReduction: 100, invulnerableExpiresAt: 99, deathWardAbilityId: 'ward' });
  const before = JSON.stringify(initial);
  let state = executeTurn(initial, [action('player-0', 'curse', 'enemy-0')]).state;
  for (let turn = 1; turn <= 5; turn++) {
    expect(state.teams.enemy.units[0].hp).toBe(79);
    state = skip(state);
    expect(state.teams.enemy.units[0].hp).toBe(turn === 5 ? 0 : 79);
    if (turn < 5) state = skip(state);
  }
  expect(state.teams.enemy.units[0].wasDefeated).toBe(true);
  expect(JSON.stringify(initial)).toBe(before);
});

it('matar o invocador cancela sua maldição e ressuscitá-lo não a reativa', () => {
  const initial = battle(); initial.teams.player.units[0].hp = 1;
  let state = executeTurn(initial, [action('player-0', 'curse', 'enemy-0')]).state;
  state = executeTurn(state, [action('enemy-0', 'hit', 'player-0')]).state;
  state = executeTurn(state, [action('player-1', 'revive', 'player-0')]).state;
  for (let turn = 0; turn < 12; turn++) state = skip(state);
  expect(state.teams.enemy.units[0].hp).toBe(100);
  expect(state.teams.enemy.units[0].curses ?? []).toHaveLength(0);
});

it('mantém maldições de invocadores diferentes independentes e conta turnos extras', () => {
  const initial = battle(); initial.teams.player.units[0].hp = 1;
  let state = executeTurn(initial, [action('player-0', 'curse', 'enemy-0'), action('player-1', 'curse', 'enemy-0')]).state;
  expect(state.teams.enemy.units[0].curses).toHaveLength(2);
  state.teams.enemy.extraTurns = 4;
  state = executeTurn(state, [action('enemy-0', 'hit', 'player-0')]).state;
  expect(state.teams.enemy.units[0].curses).toHaveLength(1);
  for (let turn = 2; turn <= 5; turn++) {
    expect(state.teams.enemy.units[0].hp).toBe(100);
    state = skip(state);
  }
  expect(state.teams.enemy.units[0].hp).toBe(0);
});

it('Bazooka drena energia por dano efetivo, inclui golpe fatal e não conta alvos protegidos', () => {
  const initial = battle(); initial.teams.enemy.energy = 35;
  initial.teams.enemy.units[0].hp = 10;
  Object.assign(initial.teams.enemy.units[1], { guardExpiresAt: 99, guardReduction: 25 });
  initial.teams.enemy.units[2].invulnerableExpiresAt = 99;
  const outcome = previewActions(initial, [action('player-0', 'bazooka')]);
  expect(outcome.state.teams.enemy.units.map((u) => u.hp)).toEqual([0, 100, 100]);
  expect(outcome.state.teams.enemy.energy).toBe(25);
  expect(outcome.state.teams.player.energy).toBe(60);
  const full = battle(); full.teams.enemy.energy = 25;
  expect(previewActions(full, [action('player-0', 'bazooka')]).state.teams.enemy.energy).toBe(0);
});

it('Guarda dura dois turnos inimigos, resiste a extras aliados e sai ao encerrar o último turno inimigo', () => {
  const initial = battle(); initial.teams.player.extraTurns = 2;
  let state = executeTurn(initial, [action('player-0', 'shield')]).state;
  state = skip(state);
  expect(state.activeSide).toBe('player');
  expect(state.teams.player.units[0].guardExpiresAt).not.toBeNull();
  state = skip(state); state.teams.enemy.extraTurns = 1;
  state = executeTurn(state, [action('enemy-0', 'hit', 'player-0')]).state;
  expect(state.teams.player.units[0].hp).toBe(70);
  expect(state.teams.player.units[0].guardExpiresAt).not.toBeNull();
  state = executeTurn(state, [action('enemy-0', 'hit', 'player-0')]).state;
  expect(state.teams.player.units[0]).toMatchObject({ hp: 40, guardExpiresAt: null });
});

it('cura de escudo pulsa ao fechar os turnos inimigos e não ganha pulsos em extras aliados', () => {
  const initial = battle(); initial.teams.player.extraTurns = 2; initial.teams.player.units[0].hp = 30;
  let state = executeTurn(initial, [action('player-0', 'divine')]).state;
  state = skip(state);
  expect(state.teams.player.units[0].hp).toBe(30);
  state = skip(state); state.teams.enemy.extraTurns = 2;
  for (let turn = 1; turn <= 3; turn++) {
    state = skip(state);
    expect(state.teams.player.units[0].hp).toBe(30 + 10 * turn);
  }
  expect(state.teams.player.units[0].guardExpiresAt).toBeNull();
});

it.each(['immune', 'reflect'])('%s desaparece assim que o turno inimigo protegido termina', (id) => {
  const initial = battle();
  let state = executeTurn(initial, [action('player-0', id, id === 'reflect' ? 'player-0' : undefined)]).state;
  state = skip(state);
  expect(state.teams.player.units[0][id === 'immune' ? 'invulnerableExpiresAt' : 'reflectionExpiresAt']).toBeNull();
});

it('Uivo remove escudos existentes e impede selecionar um aliado queimado para curas ou buffs', () => {
  const initial = battle();
  Object.assign(initial.teams.enemy.units[0], { guardExpiresAt: 99, guardReduction: 100, invulnerableExpiresAt: 99 });
  const state = executeTurn(initial, [action('player-0', 'burning', 'enemy-0')]).state;
  expect(state.teams.enemy.units[0]).toMatchObject({ guardExpiresAt: null, invulnerableExpiresAt: null });
  for (const id of ['healing', 'boost', 'ward', 'reflect']) expect(() => previewActions(state, [action('enemy-1', id, 'enemy-0')])).toThrow();
  for (const id of ['shield', 'immune', 'concentrate']) expect(() => previewActions(state, [action('enemy-0', id)])).toThrow();
  const collective = previewActions(state, [action('enemy-1', 'divine')]).state;
  expect(collective.teams.enemy.units[0].guardExpiresAt).toBeNull();
  expect(collective.teams.enemy.units[1].guardExpiresAt).not.toBeNull();
});
