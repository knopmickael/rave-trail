import type { AbilityDefinition } from '../content/abilities.js';
import type { UnitDefinition } from '../content/units.js';
import { planEnemyTurn } from './battle-ai.js';

export { planEnemyTurn };

export type BattleSide = 'player' | 'enemy';
export const TURN_DURATION_MS = 45_000;
export const BOT_THINK_MS = 7_000;
export interface ActiveCurse {
  readonly casterId: string;
  readonly abilityId: string;
  readonly casterDefeats: number;
  readonly expiresAfterTeamTurn: number;
}
export interface Fighter {
  id: string;
  unitId: string;
  name: string;
  portrait: string;
  hp: number;
  maxHp: number;
  wasDefeated?: boolean;
  defeatCount?: number;
  curses?: readonly ActiveCurse[];
  abilityIds: readonly string[];
  guardExpiresAt: number | null;
  guardAbilityId?: string | null;
  guardReduction?: number | null;
  guardHealPerTurn?: number | null;
  guardExpiresAfterEnemyTurn?: number | null;
  bleedTurns?: number;
  bleedAmount?: number;
  invulnerableExpiresAt?: number | null;
  invulnerableExpiresAfterEnemyTurn?: number | null;
  attackBlockedExpiresAt?: number | null;
  attackBlockAbilityId?: string | null;
  abilitiesBlockedExpiresAt?: number | null;
  abilityBlockAbilityId?: string | null;
  shieldsBlockedExpiresAt?: number | null;
  shieldBlockAbilityId?: string | null;
  deathWardAbilityId?: string | null;
  damageBoostAmount?: number;
  damageBoostStartsAt?: number | null;
  damageBoostExpiresAt?: number | null;
  burnExpiresAt?: number | null;
  burnAbilityId?: string | null;
  reflectionExpiresAt?: number | null;
  reflectionPercent?: number | null;
  reflectionAbilityId?: string | null;
  reflectionExpiresAfterEnemyTurn?: number | null;
  concentrationExpiresAt?: number | null;
  concentrationAbilityId?: string | null;
}
export interface BattleTeam { units: Fighter[]; energy: number; turns: number; extraTurns: number }
export interface BattleState {
  teams: Record<BattleSide, BattleTeam>;
  abilities: Record<string, AbilityDefinition>;
  activeSide: BattleSide;
  turn: number;
  status: 'active' | 'victory' | 'defeat' | 'abandoned';
  pendingTransformation?: { actorId: string; unit: Pick<UnitDefinition, 'id' | 'name' | 'portrait' | 'maxHp' | 'abilityIds'> };
}
export interface BattleAction { actorId: string; abilityId: string; targetId?: string }
export interface BattleCombo { side: BattleSide; actions: BattleAction[] }
export interface BattleEvent {
  message: string;
  kind: 'damage' | 'heal' | 'energy' | 'guard' | 'miss' | 'turn' | 'defeated' | 'result' | 'transform';
  actionId?: string;
  actorId?: string;
  abilityId?: string;
  targetIds?: string[];
}
// Batalhas rápidas não pertencem a um encontro de campanha.
export interface BattleRecord {
  id: string; encounterId: string | null; revision: number; state: BattleState; log?: BattleEvent[];
  combo?: BattleCombo | null;
  turnDeadlineAt?: string | null;
  botActsAt?: string | null;
}
export interface BattleTurnResult { battle: BattleRecord; events: BattleEvent[] }
export class BattleRuleError extends Error {}
const other = (side: BattleSide): BattleSide => side === 'player' ? 'enemy' : 'player';
const clamp = (value: number, maximum: number) => Math.max(0, Math.min(maximum, value));

function isAttackAbility(ability: AbilityDefinition) {
  return ability.effects.some((effect) => effect.kind === 'damage' || effect.kind === 'drain' || effect.kind === 'bleed' || effect.kind === 'death-curse');
}

const positiveEffects = new Set(['heal', 'guard', 'invulnerable', 'prevent-defeat', 'damage-boost', 'damage-reflection', 'concentration']);
export function canReceiveAbility(unit: Fighter, ability: AbilityDefinition) {
  if (!['ally', 'self', 'all-allies'].includes(ability.target)) return true;
  if (unit.shieldsBlockedExpiresAt != null && ability.effects.some((effect) => effect.kind === 'guard' || effect.kind === 'invulnerable')) return false;
  return unit.burnExpiresAt == null || !ability.effects.some((effect) => positiveEffects.has(effect.kind));
}

