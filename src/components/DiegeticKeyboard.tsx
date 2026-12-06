import React from 'react';
import {
  FINGER_META,
  FingerId,
  KEYBOARD_LAYOUTS,
  LayoutId,
  getKeyInstruction,
} from '../game/layouts';

export type GuideMode = 'adaptive' | 'always' | 'hidden';

interface DiegeticKeyboardProps {
  layoutId: LayoutId;
  nextChar: string | null;
  pressedCodes: Record<string, 'hit' | 'miss' | 'neutral'>;
  guideMode: GuideMode;
  isAdaptiveDimmed: boolean;
  carriageReady: boolean;
  onCycleGuide: () => void;
}

const LEFT_FINGERS: FingerId[] = ['L_PINKY', 'L_RING', 'L_MIDDLE', 'L_INDEX', 'THUMB'];
const RIGHT_FINGERS: FingerId[] = ['THUMB', 'R_INDEX', 'R_MIDDLE', 'R_RING', 'R_PINKY'];

export const DiegeticKeyboard: React.FC<DiegeticKeyboardProps> = ({
  layoutId,
  nextChar,
  pressedCodes,
  guideMode,
  isAdaptiveDimmed,
  carriageReady,
  onCycleGuide,
}) => {
  const layout = KEYBOARD_LAYOUTS[layoutId];
  const instruction = nextChar ? getKeyInstruction(layoutId, nextChar) : null;

  const isFaded = guideMode === 'adaptive' && isAdaptiveDimmed && !carriageReady;

  const activeFingerId = instruction?.finger.id ?? null;
  const activeShiftFingerId = instruction?.shiftFinger?.id ?? null;

  if (guideMode === 'hidden') {
    return (
      <div className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex justify-center pb-2.5 px-4">
        <div className="pointer-events-auto flex items-center gap-4 px-4 py-1.5 rounded-md bg-[#141720]/95 border border-[#B8925A]/25 text-xs text-[#C9C1B4]">
          <span>{layout.shortName}</span>
          <span aria-hidden="true">·</span>
          {instruction ? (
            <span className="font-mono text-[#F2CF83]">
              {instruction.needsShift ? `${instruction.shiftFinger?.shortPt} Shift + ` : ''}
              {nextChar === ' ' ? 'Espaço' : nextChar} ({instruction.finger.namePt})
            </span>
          ) : (
            <span>Modo Foco (Sem Teclado)</span>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleGuide();
            }}
            className="text-[#D4A855] hover:text-[#F2CF83] font-semibold cursor-pointer"
          >
            Mostrar Guia [F1]
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-20 pointer-events-none flex flex-col items-center pb-2.5 px-3 transition-opacity duration-300 ${
        isFaded ? 'opacity-35 hover:opacity-95' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-[760px] rounded-t-xl rounded-b-lg bg-[#141720]/95 border border-[#B8925A]/30 px-3 pt-2 pb-2.5 shadow-[0_-8px_28px_rgba(0,0,0,0.55)]">
        {/* Intuitive Finger Coach Strip */}
        <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-[#B8925A]/15 text-[11px]">
          <div className="flex items-center gap-2 text-[#ABA395]">
            <span className="font-mono font-bold text-[#D4A855]">{layout.shortName}</span>
            <span aria-hidden="true">·</span>
            {instruction ? (
              <span className="text-[#F2ECE0] font-medium flex items-center gap-1.5">
                {instruction.needsShift ? (
                  <>
                    <span>Segure</span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#232938] border border-[#D4A855]/50 font-mono font-bold text-[#F2CF83] leading-none">
                      {instruction.shiftCode === 'ShiftLeft' ? 'Shift Esq.' : 'Shift Dir.'}
                    </span>
                    <span className="text-[#ABA395]">+</span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#232938] border border-[#D4A855]/50 font-mono font-bold text-[#F2CF83] leading-none">
                      {nextChar === ' ' ? 'Espaço' : nextChar}
                    </span>
                    <span className="text-[#C9C1B4]">
                      ({instruction.shiftFinger?.shortPt} + {instruction.finger.namePt})
                    </span>
                  </>
                ) : (
                  <>
                    <span>Tecla</span>
                    <span className="inline-flex items-center justify-center min-w-[20px] px-1.5 py-0.5 rounded bg-[#232938] border border-[#D4A855]/55 font-mono font-bold text-[#F2CF83] leading-none">
                      {nextChar === ' ' ? 'Espaço' : nextChar}
                    </span>
                    <span className="text-[#ABA395]">·</span>
                    <span
                      className="font-semibold"
                      style={{ color: instruction.finger.color }}
                    >
                      {instruction.finger.namePt}
                    </span>
                  </>
                )}
              </span>
            ) : (
              <span className="text-[#968E80]">Posicione os indicadores nas marcas táteis</span>
            )}
          </div>

          {/* Dual Compact Hand Finger Indicators */}
          <div className="hidden sm:flex items-center gap-4" aria-hidden="true">
            <div className="flex items-end gap-1">
              {LEFT_FINGERS.map((fid, i) => {
                const isLit = fid === activeFingerId || fid === activeShiftFingerId;
                const meta = FINGER_META[fid];
                const heights = [10, 14, 16, 14, 8];
                return (
                  <span
                    key={`L-${fid}-${i}`}
                    className="inline-block w-2 rounded-t-sm transition-transform duration-150"
                    style={{
                      height: `${heights[i]}px`,
                      backgroundColor: isLit ? meta.color : '#2A303F',
                      transform: isLit ? 'scaleY(1.25)' : 'scaleY(1)',
                    }}
                  />
                );
              })}
            </div>
            <div className="flex items-end gap-1">
              {RIGHT_FINGERS.map((fid, i) => {
                const isLit = fid === activeFingerId || fid === activeShiftFingerId;
                const meta = FINGER_META[fid];
                const heights = [8, 14, 16, 14, 10];
                return (
                  <span
                    key={`R-${fid}-${i}`}
                    className="inline-block w-2 rounded-t-sm transition-transform duration-150"
                    style={{
                      height: `${heights[i]}px`,
                      backgroundColor: isLit ? meta.color : '#2A303F',
                      transform: isLit ? 'scaleY(1.25)' : 'scaleY(1)',
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Authentic Physical Keyboard Rows */}
        <div className="flex flex-col gap-1">
          {layout.rows.map((row, rowIdx) => (
            <div
              key={rowIdx}
              className={`flex items-center gap-1 ${rowIdx === 4 ? 'justify-center' : 'w-full'}`}
            >
              {row.map((keyDef) => {
                const isTarget = instruction?.key.code === keyDef.code;
                const isTargetShift =
                  instruction?.needsShift && instruction.shiftCode === keyDef.code;
                const isEnterOverdrive = carriageReady && keyDef.code === 'Enter';
                const pressState = pressedCodes[keyDef.code];
                const fingerColor = FINGER_META[keyDef.finger].color;

                let bgClass = 'bg-[#1D222E] border-[#31384A] text-[#C7BFB0]';
                if (pressState === 'hit') {
                  bgClass = 'bg-[#45B89A] border-[#75DFC1] text-[#111318] translate-y-[1.5px]';
                } else if (pressState === 'miss') {
                  bgClass = 'bg-[#E05344] border-[#F38C81] text-[#FFF8F5] translate-y-[1.5px]';
                } else if (isEnterOverdrive) {
                  bgClass = 'bg-[#45B89A] border-[#96EDD4] text-[#111318]';
                } else if (isTarget || isTargetShift) {
                  bgClass =
                    'bg-[#D4A855] border-[#F7DE9C] text-[#111318] shadow-[0_0_12px_rgba(242,207,131,0.45)]';
                } else if (pressState === 'neutral') {
                  bgClass = 'bg-[#2C3344] border-[#B8925A] text-[#F2ECE0] translate-y-[1.5px]';
                }

                const showShiftedTop =
                  !keyDef.isModifier &&
                  keyDef.shifted &&
                  keyDef.shifted.toLowerCase() !== keyDef.unshifted.toLowerCase();

                return (
                  <div
                    key={keyDef.code}
                    style={{
                      flexGrow: rowIdx === 4 ? 0 : keyDef.width,
                      flexBasis: rowIdx === 4 ? '280px' : '0px',
                    }}
                    className={`relative h-[29px] rounded-[5px] border flex items-center justify-center font-mono select-none transition-transform duration-75 ${bgClass}`}
                  >
                    {/* Subtle finger-zone enamel stripe along top edge */}
                    {!keyDef.isModifier && !isTarget && !pressState && (
                      <span
                        className="absolute top-0 inset-x-1.5 h-[2px] rounded-full opacity-55"
                        style={{ backgroundColor: fingerColor }}
                      />
                    )}

                    {/* Shifted top-left symbol legend for dual-legend keys */}
                    {showShiftedTop && (
                      <span
                        className={`absolute top-[2px] left-[4px] text-[8px] leading-none ${
                          isTarget && instruction?.needsShift
                            ? 'text-[#111318] font-bold'
                            : 'text-[#8E877B]'
                        }`}
                      >
                        {keyDef.shifted}
                      </span>
                    )}

                    {/* Primary Legend */}
                    <span
                      className={`${
                        keyDef.isModifier ? 'text-[9px] font-sans font-semibold' : 'text-[11px] font-bold'
                      } leading-none ${showShiftedTop ? 'mt-1.5' : ''}`}
                    >
                      {keyDef.isModifier ? keyDef.label : keyDef.unshifted === ' ' ? 'Espaço' : keyDef.label}
                    </span>

                    {/* Tactile Homing Bar on F/J or U/H */}
                    {keyDef.homing && (
                      <span
                        className={`absolute bottom-[3px] w-3 h-[2px] rounded-full ${
                          isTarget ? 'bg-[#111318]' : 'bg-[#D4A855]'
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
