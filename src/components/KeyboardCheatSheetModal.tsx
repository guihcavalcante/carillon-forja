import React, { useEffect, useMemo, useState } from 'react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import {
  FINGER_META,
  FINGER_ORDER,
  FingerId,
  KEYBOARD_LAYOUTS,
  KeyDef,
  LAYOUT_ORDER,
  LayoutId,
  ROW_LABELS_PT,
  getKeyByCode,
  getLayoutCheatSheetSummary,
  getOppositeShiftInfo,
} from '../game/layouts';

interface KeyboardCheatSheetModalProps {
  open: boolean;
  layoutId: LayoutId;
  onSelectLayout: (layout: LayoutId) => void;
  onClose: () => void;
}

const HAND_LABELS_PT: Record<'left' | 'right' | 'both', string> = {
  left: 'Mão Esquerda',
  right: 'Mão Direita',
  both: 'Ambos os Polegares',
};

function formatKeyDisplay(char: string | undefined, fallback: string): string {
  if (char === ' ') return 'Espaço';
  if (!char) return fallback;
  return char;
}

export const KeyboardCheatSheetModal: React.FC<KeyboardCheatSheetModalProps> = ({
  open,
  layoutId,
  onSelectLayout,
  onClose,
}) => {
  const [layerMode, setLayerMode] = useState<'base' | 'shift'>('base');
  const [physicalShiftHeld, setPhysicalShiftHeld] = useState<boolean>(false);
  const [lockedFinger, setLockedFinger] = useState<FingerId | null>(null);
  const [hoveredFinger, setHoveredFinger] = useState<FingerId | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>('KeyF');
  const [livePressedCode, setLivePressedCode] = useState<string | null>(null);
  const [liveTested, setLiveTested] = useState<boolean>(false);

  const layout = KEYBOARD_LAYOUTS[layoutId];
  const summary = useMemo(() => getLayoutCheatSheetSummary(layoutId), [layoutId]);

  const effectiveShift = layerMode === 'shift' || physicalShiftHeld;
  const activeFingerFilter = hoveredFinger ?? lockedFinger;

  // Ensure selected key exists in the active layout (fallback to KeyF homing key)
  const inspectedKey: KeyDef | null = useMemo(() => {
    return (
      getKeyByCode(layoutId, selectedCode) ??
      getKeyByCode(layoutId, 'KeyF') ??
      layout.rows[2]?.[4] ??
      null
    );
  }, [layoutId, layout, selectedCode]);

  const oppositeShift = useMemo(
    () => (inspectedKey ? getOppositeShiftInfo(inspectedKey) : null),
    [inspectedKey]
  );

  // Reset transient live states when opening or changing layout
  useEffect(() => {
    if (!open) {
      setPhysicalShiftHeld(false);
      setLivePressedCode(null);
      setLiveTested(false);
      setHoveredFinger(null);
    }
  }, [open]);

  // Live physical keyboard listener while modal is open
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setPhysicalShiftHeld(true);
      }

      const matched = getKeyByCode(layoutId, e.code);
      if (matched) {
        // Avoid hijacking keyboard navigation when focus is explicitly on a modal control button
        const activeEl = document.activeElement;
        const isActionKey = e.key === 'Tab' || e.key === 'Enter' || e.key === ' ';
        const isControlFocused =
          activeEl instanceof HTMLButtonElement &&
          activeEl.dataset.keycap !== 'true';
        if (!isActionKey || !isControlFocused) {
          if (e.key === ' ' || e.key === 'Tab') {
            e.preventDefault();
          }
          setSelectedCode(matched.code);
          setLivePressedCode(matched.code);
          setLiveTested(true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setPhysicalShiftHeld(false);
      }
      setLivePressedCode((prev) => (prev === e.code ? null : prev));
    };

    const onWindowBlur = () => {
      setPhysicalShiftHeld(false);
      setLivePressedCode(null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [open, layoutId, onClose]);

  if (!open) return null;

  const inspectedFingerMeta = inspectedKey
    ? FINGER_META[inspectedKey.finger]
    : null;

  const hasDistinctShift = Boolean(
    inspectedKey &&
      !inspectedKey.isModifier &&
      inspectedKey.shifted &&
      inspectedKey.shifted !== inspectedKey.unshifted
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B10]/88 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cheat-sheet-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[920px] max-h-[94vh] overflow-y-auto rounded-xl bg-[#141720] border border-[#B8925A]/45 p-4 sm:p-5 flex flex-col gap-3 shadow-[0_28px_72px_rgba(0,0,0,0.82)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#B8925A]/20 pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#D4A855]">
              <Keyboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Guia Visual de Layout · Memória Muscular</span>
            </div>
            <h2
              id="cheat-sheet-modal-title"
              className="font-display text-2xl font-bold text-[#F2ECE0] mt-0.5 leading-tight"
            >
              Mapa de Teclas · {layout.shortName}
            </h2>
            <p className="text-xs text-[#ABA395] mt-0.5">
              {layout.name} · {layout.regionNote}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar mapa de teclas"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1D222E] hover:bg-[#272D3D] border border-[#B8925A]/25 text-xs font-semibold text-[#E8E1D3] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2CF83]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fechar</span>
          </button>
        </div>

        {/* Toolbar: Layout Switcher + Layer Toggle (Base / Shift) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0E1117] border border-[#B8925A]/25"
            role="group"
            aria-label="Selecionar layout do mapa de teclas"
          >
            {LAYOUT_ORDER.map((id) => {
              const lay = KEYBOARD_LAYOUTS[id];
              const active = id === layoutId;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectLayout(id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2CF83] ${
                    active
                      ? 'bg-[#D4A855] text-[#111318]'
                      : 'text-[#C9C1B4] hover:text-[#F2ECE0] hover:bg-[#1E2330]'
                  }`}
                >
                  {lay.shortName}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] text-[#968E80] hidden sm:inline">
              Camada (ou segure Shift):
            </span>
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0E1117] border border-[#B8925A]/25"
              role="group"
              aria-label="Alternar camada Base ou Shift"
            >
              <button
                type="button"
                aria-pressed={!effectiveShift}
                onClick={() => setLayerMode('base')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2CF83] ${
                  !effectiveShift
                    ? 'bg-[#D4A855] text-[#111318]'
                    : 'text-[#C9C1B4] hover:text-[#F2ECE0] hover:bg-[#1E2330]'
                }`}
              >
                Base
              </button>
              <button
                type="button"
                aria-pressed={effectiveShift}
                onClick={() => setLayerMode('shift')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2CF83] ${
                  effectiveShift
                    ? 'bg-[#D4A855] text-[#111318]'
                    : 'text-[#C9C1B4] hover:text-[#F2ECE0] hover:bg-[#1E2330]'
                }`}
              >
                Shift {physicalShiftHeld ? '· Ativo' : ''}
              </button>
            </div>
          </div>
        </div>

        {/* Full Interactive Mechanical Keyboard Diagram */}
        <div
          className="rounded-xl bg-[#0D1016] border border-[#B8925A]/30 p-3 sm:p-3.5 flex flex-col gap-1.5 select-none"
          data-testid="cheat-sheet-keyboard"
        >
          {layout.rows.map((row, rowIdx) => {
            const isSpaceRow = rowIdx === 4;
            return (
              <div
                key={rowIdx}
                className={`flex items-stretch gap-1 sm:gap-1.5 ${
                  isSpaceRow ? 'justify-center pt-0.5' : 'w-full'
                }`}
              >
                {row.map((keyDef) => {
                  const fMeta = FINGER_META[keyDef.finger];
                  const isSelected = inspectedKey?.code === keyDef.code;
                  const isLivePressed = livePressedCode === keyDef.code;
                  const isOppositeShiftCue =
                    effectiveShift &&
                    Boolean(oppositeShift) &&
                    oppositeShift?.shiftCode === keyDef.code;
                  const matchesFingerFilter =
                    !activeFingerFilter || keyDef.finger === activeFingerFilter;

                  const primaryDisplay = keyDef.isModifier
                    ? keyDef.label
                    : keyDef.code === 'Space'
                      ? 'Espaço'
                      : effectiveShift && keyDef.shifted
                        ? keyDef.shifted
                        : keyDef.unshifted;

                  const secondaryDisplay =
                    !keyDef.isModifier &&
                    keyDef.code !== 'Space' &&
                    keyDef.shifted &&
                    keyDef.shifted !== keyDef.unshifted &&
                    keyDef.shifted.toLowerCase() !==
                      keyDef.unshifted.toLowerCase()
                      ? effectiveShift
                        ? keyDef.unshifted
                        : keyDef.shifted
                      : null;

                  const ariaDescription = keyDef.isModifier
                    ? `${keyDef.label} · ${fMeta.namePt}`
                    : `${formatKeyDisplay(keyDef.unshifted, keyDef.label)}${
                        keyDef.shifted && keyDef.shifted !== keyDef.unshifted
                          ? ` ou ${keyDef.shifted} com Shift`
                          : ''
                      } · ${fMeta.namePt}`;

                  let bgClass = 'bg-[#191E29] hover:bg-[#222838]';
                  let borderClass = 'border-[#2E3547]';
                  let textClass = 'text-[#ECE5D6]';

                  if (isLivePressed) {
                    bgClass = 'bg-[#D4A855]';
                    borderClass = 'border-[#FFF1C7]';
                    textClass = 'text-[#111318]';
                  } else if (isSelected) {
                    bgClass = 'bg-[#28241C]';
                    borderClass = 'border-[#F2CF83]';
                    textClass = 'text-[#FFF4D2]';
                  } else if (isOppositeShiftCue) {
                    bgClass = 'bg-[#251E18]';
                    borderClass = 'border-[#D4A855]';
                    textClass = 'text-[#F2CF83]';
                  } else if (activeFingerFilter && matchesFingerFilter) {
                    bgClass = 'bg-[#202534]';
                    borderClass = 'border-[#4D5670]';
                  }

                  return (
                    <button
                      key={keyDef.code}
                      type="button"
                      data-keycap="true"
                      data-code={keyDef.code}
                      aria-label={ariaDescription}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedCode(keyDef.code);
                        setLiveTested(false);
                      }}
                      onMouseEnter={() => {
                        if (!livePressedCode) {
                          setSelectedCode(keyDef.code);
                        }
                      }}
                      style={
                        isSpaceRow
                          ? { width: '44%', minWidth: '180px' }
                          : { flex: `${keyDef.width} 1 0%`, minWidth: 0 }
                      }
                      className={`relative h-[40px] sm:h-[44px] rounded-[6px] border transition-all duration-100 flex flex-col items-center justify-center overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2CF83] ${bgClass} ${borderClass} ${textClass} ${
                        matchesFingerFilter
                          ? 'opacity-100'
                          : isOppositeShiftCue
                            ? 'opacity-85'
                            : 'opacity-25'
                      } ${isSelected && !isLivePressed ? 'shadow-[0_0_0_1px_rgba(242,207,131,0.55)]' : ''}`}
                    >
                      {/* Top Finger-Zone Enamel Bar */}
                      <span
                        className="absolute top-0 left-0 right-0 h-[3.5px]"
                        style={{
                          backgroundColor: isLivePressed
                            ? '#FFF5D1'
                            : fMeta.color,
                          opacity:
                            isSelected ||
                            isLivePressed ||
                            (activeFingerFilter && matchesFingerFilter)
                              ? 1
                              : 0.72,
                        }}
                      />

                      {/* Secondary Counterpart Glyph (top-right corner) */}
                      {secondaryDisplay && (
                        <span
                          className={`absolute top-[5px] right-[5px] text-[9px] sm:text-[10px] font-mono leading-none ${
                            isLivePressed
                              ? 'text-[#111318]/75'
                              : 'text-[#8F877B]'
                          }`}
                        >
                          {secondaryDisplay}
                        </span>
                      )}

                      {/* Primary Character / Label */}
                      <span
                        className={`font-mono leading-none font-semibold ${
                          keyDef.isModifier || keyDef.code === 'Space'
                            ? 'text-[10px] sm:text-[11px] tracking-tight'
                            : 'text-[14px] sm:text-[15px] mt-1'
                        }`}
                      >
                        {primaryDisplay}
                      </span>

                      {/* Tactile Homing Bar (F/J or U/H) */}
                      {keyDef.homing && (
                        <span
                          aria-hidden="true"
                          className={`absolute bottom-[4px] w-3.5 h-[2.5px] rounded-full ${
                            isLivePressed ? 'bg-[#111318]' : 'bg-[#F2CF83]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Interactive Finger-Zone Filter Legend */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#ABA395]">
            <span>
              Zonas de dedos — clique ou passe o mouse para isolar cada dedo
            </span>
            {lockedFinger && (
              <button
                type="button"
                onClick={() => setLockedFinger(null)}
                className="inline-flex items-center gap-1 text-[#D4A855] hover:text-[#F2CF83] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Mostrar todos</span>
              </button>
            )}
          </div>

          <div
            className="grid grid-cols-3 sm:grid-cols-9 gap-1.5"
            role="group"
            aria-label="Filtrar teclas por dedo"
          >
            {FINGER_ORDER.map((fingerId) => {
              const meta = FINGER_META[fingerId];
              const isLocked = lockedFinger === fingerId;
              const isActive = activeFingerFilter === fingerId;
              const anchor = summary.fingerHomeKeys[fingerId];

              return (
                <button
                  key={fingerId}
                  type="button"
                  aria-pressed={isLocked}
                  onClick={() =>
                    setLockedFinger((prev) =>
                      prev === fingerId ? null : fingerId
                    )
                  }
                  onMouseEnter={() => setHoveredFinger(fingerId)}
                  onMouseLeave={() => setHoveredFinger(null)}
                  className={`px-2 py-1.5 rounded-md border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2CF83] ${
                    isLocked
                      ? 'bg-[#24211A] border-[#D4A855] text-[#FFF4D2]'
                      : isActive
                        ? 'bg-[#1F2432] border-[#B8925A]/55 text-[#F2ECE0]'
                        : 'bg-[#10131A] border-[#262C3B] text-[#C9C1B4] hover:border-[#B8925A]/40 hover:text-[#F2ECE0]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-semibold truncate">
                      {meta.shortPt}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono text-[#968E80]">
                    <span className="truncate">{anchor}</span>
                    <span>{summary.fingerKeyCounts[fingerId]}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom 2-Column Reference Deck: Live Key Inspector + Layout Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 border-t border-[#B8925A]/20 pt-3">
          {/* Left Column: Live Key Inspector */}
          <div className="md:col-span-6 rounded-lg bg-[#10131A] border border-[#B8925A]/20 p-3 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-[#D4A855]">
                {liveTested ? 'Tecla testada no teclado físico' : 'Inspetor de Tecla'}
              </span>
              {inspectedKey && (
                <span className="text-[#968E80]">
                  {ROW_LABELS_PT[inspectedKey.row]}
                </span>
              )}
            </div>

            {inspectedKey && inspectedFingerMeta && (
              <div className="flex items-center gap-3.5">
                {/* Keycap Preview Block */}
                <div className="relative w-16 h-16 rounded-lg bg-[#1A1F2B] border border-[#D4A855]/55 flex flex-col items-center justify-center shrink-0 overflow-hidden">
                  <span
                    className="absolute top-0 left-0 right-0 h-[4px]"
                    style={{ backgroundColor: inspectedFingerMeta.color }}
                  />
                  <span className="font-mono text-xl font-bold text-[#F2ECE0] leading-none">
                    {inspectedKey.isModifier
                      ? inspectedKey.label
                      : formatKeyDisplay(
                          effectiveShift && inspectedKey.shifted
                            ? inspectedKey.shifted
                            : inspectedKey.unshifted,
                          inspectedKey.label
                        )}
                  </span>
                  {hasDistinctShift && (
                    <span className="mt-1 font-mono text-[10px] text-[#ABA395]">
                      {effectiveShift
                        ? `Base: ${inspectedKey.unshifted}`
                        : `Shift: ${inspectedKey.shifted}`}
                    </span>
                  )}
                </div>

                {/* Finger & Ergonomics Readout */}
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#F2ECE0]">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: inspectedFingerMeta.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{inspectedFingerMeta.namePt}</span>
                    <span className="text-[#968E80] font-normal text-xs whitespace-nowrap">
                      · {HAND_LABELS_PT[inspectedKey.hand]}
                    </span>
                  </div>

                  {inspectedKey.homing ? (
                    <p className="text-xs text-[#F2CF83]">
                      Tecla guia com relevo tátil — posição inicial do dedo indicador.
                    </p>
                  ) : oppositeShift && hasDistinctShift ? (
                    <p className="text-xs text-[#C9C1B4]">
                      Para <span className="font-mono text-[#F2ECE0]">{inspectedKey.shifted}</span>, segure{' '}
                      <span className="text-[#D4A855] font-semibold">
                        {oppositeShift.shiftLabel}
                      </span>{' '}
                      ({oppositeShift.shiftFinger.namePt}) com a mão oposta.
                    </p>
                  ) : (
                    <p className="text-xs text-[#ABA395]">
                      Retorne o dedo à fileira base ({summary.fingerHomeKeys[inspectedKey.finger]}) após o toque.
                    </p>
                  )}

                  <div className="text-[11px] font-mono text-[#8A8276]">
                    Código físico: {inspectedKey.code}
                  </div>
                </div>
              </div>
            )}

            <div className="text-[11px] text-[#8F877B] border-t border-[#262C3B] pt-2">
              Dica: pressione qualquer tecla no seu teclado físico para confirmar a posição exata no layout {layout.shortName}.
            </div>
          </div>

          {/* Right Column: Layout Highlights & Key Differences */}
          <div className="md:col-span-6 rounded-lg bg-[#10131A] border border-[#B8925A]/20 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-[#D4A855]">
                Destaques · {layout.shortName}
              </span>
              <span className="text-[#C9C1B4]">
                Base tátil: {summary.homingLabels.join(' e ')}
              </span>
            </div>

            <div className="text-[11px] text-[#ABA395] font-mono bg-[#161B25] border border-[#262C3B] rounded px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="text-[#8F877B] font-sans">Fileira base:</span>
              <span className="text-[#F2ECE0] tracking-widest truncate">
                {summary.homeRowKeys.join(' ')}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {summary.distinctiveKeys.map((item) => {
                const isSelected = inspectedKey?.code === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setSelectedCode(item.code);
                      setLiveTested(false);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-md border text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2CF83] ${
                      isSelected
                        ? 'bg-[#24211A] border-[#D4A855]/75'
                        : 'bg-[#151923] border-[#262C3B] hover:border-[#B8925A]/45'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-[2px] shrink-0"
                        style={{ backgroundColor: item.finger.color }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs font-bold text-[#F2CF83] shrink-0">
                        {item.display}
                        {item.shifted &&
                        item.shifted !== item.display &&
                        item.shifted.toLowerCase() !==
                          item.display.toLowerCase()
                          ? ` ${item.shifted}`
                          : ''}
                      </span>
                      <span className="text-xs text-[#C9C1B4] truncate">
                        {item.note}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[#8F877B] shrink-0 whitespace-nowrap">
                      {item.finger.shortPt}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
