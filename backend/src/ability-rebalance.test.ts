import { expect, it } from 'vitest';
import { abilities } from '@game/content/abilities.js';
import { units } from '@game/content/units.js';
import { canReceiveAbility, createBattle, executeTurn, previewActions, type BattleAction, type BattleState } from '@game/core/battle.js';

const action = (actorId: string, abilityId: string, targetId?: string): BattleAction => ({ actorId, abilityId, ...(targetId ? { targetId } : {}) });
const skip = (state: BattleState) => executeTurn(state, []).state;
function battle() {
  const state = createBattle(units.slice(0, 3), units.slice(0, 3), Object.values(abilities));
  for (const team of Object.values(state.teams)) {
    team.energy = 100;
    for (const unit of team.units) unit.abilityIds = Object.keys(abilities);
  }
  return state;
}

it('Repelir dano custa 30 e devolve metade do dano recebido após a redução de Guarda', () => {
  const initial = battle();
  initial.teams.player.energy = 30;
  Object.assign(initial.teams.player.units[0], { guardExpiresAt: 99, guardReduction: 10 });
  const protectedState = executeTurn(initial, [action('player-1', 'damage-reflection', 'player-0')]).state;
  expect(protectedState.teams.player.energy).toBe(0);
  const hit = previewActions(protectedState, [action('enemy-0', 'simple-strike', 'player-0')]).state;
  expect(hit.teams.player.units[0].hp).toBe(90);
  expect(hit.teams.enemy.units[0].hp).toBe(95);
});

it.each([false, true])('Repelir dano protege os dois próximos turnos inimigos e expira antes do terceiro (extras: %s)', (extraTurns) => {
  const initial = battle();
  initial.teams.player.extraTurns = 1;
  let state = executeTurn(initial, [action('player-1', 'damage-reflection', 'player-0')]).state;
  state = skip(state);
  if (extraTurns) state.teams.enemy.extraTurns = 2;
  for (let turn = 1; turn <= 3; turn++) {
    expect(state.activeSide).toBe('enemy');
    expect(state.teams.enemy.turns).toBe(turn);
    state = executeTurn(state, [action('enemy-0', 'simple-strike', 'player-0')]).state;
    expect(state.teams.player.units[0].hp).toBe([80, 60, 40][turn - 1]);
    expect(state.teams.enemy.units[0].hp).toBe([90, 80, 80][turn - 1]);
    if (turn < 3 && !extraTurns) state = skip(state);
  }
});

it.each(['guard', 'female-special', 'divine-protection', 'fast-move'] as const)('o dano devolvido ignora %s do agressor sem remover o escudo', (shield) => {
  const state = executeTurn(battle(), [action('player-1', 'damage-reflection', 'player-0')]).state;
  Object.assign(state.teams.enemy.units[0], shield === 'fast-move'
    ? { invulnerableExpiresAt: 99 }
    : { guardExpiresAt: 99, guardAbilityId: shield, guardReduction: 10 });
  const hit = previewActions(state, [action('enemy-0', 'simple-strike', 'player-0')]).state;
  expect(hit.teams.player.units[0].hp).toBe(80);
  expect(hit.teams.enemy.units[0].hp).toBe(90);
  expect(hit.teams.enemy.units[0][shield === 'fast-move' ? 'invulnerableExpiresAt' : 'guardExpiresAt']).toBe(99);
});

it('Golpe simples II causa 25 de dano', () => {
  const hit = previewActions(battle(), [action('player-0', 'simple-strike-ii', 'enemy-0')]).state;
  expect(hit.teams.enemy.units[0].hp).toBe(75);
});

it('Retaliação remove escudos e bloqueia Guarda, proteções coletivas e Invulnerabilidade por dois turnos do alvo', () => {
  const initial = battle();
  for (const unit of initial.teams.enemy.units) {
    Object.assign(unit, { guardExpiresAt: 99, guardHealPerTurn: 10, invulnerableExpiresAt: 99 });
  }
  let state = executeTurn(initial, [action('player-0', 'retaliation')]).state;
  expect(state.teams.player.energy).toBe(70);
  for (let turn = 1; turn <= 2; turn++) {
    expect(state.teams.enemy.turns).toBe(turn);
    for (const unit of state.teams.enemy.units) {
      expect(unit.guardExpiresAt).toBeNull();
      expect(unit.guardHealPerTurn).toBeNull();
      expect(unit.invulnerableExpiresAt).toBeNull();
      for (const id of ['guard', 'female-special', 'divine-protection', 'fast-move'] as const) {
        expect(canReceiveAbility(unit, abilities[id])).toBe(false);
      }
    }
    for (const id of ['guard', 'female-special', 'divine-protection', 'fast-move']) {
      expect(() => previewActions(state, [action('enemy-0', id)])).toThrow(/escudos|aptos/);
    }
    expect(canReceiveAbility(state.teams.player.units[0], abilities.guard)).toBe(true);
    state = skip(skip(state));
  }
  expect(previewActions(state, [action('enemy-0', 'guard')]).state.teams.enemy.units[0].guardExpiresAt).not.toBeNull();
  expect(previewActions(state, [action('enemy-0', 'fast-move')]).state.teams.enemy.units[0].invulnerableExpiresAt).not.toBeNull();
});

it('o bloqueio de escudos conta turnos extras do alvo, sem consumir duração em turnos extras do invocador', () => {
  const initial = battle();
  initial.teams.player.extraTurns = 2;
  let state = executeTurn(initial, [action('player-0', 'retaliation')]).state;
  state = skip(skip(state));
  expect(state.activeSide).toBe('enemy');
  state.teams.enemy.extraTurns = 2;
  for (let turn = 1; turn <= 2; turn++) {
    expect(() => previewActions(state, [action('enemy-0', 'guard')])).toThrow(/escudos/);
    state = skip(state);
  }
  expect(state.teams.enemy.turns).toBe(3);
  expect(() => previewActions(state, [action('enemy-0', 'guard')])).not.toThrow();
});

it('Retaliação permite cura, bônus, benção e reflexão; escudos coletivos pulam somente alvos bloqueados', () => {
  const initial = battle();
  initial.teams.enemy.units[2].hp = 0;
  let state = executeTurn(initial, [action('player-0', 'retaliation')]).state;
  state = previewActions(state, [action('enemy-1', 'resurrection', 'enemy-2')]).state;
  state.teams.enemy.energy = 100;
  state.teams.enemy.units[0].hp = 40;
  for (const id of ['heal', 'internal-strength', 'divine-boon', 'damage-reflection'] as const) {
    expect(canReceiveAbility(state.teams.enemy.units[0], abilities[id])).toBe(true);
    expect(() => previewActions(state, [action('enemy-0', id, 'enemy-0')])).not.toThrow();
  }
  for (const id of ['female-special', 'divine-protection']) {
    const shielded = previewActions(state, [action('enemy-2', id)]).state.teams.enemy.units;
    expect(shielded[0].guardExpiresAt).toBeNull();
    expect(shielded[1].guardExpiresAt).toBeNull();
    expect(shielded[2].guardExpiresAt).not.toBeNull();
  }
});
