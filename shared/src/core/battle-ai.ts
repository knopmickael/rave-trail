import { canReceiveAbility, damageBonus, executeTurn, previewActions, type BattleAction, type BattleSide, type BattleState, type Fighter } from './battle.js';

// Every current combo is enumerated. Future turns use a diverse beam and
// iterative deepening; the work budget is deterministic, not wall-clock based.
const ROOT_CHOICES = 12;
const REPLY_CHOICES = 4;
const MAX_DEPTH = 9;
const MAX_SEARCH_POSITIONS = 80_000;
const MAX_SEARCH_NODES = 80_000;
const WIN_SCORE = 1_000_000;

interface PlannedTurn {
  actions: BattleAction[];
  state: BattleState;
  score: number;
  tactics: string;
}

const other = (side: BattleSide): BattleSide => side === 'player' ? 'enemy' : 'player';
const nextTurn = (state: BattleState, side: BattleSide) => state.teams[side].turns + (state.activeSide === side ? 0 : 1);
const blocked = (state: BattleState, side: BattleSide, unit: Fighter) => (unit.attackBlockedExpiresAt ?? 0) > nextTurn(state, side)
  || (unit.abilitiesBlockedExpiresAt ?? 0) > nextTurn(state, side)
  || (unit.concentrationExpiresAt ?? 0) > nextTurn(state, side);

function positionKey(state: BattleState) {
  const remaining = (expires: number | null | undefined, turn: number) => expires == null ? null : expires - turn;
  return JSON.stringify([state.status, state.activeSide, state.pendingTransformation
    ? [state.pendingTransformation.actorId, state.pendingTransformation.unit.id, state.teams.enemy.turns > 0] : null,
    ...(['player', 'enemy'] as const).map((side) => {
      const team = state.teams[side];
      const opponentTurns = state.teams[other(side)].turns;
      return [team.energy, team.extraTurns, team.units.map((unit) =>
        [unit.id, unit.unitId, unit.hp, unit.maxHp, unit.abilityIds,
          remaining(unit.guardExpiresAt, unit.guardExpiresAfterEnemyTurn != null ? opponentTurns : team.turns), unit.guardAbilityId, unit.guardReduction, unit.guardHealPerTurn,
          unit.bleedTurns, unit.bleedAmount, remaining(unit.invulnerableExpiresAt, opponentTurns),
          remaining(unit.attackBlockedExpiresAt, team.turns), remaining(unit.abilitiesBlockedExpiresAt, team.turns),
          unit.abilityBlockAbilityId, unit.deathWardAbilityId, unit.damageBoostAmount,
          remaining(unit.shieldsBlockedExpiresAt, team.turns), unit.shieldBlockAbilityId,
          remaining(unit.damageBoostStartsAt, team.turns), remaining(unit.damageBoostExpiresAt, team.turns),
          unit.attackBlockAbilityId, remaining(unit.burnExpiresAt, team.turns), unit.burnAbilityId,
          remaining(unit.reflectionExpiresAt, opponentTurns), unit.reflectionPercent, unit.reflectionAbilityId,
          remaining(unit.concentrationExpiresAt, team.turns), unit.concentrationAbilityId,
          remaining(unit.guardExpiresAfterEnemyTurn, opponentTurns), remaining(unit.invulnerableExpiresAfterEnemyTurn, opponentTurns),
          remaining(unit.reflectionExpiresAfterEnemyTurn, opponentTurns), unit.defeatCount ?? 0,
          (unit.curses ?? []).map((curse) => [curse.casterId, curse.abilityId, curse.casterDefeats, remaining(curse.expiresAfterTeamTurn, team.turns)])])];
    })]);
}

function attackPower(state: BattleState, side: BattleSide, unit: Fighter, energy: number) {
  if (unit.hp <= 0 || blocked(state, side, unit)) return 0;
  return Math.max(0, ...unit.abilityIds.map((id) => {
    const ability = state.abilities[id];
    if (!ability || ability.energyCost > energy) return 0;
    return ability.effects.reduce((total, effect) => total + (effect.kind === 'damage' || effect.kind === 'drain'
      ? effect.amount + damageBonus(unit, nextTurn(state, side))
      : effect.kind === 'bleed' ? effect.amount + damageBonus(unit, nextTurn(state, side)) : 0), 0);
  }));
}

