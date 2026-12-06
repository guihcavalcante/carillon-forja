import { THEME_IDS, ThemeId, ThemeSelectionMode } from '../audio/themes';

export type ClickProfile = 'classic' | 'typewriter' | 'velvet';
export type ShakeIntensity = 'normal' | 'subtle' | 'off';
export type ParticleDensity = 'high' | 'reduced';
export type CanvasPaletteId = 'obsidian-brass' | 'astral-cobalt' | 'twilight-amber';

export interface UserSettings {
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  themeMode: ThemeSelectionMode;
  selectedThemeId: ThemeId;
  clickProfile: ClickProfile;
  metronomeEnabled: boolean;
  metronomeBpm: number; // 80 | 100 | 120 | 140
  shakeIntensity: ShakeIntensity;
  particleDensity: ParticleDensity;
  canvasPalette: CanvasPaletteId;
}

export const METRONOME_BPMS = [80, 100, 120, 140] as const;

export const CANVAS_PALETTES: Record<
  CanvasPaletteId,
  {
    name: string;
    subtitle: string;
    bgInner: string;
    bgMid: string;
    bgOuter: string;
    moteRgb: string;
    swatch: [string, string];
  }
> = {
  'obsidian-brass': {
    name: 'Obsidiana & Latão',
    subtitle: 'Forja clássica de bronze',
    bgInner: '#1B202C',
    bgMid: '#13161E',
    bgOuter: '#0B0D12',
    moteRgb: '212, 168, 85',
    swatch: ['#1B202C', '#D4A855'],
  },
  'astral-cobalt': {
    name: 'Cobalto Astral',
    subtitle: 'Observatório noturno profundo',
    bgInner: '#162436',
    bgMid: '#0F1826',
    bgOuter: '#080D16',
    moteRgb: '104, 188, 224',
    swatch: ['#162436', '#68BCE0'],
  },
  'twilight-amber': {
    name: 'Âmbar Crepúsculo',
    subtitle: 'Braseiro quente da fundição',
    bgInner: '#2A1D1B',
    bgMid: '#1C1414',
    bgOuter: '#100B0C',
    moteRgb: '235, 149, 86',
    swatch: ['#2A1D1B', '#EB9556'],
  },
};

export const DEFAULT_USER_SETTINGS: UserSettings = {
  musicEnabled: false,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  themeMode: 'manual',
  selectedThemeId: 'industrial-forge',
  clickProfile: 'classic',
  metronomeEnabled: false,
  metronomeBpm: 100,
  shakeIntensity: 'normal',
  particleDensity: 'high',
  canvasPalette: 'obsidian-brass',
};

function clamp01(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(0, Math.min(1, Math.round(val * 100) / 100));
}

export function normalizeUserSettings(raw: Partial<UserSettings> | null | undefined): UserSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_USER_SETTINGS };
  }
  const themeMode: ThemeSelectionMode =
    raw.themeMode === 'auto' || raw.themeMode === 'manual'
      ? raw.themeMode
      : DEFAULT_USER_SETTINGS.themeMode;

  const selectedThemeId: ThemeId =
    raw.selectedThemeId && THEME_IDS.includes(raw.selectedThemeId)
      ? raw.selectedThemeId
      : DEFAULT_USER_SETTINGS.selectedThemeId;

  const clickProfile: ClickProfile =
    raw.clickProfile === 'classic' ||
    raw.clickProfile === 'typewriter' ||
    raw.clickProfile === 'velvet'
      ? raw.clickProfile
      : DEFAULT_USER_SETTINGS.clickProfile;

  const metronomeBpm =
    typeof raw.metronomeBpm === 'number' &&
    (METRONOME_BPMS as readonly number[]).includes(raw.metronomeBpm)
      ? raw.metronomeBpm
      : DEFAULT_USER_SETTINGS.metronomeBpm;

  const shakeIntensity: ShakeIntensity =
    raw.shakeIntensity === 'normal' ||
    raw.shakeIntensity === 'subtle' ||
    raw.shakeIntensity === 'off'
      ? raw.shakeIntensity
      : DEFAULT_USER_SETTINGS.shakeIntensity;

  const particleDensity: ParticleDensity =
    raw.particleDensity === 'high' || raw.particleDensity === 'reduced'
      ? raw.particleDensity
      : DEFAULT_USER_SETTINGS.particleDensity;

  const canvasPalette: CanvasPaletteId =
    raw.canvasPalette === 'obsidian-brass' ||
    raw.canvasPalette === 'astral-cobalt' ||
    raw.canvasPalette === 'twilight-amber'
      ? raw.canvasPalette
      : DEFAULT_USER_SETTINGS.canvasPalette;

  return {
    musicEnabled:
      typeof raw.musicEnabled === 'boolean'
        ? raw.musicEnabled
        : DEFAULT_USER_SETTINGS.musicEnabled,
    musicVolume: clamp01(raw.musicVolume, DEFAULT_USER_SETTINGS.musicVolume),
    sfxVolume: clamp01(raw.sfxVolume, DEFAULT_USER_SETTINGS.sfxVolume),
    themeMode,
    selectedThemeId,
    clickProfile,
    metronomeEnabled:
      typeof raw.metronomeEnabled === 'boolean'
        ? raw.metronomeEnabled
        : DEFAULT_USER_SETTINGS.metronomeEnabled,
    metronomeBpm,
    shakeIntensity,
    particleDensity,
    canvasPalette,
  };
}

export function getShakeScale(intensity: ShakeIntensity): number {
  if (intensity === 'off') return 0;
  if (intensity === 'subtle') return 0.45;
  return 1;
}
