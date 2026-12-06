import {
  LayoutId,
  KEYBOARD_LAYOUTS,
  isWordCompatibleWithLayout,
} from './layouts';

export interface ActDefinition {
  index: number;
  roman: string;
  title: string;
  subtitle: string;
  focusLabel: string;
  allowedRows: Array<0 | 1 | 2 | 3 | 4>;
  allowShift: boolean;
  wavesCount: number;
  enemiesPerWave: number;
  baseSpeed: number;
  spawnInterval: number;
  bossName: string;
  bossTitle: string;
  bossPhases: number;
  unlockHint: string;
}

export const ACTS: ActDefinition[] = [
  {
    index: 0,
    roman: 'I',
    title: 'Raízes de Bronze',
    subtitle: 'Fileira Base (Home Row)',
    focusLabel: 'Âncora dos 8 dedos + marcas táteis',
    allowedRows: [2],
    allowShift: false,
    wavesCount: 2,
    enemiesPerWave: 7,
    baseSpeed: 40,
    spawnInterval: 2.5,
    bossName: 'O Metrônomo Cego',
    bossTitle: 'Guardião do Repouso',
    bossPhases: 3,
    unlockHint: 'Domine a fileira base sem olhar para o teclado.',
  },
  {
    index: 1,
    roman: 'II',
    title: 'Asas Superiores',
    subtitle: 'Fileira Superior + Base',
    focusLabel: 'Alcance ascendente e fluxo natural',
    allowedRows: [1, 2],
    allowShift: false,
    wavesCount: 2,
    enemiesPerWave: 9,
    baseSpeed: 46,
    spawnInterval: 2.25,
    bossName: 'A Prensa de Chumbo',
    bossTitle: 'Forjadora de Tipos',
    bossPhases: 3,
    unlockHint: 'Expanda os dedos para a fileira superior e retorne à base.',
  },
  {
    index: 2,
    roman: 'III',
    title: 'Fundações Profundas',
    subtitle: 'Alfabeto Completo + Pontuação',
    focusLabel: 'Fileira inferior e cadência contínua',
    allowedRows: [1, 2, 3],
    allowShift: false,
    wavesCount: 3,
    enemiesPerWave: 9,
    baseSpeed: 52,
    spawnInterval: 2.05,
    bossName: 'O Pêndulo de Ébano',
    bossTitle: 'Senhor das Órbitas',
    bossPhases: 4,
    unlockHint: 'Todas as letras desbloqueadas — velocidade com leveza.',
  },
  {
    index: 3,
    roman: 'IV',
    title: 'Engrenagens de Precisão',
    subtitle: 'Maiúsculas, Shift Oposto e Números',
    focusLabel: 'Coordenação bilateral + fileira numérica',
    allowedRows: [0, 1, 2, 3],
    allowShift: true,
    wavesCount: 3,
    enemiesPerWave: 10,
    baseSpeed: 56,
    spawnInterval: 1.95,
    bossName: 'O Ábaco de Ferro',
    bossTitle: 'Contador Implacável',
    bossPhases: 4,
    unlockHint: 'Use o Shift da mão oposta e conquiste os dígitos 0–9.',
  },
  {
    index: 4,
    roman: 'V',
    title: 'Códigos do Oráculo',
    subtitle: 'Símbolos e Sintaxe Avançada',
    focusLabel: 'Colchetes, operadores e pontuação',
    allowedRows: [0, 1, 2, 3],
    allowShift: true,
    wavesCount: 3,
    enemiesPerWave: 10,
    baseSpeed: 60,
    spawnInterval: 1.85,
    bossName: 'O Oráculo das Chaves',
    bossTitle: 'Arquiteto de Símbolos',
    bossPhases: 4,
    unlockHint: 'Precisão cirúrgica com símbolos específicos do seu layout.',
  },
  {
    index: 5,
    roman: 'VI',
    title: 'Sinfonia do Carilhão',
    subtitle: 'Maestria Total & Ritmo Supremo',
    focusLabel: 'Teclado completo em cadência máxima',
    allowedRows: [0, 1, 2, 3],
    allowShift: true,
    wavesCount: 4,
    enemiesPerWave: 12,
    baseSpeed: 66,
    spawnInterval: 1.65,
    bossName: 'O Grande Relógio',
    bossTitle: 'Autômato Celestial',
    bossPhases: 5,
    unlockHint: 'O teste definitivo de velocidade, ritmo e memória muscular.',
  },
];

