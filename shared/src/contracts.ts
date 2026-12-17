export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: { id: string; name: string; portrait: string } | null;
  sessionExpiresAt?: string;
}

export interface PlayerProgress {
  schemaVersion: 1;
  audioEnabled: boolean;
  completedEncounters: string[];
  unlockedUnitIds: string[];
  selectedTeam: TeamSlots;
  availablePathIds: string[];
  missionProgressResets?: Record<string, string>;
  revealedUnitIds?: string[];
}

export function createInitialProgress(): PlayerProgress {
  const starters = [...STARTER_UNIT_IDS];
  return {
    schemaVersion: 1,
    audioEnabled: true,
    completedEncounters: [],
    unlockedUnitIds: starters,
    selectedTeam: [null, null, null],
    availablePathIds: ['path-1'],
    revealedUnitIds: [...QUICK_BATTLE_ALWAYS_UNIT_IDS].sort(),
  };
}
export type TeamSlots = [string | null, string | null, string | null];
export interface CampaignBattleOptions { osirisSlot?: 0 | 1 | 2 }

export interface GameCatalog {
  characters: readonly NarrativeCharacter[];
  units: readonly UnitDefinition[];
  abilities: readonly AbilityDefinition[];
}
export interface CampaignMapData {
  campaign: import('./content/campaigns.js').CampaignOption;
  encounters: import('./content/encounters.js').EncounterOption[];
}
export interface QuickBattleData {
  opponents: readonly Pick<UnitDefinition, 'id' | 'name' | 'portrait'>[];
  blockedUntil?: string | null;
  serverTime?: string;
}
export type CharacterUnlockProgress = Pick<UnitDefinition, 'id' | 'name' | 'portrait'> & {
  unlocked: boolean;
  campaignAvailable: boolean;
} & ({
  kind: 'battle-wins';
  priceUsd?: number;
  revealRequirement?: string;
  requirements: readonly { description: string; current: number; target: number }[];
} | {
  kind: 'premium';
  priceUsd: number;
});
export interface CharacterUnlockData {
  characters: readonly CharacterUnlockProgress[];
}
import { STARTER_UNIT_IDS, QUICK_BATTLE_ALWAYS_UNIT_IDS } from './content/units.js';
import type { NarrativeCharacter, UnitDefinition } from './content/units.js';
import type { AbilityDefinition } from './content/abilities.js';
