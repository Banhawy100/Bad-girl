export type GamePhase = 'START' | 'PLAYING' | 'PAUSED' | 'UNLOCK_CELEBRATION' | 'GAME_OVER';

export type CharacterId = 'char1' | 'char2' | 'char3' | 'char4';

export interface CharacterConfig {
  id: CharacterId;
  slot: 1 | 2 | 3 | 4;
  name: string;
  tagline: string;
  defaultImage: string;
  defaultUnlockLevel: number;
  accentColor: string;
  beanieColor: string;
  suitColor: string;
  perkLabel: string;
}

export const DEFAULT_CHARACTERS: CharacterConfig[] = [
  {
    id: 'char1',
    slot: 1,
    name: 'Frost Kid',
    tagline: 'Cozy Onesie Striker',
    defaultImage: '/assets/aistudio/1_ac33bc51.png',
    defaultUnlockLevel: 1,
    accentColor: '#38BDF8',
    beanieColor: '#DC2626',
    suitColor: '#93C5FD',
    perkLabel: 'Starter · Balanced Ice Drift',
  },
  {
    id: 'char2',
    slot: 2,
    name: 'Blizzard Dash',
    tagline: 'Purple Beanie Flyer',
    defaultImage: '/assets/aistudio/2_d20e4f98.png',
    defaultUnlockLevel: 3,
    accentColor: '#A78BFA',
    beanieColor: '#6D28D9',
    suitColor: '#93C5FD',
    perkLabel: '+10% Jump Lift',
  },
  {
    id: 'char3',
    slot: 3,
    name: 'Aurora Guard',
    tagline: 'Latte Frost Defender',
    defaultImage: '/assets/aistudio/3_2c52cdc7.png',
    defaultUnlockLevel: 6,
    accentColor: '#F472B6',
    beanieColor: '#475569',
    suitColor: '#FBCFE8',
    perkLabel: '+15% Shield Duration',
  },
  {
    id: 'char4',
    slot: 4,
    name: 'Glacier Boss',
    tagline: 'Plaid Titan Champion',
    defaultImage: '/assets/aistudio/4_cd1ac03c.png',
    defaultUnlockLevel: 9,
    accentColor: '#F59E0B',
    beanieColor: '#1E293B',
    suitColor: '#EF4444',
    perkLabel: '+20% Freeze Blast Power',
  },
];

export type UpgradeKey = 'magnet' | 'shield' | 'freezeCooldown' | 'scoreMultiplier' | 'revive';

export interface UpgradeDefinition {
  key: UpgradeKey;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  unitLabel: (level: number) => string;
}

export const UPGRADE_DEFINITIONS: UpgradeDefinition[] = [
  {
    key: 'magnet',
    name: 'Magnet Radius',
    description: 'Pulls nearby coins and ice crystals toward you.',
    maxLevel: 5,
    baseCost: 40,
    costStep: 35,
    unitLabel: (lvl) => `${110 + (lvl - 1) * 45}px`,
  },
  {
    key: 'shield',
    name: 'Ice Shield Time',
    description: 'Extends Freeze Nova shield invulnerability duration.',
    maxLevel: 5,
    baseCost: 50,
    costStep: 40,
    unitLabel: (lvl) => `${(5 + (lvl - 1) * 1.5).toFixed(1)}s`,
  },
  {
    key: 'freezeCooldown',
    name: 'Freeze Recharge',
    description: 'Reduces cooldown between Ice Blast attacks.',
    maxLevel: 5,
    baseCost: 45,
    costStep: 40,
    unitLabel: (lvl) => `${Math.max(1.2, 3.4 - (lvl - 1) * 0.45).toFixed(1)}s`,
  },
  {
    key: 'scoreMultiplier',
    name: 'Frost Multiplier',
    description: 'Raises starting score multiplier for every run.',
    maxLevel: 5,
    baseCost: 60,
    costStep: 50,
    unitLabel: (lvl) => `${(1 + (lvl - 1) * 0.25).toFixed(2)}x`,
  },
  {
    key: 'revive',
    name: 'Phoenix Frost Heart',
    description: 'Auto-revive once per run (Lv.2+ boosts starting HP).',
    maxLevel: 3,
    baseCost: 90,
    costStep: 80,
    unitLabel: (lvl) => (lvl === 1 ? '0 Revives · 3 HP' : lvl === 2 ? '1 Revive · 3 HP' : '1 Revive · 4 HP'),
  },
];

export interface UpgradeLevels {
  magnet: number;
  shield: number;
  freezeCooldown: number;
  scoreMultiplier: number;
  revive: number;
}

export interface SaveData {
  coins: number;
  highScore: number;
  bestLevel: number;
  unlockedIds: CharacterId[];
  activeCharacterId: CharacterId;
  customImages: Partial<Record<CharacterId, string>>;
  autoCutout: Record<CharacterId, boolean>;
  unlockThresholds: Record<CharacterId, number>;
  upgrades: UpgradeLevels;
  devUnlockAll: boolean;
  muted: boolean;
}

export interface HudSnapshot {
  score: number;
  runCoins: number;
  level: number;
  levelProgress: number; // 0..1
  hp: number;
  maxHp: number;
  multiplier: number;
  freezeCooldownRatio: number; // 0 = ready, 1 = just fired
  shieldTimeLeft: number;
  turboTimeLeft: number;
  magnetTimeLeft: number;
  reviveAvailable: boolean;
  comboCount: number;
  levelBannerText: string | null;
}