function guardReduction(state: BattleState, unit: Fighter) {
  if (typeof unit.guardReduction === 'number') return unit.guardReduction;
  const ability = unit.guardAbilityId ? state.abilities[unit.guardAbilityId] : undefined;
  const effect = ability?.effects.find((entry) => entry.kind === 'guard');
  return effect?.kind === 'guard' ? effect.reduction : 10;
}

export function damageBonus(unit: Fighter, teamTurns: number) {
  return unit.damageBoostStartsAt != null && unit.damageBoostExpiresAt != null
    && unit.damageBoostStartsAt <= teamTurns && unit.damageBoostExpiresAt > teamTurns ? unit.damageBoostAmount ?? 0 : 0;
}

function clearGuard(unit: Fighter) {
  unit.guardExpiresAt = null;
  unit.guardAbilityId = null;
  unit.guardReduction = null;
  unit.guardHealPerTurn = null;
  unit.guardExpiresAfterEnemyTurn = null;
}

function clearShields(unit: Fighter) {
  clearGuard(unit);
  unit.invulnerableExpiresAt = null;
  unit.invulnerableExpiresAfterEnemyTurn = null;
}

function clearEffects(unit: Fighter) {
  clearGuard(unit);
  unit.bleedTurns = 0;
  unit.bleedAmount = 0;
  unit.invulnerableExpiresAt = null;
  unit.invulnerableExpiresAfterEnemyTurn = null;
  unit.attackBlockedExpiresAt = null;
  unit.attackBlockAbilityId = null;
  unit.abilitiesBlockedExpiresAt = null;
  unit.abilityBlockAbilityId = null;
  unit.shieldsBlockedExpiresAt = null;
  unit.shieldBlockAbilityId = null;
  unit.deathWardAbilityId = null;
  unit.damageBoostAmount = 0;
  unit.damageBoostStartsAt = null;
  unit.damageBoostExpiresAt = null;
  unit.burnExpiresAt = null;
  unit.burnAbilityId = null;
  unit.reflectionExpiresAt = null;
  unit.reflectionPercent = null;
  unit.reflectionAbilityId = null;
  unit.reflectionExpiresAfterEnemyTurn = null;
  unit.concentrationExpiresAt = null;
  unit.concentrationAbilityId = null;
  unit.curses = [];
}

function markDefeated(unit: Fighter) {
  unit.wasDefeated = true;
  unit.defeatCount = (unit.defeatCount ?? 0) + 1;
  unit.concentrationExpiresAt = null;
  unit.concentrationAbilityId = null;
}

function pruneCurses(state: BattleState, events: BattleEvent[]) {
  const fighters = [...state.teams.player.units, ...state.teams.enemy.units];
  for (const unit of fighters) {
    if (!unit.curses?.length) continue;
    unit.curses = unit.curses.filter((curse) => {
      const caster = fighters.find((fighter) => fighter.id === curse.casterId);
      const active = unit.hp > 0 && caster && caster.hp > 0 && (caster.defeatCount ?? 0) === curse.casterDefeats;
      if (!active) events.push({ kind: 'guard', abilityId: curse.abilityId, targetIds: [unit.id], message: `A maldição sobre ${unit.name} foi cancelada.` });
      return active;
    });
  }
}

function copyState(state: BattleState): BattleState {
  return { ...state, teams: {
    player: { ...state.teams.player, units: state.teams.player.units.map((unit) => ({ ...unit })) },
    enemy: { ...state.teams.enemy, units: state.teams.enemy.units.map((unit) => ({ ...unit })) },
  } };
}

function heal(unit: Fighter, amount: number, events: BattleEvent[], metadata: Pick<BattleEvent, 'actionId' | 'actorId' | 'abilityId' | 'targetIds'>) {
  if (unit.hp <= 0) return;
  if (unit.burnExpiresAt != null) {
    events.push({ kind: 'guard', message: `A queimadura impede a cura de ${unit.name}.`, ...metadata });
    return;
  }
  const recovered = Math.min(amount, unit.maxHp - unit.hp);
  unit.hp += recovered;
  events.push({ kind: 'heal', message: `${unit.name} recupera ${recovered} HP.`, ...metadata });
}

function takeDamage(unit: Fighter, amount: number, events: BattleEvent[], metadata: Pick<BattleEvent, 'actionId' | 'actorId' | 'abilityId' | 'targetIds'>) {
  const previousHp = unit.hp;
  unit.hp = clamp(unit.hp - amount, unit.maxHp);
  if (unit.hp === 0 && unit.deathWardAbilityId) {
    unit.hp = 1;
    const abilityId = unit.deathWardAbilityId;
    unit.deathWardAbilityId = null;
    events.push({ kind: 'guard', message: `A Benção divina impede a morte de ${unit.name}: resta 1 HP.`, ...metadata, abilityId });
  }
  if (unit.hp === 0) {
    markDefeated(unit);
  }
  return previousHp - unit.hp;
}