/** Losing an attacker/healer is different from losing an unarmed or spent unit. */
function combatPotential(state: BattleState, side: BattleSide, unit: Fighter) {
  // Intrinsic role value must not fall merely because the team eliminated a foe.
  const allies = state.teams[side].units.length;
  const enemies = state.teams[other(side)].units.length;
  let best = 0;
  for (const id of unit.abilityIds) {
    const ability = state.abilities[id];
    if (!ability) continue;
    const targets = ability.target === 'all-enemies' ? enemies : ability.target === 'all-allies' ? allies : 1;
    let value = 0;
    for (const effect of ability.effects) {
      if (effect.kind === 'damage' || effect.kind === 'drain') value += (effect.amount + damageBonus(unit, nextTurn(state, side)) + (effect.kind === 'damage' ? (effect.energyDrain ?? 0) * .4 : 0)) * targets;
      else if (effect.kind === 'bleed') value += effect.amount * Math.min(effect.turns, 3) * .6 * targets;
      else if (effect.kind === 'heal') value += effect.amount * targets * .65;
      else if (effect.kind === 'revive') value += 80 * effect.hpRatio;
      else if (effect.kind === 'guard') value += (effect.reduction * Math.min(enemies, 2) + (effect.healPerTurn ?? 0)) * targets;
      else if (effect.kind === 'restore-energy') value += effect.amount * .6;
      else if (effect.kind === 'extra-turn') value += 18 * allies * effect.count;
      else if (effect.kind === 'damage-boost') value += effect.amount * Math.min(effect.teamTurns, 3) * targets;
      else if (effect.kind === 'damage-reflection') value += effect.percent * .6 * targets;
      else if (effect.kind === 'concentration') value += 60 / (effect.teamTurns + 1);
      else if (effect.kind === 'death-curse') value += 100 / effect.teamTurns * targets;
      else value += 20 * targets;
    }
    best = Math.max(best, value / (1 + ability.energyCost / 50));
  }
  return best;
}

function teamValue(state: BattleState, side: BattleSide, potentials: Map<string, number>) {
  const team = state.teams[side];
  const opponent = other(side);
  const enemies = state.teams[opponent];
  // Energia disponível no próximo ataque, incluindo retenções possíveis dos aliados.
   const restored = enemies.units.filter((unit) => unit.hp > 0 && (unit.abilitiesBlockedExpiresAt ?? 0) <= nextTurn(state, opponent)
     && (unit.concentrationExpiresAt ?? 0) <= nextTurn(state, opponent)).reduce((total, unit) => total + Math.max(0,
    ...unit.abilityIds.map((id) => (state.abilities[id]?.effects ?? []).reduce((sum, effect) =>
      sum + (effect.kind === 'restore-energy' ? effect.amount : 0), 0))), 0);
  const enemyEnergy = Math.min(100, enemies.energy + (state.activeSide === opponent ? 0 : 15) + restored);
  const attacks = enemies.units.map((unit) => attackPower(state, opponent, unit, enemyEnergy)).filter((power) => power > 0);
  const incoming = attacks.reduce((total, power) => total + power, 0);
  let value = Math.min(team.energy, 60) * .4 + Math.max(0, team.energy - 60) * .15 + team.extraTurns * 30;
  for (const unit of team.units) {
    if (unit.hp <= 0) continue;
    const bonus = damageBonus(unit, nextTurn(state, side));
    const roleKey = `${unit.id}:${unit.unitId}:${bonus}`;
    let potential = potentials.get(roleKey);
    if (potential === undefined) { potential = combatPotential(state, side, unit); potentials.set(roleKey, potential); }
    // Value future actions by what this fighter can actually contribute.
    value += 10 + potential * 2.4 + unit.hp + 20 * Math.sqrt(unit.hp / unit.maxHp);
    if (bonus > 0 && attackPower(state, side, unit, 100) > 0) {
      const area = unit.abilityIds.some((id) => state.abilities[id]?.target === 'all-enemies'
        && state.abilities[id].effects.some((effect) => effect.kind === 'damage' || effect.kind === 'drain' || effect.kind === 'bleed'));
      const targets = area ? enemies.units.filter((enemy) => enemy.hp > 0).length : 1;
      value += bonus * targets * .6;
    }
    const guardTurns = unit.guardExpiresAfterEnemyTurn != null
      ? unit.guardExpiresAfterEnemyTurn - enemies.turns + (state.activeSide === opponent ? 1 : 0)
      : (unit.guardExpiresAt ?? 0) - team.turns;
    if (unit.guardExpiresAt != null && guardTurns > 0) {
      const guard = unit.guardAbilityId ? state.abilities[unit.guardAbilityId]?.effects.find((effect) => effect.kind === 'guard') : undefined;
      const reduction = unit.guardReduction ?? (guard?.kind === 'guard' ? guard.reduction : 10);
      value += Math.min(unit.hp, attacks.reduce((saved, power) => saved + Math.min(power, reduction), 0)) * .35;
      if (unit.burnExpiresAt == null) value += Math.min(unit.maxHp - unit.hp, (unit.guardHealPerTurn ?? 0) * guardTurns) * .6;
    }
    if ((unit.invulnerableExpiresAt ?? 0) > nextTurn(state, opponent)) value += Math.min(unit.hp, incoming) * .5;
    if (unit.deathWardAbilityId) value += incoming >= unit.hp ? 100 : 20;
    if ((unit.reflectionExpiresAt ?? 0) > nextTurn(state, opponent)) value += Math.min(unit.hp, incoming) * (unit.reflectionPercent ?? 0) / 100 * .5;
    if ((unit.burnExpiresAt ?? 0) > nextTurn(state, side)) value -= 8 + (unit.maxHp - unit.hp) * .15;
    if (unit.concentrationExpiresAt != null) value += (100 - team.energy) * .3 / Math.max(1, unit.concentrationExpiresAt - team.turns);
    if (blocked(state, side, unit)) {
      // Mede a ofensiva perdida sem considerar o próprio bloqueio duas vezes.
      const available = { ...unit, attackBlockedExpiresAt: null, abilitiesBlockedExpiresAt: null, concentrationExpiresAt: null };
      value -= attackPower(state, side, available, Math.min(100, team.energy + 15)) * .4;
      if ((unit.abilitiesBlockedExpiresAt ?? 0) > nextTurn(state, side)) value -= 20;
    }
    value -= Math.min(unit.hp, (unit.bleedAmount ?? 0) * (unit.bleedTurns ?? 0) * .65);
    for (const curse of unit.curses ?? []) {
      const turns = Math.max(1, curse.expiresAfterTeamTurn - team.turns + (state.activeSide === side ? 1 : 0));
      value -= (10 + potential * 2.4 + unit.hp) * .8 / turns;
    }
  }
  return value;
}

