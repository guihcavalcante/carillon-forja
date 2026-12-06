export type ThemeId =
  | 'industrial-forge'
  | 'clockwork-waltz'
  | 'observatory-organ'
  | 'brass-pendulum'
  | 'eclipse-fugue'
  | 'celestial-carillon';

export type ThemeSelectionMode = 'auto' | 'manual';

export interface ProceduralTheme {
  id: ThemeId;
  name: string;
  englishName: string;
  actIndex: number;
  actRoman: string;
  /** Minimum highestUnlockedAct required to unlock this theme. Themes 0 & 1 are unlocked from start. */
  minUnlockedAct: number;
  bpm: number;
  meterLabel: string;
  stepsPerBar: number;
  scaleLabel: string;
  description: string;
  /** Keystroke + melodic frequencies (Hz) */
  scale: number[];
  /** Bass ostinato frequencies (Hz, 0 = rest) per step */
  bassPattern: number[];
  /** Melodic chime arpeggio pattern (scale indices, -1 = rest) */
  arpeggioPattern: number[];
  /** Percussion accent per step: 0=none, 1=tick/hat, 2=kick/anvil, 3=snare/bell-rim */
  percPattern: number[];
  /** Harmonic voice characteristics */
  voice: {
    oscType: OscillatorType;
    overtoneType: OscillatorType;
    overtoneRatio: number;
    keyDecay: number;
    padOscType: OscillatorType;
    padRootHz: number;
    padFifthHz: number;
    bassOscType: OscillatorType;
  };
}

