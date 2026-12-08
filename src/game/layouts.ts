export type LayoutId = 'us-ansi' | 'pt-br-abnt2' | 'iso-uk' | 'us-dvorak';

export type FingerId =
  | 'L_PINKY'
  | 'L_RING'
  | 'L_MIDDLE'
  | 'L_INDEX'
  | 'THUMB'
  | 'R_INDEX'
  | 'R_MIDDLE'
  | 'R_RING'
  | 'R_PINKY';

export type HandSide = 'left' | 'right' | 'both';

export interface KeyDef {
  code: string;
  label: string;
  unshifted: string;
  shifted?: string;
  finger: FingerId;
  hand: HandSide;
  row: 0 | 1 | 2 | 3 | 4;
  width: number;
  homing?: boolean;
  isModifier?: boolean;
}

export interface KeyboardLayout {
  id: LayoutId;
  name: string;
  shortName: string;
  regionNote: string;
  rows: KeyDef[][];
}

export interface FingerMeta {
  id: FingerId;
  namePt: string;
  shortPt: string;
  hand: HandSide;
  color: string;
  glow: string;
}

export const FINGER_META: Record<FingerId, FingerMeta> = {
  L_PINKY: {
    id: 'L_PINKY',
    namePt: 'Mindinho Esq.',
    shortPt: 'Min E',
    hand: 'left',
    color: '#D96B52',
    glow: 'rgba(217, 107, 82, 0.35)',
  },
  L_RING: {
    id: 'L_RING',
    namePt: 'Anelar Esq.',
    shortPt: 'Ane E',
    hand: 'left',
    color: '#D4A855',
    glow: 'rgba(212, 168, 85, 0.35)',
  },
  L_MIDDLE: {
    id: 'L_MIDDLE',
    namePt: 'Médio Esq.',
    shortPt: 'Méd E',
    hand: 'left',
    color: '#5CB895',
    glow: 'rgba(92, 184, 149, 0.35)',
  },
  L_INDEX: {
    id: 'L_INDEX',
    namePt: 'Indicador Esq.',
    shortPt: 'Ind E',
    hand: 'left',
    color: '#5B9BD5',
    glow: 'rgba(91, 155, 213, 0.35)',
  },
  THUMB: {
    id: 'THUMB',
    namePt: 'Polegar',
    shortPt: 'Pol',
    hand: 'both',
    color: '#C7BFB0',
    glow: 'rgba(199, 191, 176, 0.3)',
  },
  R_INDEX: {
    id: 'R_INDEX',
    namePt: 'Indicador Dir.',
    shortPt: 'Ind D',
    hand: 'right',
    color: '#7A8CE0',
    glow: 'rgba(122, 140, 224, 0.35)',
  },
  R_MIDDLE: {
    id: 'R_MIDDLE',
    namePt: 'Médio Dir.',
    shortPt: 'Méd D',
    hand: 'right',
    color: '#5CB895',
    glow: 'rgba(92, 184, 149, 0.35)',
  },
  R_RING: {
    id: 'R_RING',
    namePt: 'Anelar Dir.',
    shortPt: 'Ane D',
    hand: 'right',
    color: '#D4A855',
    glow: 'rgba(212, 168, 85, 0.35)',
  },
  R_PINKY: {
    id: 'R_PINKY',
    namePt: 'Mindinho Dir.',
    shortPt: 'Min D',
    hand: 'right',
    color: '#D96B52',
    glow: 'rgba(217, 107, 82, 0.35)',
  },
};

function k(
  code: string,
  unshifted: string,
  shifted: string | undefined,
  finger: FingerId,
  row: 0 | 1 | 2 | 3 | 4,
  width = 1,
  opts?: { label?: string; homing?: boolean; isModifier?: boolean }
): KeyDef {
  const hand: HandSide =
    finger === 'THUMB' ? 'both' : finger.startsWith('L_') ? 'left' : 'right';
  return {
    code,
    label: opts?.label ?? (unshifted.length === 1 ? unshifted.toUpperCase() : unshifted),
    unshifted,
    shifted,
    finger,
    hand,
    row,
    width,
    homing: opts?.homing,
    isModifier: opts?.isModifier,
  };
}

