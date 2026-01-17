
import React from 'react';
import { 
  Moon, Shield, Eye, HeartPulse, Crosshair, User, Users, CircleDashed 
} from 'lucide-react';
import { RoleType, RoleDef } from './types';

export const ROLES: Record<string, RoleDef> = {
  EMPTY: { name: '空', type: RoleType.EMPTY, icon: CircleDashed, gradient: 'from-zinc-50 to-zinc-100', text: 'text-zinc-400', shadow: 'shadow-zinc-200' },
  WEREWOLF: { name: '狼人', type: RoleType.WOLF, icon: Moon, gradient: 'from-red-50 to-red-100/50', text: 'text-red-900', shadow: 'shadow-red-200' },
  VILLAGER: { name: '平民', type: RoleType.VILLAGER, icon: User, gradient: 'from-white to-zinc-50', text: 'text-zinc-600', shadow: 'shadow-zinc-200' },
  SEER: { name: '预言家', type: RoleType.GOD, icon: Eye, gradient: 'from-blue-50 to-blue-100/50', text: 'text-blue-900', shadow: 'shadow-blue-200' },
  WITCH: { name: '女巫', type: RoleType.GOD, icon: HeartPulse, gradient: 'from-purple-50 to-purple-100/50', text: 'text-purple-900', shadow: 'shadow-purple-200' },
  HUNTER: { name: '猎人', type: RoleType.GOD, icon: Crosshair, gradient: 'from-orange-50 to-orange-100/50', text: 'text-orange-900', shadow: 'shadow-orange-200' },
  GUARD: { name: '守卫', type: RoleType.GOD, icon: Shield, gradient: 'from-emerald-50 to-emerald-100/50', text: 'text-emerald-900', shadow: 'shadow-emerald-200' },
  IDIOT: { name: '白痴', type: RoleType.GOD, icon: Users, gradient: 'from-yellow-50 to-yellow-100/50', text: 'text-yellow-900', shadow: 'shadow-yellow-200' },
};

export enum PHASES {
  COVER = 'COVER',
  SETUP = 'SETUP',
  NIGHT_TRANSITION = 'NIGHT_TRANSITION',
  NIGHT_GUARD = 'NIGHT_GUARD',
  NIGHT_SEER = 'NIGHT_SEER',
  NIGHT_WOLF = 'NIGHT_WOLF',
  NIGHT_WITCH = 'NIGHT_WITCH',
  DAY_ANNOUNCE = 'DAY_ANNOUNCE',
  DAY_LAST_WORDS = 'DAY_LAST_WORDS', 
  DAY_HUNTER = 'DAY_HUNTER',       
  DAY_VOTE = 'DAY_VOTE',
  GAME_OVER = 'GAME_OVER'
}
