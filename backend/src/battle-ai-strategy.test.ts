import { expect, it, vi } from 'vitest';
import * as combat from '@game/core/battle.js';
import { abilities } from '@game/content/abilities.js';
import { units } from '@game/content/units.js';
import { createBattle, executeTurn, planEnemyTurn, previewActions } from '@game/core/battle.js';

it('foca o atacante capaz de vencer a partida em vez de gastar um turno eliminando um alvo inofensivo', () => {
  let state = executeTurn(createBattle(units.slice(0, 2), [units[3]], Object.values(abilities)), []).state;
  state.teams.enemy.energy = 100; state.teams.player.energy = 100;
  state.teams.enemy.units[0].abilityIds = ['main-special'];
  state.teams.player.units[0].abilityIds = ['main-special'];
  state.teams.player.units[1].abilityIds = []; state.teams.player.units[1].hp = 10;
  expect(planEnemyTurn(state)).toEqual([{ actorId: 'enemy-0', abilityId: 'main-special', targetId: 'player-0' }]);
  for (let turn = 0; turn < 12 && state.status === 'active'; turn++) {
    state = executeTurn(state, state.activeSide === 'enemy' ? planEnemyTurn(state)
      : state.teams.player.units[0].hp > 0 ? [{ actorId: 'player-0', abilityId: 'main-special', targetId: 'enemy-0' }] : []).state;
  }
  expect(state.status).toBe('defeat');
  expect(state.teams.enemy.units[0].hp).toBeGreaterThan(0);
});

it('antecipa a concentração e sua recompensa quando esperar energia normalmente perderia a corrida de dano', () => {
  let state = executeTurn(createBattle([units[0]], [units[3]], Object.values(abilities)), []).state;
  state.abilities.meditation = { ...abilities['deep-concentration'], id: 'meditation', energyCost: 45, target: 'self', effects: [{ kind: 'concentration', teamTurns: 2 }] };
  state.abilities.finisher = { ...abilities.execution, id: 'finisher', name: 'Finalização', energyCost: 95, effects: [{ kind: 'damage', amount: 100 }] };
  state.teams.enemy.units[0].hp = 110; state.teams.enemy.units[0].maxHp = 110;
  state.teams.enemy.units[0].abilityIds = ['finisher', 'meditation']; state.teams.enemy.energy = 45;
  state.teams.player.units[0].abilityIds = ['main-special']; state.teams.player.energy = 100;
  expect(planEnemyTurn(state)).toEqual([{ actorId: 'enemy-0', abilityId: 'meditation' }]);
  for (let turn = 0; turn < 16 && state.status === 'active'; turn++) {
    state = executeTurn(state, state.activeSide === 'enemy' ? planEnemyTurn(state)
      : [{ actorId: 'player-0', abilityId: 'main-special', targetId: 'enemy-0' }]).state;
  }
  expect(state.status).toBe('defeat');
  expect(state.teams.enemy.units[0].hp).toBe(5);
});

it('preserva durações relativas e a estratégia quando o relógio absoluto da batalha é deslocado', () => {
  const state = executeTurn(createBattle(units.slice(0, 2), units.slice(3, 5), Object.values(abilities)), []).state;
  state.teams.enemy.energy = 70; state.teams.player.energy = 70;
  state.teams.enemy.units[0].abilityIds = ['main-special', 'guard', 'damage-reflection'];
  state.teams.enemy.units[1].abilityIds = ['heal', 'retain-energy'];
  Object.assign(state.teams.enemy.units[0], { hp: 60, guardExpiresAt: 3, guardReduction: 10, reflectionExpiresAt: 3,
    reflectionPercent: 30, reflectionAbilityId: 'damage-reflection' });
  Object.assign(state.teams.enemy.units[1], { concentrationExpiresAt: 3, concentrationAbilityId: 'deep-concentration' });
  Object.assign(state.teams.player.units[0], { abilitiesBlockedExpiresAt: 3, abilityBlockAbilityId: 'dragons-roar' });
  Object.assign(state.teams.player.units[1], { burnExpiresAt: 4, burnAbilityId: 'wolfs-howl' });
  const shifted = structuredClone(state); shifted.turn += 1000;
  const clocks = ['guardExpiresAt', 'invulnerableExpiresAt', 'attackBlockedExpiresAt', 'abilitiesBlockedExpiresAt',
    'damageBoostStartsAt', 'damageBoostExpiresAt', 'burnExpiresAt', 'reflectionExpiresAt', 'concentrationExpiresAt'] as const;
  for (const team of Object.values(shifted.teams)) {
    team.turns += 500;
    for (const unit of team.units) for (const clock of clocks) if (typeof unit[clock] === 'number') unit[clock] += 500;
  }
  const before = JSON.stringify(state), shiftedBefore = JSON.stringify(shifted);
  const actions = planEnemyTurn(state);
  expect(planEnemyTurn(shifted)).toEqual(actions);
  expect(() => previewActions(shifted, actions)).not.toThrow();
  expect(JSON.stringify(state)).toBe(before); expect(JSON.stringify(shifted)).toBe(shiftedBefore);
});

it('não desperdiça cura em aliado queimado nem ataca reflexão que mataria o próprio agressor', () => {
  const state = executeTurn(createBattle([units[0]], [units[3]], Object.values(abilities)), []).state;
  state.teams.enemy.energy = 100;
  state.teams.enemy.units[0].abilityIds = ['heal', 'simple-strike'];
  Object.assign(state.teams.enemy.units[0], { hp: 5, burnExpiresAt: 4, burnAbilityId: 'wolfs-howl' });
  state.teams.player.units[0].abilityIds = [];
  Object.assign(state.teams.player.units[0], { reflectionExpiresAt: 3, reflectionPercent: 100, reflectionAbilityId: 'damage-reflection' });
  expect(planEnemyTurn(state)).toEqual([]);
  state.teams.player.units[0].reflectionExpiresAt = null;
  expect(planEnemyTurn(state)).toEqual([{ actorId: 'enemy-0', abilityId: 'simple-strike', targetId: 'player-0' }]);
});

it('limita simulações futuras mesmo quando quatro habilidades diferentes produzem estados equivalentes', () => {
  const state = createBattle(units.slice(0, 3), units.slice(3, 6), Object.values(abilities));
  const ids = Array.from({ length: 4 }, (_, i) => `equivalent-${i}`);
  for (const id of ids) state.abilities[id] = { ...abilities['simple-strike'], id, energyCost: 0, effects: [{ kind: 'damage', amount: 1 }] };
  for (const team of Object.values(state.teams)) for (const unit of team.units) unit.abilityIds = ids;
  // Count real simulator calls, not elapsed milliseconds (which depend on CPU load).
  const simulations = vi.spyOn(combat, 'previewActions');
  try {
    const actions = planEnemyTurn(state);
    expect(simulations.mock.calls.length).toBeGreaterThan(0);
    // At most 11,268 unpruned root actions (3 actors × 4 skills × 3 targets),
    // plus the documented 80,000-work future budget. Deduplication lowers this.
    expect(simulations.mock.calls.length).toBeLessThanOrEqual(92_000);
    expect(() => previewActions(state, actions)).not.toThrow();
  } finally { simulations.mockRestore(); }
}, 20000);