const US_ANSI_LAYOUT: KeyboardLayout = {
  id: 'us-ansi',
  name: 'US — ANSI',
  shortName: 'US-ANSI',
  regionNote: 'Padrão Americano (Enter horizontal)',
  rows: [
    [
      k('Backquote', '`', '~', 'L_PINKY', 0),
      k('Digit1', '1', '!', 'L_PINKY', 0),
      k('Digit2', '2', '@', 'L_RING', 0),
      k('Digit3', '3', '#', 'L_MIDDLE', 0),
      k('Digit4', '4', '$', 'L_INDEX', 0),
      k('Digit5', '5', '%', 'L_INDEX', 0),
      k('Digit6', '6', '^', 'R_INDEX', 0),
      k('Digit7', '7', '&', 'R_INDEX', 0),
      k('Digit8', '8', '*', 'R_MIDDLE', 0),
      k('Digit9', '9', '(', 'R_RING', 0),
      k('Digit0', '0', ')', 'R_PINKY', 0),
      k('Minus', '-', '_', 'R_PINKY', 0),
      k('Equal', '=', '+', 'R_PINKY', 0),
      k('Backspace', '', undefined, 'R_PINKY', 0, 2, { label: 'Bksp', isModifier: true }),
    ],
    [
      k('Tab', '', undefined, 'L_PINKY', 1, 1.5, { label: 'Tab', isModifier: true }),
      k('KeyQ', 'q', 'Q', 'L_PINKY', 1),
      k('KeyW', 'w', 'W', 'L_RING', 1),
      k('KeyE', 'e', 'E', 'L_MIDDLE', 1),
      k('KeyR', 'r', 'R', 'L_INDEX', 1),
      k('KeyT', 't', 'T', 'L_INDEX', 1),
      k('KeyY', 'y', 'Y', 'R_INDEX', 1),
      k('KeyU', 'u', 'U', 'R_INDEX', 1),
      k('KeyI', 'i', 'I', 'R_MIDDLE', 1),
      k('KeyO', 'o', 'O', 'R_RING', 1),
      k('KeyP', 'p', 'P', 'R_PINKY', 1),
      k('BracketLeft', '[', '{', 'R_PINKY', 1),
      k('BracketRight', ']', '}', 'R_PINKY', 1),
      k('Backslash', '\\', '|', 'R_PINKY', 1, 1.5),
    ],
    [
      k('CapsLock', '', undefined, 'L_PINKY', 2, 1.75, { label: 'Caps', isModifier: true }),
      k('KeyA', 'a', 'A', 'L_PINKY', 2),
      k('KeyS', 's', 'S', 'L_RING', 2),
      k('KeyD', 'd', 'D', 'L_MIDDLE', 2),
      k('KeyF', 'f', 'F', 'L_INDEX', 2, 1, { homing: true }),
      k('KeyG', 'g', 'G', 'L_INDEX', 2),
      k('KeyH', 'h', 'H', 'R_INDEX', 2),
      k('KeyJ', 'j', 'J', 'R_INDEX', 2, 1, { homing: true }),
      k('KeyK', 'k', 'K', 'R_MIDDLE', 2),
      k('KeyL', 'l', 'L', 'R_RING', 2),
      k('Semicolon', ';', ':', 'R_PINKY', 2),
      k('Quote', "'", '"', 'R_PINKY', 2),
      k('Enter', '', undefined, 'R_PINKY', 2, 2.25, { label: 'Enter', isModifier: true }),
    ],
    [
      k('ShiftLeft', '', undefined, 'L_PINKY', 3, 2.25, { label: 'Shift', isModifier: true }),
      k('KeyZ', 'z', 'Z', 'L_PINKY', 3),
      k('KeyX', 'x', 'X', 'L_RING', 3),
      k('KeyC', 'c', 'C', 'L_MIDDLE', 3),
      k('KeyV', 'v', 'V', 'L_INDEX', 3),
      k('KeyB', 'b', 'B', 'L_INDEX', 3),
      k('KeyN', 'n', 'N', 'R_INDEX', 3),
      k('KeyM', 'm', 'M', 'R_INDEX', 3),
      k('Comma', ',', '<', 'R_MIDDLE', 3),
      k('Period', '.', '>', 'R_RING', 3),
      k('Slash', '/', '?', 'R_PINKY', 3),
      k('ShiftRight', '', undefined, 'R_PINKY', 3, 2.75, { label: 'Shift', isModifier: true }),
    ],
    [
      k('Space', ' ', ' ', 'THUMB', 4, 6.5, { label: 'Espaço' }),
    ],
  ],
};