function reflectDamage(state: BattleState, actor: Fighter, target: Fighter, damage: number, events: BattleEvent[], actionId: string) {
  if (target.reflectionExpiresAt == null || damage <= 0 || actor.hp <= 0) return;
  const reflected = Math.floor(damage * (target.reflectionPercent ?? 0) / 100);
  if (reflected <= 0) return;
  const metadata = { actionId: `${actionId}:reflection:${target.id}`, actorId: target.id, abilityId: target.reflectionAbilityId ?? undefined, targetIds: [actor.id] };
  if (actor.invulnerableExpiresAt != null) {
    events.push({ kind: 'guard', message: `${actor.name} está invulnerável e não recebe o dano refletido.`, ...metadata });
    return;
  }
  const reduction = actor.guardExpiresAt == null ? 0 : guardReduction(state, actor);
  // Reflected damage is applied directly, never through this reaction again.
  const applied = takeDamage(actor, Math.max(0, reflected - reduction), events, metadata);
  events.push({ kind: 'damage', message: `${target.name} reflete ${applied} de dano em ${actor.name}.`, ...metadata });
  if (actor.hp === 0) events.push({ kind: 'defeated', message: `${actor.name} foi derrotado.`, ...metadata });
}

function result(state: BattleState, events: BattleEvent[]) {
  if (state.teams.enemy.units.every((unit) => unit.hp === 0)) state.status = 'victory';
  else if (state.teams.player.units.every((unit) => unit.hp === 0)) state.status = 'defeat';
  if (state.status !== 'active') events.push({ kind: 'result', message: state.status === 'victory' ? 'Vitória!' : 'Derrota.' });
}