// Curated evocative pools filtered dynamically to exact physical layout compatibility
const HOME_ROW_QWERTY_WORDS = [
  'as', 'da', 'fa', 'la', 'sa', 'ha', 'ja',
  'ala', 'asa', 'sal', 'gas', 'lad', 'sad', 'ash', 'had',
  'fada', 'fala', 'sala', 'gala', 'haja', 'alfa', 'dash', 'half', 'flag', 'glad',
  'falsa', 'falha', 'salga', 'flash', 'glass', 'flask', 'shall',
];

const HOME_ROW_ABNT2_EXTRAS = [
  'ça', 'aça', 'faça', 'laça', 'haça', 'assa', 'alça', 'calça', 'salsa', 'falça',
];

const HOME_ROW_DVORAK_WORDS = [
  'as', 'na', 'do', 'da', 'os', 'no', 'ha', 'de', 'se', 'ao', 'eu', 'oi', 'ou',
  'dia', 'sua', 'tua', 'ato', 'uso', 'ode', 'eixo', 'noite', 'sino', 'nota',
  'onda', 'data', 'seda', 'duna', 'toda', 'nada', 'lado', 'dado', 'nado',
  'santo', 'tenda', 'tinta', 'dente', 'antes', 'estao', 'haste', 'saude', 'unido', 'audio',
];

const TOP_AND_HOME_WORDS = [
  'ouro', 'sino', 'fogo', 'roda', 'torre', 'ferro', 'forja', 'pulso',
  'forte', 'porte', 'pedra', 'prata', 'festa', 'papel', 'pedir', 'poder',
  'quase', 'quieto', 'tecla', 'dedos', 'tinta', 'poeta', 'serie', 'etapa',
  'risco', 'passo', 'peso', 'piso', 'rosa', 'faro', 'furo', 'puro',
  'lago', 'fogo', 'fala', 'gelo', 'pelo', 'selo', 'solo', 'tolo',
  'rato', 'fato', 'pato', 'gato', 'lata', 'data', 'fita', 'pista',
  'lista', 'olhar', 'solar', 'falar', 'tocar', 'guiar', 'girar', 'parar',
  'ritual', 'estalo', 'respiro', 'espiral', 'alerta', 'estrela', 'folha',
  'trilha', 'brilho', 'fio', 'rio', 'trio', 'frio', 'ouro', 'toro',
  'faça', 'peça', 'força', 'laço', 'paço', 'roça', 'poço', 'taça',
];

const FULL_ALPHA_WORDS = [
  'bronze', 'chumbo', 'acorde', 'vibra', 'sombra', 'nuvem', 'vento', 'chama',
  'canto', 'campo', 'mundo', 'ritmo', 'calma', 'brasa', 'firme', 'nobre',
  'vazio', 'relógio', 'campana', 'cadencia', 'enigma', 'abismo', 'zenite',
  'cristal', 'orvalho', 'compasso', 'harpa', 'claro', 'escuro', 'ponte',
  'chave', 'mestre', 'veloz', 'preciso', 'sinfonia', 'vertice', 'martelo',
  'bigorna', 'lamina', 'faísca', 'engrenar', 'mecanica', 'balanco', 'harmonia',
  'melodia', 'ecoar', 'trovão', 'tempestade', 'aurora', 'crepusculo', 'esfera',
  'astrolabio', 'bussola', 'ponteiro', 'catedral', 'badalada', 'eco', 'voz',
  'luz', 'cruz', 'fluxo', 'nexo', 'texto', 'verbo', 'marca', 'forca', 'danca',
  'traco', 'espaco', 'braco', 'laco', 'faca', 'taca', 'peca', 'cabeca',
  'força', 'dança', 'traço', 'espaço', 'braço', 'cabeça', 'coração', 'maçã',
].map((w) => w.normalize('NFC'));