const PT_BR_ABNT2_LAYOUT: KeyboardLayout = {
  id: 'pt-br-abnt2',
  name: 'PT-BR — ABNT2',
  shortName: 'ABNT2',
  regionNote: 'Padrão Brasileiro (com Ç e / dedicado)',
  rows: [
    [
      k('Backquote', "'", '"', 'L_PINKY', 0),
      k('Digit1', '1', '!', 'L_PINKY', 0),
      k('Digit2', '2', '@', 'L_RING', 0),
      k('Digit3', '3', '#', 'L_MIDDLE', 0),
      k('Digit4', '4', '$', 'L_INDEX', 0),
      k('Digit5', '5', '%', 'L_INDEX', 0),
      k('Digit6', '6', '¨', 'R_INDEX', 0),
      k('Digit7', '7', '&', 'R_INDEX', 0),
      k('Digit8', '8', '*', 'R_MIDDLE', 0),
      k('Digit9', '9', '(', 'R_RING', 0),
      k('Digit0', '0', ')', 'R_PINKY', 0),
      k('Minus', '-', '_', 'R_PINKY', 0),
      k('Equal', '=', '+', 'R_PINKY', 0),
      k('Backspace', '', undefined, 'R_PINKY', 0, 2, { label: 'Bksp', isModifier: true }),
    ],
    [
      k('Tab', '', undefined, 'L_PINKY', 1, 1.5, { label: 'Tab', isModifier: true }),
      k('KeyQ', 'q', 'Q', 'L_PINKY', 1),
      k('KeyW', 'w', 'W', 'L_RING', 1),
      k('KeyE', 'e', 'E', 'L_MIDDLE', 1),
      k('KeyR', 'r', 'R', 'L_INDEX', 1),
      k('KeyT', 't', 'T', 'L_INDEX', 1),
      k('KeyY', 'y', 'Y', 'R_INDEX', 1),
      k('KeyU', 'u', 'U', 'R_INDEX', 1),
      k('KeyI', 'i', 'I', 'R_MIDDLE', 1),
      k('KeyO', 'o', 'O', 'R_RING', 1),
      k('KeyP', 'p', 'P', 'R_PINKY', 1),
      k('BracketLeft', '´', '`', 'R_PINKY', 1),
      k('BracketRight', '[', '{', 'R_PINKY', 1),
      k('Enter', '', undefined, 'R_PINKY', 1, 1.5, { label: 'Enter', isModifier: true }),
    ],
    [
      k('CapsLock', '', undefined, 'L_PINKY', 2, 1.75, { label: 'Caps', isModifier: true }),
      k('KeyA', 'a', 'A', 'L_PINKY', 2),
      k('KeyS', 's', 'S', 'L_RING', 2),
      k('KeyD', 'd', 'D', 'L_MIDDLE', 2),
      k('KeyF', 'f', 'F', 'L_INDEX', 2, 1, { homing: true }),
      k('KeyG', 'g', 'G', 'L_INDEX', 2),
      k('KeyH', 'h', 'H', 'R_INDEX', 2),
      k('KeyJ', 'j', 'J', 'R_INDEX', 2, 1, { homing: true }),
      k('KeyK', 'k', 'K', 'R_MIDDLE', 2),
      k('KeyL', 'l', 'L', 'R_RING', 2),
      k('Semicolon', 'ç', 'Ç', 'R_PINKY', 2),
      k('Quote', '~', '^', 'R_PINKY', 2),
      k('Backslash', ']', '}', 'R_PINKY', 2),
      k('EnterAlt', '', undefined, 'R_PINKY', 2, 1.25, { label: '↵', isModifier: true }),
    ],
    [
      k('ShiftLeft', '', undefined, 'L_PINKY', 3, 1.25, { label: 'Shift', isModifier: true }),
      k('IntlBackslash', '\\', '|', 'L_PINKY', 3),
      k('KeyZ', 'z', 'Z', 'L_PINKY', 3),
      k('KeyX', 'x', 'X', 'L_RING', 3),
      k('KeyC', 'c', 'C', 'L_MIDDLE', 3),
      k('KeyV', 'v', 'V', 'L_INDEX', 3),
      k('KeyB', 'b', 'B', 'L_INDEX', 3),
      k('KeyN', 'n', 'N', 'R_INDEX', 3),
      k('KeyM', 'm', 'M', 'R_INDEX', 3),
      k('Comma', ',', '<', 'R_MIDDLE', 3),
      k('Period', '.', '>', 'R_RING', 3),
      k('Slash', ';', ':', 'R_PINKY', 3),
      k('IntlRo', '/', '?', 'R_PINKY', 3),
      k('ShiftRight', '', undefined, 'R_PINKY', 3, 1.75, { label: 'Shift', isModifier: true }),
    ],
    [
      k('Space', ' ', ' ', 'THUMB', 4, 6.5, { label: 'Espaço' }),
    ],
  ],
};