function beginTurn(state: BattleState, side: BattleSide, events: BattleEvent[]) {
  state.activeSide = side;
  state.turn++;
  const team = state.teams[side];
  team.turns++;
  team.energy = clamp(team.energy + 15, 100);
  for (const unit of team.units) {
    if (unit.shieldsBlockedExpiresAt != null && unit.shieldsBlockedExpiresAt <= team.turns) {
      unit.shieldsBlockedExpiresAt = null; unit.shieldBlockAbilityId = null;
      events.push({ kind: 'guard', message: `${unit.name} pode voltar a receber escudos.`, targetIds: [unit.id] });
    }
    if (unit.burnExpiresAt != null && unit.burnExpiresAt <= team.turns) {
      unit.burnExpiresAt = null; unit.burnAbilityId = null;
      events.push({ kind: 'guard', message: `A queimadura de ${unit.name} expirou.`, targetIds: [unit.id] });
    }
    if (unit.concentrationExpiresAt != null && unit.concentrationExpiresAt <= team.turns) {
      const abilityId = unit.concentrationAbilityId ?? undefined;
      unit.concentrationExpiresAt = null; unit.concentrationAbilityId = null;
      if (unit.hp > 0) {
        team.energy = 100;
        events.push({ kind: 'energy', message: `${unit.name} concluiu a concentração: energia da equipe completa (100).`, abilityId, targetIds: [unit.id] });
      }
    }
    // O último tick pertence ao turno de expiração. A cura é parte do escudo,
    // portanto removê-lo ou substituí-lo também cancela os ticks restantes.
    if (unit.guardExpiresAfterEnemyTurn == null && unit.hp > 0 && unit.guardExpiresAt !== null && unit.guardExpiresAt >= team.turns && (unit.guardHealPerTurn ?? 0) > 0) {
      heal(unit, unit.guardHealPerTurn!, events, { abilityId: unit.guardAbilityId ?? undefined, targetIds: [unit.id] });
    }
    if (unit.guardExpiresAfterEnemyTurn == null && unit.guardExpiresAt !== null && unit.guardExpiresAt <= team.turns) {
      clearGuard(unit);
      events.push({ kind: 'guard', message: `A Guarda de ${unit.name} expirou.` });
    }
    if (unit.attackBlockedExpiresAt != null && unit.attackBlockedExpiresAt <= team.turns) {
      unit.attackBlockedExpiresAt = null;
      unit.attackBlockAbilityId = null;
      events.push({ kind: 'guard', message: `${unit.name} pode voltar a atacar.` });
    }
    if (unit.abilitiesBlockedExpiresAt != null && unit.abilitiesBlockedExpiresAt <= team.turns) {
      unit.abilitiesBlockedExpiresAt = null;
      unit.abilityBlockAbilityId = null;
      events.push({ kind: 'guard', message: `${unit.name} pode voltar a usar habilidades.` });
    }
    if (unit.damageBoostExpiresAt != null && unit.damageBoostExpiresAt <= team.turns) {
      unit.damageBoostAmount = 0;
      unit.damageBoostStartsAt = null;
      unit.damageBoostExpiresAt = null;
      events.push({ kind: 'guard', message: `A Força interna de ${unit.name} expirou.` });
    }
  }
  // A invulnerabilidade protege contra o turno da equipe adversária; por isso,
  // seu prazo é contado no relógio dessa equipe e expira no início do turno dela.
  for (const unit of state.teams[other(side)].units) {
    if (unit.reflectionExpiresAt != null && unit.reflectionExpiresAt <= team.turns) {
      unit.reflectionExpiresAt = null; unit.reflectionPercent = null; unit.reflectionAbilityId = null;
      events.push({ kind: 'guard', message: `A reflexão de dano de ${unit.name} expirou.`, targetIds: [unit.id] });
    }
    if (unit.invulnerableExpiresAt != null && unit.invulnerableExpiresAt <= team.turns) {
      unit.invulnerableExpiresAt = null;
      events.push({ kind: 'guard', message: `A invulnerabilidade de ${unit.name} expirou.` });
    }
  }
  const bleeding = team.units.some((unit) => unit.hp > 0 && (unit.bleedTurns ?? 0) > 0);
  for (const unit of team.units) {
    if (unit.hp <= 0 || (unit.bleedTurns ?? 0) <= 0) continue;
    if (unit.invulnerableExpiresAt == null) {
      const damage = takeDamage(unit, unit.bleedAmount ?? 0, events, { targetIds: [unit.id] });
      events.push({ kind: 'damage', message: `${unit.name} sofre ${damage} de dano de sangramento.`, targetIds: [unit.id] });
      if (unit.hp === 0) events.push({ kind: 'defeated', message: `${unit.name} foi derrotado.`, targetIds: [unit.id] });
    } else {
      events.push({ kind: 'guard', message: `${unit.name} está invulnerável: o sangramento não causa dano.`, targetIds: [unit.id] });
    }
    unit.bleedTurns = (unit.bleedTurns ?? 0) - 1;
    if (unit.bleedTurns <= 0) {
      unit.bleedTurns = 0;
      unit.bleedAmount = 0;
    }
  }
  pruneCurses(state, events);
  if (bleeding) result(state, events);
  // Compatibilidade com partidas antigas que ainda possuem uma transformação pendente.
  // A substituição preserva o slot, o HP proporcional e os efeitos ativos.
  if (side === 'player' && state.teams.enemy.turns > 0 && state.pendingTransformation) {
    const { actorId, unit } = state.pendingTransformation;
    const actor = team.units.find((entry) => entry.id === actorId);
    if (actor && actor.hp > 0) {
      const previousName = actor.name;
      actor.hp = Math.max(1, Math.ceil(actor.hp * unit.maxHp / actor.maxHp));
      actor.unitId = unit.id;
      actor.name = unit.name;
      actor.portrait = unit.portrait;
      actor.maxHp = unit.maxHp;
      actor.abilityIds = [...unit.abilityIds];
      delete state.pendingTransformation;
      events.push({ kind: 'transform', actorId: actor.id, targetIds: [actor.id],
        message: `${previousName} despertou como ${unit.name}!` });
    }
  }
  events.push({ kind: 'turn', message: `${side === 'player' ? 'Sua equipe' : 'Equipe inimiga'} inicia o turno ${state.turn}: +15 de energia (total ${team.energy}).` });
}

