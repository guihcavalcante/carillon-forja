import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Film, Flame, Infinity as InfinityIcon, Keyboard, Music, Settings } from 'lucide-react';
import {
  KEYBOARD_LAYOUTS,
  LAYOUT_ORDER,
  LayoutId,
} from '../game/layouts';
import { ACTS, getHomingKeysLabel } from '../game/curriculum';
import {
  formatResetCountdown,
  generateDailyChallenge,
  getDailyDateKey,
  getMsUntilNextDailyReset,
  RunType,
} from '../game/modes';
import { THEME_BY_ID, ThemeId } from '../audio/themes';

interface TitleOverlayProps {
  layoutId: LayoutId;
  selectedMode: RunType;
  selectedAct: number;
  highestUnlockedAct: number;
  bestScore: number;
  bestEndlessWave: number;
  activeThemeId: ThemeId;
  musicEnabled: boolean;
  savedReplaysCount: number;
  onSelectLayout: (layout: LayoutId) => void;
  onSelectMode: (mode: RunType) => void;
  onSelectAct: (actIndex: number) => void;
  onStart: (actIndex?: number) => void;
  onStartDaily: () => void;
  onStartEndless: () => void;
  onOpenLeaderboard: (mode?: RunType) => void;
  onOpenSavedReplays: () => void;
  onOpenAudioArchive: () => void;
  onOpenSettings: () => void;
  onOpenCheatSheet: () => void;
}