const ISO_UK_LAYOUT: KeyboardLayout = {
  id: 'iso-uk',
  name: 'ISO — UK',
  shortName: 'ISO-UK',
  regionNote: 'Padrão Britânico (com £ e @ no apóstrofo)',
  rows: [
    [
      k('Backquote', '`', '¬', 'L_PINKY', 0),
      k('Digit1', '1', '!', 'L_PINKY', 0),
      k('Digit2', '2', '"', 'L_RING', 0),
      k('Digit3', '3', '£', 'L_MIDDLE', 0),
      k('Digit4', '4', '$', 'L_INDEX', 0),
      k('Digit5', '5', '%', 'L_INDEX', 0),
      k('Digit6', '6', '^', 'R_INDEX', 0),
      k('Digit7', '7', '&', 'R_INDEX', 0),
      k('Digit8', '8', '*', 'R_MIDDLE', 0),
      k('Digit9', '9', '(', 'R_RING', 0),
      k('Digit0', '0', ')', 'R_PINKY', 0),
      k('Minus', '-', '_', 'R_PINKY', 0),
      k('Equal', '=', '+', 'R_PINKY', 0),
      k('Backspace', '', undefined, 'R_PINKY', 0, 2, { label: 'Bksp', isModifier: true }),
    ],
    [
      k('Tab', '', undefined, 'L_PINKY', 1, 1.5, { label: 'Tab', isModifier: true }),
      k('KeyQ', 'q', 'Q', 'L_PINKY', 1),
      k('KeyW', 'w', 'W', 'L_RING', 1),
      k('KeyE', 'e', 'E', 'L_MIDDLE', 1),
      k('KeyR', 'r', 'R', 'L_INDEX', 1),
      k('KeyT', 't', 'T', 'L_INDEX', 1),
      k('KeyY', 'y', 'Y', 'R_INDEX', 1),
      k('KeyU', 'u', 'U', 'R_INDEX', 1),
      k('KeyI', 'i', 'I', 'R_MIDDLE', 1),
      k('KeyO', 'o', 'O', 'R_RING', 1),
      k('KeyP', 'p', 'P', 'R_PINKY', 1),
      k('BracketLeft', '[', '{', 'R_PINKY', 1),
      k('BracketRight', ']', '}', 'R_PINKY', 1),
      k('Enter', '', undefined, 'R_PINKY', 1, 1.5, { label: 'Enter', isModifier: true }),
    ],
    [
      k('CapsLock', '', undefined, 'L_PINKY', 2, 1.75, { label: 'Caps', isModifier: true }),
      k('KeyA', 'a', 'A', 'L_PINKY', 2),
      k('KeyS', 's', 'S', 'L_RING', 2),
      k('KeyD', 'd', 'D', 'L_MIDDLE', 2),
      k('KeyF', 'f', 'F', 'L_INDEX', 2, 1, { homing: true }),
      k('KeyG', 'g', 'G', 'L_INDEX', 2),
      k('KeyH', 'h', 'H', 'R_INDEX', 2),
      k('KeyJ', 'j', 'J', 'R_INDEX', 2, 1, { homing: true }),
      k('KeyK', 'k', 'K', 'R_MIDDLE', 2),
      k('KeyL', 'l', 'L', 'R_RING', 2),
      k('Semicolon', ';', ':', 'R_PINKY', 2),
      k('Quote', "'", '@', 'R_PINKY', 2),
      k('Backslash', '#', '~', 'R_PINKY', 2),
      k('EnterAlt', '', undefined, 'R_PINKY', 2, 1.25, { label: '↵', isModifier: true }),
    ],
    [
      k('ShiftLeft', '', undefined, 'L_PINKY', 3, 1.25, { label: 'Shift', isModifier: true }),
      k('IntlBackslash', '\\', '|', 'L_PINKY', 3),
      k('KeyZ', 'z', 'Z', 'L_PINKY', 3),
      k('KeyX', 'x', 'X', 'L_RING', 3),
      k('KeyC', 'c', 'C', 'L_MIDDLE', 3),
      k('KeyV', 'v', 'V', 'L_INDEX', 3),
      k('KeyB', 'b', 'B', 'L_INDEX', 3),
      k('KeyN', 'n', 'N', 'R_INDEX', 3),
      k('KeyM', 'm', 'M', 'R_INDEX', 3),
      k('Comma', ',', '<', 'R_MIDDLE', 3),
      k('Period', '.', '>', 'R_RING', 3),
      k('Slash', '/', '?', 'R_PINKY', 3),
      k('ShiftRight', '', undefined, 'R_PINKY', 3, 2.75, { label: 'Shift', isModifier: true }),
    ],
    [
      k('Space', ' ', ' ', 'THUMB', 4, 6.5, { label: 'Espaço' }),
    ],
  ],
};