function finishTurn(state: BattleState, side: BattleSide, events: BattleEvent[]) {
  pruneCurses(state, events);
  const turn = state.teams[side].turns;
  for (const unit of state.teams[other(side)].units) {
    if (unit.guardExpiresAfterEnemyTurn != null) {
      if (unit.hp > 0 && unit.guardExpiresAt != null && unit.guardExpiresAfterEnemyTurn >= turn && (unit.guardHealPerTurn ?? 0) > 0) {
        heal(unit, unit.guardHealPerTurn!, events, { abilityId: unit.guardAbilityId ?? undefined, targetIds: [unit.id] });
      }
      if (unit.guardExpiresAfterEnemyTurn <= turn) {
        clearGuard(unit);
        events.push({ kind: 'guard', message: `A Guarda de ${unit.name} expirou.`, targetIds: [unit.id] });
      }
    }
    if (unit.invulnerableExpiresAfterEnemyTurn != null && unit.invulnerableExpiresAfterEnemyTurn <= turn) {
      unit.invulnerableExpiresAt = null; unit.invulnerableExpiresAfterEnemyTurn = null;
      events.push({ kind: 'guard', message: `A invulnerabilidade de ${unit.name} expirou.`, targetIds: [unit.id] });
    }
    if (unit.reflectionExpiresAfterEnemyTurn != null && unit.reflectionExpiresAfterEnemyTurn <= turn) {
      unit.reflectionExpiresAt = null; unit.reflectionExpiresAfterEnemyTurn = null;
      unit.reflectionPercent = null; unit.reflectionAbilityId = null;
      events.push({ kind: 'guard', message: `A reflexão de dano de ${unit.name} expirou.`, targetIds: [unit.id] });
    }
  }
  for (const unit of state.teams[side].units) {
    const curse = unit.curses?.find((entry) => entry.expiresAfterTeamTurn <= turn);
    if (unit.hp <= 0 || !curse) continue;
    unit.hp = 0; markDefeated(unit);
    events.push({ kind: 'defeated', actionId: `${side}:${state.turn}:curse:${curse.casterId}:${unit.id}`,
      actorId: curse.casterId, abilityId: curse.abilityId, targetIds: [unit.id],
      message: `${unit.name} foi eliminado pela Maldição da Fenix.` });
  }
  pruneCurses(state, events);
  result(state, events);
}

export function createBattle(player: readonly UnitDefinition[], enemy: readonly UnitDefinition[], abilities: readonly AbilityDefinition[]): BattleState {
  if (player.length < 1 || player.length > 3 || enemy.length < 1 || enemy.length > 3) throw new BattleRuleError('Equipes devem ter de uma a três unidades.');
  if (new Set(player.map((unit) => unit.id)).size !== player.length) throw new BattleRuleError('Não repita a mesma unidade na equipe.');
  const makeTeam = (units: readonly UnitDefinition[], side: BattleSide): BattleTeam => ({
    energy: 0, turns: 0, extraTurns: 0,
    units: units.map((unit, index) => ({ id: `${side}-${index}`, unitId: unit.id, name: unit.name, portrait: unit.portrait,
      hp: unit.maxHp, maxHp: unit.maxHp, wasDefeated: false, defeatCount: 0, abilityIds: [...unit.abilityIds], guardExpiresAt: null, guardReduction: null, guardHealPerTurn: null,
      bleedTurns: 0, bleedAmount: 0, invulnerableExpiresAt: null, attackBlockedExpiresAt: null,
      abilitiesBlockedExpiresAt: null, abilityBlockAbilityId: null,
      deathWardAbilityId: null,
      damageBoostAmount: 0, damageBoostStartsAt: null, damageBoostExpiresAt: null })),
  });
  const state: BattleState = { teams: { player: makeTeam(player, 'player'), enemy: makeTeam(enemy, 'enemy') },
    abilities: Object.fromEntries(abilities.map((ability) => [ability.id, { ...ability, effects: ability.effects.map((effect) => ({ ...effect })) }])),
    activeSide: 'player', turn: 0, status: 'active' };
  beginTurn(state, 'player', []);
  return state;
}

