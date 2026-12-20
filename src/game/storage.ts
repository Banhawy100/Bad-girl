import { CharacterId, DEFAULT_CHARACTERS, SaveData } from './types';

const STORAGE_KEY = 'iceman_frost_dash_save_v1';

export function getDefaultSaveData(): SaveData {
  return {
    coins: 0,
    highScore: 0,
    bestLevel: 1,
    unlockedIds: ['char1'],
    activeCharacterId: 'char1',
    customImages: {},
    autoCutout: {
      char1: true,
      char2: true,
      char3: true,
      char4: true,
    },
    unlockThresholds: {
      char1: DEFAULT_CHARACTERS[0].defaultUnlockLevel,
      char2: DEFAULT_CHARACTERS[1].defaultUnlockLevel,
      char3: DEFAULT_CHARACTERS[2].defaultUnlockLevel,
      char4: DEFAULT_CHARACTERS[3].defaultUnlockLevel,
    },
    upgrades: {
      magnet: 1,
      shield: 1,
      freezeCooldown: 1,
      scoreMultiplier: 1,
      revive: 1,
    },
    devUnlockAll: false,
    muted: false,
  };
}

export function loadSaveData(): SaveData {
  const defaults = getDefaultSaveData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const unlockedIds: CharacterId[] = Array.isArray(parsed.unlockedIds)
      ? (parsed.unlockedIds.filter((id): id is CharacterId =>
          id === 'char1' || id === 'char2' || id === 'char3' || id === 'char4'
        ))
      : defaults.unlockedIds;

    if (!unlockedIds.includes('char1')) {
      unlockedIds.unshift('char1');
    }

    return {
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : defaults.coins,
      highScore: typeof parsed.highScore === 'number' && parsed.highScore >= 0 ? Math.floor(parsed.highScore) : defaults.highScore,
      bestLevel: typeof parsed.bestLevel === 'number' && parsed.bestLevel >= 1 ? Math.floor(parsed.bestLevel) : defaults.bestLevel,
      unlockedIds,
      activeCharacterId:
        parsed.activeCharacterId === 'char1' ||
        parsed.activeCharacterId === 'char2' ||
        parsed.activeCharacterId === 'char3' ||
        parsed.activeCharacterId === 'char4'
          ? parsed.activeCharacterId
          : defaults.activeCharacterId,
      customImages: parsed.customImages && typeof parsed.customImages === 'object' ? parsed.customImages : {},
      autoCutout: {
        ...defaults.autoCutout,
        ...(parsed.autoCutout || {}),
      },
      unlockThresholds: {
        ...defaults.unlockThresholds,
        ...(parsed.unlockThresholds || {}),
      },
      upgrades: {
        ...defaults.upgrades,
        ...(parsed.upgrades || {}),
      },
      devUnlockAll: Boolean(parsed.devUnlockAll),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return defaults;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Handle quota exceeded gracefully (e.g., if user uploaded huge custom images)
    try {
      const compact: SaveData = { ...data, customImages: {} };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore if storage is disabled
    }
  }
}