const US_DVORAK_LAYOUT: KeyboardLayout = {
  id: 'us-dvorak',
  name: 'US — Dvorak',
  shortName: 'Dvorak',
  regionNote: 'Ergonômico (vogais na fileira base)',
  rows: [
    [
      k('Backquote', '`', '~', 'L_PINKY', 0),
      k('Digit1', '1', '!', 'L_PINKY', 0),
      k('Digit2', '2', '@', 'L_RING', 0),
      k('Digit3', '3', '#', 'L_MIDDLE', 0),
      k('Digit4', '4', '$', 'L_INDEX', 0),
      k('Digit5', '5', '%', 'L_INDEX', 0),
      k('Digit6', '6', '^', 'R_INDEX', 0),
      k('Digit7', '7', '&', 'R_INDEX', 0),
      k('Digit8', '8', '*', 'R_MIDDLE', 0),
      k('Digit9', '9', '(', 'R_RING', 0),
      k('Digit0', '0', ')', 'R_PINKY', 0),
      k('Minus', '[', '{', 'R_PINKY', 0),
      k('Equal', ']', '}', 'R_PINKY', 0),
      k('Backspace', '', undefined, 'R_PINKY', 0, 2, { label: 'Bksp', isModifier: true }),
    ],
    [
      k('Tab', '', undefined, 'L_PINKY', 1, 1.5, { label: 'Tab', isModifier: true }),
      k('KeyQ', "'", '"', 'L_PINKY', 1),
      k('KeyW', ',', '<', 'L_RING', 1),
      k('KeyE', '.', '>', 'L_MIDDLE', 1),
      k('KeyR', 'p', 'P', 'L_INDEX', 1),
      k('KeyT', 'y', 'Y', 'L_INDEX', 1),
      k('KeyY', 'f', 'F', 'R_INDEX', 1),
      k('KeyU', 'g', 'G', 'R_INDEX', 1),
      k('KeyI', 'c', 'C', 'R_MIDDLE', 1),
      k('KeyO', 'r', 'R', 'R_RING', 1),
      k('KeyP', 'l', 'L', 'R_PINKY', 1),
      k('BracketLeft', '/', '?', 'R_PINKY', 1),
      k('BracketRight', '=', '+', 'R_PINKY', 1),
      k('Backslash', '\\', '|', 'R_PINKY', 1, 1.5),
    ],
    [
      k('CapsLock', '', undefined, 'L_PINKY', 2, 1.75, { label: 'Caps', isModifier: true }),
      k('KeyA', 'a', 'A', 'L_PINKY', 2),
      k('KeyS', 'o', 'O', 'L_RING', 2),
      k('KeyD', 'e', 'E', 'L_MIDDLE', 2),
      k('KeyF', 'u', 'U', 'L_INDEX', 2, 1, { homing: true }),
      k('KeyG', 'i', 'I', 'L_INDEX', 2),
      k('KeyH', 'd', 'D', 'R_INDEX', 2),
      k('KeyJ', 'h', 'H', 'R_INDEX', 2, 1, { homing: true }),
      k('KeyK', 't', 'T', 'R_MIDDLE', 2),
      k('KeyL', 'n', 'N', 'R_RING', 2),
      k('Semicolon', 's', 'S', 'R_PINKY', 2),
      k('Quote', '-', '_', 'R_PINKY', 2),
      k('Enter', '', undefined, 'R_PINKY', 2, 2.25, { label: 'Enter', isModifier: true }),
    ],
    [
      k('ShiftLeft', '', undefined, 'L_PINKY', 3, 2.25, { label: 'Shift', isModifier: true }),
      k('KeyZ', ';', ':', 'L_PINKY', 3),
      k('KeyX', 'q', 'Q', 'L_RING', 3),
      k('KeyC', 'j', 'J', 'L_MIDDLE', 3),
      k('KeyV', 'k', 'K', 'L_INDEX', 3),
      k('KeyB', 'x', 'X', 'L_INDEX', 3),
      k('KeyN', 'b', 'B', 'R_INDEX', 3),
      k('KeyM', 'm', 'M', 'R_INDEX', 3),
      k('Comma', 'w', 'W', 'R_MIDDLE', 3),
      k('Period', 'v', 'V', 'R_RING', 3),
      k('Slash', 'z', 'Z', 'R_PINKY', 3),
      k('ShiftRight', '', undefined, 'R_PINKY', 3, 2.75, { label: 'Shift', isModifier: true }),
    ],
    [
      k('Space', ' ', ' ', 'THUMB', 4, 6.5, { label: 'Espaço' }),
    ],
  ],
};