/** Simula a fila inteira sem trocar de turno. Usada pela previsão visual e pela resolução oficial. */
export function previewActions(initial: BattleState, actions: readonly BattleAction[]) {
  if (initial.status !== 'active') throw new BattleRuleError('Esta batalha já terminou.');
  const state = copyState(initial);
  const events: BattleEvent[] = [];
  const energyAfter: number[] = [];
  const side = state.activeSide;
  const team = state.teams[side];
  const enemy = state.teams[other(side)];
  const acted = new Set<string>();
  if (actions.length > team.units.length) throw new BattleRuleError('A fila tem mais ações do que personagens.');
  // A validade inicial dos alvos é verificada antes de qualquer ação, permitindo MISS por excesso de dano no combo.
  for (const action of actions) {
    const actor = initial.teams[side].units.find((unit) => unit.id === action.actorId);
    const ability = state.abilities[action.abilityId];
    if (!actor || actor.hp <= 0 || !actor.abilityIds.includes(action.abilityId) || !ability) throw new BattleRuleError('Personagem ou habilidade inválidos.');
    if (acted.has(actor.id)) throw new BattleRuleError('Cada personagem pode usar somente uma habilidade por turno.');
    acted.add(actor.id);
    if (actor.abilitiesBlockedExpiresAt != null || actor.concentrationExpiresAt != null) {
      throw new BattleRuleError(`${actor.name} está impedido de usar habilidades neste turno.`);
    }
    if (actor.attackBlockedExpiresAt != null && isAttackAbility(ability)) {
      throw new BattleRuleError(`${actor.name} está impedido de atacar neste turno.`);
    }
    if (ability.target === 'enemy' || ability.target === 'ally') {
      const targets = initial.teams[ability.target === 'enemy' ? other(side) : side].units;
      if (!targets.some((unit) => unit.id === action.targetId && unit.hp > 0)) throw new BattleRuleError('Escolha um alvo vivo e válido.');
      const target = targets.find((unit) => unit.id === action.targetId)!;
      if (!canReceiveAbility(target, ability)) throw new BattleRuleError(target.burnExpiresAt != null
        ? 'A queimadura impede que este alvo receba curas ou fortalecimentos.' : 'Este alvo está impedido de receber novos escudos.');
    } else if (ability.target === 'defeated-ally') {
      if (!initial.teams[side].units.some((unit) => unit.id === action.targetId && unit.hp === 0)) throw new BattleRuleError('Escolha um aliado derrotado e válido.');
    } else if (ability.target === 'self') {
      if (action.targetId !== undefined && action.targetId !== actor.id) throw new BattleRuleError('Esta habilidade protege somente o próprio usuário.');
      if (!canReceiveAbility(actor, ability)) throw new BattleRuleError(actor.burnExpiresAt != null
        ? 'A queimadura impede que este alvo receba curas ou fortalecimentos.' : 'Este alvo está impedido de receber novos escudos.');
    } else if (action.targetId !== undefined) throw new BattleRuleError('Esta habilidade não exige um alvo individual.');
    if (ability.target === 'all-allies' && !initial.teams[side].units.some((unit) => unit.hp > 0 && canReceiveAbility(unit, ability))) {
      throw new BattleRuleError('Não há aliados aptos para esta habilidade.');
    }
  }
  for (const [actionIndex, action] of actions.entries()) {
    if (state.status !== 'active') break;
    const actor = team.units.find((unit) => unit.id === action.actorId)!;
    const ability = state.abilities[action.abilityId];
    if (actor.hp <= 0) continue;
    if (team.energy < ability.energyCost) throw new BattleRuleError(`Energia insuficiente para ${ability.name}. Ajuste a ordem do combo.`);
    team.energy -= ability.energyCost;
    const actionId = `${side}:${state.turn}:${actionIndex}`;
    const metadata = { actionId, actorId: actor.id, abilityId: ability.id };
    const targets = ability.target === 'enemy' ? enemy.units.filter((unit) => unit.id === action.targetId)
      : ability.target === 'ally' || ability.target === 'defeated-ally' ? team.units.filter((unit) => unit.id === action.targetId)
        : ability.target === 'self' ? [actor]
          : ability.target === 'all-enemies' ? enemy.units.filter((unit) => unit.hp > 0)
            : ability.target === 'all-allies' ? team.units.filter((unit) => unit.hp > 0 && canReceiveAbility(unit, ability)) : [];
    const targetIds = targets.map((target) => target.id);
    events.push({ kind: 'energy', message: `${actor.name}: ${ability.name} (−${ability.energyCost} energia).`, ...metadata, targetIds });
    if (targets.length === 1 && (ability.target === 'defeated-ally' ? targets[0].hp > 0 : targets[0].hp <= 0)) {
      events.push({ kind: 'miss', message: `${actor.name}: MISS — ${targets[0].name} ${ability.target === 'defeated-ally' ? 'já está vivo' : 'já foi derrotado'}. O custo foi mantido.`, ...metadata, targetIds });
    } else {
      for (const effect of ability.effects) {
        if (actor.hp <= 0) break;
        if (effect.kind === 'restore-energy') {
          const recovered = Math.min(effect.amount, 100 - team.energy);
          team.energy += recovered;
          events.push({ kind: 'energy', message: `${actor.name} recupera ${recovered} de energia para a equipe.`, ...metadata, targetIds });
        } else if (effect.kind === 'extra-turn') {
          team.extraTurns += effect.count;
          events.push({ kind: 'turn', message: `${actor.name} concede ${effect.count} turno adicional à equipe.`, ...metadata, targetIds });
        } else for (const target of targets) {
          if (actor.hp <= 0) break;
          const targetMetadata = { ...metadata, targetIds: [target.id] };
          if (effect.kind === 'revive') {
            if (target.hp === 0) {
              target.hp = Math.max(1, Math.floor(target.maxHp * effect.hpRatio));
              clearEffects(target);
              events.push({ kind: 'heal', message: `${target.name} retorna dos mortos com ${target.hp} HP.`, ...targetMetadata });
            }
            continue;
          }
          if (target.hp <= 0) continue;
          if (effect.kind === 'damage' || effect.kind === 'drain') {
            let appliedDamage = 0;
            if (target.invulnerableExpiresAt != null) {
              events.push({ kind: 'guard', message: `${target.name} está invulnerável e não recebe dano.`, ...targetMetadata });
            } else {
              const reduction = target.guardExpiresAt === null ? 0 : guardReduction(state, target);
              appliedDamage = takeDamage(target, Math.max(0, effect.amount + damageBonus(actor, team.turns) - reduction), events, targetMetadata);
              events.push({ kind: 'damage', message: `${target.name} recebe ${appliedDamage} de dano.`, ...targetMetadata });
              if (effect.kind === 'damage' && appliedDamage > 0 && (effect.energyDrain ?? 0) > 0) {
                const targetTeam = team.units.includes(target) ? team : enemy;
                const lost = Math.min(targetTeam.energy, effect.energyDrain!);
                targetTeam.energy -= lost;
                events.push({ kind: 'energy', message: `A equipe de ${target.name} perde ${lost} de energia.`, ...targetMetadata });
              }
              if (target.hp === 0) events.push({ kind: 'defeated', message: `${target.name} foi derrotado.`, ...targetMetadata });
              reflectDamage(state, actor, target, appliedDamage, events, actionId);
            }
            if (effect.kind === 'drain' && actor.hp > 0) heal(actor, appliedDamage, events, metadata);
          } else if (effect.kind === 'heal') {
            heal(target, effect.amount, events, targetMetadata);
          } else if (effect.kind === 'prevent-defeat') {
            target.deathWardAbilityId = ability.id;
            events.push({ kind: 'guard', message: `${target.name} recebeu Benção divina contra o próximo dano fatal.`, ...targetMetadata });
          } else if (effect.kind === 'guard') {
            if (target.burnExpiresAt != null || target.shieldsBlockedExpiresAt != null) {
              events.push({ kind: 'guard', message: `Um efeito ativo impede que ${target.name} receba Guarda.`, ...targetMetadata });
              continue;
            }
            const opposing = team.units.includes(target) ? enemy : team;
            target.guardExpiresAfterEnemyTurn = opposing.turns + effect.teamTurns;
            target.guardExpiresAt = target.guardExpiresAfterEnemyTurn + 1;
            target.guardAbilityId = ability.id;
            target.guardReduction = effect.reduction;
            target.guardHealPerTurn = effect.healPerTurn ?? null;
            events.push({ kind: 'guard', message: `Guarda aplicada em ${target.name}: −${effect.reduction} por golpe, por ${effect.teamTurns} turnos.`, ...targetMetadata });
          } else if (effect.kind === 'dispel-shields') {
            clearShields(target);
            events.push({ kind: 'guard', message: `Os escudos de ${target.name} foram removidos.`, ...targetMetadata });
          } else if (effect.kind === 'shield-block') {
            const targetTeam = team.units.includes(target) ? team : enemy;
            target.shieldsBlockedExpiresAt = targetTeam.turns + 1 + effect.teamTurns;
            target.shieldBlockAbilityId = ability.id;
            events.push({ kind: 'guard', message: `${target.name} não poderá receber escudos durante ${effect.teamTurns} turnos da equipe.`, ...targetMetadata });
          } else if (effect.kind === 'ability-block') {
            const targetTeam = team.units.includes(target) ? team : enemy;
            target.abilitiesBlockedExpiresAt = targetTeam.turns + 1 + effect.teamTurns;
            target.abilityBlockAbilityId = ability.id;
            events.push({ kind: 'guard', message: `${target.name} não poderá usar habilidades durante ${effect.teamTurns} turno(s).`, ...targetMetadata });
          } else if (effect.kind === 'bleed') {
            target.bleedTurns = effect.turns;
            target.bleedAmount = effect.amount + damageBonus(actor, team.turns);
            events.push({ kind: 'damage', message: `${target.name} está sangrando: ${target.bleedAmount} de dano por ${effect.turns} turnos.`, ...targetMetadata });
          } else if (effect.kind === 'invulnerable') {
            if (target.burnExpiresAt != null || target.shieldsBlockedExpiresAt != null) {
              events.push({ kind: 'guard', message: `Um efeito ativo impede que ${target.name} receba Invulnerabilidade.`, ...targetMetadata });
              continue;
            }
            const opposingTeam = state.teams[other(side)];
            target.invulnerableExpiresAt = opposingTeam.turns + 1 + effect.teamTurns;
            target.invulnerableExpiresAfterEnemyTurn = opposingTeam.turns + effect.teamTurns;
            events.push({ kind: 'guard', message: `${target.name} ficará invulnerável no próximo turno inimigo.`, ...targetMetadata });
          } else if (effect.kind === 'attack-block') {
            const targetTeam = team.units.includes(target) ? team : enemy;
            target.attackBlockedExpiresAt = targetTeam.turns + 1 + effect.teamTurns;
            target.attackBlockAbilityId = ability.id;
            events.push({ kind: 'guard', message: `${target.name} não poderá atacar durante ${effect.teamTurns} turno(s).`, ...targetMetadata });
          } else if (effect.kind === 'burn') {
            clearShields(target);
            const targetTeam = team.units.includes(target) ? team : enemy;
            target.burnExpiresAt = targetTeam.turns + 1 + effect.teamTurns;
            target.burnAbilityId = ability.id;
            events.push({ kind: 'guard', message: `${target.name} sofre queimadura: não recebe curas nem novos escudos por ${effect.teamTurns} turnos da equipe.`, ...targetMetadata });
          } else if (effect.kind === 'damage-reflection') {
            target.reflectionExpiresAt = state.teams[other(side)].turns + 1 + effect.teamTurns;
            target.reflectionExpiresAfterEnemyTurn = state.teams[other(side)].turns + effect.teamTurns;
            target.reflectionPercent = effect.percent;
            target.reflectionAbilityId = ability.id;
            events.push({ kind: 'guard', message: `${target.name} reflete ${effect.percent}% do dano direto nos próximos ${effect.teamTurns} turnos inimigos.`, ...targetMetadata });
          } else if (effect.kind === 'concentration') {
            target.concentrationExpiresAt = team.turns + 1 + effect.teamTurns;
            target.concentrationAbilityId = ability.id;
            events.push({ kind: 'guard', message: `${target.name} inicia concentração por ${effect.teamTurns} turnos da equipe, sem poder usar habilidades.`, ...targetMetadata });
          } else if (effect.kind === 'death-curse') {
            const targetTeam = team.units.includes(target) ? team : enemy;
            const remaining = (target.curses ?? []).filter((curse) => curse.casterId !== actor.id || curse.abilityId !== ability.id);
            target.curses = [...remaining, { casterId: actor.id, abilityId: ability.id, casterDefeats: actor.defeatCount ?? 0,
              expiresAfterTeamTurn: targetTeam.turns + effect.teamTurns }];
            events.push({ kind: 'guard', message: `${target.name} foi amaldiçoado: elimine ${actor.name} em ${effect.teamTurns} turnos da equipe.`, ...targetMetadata });
          } else if (effect.kind === 'damage-boost') {
            const targetTeam = team.units.includes(target) ? team : enemy;
            const alreadyActive = damageBonus(target, targetTeam.turns) > 0;
            target.damageBoostAmount = effect.amount;
            // Renovar o efeito não remove o bônus que já estiver ativo neste turno.
            if (!alreadyActive) target.damageBoostStartsAt = targetTeam.turns + 1;
            target.damageBoostExpiresAt = targetTeam.turns + 1 + effect.teamTurns;
            events.push({ kind: 'guard', message: `${target.name} recebe Força interna: +${effect.amount} de dano nos próximos ${effect.teamTurns} turnos da equipe.`, ...targetMetadata });
          }
        }
      }
      pruneCurses(state, events);
      result(state, events);
    }
    energyAfter.push(team.energy);
  }
  return { state, events, energyAfter };
}

export function executeTurn(initial: BattleState, actions: readonly BattleAction[]) {
  const outcome = previewActions(initial, actions);
  if (outcome.state.status === 'active') {
    const side = outcome.state.activeSide;
    finishTurn(outcome.state, side, outcome.events);
    if (outcome.state.status === 'active') {
      const extra = outcome.state.teams[side].extraTurns > 0;
      if (extra) outcome.state.teams[side].extraTurns--;
      beginTurn(outcome.state, extra ? side : other(side), outcome.events);
    }
  }
  return outcome;
}

export function resolvePlayerTurn(initial: BattleState, actions: readonly BattleAction[]) {
  if (initial.activeSide !== 'player') throw new BattleRuleError('Aguarde o turno da sua equipe.');
  let outcome = executeTurn(initial, actions);
  const events = [...outcome.events];
  while (outcome.state.status === 'active' && outcome.state.activeSide === 'enemy') {
    outcome = executeTurn(outcome.state, planEnemyTurn(outcome.state));
    events.push(...outcome.events);
  }
  return { state: outcome.state, events };
}