export const PROCEDURAL_THEMES: ProceduralTheme[] = [
  {
    id: 'industrial-forge',
    name: 'Forja Industrial',
    englishName: 'Industrial Forge',
    actIndex: 0,
    actRoman: 'I',
    minUnlockedAct: 0,
    bpm: 108,
    meterLabel: '4/4',
    stepsPerBar: 8,
    scaleLabel: 'Ré Dórico',
    description: 'Martelos de bigorna, pulso mecânico firme e sinos de bronze temperado.',
    scale: [293.66, 329.63, 349.23, 440.0, 493.88, 587.33, 659.25, 698.46, 880.0, 987.77, 1174.66],
    bassPattern: [73.42, 0, 73.42, 87.31, 73.42, 0, 110.0, 98.0],
    arpeggioPattern: [0, -1, 3, -1, 5, 3, 2, -1],
    percPattern: [2, 1, 1, 1, 3, 1, 2, 1],
    voice: {
      oscType: 'sine',
      overtoneType: 'triangle',
      overtoneRatio: 2.756,
      keyDecay: 0.24,
      padOscType: 'triangle',
      padRootHz: 146.83,
      padFifthHz: 220.0,
      bassOscType: 'sawtooth',
    },
  },
  {
    id: 'clockwork-waltz',
    name: 'Valsa de Relojoaria',
    englishName: 'Clockwork Waltz',
    actIndex: 1,
    actRoman: 'II',
    minUnlockedAct: 0,
    bpm: 126,
    meterLabel: '3/4',
    stepsPerBar: 6,
    scaleLabel: 'Lá Menor Harmônica',
    description: 'Compasso ternário de caixa de música, escapamento delicado e celesta cristalina.',
    scale: [220.0, 246.94, 261.63, 329.63, 349.23, 415.3, 440.0, 493.88, 523.25, 659.25, 880.0],
    bassPattern: [110.0, 0, 164.81, 0, 164.81, 0],
    arpeggioPattern: [0, 3, 6, 8, 6, 3],
    percPattern: [2, 0, 1, 0, 1, 3],
    voice: {
      oscType: 'sine',
      overtoneType: 'sine',
      overtoneRatio: 3.0,
      keyDecay: 0.3,
      padOscType: 'sine',
      padRootHz: 220.0,
      padFifthHz: 329.63,
      bassOscType: 'triangle',
    },
  },
  {
    id: 'observatory-organ',
    name: 'Órgão do Observatório',
    englishName: 'Observatory Organ',
    actIndex: 2,
    actRoman: 'III',
    minUnlockedAct: 2,
    bpm: 96,
    meterLabel: '4/4',
    stepsPerBar: 8,
    scaleLabel: 'Dó Lídio',
    description: 'Tubos solenes de catedral com quintas suspensas e brilhos estelares.',
    scale: [261.63, 293.66, 329.63, 369.99, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99],
    bassPattern: [65.41, 0, 0, 0, 98.0, 0, 92.5, 0],
    arpeggioPattern: [0, 2, 4, -1, 6, 4, 3, 2],
    percPattern: [2, 0, 1, 0, 2, 0, 1, 1],
    voice: {
      oscType: 'triangle',
      overtoneType: 'sine',
      overtoneRatio: 2.0,
      keyDecay: 0.34,
      padOscType: 'sine',
      padRootHz: 130.81,
      padFifthHz: 196.0,
      bassOscType: 'triangle',
    },
  },
  {
    id: 'brass-pendulum',
    name: 'Pêndulo de Latão',
    englishName: 'Brass Pendulum',
    actIndex: 3,
    actRoman: 'IV',
    minUnlockedAct: 3,
    bpm: 118,
    meterLabel: '5/4',
    stepsPerBar: 10,
    scaleLabel: 'Mi Menor',
    description: 'Cadência hipnótica em 5/4 com metais tensos e cliques de precisão.',
    scale: [329.63, 392.0, 440.0, 466.16, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77, 1174.66],
    bassPattern: [82.41, 0, 82.41, 0, 98.0, 0, 110.0, 0, 92.5, 0],
    arpeggioPattern: [0, -1, 1, 4, -1, 5, 4, -1, 2, 0],
    percPattern: [2, 1, 1, 3, 1, 1, 2, 1, 3, 1],
    voice: {
      oscType: 'triangle',
      overtoneType: 'sawtooth',
      overtoneRatio: 2.0,
      keyDecay: 0.22,
      padOscType: 'triangle',
      padRootHz: 164.81,
      padFifthHz: 246.94,
      bassOscType: 'sawtooth',
    },
  },
  {
    id: 'eclipse-fugue',
    name: 'Fuga do Eclipse',
    englishName: 'Eclipse Fugue',
    actIndex: 4,
    actRoman: 'V',
    minUnlockedAct: 4,
    bpm: 132,
    meterLabel: '4/4',
    stepsPerBar: 8,
    scaleLabel: 'Sol Menor Barroca',
    description: 'Contraponto barroco acelerado com timbre de cravo metálico e tensão crescente.',
    scale: [196.0, 220.0, 233.08, 261.63, 293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 587.33],
    bassPattern: [98.0, 110.0, 116.54, 98.0, 146.83, 130.81, 116.54, 110.0],
    arpeggioPattern: [7, 4, 2, 4, 9, 7, 6, 4],
    percPattern: [2, 1, 3, 1, 2, 1, 3, 1],
    voice: {
      oscType: 'sawtooth',
      overtoneType: 'triangle',
      overtoneRatio: 2.5,
      keyDecay: 0.2,
      padOscType: 'triangle',
      padRootHz: 196.0,
      padFifthHz: 293.66,
      bassOscType: 'sawtooth',
    },
  },
  {
    id: 'celestial-carillon',
    name: 'Carilhão Celeste',
    englishName: 'Celestial Carillon',
    actIndex: 5,
    actRoman: 'VI',
    minUnlockedAct: 5,
    bpm: 122,
    meterLabel: '4/4',
    stepsPerBar: 8,
    scaleLabel: 'Ré Maior Dourado',
    description: 'Sinos de catedral em ressonância plena com arpejos luminosos de vitória.',
    scale: [293.66, 329.63, 369.99, 440.0, 493.88, 554.37, 587.33, 659.25, 739.99, 880.0, 1174.66],
    bassPattern: [73.42, 0, 110.0, 0, 92.5, 0, 110.0, 146.83],
    arpeggioPattern: [0, 2, 3, 6, 8, 6, 3, 2],
    percPattern: [2, 1, 1, 3, 2, 1, 3, 1],
    voice: {
      oscType: 'sine',
      overtoneType: 'triangle',
      overtoneRatio: 2.0,
      keyDecay: 0.32,
      padOscType: 'sine',
      padRootHz: 146.83,
      padFifthHz: 220.0,
      bassOscType: 'triangle',
    },
  },
];

export const THEME_BY_ID: Record<ThemeId, ProceduralTheme> = PROCEDURAL_THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<ThemeId, ProceduralTheme>
);

export const THEME_IDS: ThemeId[] = PROCEDURAL_THEMES.map((t) => t.id);

export function isThemeUnlocked(themeId: ThemeId, highestUnlockedAct: number): boolean {
  const theme = THEME_BY_ID[themeId];
  if (!theme) return false;
  return highestUnlockedAct >= theme.minUnlockedAct;
}

export function getUnlockedThemes(highestUnlockedAct: number): ProceduralTheme[] {
  return PROCEDURAL_THEMES.filter((t) => highestUnlockedAct >= t.minUnlockedAct);
}

/**
 * Resolves which musical theme should play given selection mode, pinned theme, current Act,
 * and highest unlocked Act.
 */
export function resolveActiveThemeId(
  mode: ThemeSelectionMode,
  selectedThemeId: ThemeId,
  currentActIndex: number,
  highestUnlockedAct: number
): ThemeId {
  if (mode === 'auto') {
    const actTheme = PROCEDURAL_THEMES.find((t) => t.actIndex === currentActIndex);
    if (actTheme && isThemeUnlocked(actTheme.id, highestUnlockedAct)) {
      return actTheme.id;
    }
    return 'industrial-forge';
  }
  if (isThemeUnlocked(selectedThemeId, highestUnlockedAct)) {
    return selectedThemeId;
  }
  return 'industrial-forge';
}