export const KEYBOARD_LAYOUTS: Record<LayoutId, KeyboardLayout> = {
  'us-ansi': US_ANSI_LAYOUT,
  'pt-br-abnt2': PT_BR_ABNT2_LAYOUT,
  'iso-uk': ISO_UK_LAYOUT,
  'us-dvorak': US_DVORAK_LAYOUT,
};

export const LAYOUT_ORDER: LayoutId[] = [
  'us-ansi',
  'pt-br-abnt2',
  'iso-uk',
  'us-dvorak',
];

export interface KeyInstruction {
  key: KeyDef;
  needsShift: boolean;
  shiftCode: 'ShiftLeft' | 'ShiftRight' | null;
  finger: FingerMeta;
  shiftFinger: FingerMeta | null;
}

export function getKeyInstruction(
  layoutId: LayoutId,
  targetChar: string
): KeyInstruction | null {
  const layout = KEYBOARD_LAYOUTS[layoutId];
  for (const row of layout.rows) {
    for (const keyDef of row) {
      if (keyDef.isModifier) continue;
      if (keyDef.unshifted === targetChar) {
        return {
          key: keyDef,
          needsShift: false,
          shiftCode: null,
          finger: FINGER_META[keyDef.finger],
          shiftFinger: null,
        };
      }
      if (keyDef.shifted === targetChar) {
        // Opposite-hand shift rule: left-hand key uses Right Shift, right-hand key uses Left Shift
        const shiftCode = keyDef.hand === 'left' ? 'ShiftRight' : 'ShiftLeft';
        const shiftFinger =
          shiftCode === 'ShiftLeft' ? FINGER_META.L_PINKY : FINGER_META.R_PINKY;
        return {
          key: keyDef,
          needsShift: true,
          shiftCode,
          finger: FINGER_META[keyDef.finger],
          shiftFinger,
        };
      }
    }
  }
  return null;
}