const SHIFT_AND_NUM_WORDS = [
  'Sino', 'Forja', 'Bronze', 'Torre', 'Ordem', 'Pulso', 'Ritmo', 'Chave',
  'Alvo', 'Voz', 'Luz', 'Tempo', 'Canto', 'Mestre', 'Astro', 'Vento',
  'Chama', 'Vigor', 'Norte', 'Sul', 'Leste', 'Oeste', 'Eco', 'Som',
  '440Hz', '120BPM', '108', '256', '404', '512', '720', '900', '1984', '360',
  'A4', 'B2', 'C8', 'D5', 'F7', 'G12', 'K90', 'M64', 'N5', 'R204', 'X42', 'Z9',
  'Ato1', 'Ato2', 'Ato3', 'Ato4', 'Som7', 'Luz9', 'Eco3', 'Voz5',
  '2026', '880', '60Hz', '24h', '100', '314', '618', '1618',
];

const SYMBOL_WORDS = [
  'sim!', 'ola?', 'a+b', 'x-y', 'n=1', '2*4', '8/2', '50%', '100%',
  '@som', '#01', '$99', 'a&b', '(ok)', '[id]', '{ar}', '"eco"', "'voz'",
  'v:2', 'a;b', 'x<y', 'z>0', 'c_1', 'f()', 'k[0]', 'p->q', 'a!=b',
  'ok!', 'luz?', 'BPM=90', 'Hz:440', '[A4]', '{Som}', '(1+2)', '9/3',
  'a=b+c', 'x*2', 'y-1', '#42', '@luz', '$10', '7&8', 'n;m', 'i:0',
  'c:\\', 'a|b', '~ar', '^2', '£50', 'ç;a',
];

const MASTER_WORDS = [
  'Carillon!', '440Hz:A4', 'BPM=128', 'Sino[0]', 'Forja(7)', '{Ritmo}',
  'Eco#99', '100%Luz', 'A+B=C', 'Voz&Som', '"Bronze"', 'Key_12',
  'Tempo:04', 'Pulso!2', 'Astro*8', 'Orbe/3', 'Nexo<5>', '(Chave)',
  'Fluxo@1', 'Mestre!', 'Zenite?', 'Alvo[X]', 'Fogo+Ar', 'Ouro$88',
  'Harpa(9)', 'Canto;1', 'Ponte:7', 'Vento#3', 'Vigor=10', 'Sinfonia!',
];

// Deterministic-friendly fallback bigram builder using only the layout's actual row keys
function buildRowDrills(
  layoutId: LayoutId,
  allowedRows: Array<0 | 1 | 2 | 3 | 4>,
  allowShift: boolean,
  waveIndex: number
): string[] {
  const layout = KEYBOARD_LAYOUTS[layoutId];
  const keys = layout.rows
    .flat()
    .filter((key) => !key.isModifier && allowedRows.includes(key.row) && key.unshifted.trim().length === 1);

  const alphas = keys.filter((k) => /^[a-zç]$/i.test(k.unshifted));
  const homePinkyPunct = keys.filter(
    (k) => k.row === 2 && !/^[a-z]$/i.test(k.unshifted) && k.unshifted !== ' '
  );

  const drills: string[] = [];
  if (alphas.length >= 6) {
    // Pair opposite-hand keys for authentic touch-typing rhythm!
    const lefts = alphas.filter((k) => k.hand === 'left');
    const rights = alphas.filter((k) => k.hand === 'right');
    for (let i = 0; i < Math.min(lefts.length, rights.length); i++) {
      const l = lefts[i].unshifted;
      const r = rights[i].unshifted;
      drills.push(`${l}${r}`);
      drills.push(`${r}${l}`);
      if (waveIndex >= 1) {
        const l2 = lefts[(i + 1) % lefts.length].unshifted;
        drills.push(`${l}${r}${l2}`);
      }
    }
  }
  if (waveIndex >= 1 && homePinkyPunct.length > 0 && alphas.length >= 2) {
    const p = homePinkyPunct[0].unshifted;
    drills.push(`${alphas[0].unshifted}${alphas[1].unshifted}${p}`);
    if (allowShift && homePinkyPunct[0].shifted) {
      drills.push(`${alphas[0].unshifted}${homePinkyPunct[0].shifted}`);
    }
  }
  return drills;
}

