
export enum RoleType {
  WOLF = 'WOLF',
  GOD = 'GOD',
  VILLAGER = 'VILLAGER',
  EMPTY = 'EMPTY'
}

export interface RoleDef {
  name: string;
  type: RoleType;
  icon: any;
  gradient: string;
  text: string;
  shadow: string;
}

export interface Player {
  id: number;
  roleName: string;
  alive: boolean;
  idiotLives: number;
  isIdiotRevealed: boolean;
  deathReason: string | null;
  deathDay: number | null;
}

export interface NightActions {
  guardedId: number | null;
  wolfTargetId: number | null;
  witchSave: boolean;
  witchPoisonId: number | null;
  seerCheckId: number | null;
}

export interface HistoryItem {
  day: number;
  target: number | null;
}

export interface ActionHistory {
  GUARD: HistoryItem[];
  SEER: HistoryItem[];
  WOLF: HistoryItem[];
  WITCH_SAVE: HistoryItem[];
  WITCH_POISON: HistoryItem[];
}