export function getLayoutCharsForRows(
  layoutId: LayoutId,
  allowedRows: Array<0 | 1 | 2 | 3 | 4>,
  includeShifted = false
): Set<string> {
  const layout = KEYBOARD_LAYOUTS[layoutId];
  const chars = new Set<string>();
  for (const row of layout.rows) {
    for (const keyDef of row) {
      if (keyDef.isModifier) continue;
      if (!allowedRows.includes(keyDef.row)) continue;
      if (keyDef.unshifted) chars.add(keyDef.unshifted);
      if (includeShifted && keyDef.shifted) chars.add(keyDef.shifted);
    }
  }
  return chars;
}

export function isWordCompatibleWithLayout(
  layoutId: LayoutId,
  word: string,
  allowedRows: Array<0 | 1 | 2 | 3 | 4>,
  allowShift: boolean
): boolean {
  const allowed = getLayoutCharsForRows(layoutId, allowedRows, allowShift);
  for (const ch of word) {
    if (!allowed.has(ch)) return false;
  }
  return word.length > 0;
}

export const ROW_LABELS_PT: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'Fileira Numérica',
  1: 'Fileira Superior',
  2: 'Fileira Base (Home Row)',
  3: 'Fileira Inferior',
  4: 'Barra de Espaço',
};

export const FINGER_ORDER: FingerId[] = [
  'L_PINKY',
  'L_RING',
  'L_MIDDLE',
  'L_INDEX',
  'THUMB',
  'R_INDEX',
  'R_MIDDLE',
  'R_RING',
  'R_PINKY',
];

export function getKeyByCode(layoutId: LayoutId, code: string): KeyDef | null {
  const layout = KEYBOARD_LAYOUTS[layoutId];
  for (const row of layout.rows) {
    for (const keyDef of row) {
      if (keyDef.code === code) return keyDef;
    }
  }
  return null;
}

export interface OppositeShiftInfo {
  shiftCode: 'ShiftLeft' | 'ShiftRight';
  shiftLabel: string;
  shiftFinger: FingerMeta;
}

export function getOppositeShiftInfo(keyDef: KeyDef): OppositeShiftInfo | null {
  if (keyDef.isModifier || keyDef.hand === 'both') return null;
  if (keyDef.hand === 'left') {
    return {
      shiftCode: 'ShiftRight',
      shiftLabel: 'Shift Dir.',
      shiftFinger: FINGER_META.R_PINKY,
    };
  }
  return {
    shiftCode: 'ShiftLeft',
    shiftLabel: 'Shift Esq.',
    shiftFinger: FINGER_META.L_PINKY,
  };
}

export interface DistinctiveKeyHighlight {
  code: string;
  display: string;
  shifted?: string;
  finger: FingerMeta;
  note: string;
}

export interface LayoutCheatSheetSummary {
  layoutId: LayoutId;
  homingLabels: string[];
  homeRowKeys: string[];
  distinctiveKeys: DistinctiveKeyHighlight[];
  fingerKeyCounts: Record<FingerId, number>;
  fingerHomeKeys: Record<FingerId, string>;
}

const DISTINCTIVE_KEY_SPECS: Record<
  LayoutId,
  Array<{ code: string; note: string }>