export function getCompatiblePoolForAct(
  layoutId: LayoutId,
  actIndex: number,
  waveIndex: number
): string[] {
  const act = ACTS[Math.max(0, Math.min(actIndex, ACTS.length - 1))];
  let candidates: string[] = [];

  if (actIndex === 0) {
    candidates = [
      ...HOME_ROW_QWERTY_WORDS,
      ...HOME_ROW_ABNT2_EXTRAS,
      ...HOME_ROW_DVORAK_WORDS,
      ...buildRowDrills(layoutId, act.allowedRows, act.allowShift, waveIndex),
    ];
    // Wave 0 favors 2-3 char anchors; Wave 1+ favors 3-5 char home-row words
    candidates = candidates.filter((w) =>
      waveIndex === 0 ? w.length >= 2 && w.length <= 4 : w.length >= 3 && w.length <= 6
    );
  } else if (actIndex === 1) {
    candidates = [...TOP_AND_HOME_WORDS, ...HOME_ROW_DVORAK_WORDS];
  } else if (actIndex === 2) {
    candidates = [...FULL_ALPHA_WORDS, ...TOP_AND_HOME_WORDS];
  } else if (actIndex === 3) {
    candidates = [...SHIFT_AND_NUM_WORDS];
  } else if (actIndex === 4) {
    candidates = [...SYMBOL_WORDS];
  } else {
    candidates = [...MASTER_WORDS, ...SYMBOL_WORDS, ...SHIFT_AND_NUM_WORDS];
  }

  const compatible = Array.from(
    new Set(
      candidates.filter((word) =>
        isWordCompatibleWithLayout(layoutId, word, act.allowedRows, act.allowShift)
      )
    )
  );

  if (compatible.length < 8) {
    const fallback = buildRowDrills(layoutId, act.allowedRows, act.allowShift, waveIndex);
    return Array.from(new Set([...compatible, ...fallback]));
  }
  return compatible;
}

export function getSingleGlyphPoolForAct(layoutId: LayoutId, actIndex: number): string[] {
  const act = ACTS[Math.max(0, Math.min(actIndex, ACTS.length - 1))];
  const layout = KEYBOARD_LAYOUTS[layoutId];
  const glyphs: string[] = [];
  for (const row of layout.rows) {
    for (const key of row) {
      if (key.isModifier || !act.allowedRows.includes(key.row)) continue;
      if (key.unshifted && key.unshifted !== ' ') {
        if (actIndex <= 2 && !/^[a-zç]$/i.test(key.unshifted)) continue;
        glyphs.push(key.unshifted);
      }
      if (act.allowShift && key.shifted && key.shifted !== ' ') {
        if (actIndex === 3 && !/^[A-Z0-9]$/.test(key.shifted)) continue;
        glyphs.push(key.shifted);
      }
    }
  }
  return glyphs.length > 0 ? glyphs : ['a', 's', 'd', 'f', 'j', 'k', 'l'];
}

export function generateBossSequence(
  layoutId: LayoutId,
  actIndex: number,
  phaseIndex: number,
  rng: () => number = Math.random
): string {
  const pool = getCompatiblePoolForAct(layoutId, actIndex, 1);
  // Pick 2 or 3 words separated by space (or single long compound rune in Act 0)
  const count = actIndex === 0 ? 2 : phaseIndex >= 2 ? 3 : 2;
  const parts: string[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    let pick = pool[Math.floor(rng() * pool.length)] ?? 'fada';
    let guard = 0;
    while (used.has(pick) && guard < 12) {
      pick = pool[Math.floor(rng() * pool.length)] ?? 'sala';
      guard++;
    }
    used.add(pick);
    parts.push(pick);
  }
  return parts.join(' ');
}

export function getHomingKeysLabel(layoutId: LayoutId): string {
  const layout = KEYBOARD_LAYOUTS[layoutId];
  const homing = layout.rows
    .flat()
    .filter((k) => k.homing)
    .map((k) => k.label);
  return homing.join(' e ');
}