function evaluate(state: BattleState, side: BattleSide, potentials: Map<string, number>) {
  if (state.status !== 'active') {
    if (state.status === 'abandoned') return 0;
    return (state.status === 'victory') === (side === 'player') ? WIN_SCORE : -WIN_SCORE;
  }
  return teamValue(state, side, potentials) - teamValue(state, other(side), potentials);
}

/** Mantém boas alternativas de suporte, além dos melhores ataques e alvos. */
function shortlist(turns: readonly PlannedTurn[], limit: number) {
  const selected = turns.slice(0, Math.ceil(limit / 2));
  const tactics = new Set(selected.map((turn) => turn.tactics));
  for (const turn of turns) {
    if (selected.length >= limit) break;
    if (!tactics.has(turn.tactics)) { selected.push(turn); tactics.add(turn.tactics); }
  }
  for (const turn of turns) {
    if (selected.length >= limit) break;
    if (!selected.includes(turn)) selected.push(turn);
  }
  return selected.sort((a, b) => b.score - a.score || a.actions.length - b.actions.length);
}

/** Planejamento adversarial determinístico, usando as mesmas regras e recursos do jogador. */
export function planEnemyTurn(initial: BattleState): BattleAction[] {
  if (initial.status !== 'active') return [];
  const perspective = initial.activeSide;
  const turnCache = new Map<string, PlannedTurn[]>();
  const exactScores = new Map<string, number>();
  const potentials = new Map<string, number>();
  const budgetExceeded = Symbol('battle-ai-budget');
  let explored = 0;
  let searched = 0;

  function enumerate(state: BattleState, root = false) {
    const cacheKey = positionKey(state);
    const cached = turnCache.get(cacheKey);
    if (cached) return cached;
    const side = state.activeSide;
    const initialTeam = state.teams[side];
    const actions: BattleAction[] = [];
    const visited = new Set<string>();
    const positions = new Map<string, PlannedTurn>();
    function consumeSimulation() {
      if (!root && explored >= MAX_SEARCH_POSITIONS) throw budgetExceeded;
      explored++;
    }

    function visit(simulated: BattleState, used: number) {
      const key = `${used}:${positionKey(simulated)}`;
      if (visited.has(key)) return;
      visited.add(key);
      // A troca real de turno inclui expiração de efeitos, sangramento, energia e transformação.
      consumeSimulation();
      const next = simulated.status === 'active' ? executeTurn(simulated, []).state : simulated;
      const nextKey = positionKey(next);
      const previous = positions.get(nextKey);
      if (!previous || actions.length < previous.actions.length) {
        const tactics = [...new Set(actions.flatMap((action) => state.abilities[action.abilityId].effects.map((effect) =>
          `${effect.kind}:${action.targetId ?? (state.abilities[action.abilityId].target === 'self' ? action.actorId : state.abilities[action.abilityId].target)}`)))].sort().join(',');
        positions.set(nextKey, { actions: actions.slice(), state: next, score: evaluate(next, side, potentials), tactics });
      }
      if (simulated.status !== 'active') return;
      const team = simulated.teams[side];
      for (const [index, actor] of team.units.entries()) {
        if (used & (1 << index) || initialTeam.units[index].hp <= 0 || actor.hp <= 0 || actor.abilitiesBlockedExpiresAt != null || actor.concentrationExpiresAt != null) continue;
        for (const id of actor.abilityIds) {
          const ability = simulated.abilities[id];
          if (!ability || ability.energyCost > team.energy) continue;
          if (ability.target === 'self' && !canReceiveAbility(actor, ability)) continue;
          if (ability.target === 'all-allies' && !team.units.some((unit) => unit.hp > 0 && canReceiveAbility(unit, ability))) continue;
          if (actor.attackBlockedExpiresAt != null && ability.effects.some((effect) =>
            effect.kind === 'damage' || effect.kind === 'drain' || effect.kind === 'bleed' || effect.kind === 'death-curse')) continue;
          const targets = ability.target === 'enemy' ? simulated.teams[other(side)].units.filter((unit) => unit.hp > 0)
            : ability.target === 'ally' ? team.units.filter((unit, targetIndex) => unit.hp > 0 && initialTeam.units[targetIndex].hp > 0 && canReceiveAbility(unit, ability))
              : ability.target === 'defeated-ally' ? team.units.filter((unit, targetIndex) => unit.hp === 0 && initialTeam.units[targetIndex].hp === 0)
                : [undefined];
          for (const target of targets) {
            const action = { actorId: actor.id, abilityId: id, ...(target ? { targetId: target.id } : {}) };
            actions.push(action);
            // Prefixos já válidos podem ser estendidos sem recalcular as ações anteriores.
            consumeSimulation();
            visit(previewActions(simulated, [action]).state, used | (1 << index));
            actions.pop();
          }
        }
      }
    }

    visit(state, 0);
    const ranked = [...positions.values()].sort((a, b) => b.score - a.score || a.actions.length - b.actions.length);
    // Só os estados da fronteira são guardados; os demais são descartados entre turnos.
    const choices = shortlist(ranked, ROOT_CHOICES);
    turnCache.set(cacheKey, choices);
    return choices;
  }

  function search(state: BattleState, depth: number, alpha: number, beta: number): number {
    // Cache hits still consume work: cap traversal even in cyclic healing endgames.
    if (++searched > MAX_SEARCH_NODES) throw budgetExceeded;
    if (state.status !== 'active') {
      const score = evaluate(state, perspective, potentials);
      return score + Math.sign(score) * depth * 1_000;
    }
    if (depth === 0) return evaluate(state, perspective, potentials);
    const key = `${depth}:${positionKey(state)}`;
    const cached = exactScores.get(key);
    if (cached !== undefined) return cached;
    const originalAlpha = alpha, originalBeta = beta;
    const choices = enumerate(state);
    // A última camada usa o melhor combo da enumeração completa, sem aprofundar outra resposta.
    if (depth === 1) return evaluate(choices[0].state, perspective, potentials);
    const maximizing = state.activeSide === perspective;
    let best = maximizing ? -Infinity : Infinity;
    const fighters = state.teams.player.units.filter((unit) => unit.hp > 0).length
      + state.teams.enemy.units.filter((unit) => unit.hp > 0).length;
    // Smaller endgames can afford wider replies instead of discarding defenses.
    for (const turn of shortlist(choices, fighters <= 3 ? ROOT_CHOICES : REPLY_CHOICES)) {
      const score = search(turn.state, depth - 1, alpha, beta);
      best = maximizing ? Math.max(best, score) : Math.min(best, score);
      if (maximizing) alpha = Math.max(alpha, best);
      else beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    // Fail-low/high results are bounds, not exact values reusable in another window.
    if (best > originalAlpha && best < originalBeta) exactScores.set(key, best);
    return best;
  }

  let choices = enumerate(initial, true);
  // Não prepara suporte quando já existe um combo que encerra a partida.
  if (choices[0].score === WIN_SCORE) return choices[0].actions;
  let selected = choices[0].actions;
  for (let depth = 2; depth <= MAX_DEPTH; depth++) {
    let best = -Infinity;
    let candidate = selected;
    const ranked: { turn: PlannedTurn; score: number }[] = [];
    try {
      for (const turn of choices) {
        const score = search(turn.state, depth - 1, best, Infinity);
        ranked.push({ turn, score });
        // A bounded alpha-beta tie must not replace the confirmed best line.
        if (score > best) { best = score; candidate = turn.actions; }
      }
    } catch (error) {
      if (error !== budgetExceeded) throw error;
      break;
    }
    // Only publish a completed iteration, never a partially analyzed root beam.
    selected = candidate;
    choices = ranked.sort((a, b) => b.score - a.score || b.turn.score - a.turn.score
      || a.turn.actions.length - b.turn.actions.length).map((entry) => entry.turn);
  }
  return selected;
}