> = {
  'us-ansi': [
    { code: 'Backslash', note: 'Barra invertida acima do Enter horizontal' },
    { code: 'Semicolon', note: 'Ponto e vírgula / dois-pontos na base' },
    { code: 'Quote', note: 'Apóstrofo e aspas ao lado do Enter' },
    { code: 'Slash', note: 'Barra e interrogação ao lado do Shift Dir.' },
  ],
  'pt-br-abnt2': [
    { code: 'Semicolon', note: 'Tecla Ç dedicada na fileira base' },
    { code: 'BracketLeft', note: 'Acento agudo / crase na fileira superior' },
    { code: 'IntlBackslash', note: 'Barra invertida junto ao Shift Esq.' },
    { code: 'IntlRo', note: 'Barra / interrogação dedicada à direita' },
  ],
  'iso-uk': [
    { code: 'Digit3', note: 'Símbolo da libra (£) com Shift + 3' },
    { code: 'Quote', note: 'Arroba (@) no apóstrofo, diferente do US' },
    { code: 'Backslash', note: 'Cerquilha (#) e til (~) junto ao Enter em L' },
    { code: 'IntlBackslash', note: 'Barra invertida ao lado do Shift Esq.' },
  ],
  'us-dvorak': [
    { code: 'KeyA', note: 'Vogais A O E U I reunidas na mão esquerda' },
    { code: 'KeyH', note: 'Consoantes D H T N S na mão direita' },
    { code: 'KeyQ', note: 'Aspas, vírgula e ponto na fileira superior' },
    { code: 'BracketLeft', note: 'Barra / interrogação no canto superior dir.' },
  ],
};

export function getLayoutCheatSheetSummary(
  layoutId: LayoutId
): LayoutCheatSheetSummary {
  const layout = KEYBOARD_LAYOUTS[layoutId];
  const homingLabels: string[] = [];
  const homeRowKeys: string[] = [];
  const fingerKeyCounts: Record<FingerId, number> = {
    L_PINKY: 0,
    L_RING: 0,
    L_MIDDLE: 0,
    L_INDEX: 0,
    THUMB: 0,
    R_INDEX: 0,
    R_MIDDLE: 0,
    R_RING: 0,
    R_PINKY: 0,
  };

  for (const row of layout.rows) {
    for (const keyDef of row) {
      if (!keyDef.isModifier) {
        fingerKeyCounts[keyDef.finger] += 1;
      }
      if (keyDef.homing) {
        homingLabels.push(keyDef.label);
      }
      if (keyDef.row === 2 && !keyDef.isModifier) {
        homeRowKeys.push(keyDef.label);
      }
    }
  }

  // Determine the resting home-row anchor key for each finger
  const homeRow = layout.rows[2] ?? [];
  const findHomeLabel = (code: string, fallback: string): string => {
    const found = homeRow.find((item) => item.code === code);
    return found ? found.label : fallback;
  };
  const fingerHomeKeys: Record<FingerId, string> = {
    L_PINKY: findHomeLabel('KeyA', 'A'),
    L_RING: findHomeLabel('KeyS', 'S'),
    L_MIDDLE: findHomeLabel('KeyD', 'D'),
    L_INDEX: findHomeLabel('KeyF', 'F'),
    THUMB: 'Espaço',
    R_INDEX: findHomeLabel('KeyJ', 'J'),
    R_MIDDLE: findHomeLabel('KeyK', 'K'),
    R_RING: findHomeLabel('KeyL', 'L'),
    R_PINKY: findHomeLabel('Semicolon', ';'),
  };

  const distinctiveKeys: DistinctiveKeyHighlight[] = [];
  for (const spec of DISTINCTIVE_KEY_SPECS[layoutId]) {
    const keyDef = getKeyByCode(layoutId, spec.code);
    if (!keyDef) continue;
    distinctiveKeys.push({
      code: keyDef.code,
      display: keyDef.label,
      shifted: keyDef.shifted,
      finger: FINGER_META[keyDef.finger],
      note: spec.note,
    });
  }

  return {
    layoutId,
    homingLabels,
    homeRowKeys,
    distinctiveKeys,
    fingerKeyCounts,
    fingerHomeKeys,
  };
}