const MODE_OPTIONS: Array<{
  id: RunType;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'campaign', label: 'Campanha', icon: Flame },
  { id: 'daily', label: 'Desafio Diário', icon: Calendar },
  { id: 'endless', label: 'Modo Infinito', icon: InfinityIcon },
];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  layoutId,
  selectedMode,
  selectedAct,
  highestUnlockedAct,
  bestScore,
  bestEndlessWave,
  activeThemeId,
  musicEnabled,
  savedReplaysCount,
  onSelectLayout,
  onSelectMode,
  onSelectAct,
  onStart,
  onStartDaily,
  onStartEndless,
  onOpenLeaderboard,
  onOpenSavedReplays,
  onOpenAudioArchive,
  onOpenSettings,
  onOpenCheatSheet,
}) => {
  const [showActs, setShowActs] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentLayout = KEYBOARD_LAYOUTS[layoutId];
  const activeAct = ACTS[selectedAct] ?? ACTS[0];
  const activeTheme = THEME_BY_ID[activeThemeId] ?? THEME_BY_ID['industrial-forge'];

  const nowDate = useMemo(() => new Date(nowMs), [nowMs]);
  const dailyDateKey = getDailyDateKey(nowDate);
  const resetCountdown = formatResetCountdown(getMsUntilNextDailyReset(nowDate));
  const dailySpec = useMemo(
    () => generateDailyChallenge(dailyDateKey, layoutId),
    [dailyDateKey, layoutId]
  );

  const handlePrimaryStart = () => {
    if (selectedMode === 'daily') {
      onStartDaily();
    } else if (selectedMode === 'endless') {
      onStartEndless();
    } else {
      onStart(selectedAct);
    }
  };

  const primaryCtaLabel =
    selectedMode === 'daily'
      ? 'Jogar Desafio Diário'
      : selectedMode === 'endless'
        ? 'Jogar Modo Infinito'
        : 'Jogar';

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none px-8 py-8 md:px-14 md:py-10">
      {/* Top-Right Horological Utility Controls: Saved Replays, Audio Archive & Settings Gear */}
      <div className="flex items-center justify-end gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSavedReplays();
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#161922]/90 hover:bg-[#222736] border border-[#B8925A]/35 text-xs font-semibold text-[#F2ECE0] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2CF83]"
        >
          <Film className="w-4 h-4 text-[#D4A855] shrink-0" aria-hidden="true" />
          <span>
            Partidas Salvas{savedReplaysCount > 0 ? ` (${savedReplaysCount})` : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenAudioArchive();
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#161922]/90 hover:bg-[#222736] border border-[#B8925A]/35 text-xs font-semibold text-[#F2ECE0] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2CF83]"
        >
          <Music className="w-4 h-4 text-[#D4A855] shrink-0" aria-hidden="true" />
          <span>Arquivo de Áudio</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSettings();
          }}
          aria-label="Configurações"
          title="Configurações"
          className="w-10 h-10 rounded-lg bg-[#161922]/90 hover:bg-[#222736] border border-[#B8925A]/35 flex items-center justify-center text-[#D7D0C3] hover:text-[#F2CF83] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2CF83]"
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Main Left-Anchored Negative-Space Composition */}
      <div className="flex-1 flex items-center">
        <div className="pointer-events-auto max-w-[490px] w-full flex flex-col gap-5">
          {/* Bespoke Inline SVG Title Lockup */}
          <div className="flex flex-col gap-2">
            <svg
              viewBox="0 0 420 112"
              className="w-full max-w-[390px] h-auto overflow-visible"
              role="img"
              aria-label="CARILLON — A Forja dos Sinos"
            >
              {/* Engraved Bell Crest */}
              <g transform="translate(26, 48)">
                <circle
                  cx="0"
                  cy="0"
                  r="24"
                  fill="#181C26"
                  stroke="#B8925A"
                  strokeWidth="1.5"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="19"
                  fill="none"
                  stroke="#D4A855"
                  strokeWidth="0.75"
                  strokeDasharray="3 3"
                />
                <path
                  d="M 0 -12 C 7 -11 8 -2 10 6 L 12 8 L -12 8 L -10 6 C -8 -2 -7 -11 0 -12 Z"
                  fill="#D4A855"
                  stroke="#111318"
                  strokeWidth="1.2"
                />
                <circle cx="0" cy="11" r="2.6" fill="#F2ECE0" />
              </g>

              {/* Editorial Serif Wordmark */}
              <text
                x="64"
                y="62"
                fill="#F2ECE0"
                fontFamily="Fraunces, Georgia, serif"
                fontWeight="700"
                fontSize="50"
                letterSpacing="3.5"
              >
                CARILLON
              </text>

              {/* Hairline Brass Rule + Subtitle */}
              <line
                x1="66"
                y1="74"
                x2="388"
                y2="74"
                stroke="#B8925A"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <text
                x="66"
                y="95"
                fill="#D4A855"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="500"
                fontSize="13.5"
                letterSpacing="2.8"
              >
                A FORJA DOS SINOS
              </text>
            </svg>

            <p className="text-[15px] leading-relaxed text-[#C9C1B4] max-w-[42ch] pl-1">
              Conduza o carilhão com velocidade, ritmo e memória muscular sem olhar para o teclado.
            </p>
          </div>

          {/* Physical Keyboard Layout Selector */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-xs text-[#ABA395]">
              <span className="font-medium text-[#D7D0C3]">Layout do Teclado Físico</span>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCheatSheet();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1A1F2B] hover:bg-[#242B3B] border border-[#B8925A]/35 text-[11px] font-semibold text-[#F2CF83] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2CF83]"
              >
                <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mapa de Teclas</span>
              </button>
            </div>

            <div
              className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#161922] border border-[#B8925A]/25"
              role="group"
              aria-label="Selecionar layout do teclado físico"
            >
              {LAYOUT_ORDER.map((id) => {
                const lay = KEYBOARD_LAYOUTS[id];
                const active = id === layoutId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectLayout(id);
                    }}
                    aria-pressed={active}
                    className={`px-2 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2CF83] ${
                      active
                        ? 'bg-[#D4A855] text-[#111318]'
                        : 'text-[#C9C1B4] hover:text-[#F2ECE0] hover:bg-[#222733]'
                    }`}
                  >
                    {lay.shortName}
                  </button>
                );
              })}
            </div>
            <div className="text-xs text-[#968E80] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{currentLayout.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#D4A855]">
                Base: {getHomingKeysLabel(layoutId)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentLayout.regionNote}</span>
            </div>
          </div>

          {/* Mode Selector: Campaign | Daily Challenge | Endless Mode */}
          <div className="flex flex-col gap-2">
            <div
              className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#161922] border border-[#B8925A]/25"
              role="tablist"
              aria-label="Selecionar modo de jogo"
            >
              {MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = selectedMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectMode(opt.id);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2CF83] ${
                      active
                        ? 'bg-[#242B3A] text-[#F2CF83] border border-[#D4A855]/45'
                        : 'text-[#B5AEA1] hover:text-[#F2ECE0] hover:bg-[#1E2330] border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Quiet Mode Context Panel */}
            <div className="flex items-center justify-between border-t border-b border-[#B8925A]/20 py-3 text-sm gap-4">
              {selectedMode === 'campaign' && (
                <>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs text-[#ABA395]">
                      Ato {activeAct.roman} · {activeAct.subtitle}
                    </span>
                    <span className="font-semibold text-[#F2ECE0]">{activeAct.title}</span>
                    <span className="text-[11px] text-[#968E80] mt-0.5 truncate">
                      Tema: {activeTheme.name} · Música {musicEnabled ? 'ativa' : 'desligada'}
                    </span>
                  </div>
                  {bestScore > 0 && (
                    <div className="text-right shrink-0">
                      <span className="block text-[11px] text-[#ABA395]">Recorde</span>
                      <span className="font-mono font-bold text-[#F2CF83] tabular-nums">
                        {bestScore.toLocaleString('pt-BR')}
                      </span>
                    </div>
                  )}
                </>
              )}

              {selectedMode === 'daily' && (
                <>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs text-[#D4A855] font-mono">
                      {dailySpec.dateKey} · Semente {dailySpec.seedCode}
                    </span>
                    <span className="font-semibold text-[#F2ECE0]">{dailySpec.title}</span>
                    <span className="text-[11px] text-[#968E80] mt-0.5 truncate">
                      Sequência igual para todos · 3 ondas + {dailySpec.bossName}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-[11px] text-[#ABA395]">Reinicia em</span>
                    <span className="font-mono font-bold text-[#45B89A] tabular-nums">
                      {resetCountdown}
                    </span>
                  </div>
                </>
              )}

              {selectedMode === 'endless' && (
                <>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs text-[#D4A855]">
                      Sobrevivência Progressiva · Ranking Próprio
                    </span>
                    <span className="font-semibold text-[#F2ECE0]">Forja Sem Fim</span>
                    <span className="text-[11px] text-[#968E80] mt-0.5 truncate">
                      Dificuldade crescente a cada onda · Sentinela a cada 5 ondas (+1 Sino)
                    </span>
                  </div>
                  {bestEndlessWave > 0 && (
                    <div className="text-right shrink-0">
                      <span className="block text-[11px] text-[#ABA395]">Melhor Onda</span>
                      <span className="font-mono font-bold text-[#F2CF83] tabular-nums">
                        Onda {bestEndlessWave}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Primary Actions (<= 3 actions) */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                handlePrimaryStart();
              }}
              className="px-6 py-3.5 rounded-lg bg-[#D4A855] hover:bg-[#E5BC6B] active:translate-y-[1px] text-[#111318] font-bold text-base tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_24px_rgba(212,168,85,0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2ECE0]"
            >
              {primaryCtaLabel}
            </button>

            {selectedMode === 'campaign' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowActs(true);
                }}
                className="px-4 py-3.5 rounded-lg bg-[#1A1E29] hover:bg-[#242A38] border border-[#B8925A]/35 text-[#F2ECE0] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2CF83]"
              >
                Atos ({highestUnlockedAct + 1}/{ACTS.length})
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLeaderboard(selectedMode);
              }}
              className="px-4 py-3.5 rounded-lg bg-[#1A1E29] hover:bg-[#242A38] border border-[#B8925A]/35 text-[#F2CF83] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F2CF83]"
            >
              {selectedMode === 'daily'
                ? 'Ranking Diário'
                : selectedMode === 'endless'
                  ? 'Ranking Infinito'
                  : 'Ranking Global'}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Safe-Margin Flat Control Hint */}
      <div className="flex items-center justify-between text-xs text-[#968E80] tracking-wide">
        <span>
          Digite para atacar · Enter Retorno de Carro · Esc Pausar · F1 Guia de Dedos
        </span>
      </div>

      {/* Campaign Act Selection Modal */}
      {showActs && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0D12]/82 pointer-events-auto p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="acts-modal-title"
        >
          <div className="w-full max-w-2xl rounded-xl bg-[#161922] border border-[#B8925A]/35 p-6 flex flex-col gap-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-between border-b border-[#B8925A]/20 pb-3">
              <div>
                <h2
                  id="acts-modal-title"
                  className="font-display text-2xl font-bold text-[#F2ECE0]"
                >
                  Jornada do Carilhão
                </h2>
                <p className="text-xs text-[#ABA395] mt-0.5">
                  Progrida organicamente da fileira base até a maestria completa do layout {currentLayout.shortName}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowActs(false)}
                className="px-3 py-1.5 rounded-md text-xs font-semibold text-[#C9C1B4] hover:text-[#F2ECE0] hover:bg-[#232836] cursor-pointer"
              >
                Fechar
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
              {ACTS.map((act) => {
                const locked = act.index > highestUnlockedAct;
                const isSelected = act.index === selectedAct;
                return (
                  <button
                    key={act.index}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      onSelectAct(act.index);
                      setShowActs(false);
                    }}
                    className={`text-left p-4 rounded-lg border transition-colors flex flex-col gap-1.5 ${
                      locked
                        ? 'bg-[#12151D] border-[#282D3B] opacity-55 cursor-not-allowed'
                        : isSelected
                          ? 'bg-[#222733] border-[#D4A855] cursor-pointer'
                          : 'bg-[#1A1E29] border-[#B8925A]/25 hover:border-[#D4A855]/70 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-[#D4A855]">
                        Ato {act.roman}
                      </span>
                      <span className="text-[#968E80]">
                        {locked ? 'Bloqueado' : act.index < highestUnlockedAct ? 'Concluído' : 'Disponível'}
                      </span>
                    </div>
                    <div className="font-semibold text-[#F2ECE0] text-sm">
                      {act.title}
                    </div>
                    <div className="text-xs text-[#C9C1B4]">{act.subtitle}</div>
                    <div className="text-[11px] text-[#8E877B] mt-1">
                      Chefe: {act.bossName}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#B8925A]/20">
              <button
                type="button"
                onClick={() => {
                  setShowActs(false);
                  onStart(selectedAct);
                }}
                className="px-5 py-2.5 rounded-lg bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                Iniciar Ato {activeAct.roman}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
