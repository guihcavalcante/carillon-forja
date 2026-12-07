import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { HudSnapshot } from './GameHud';
import { GuideMode } from './DiegeticKeyboard';
import { KEYBOARD_LAYOUTS } from '../game/layouts';
import {
  formatReplayTime,
  MatchReplayTape,
  REPLAY_FIXED_DT,
  REPLAY_SPEED_OPTIONS,
  ReplayBottleneck,
  ReplayInputEvent,
  ReplaySpeed,
} from '../game/replay';

interface ReplayOverlayProps {
  tape: MatchReplayTape;
  hud: HudSnapshot;
  currentTick: number;
  isPlaying: boolean;
  speed: ReplaySpeed;
  muted: boolean;
  guideMode: GuideMode;
  isSaved: boolean;
  recentEvent: ReplayInputEvent | null;
  onTogglePlay: () => void;
  onRestart: () => void;
  onChangeSpeed: (speed: ReplaySpeed) => void;
  onSeek: (tick: number) => void;
  onJumpToBottleneck: (bn: ReplayBottleneck) => void;
  onJumpNextBottleneck: () => void;
  onToggleMute: () => void;
  onSaveReplay: () => void;
  onExit: () => void;
}

export const ReplayOverlay: React.FC<ReplayOverlayProps> = ({
  tape,
  hud,
  currentTick,
  isPlaying,
  speed,
  muted,
  guideMode,
  isSaved,
  recentEvent,
  onTogglePlay,
  onRestart,
  onChangeSpeed,
  onSeek,
  onJumpToBottleneck,
  onJumpNextBottleneck,
  onToggleMute,
  onSaveReplay,
  onExit,
}) => {
  const totalTicks = Math.max(1, tape.totalTicks);
  const clampedTick = Math.max(0, Math.min(totalTicks, currentTick));
  const elapsedSec = clampedTick * REPLAY_FIXED_DT;
  const atEnd = clampedTick >= totalTicks;
  const bottlenecks = tape.diagnostics.bottlenecks;
  const layoutShort = KEYBOARD_LAYOUTS[tape.layoutId]?.shortName ?? tape.layoutId;

  const activeBottleneck = useMemo(() => {
    if (bottlenecks.length === 0) return null;
    // Highlight any bottleneck within +-45 ticks (0.75s) of playhead
    let best: ReplayBottleneck | null = null;
    let bestDist = 46;
    for (const bn of bottlenecks) {
      const d = Math.abs(bn.tick - clampedTick);
      if (d < bestDist) {
        bestDist = d;
        best = bn;
      }
    }
    return best;
  }, [bottlenecks, clampedTick]);

  const dockBottomClass = guideMode === 'hidden' ? 'bottom-12' : 'bottom-[236px]';

  const cueText = useMemo(() => {
    if (activeBottleneck) {
      return {
        tone: activeBottleneck.kind === 'hesitation' ? 'amber' : 'crimson',
        text: `Gargalo · ${activeBottleneck.detail}`,
      } as const;
    }
    if (recentEvent && recentEvent.kind === 'key') {
      const intervalLabel = recentEvent.deltaMs > 0 ? ` · ${recentEvent.deltaMs}ms` : '';
      if (!recentEvent.hit) {
        const exp = recentEvent.expected ? ` (esperado '${recentEvent.expected}')` : '';
        return {
          tone: 'crimson',
          text: `Erro: '${recentEvent.char}'${exp}${intervalLabel}`,
        } as const;
      }
      return {
        tone: 'neutral',
        text: `Tecla '${recentEvent.char}'${intervalLabel} · Ritmo médio ${tape.diagnostics.avgIntervalMs}ms · Consistência ${tape.diagnostics.rhythmConsistencyPct}%`,
      } as const;
    }
    if (recentEvent && recentEvent.kind === 'carriage') {
      return {
        tone: 'amber',
        text: 'Retorno de Carro acionado (Enter)',
      } as const;
    }
    return {
      tone: 'neutral',
      text:
        tape.diagnostics.avgIntervalMs > 0
          ? `Ritmo médio: ${tape.diagnostics.avgIntervalMs}ms/tecla · Consistência ${tape.diagnostics.rhythmConsistencyPct}% · Espaço Pausar`
          : 'Reprodução determinística na arena · Espaço Pausar · Esc Sair',
    } as const;
  }, [activeBottleneck, recentEvent, tape.diagnostics.avgIntervalMs, tape.diagnostics.rhythmConsistencyPct]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top Replay Bar — minimal corners, central canvas stays open */}
      <div className="w-full px-5 sm:px-8 pt-4 flex items-start justify-between gap-4">
        {/* Left: Replay Identity + Bell HP Sockets */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-[#F2CF83]">
              Replay · {speed}×
            </span>
            <span className="text-xs text-[#968E80]" aria-hidden="true">
              ·
            </span>
            <span className="text-sm font-semibold text-[#F2ECE0] truncate max-w-[260px]">
              {tape.title}
            </span>
            <span className="text-xs text-[#968E80] font-mono hidden sm:inline">
              · {layoutShort}
            </span>
          </div>

          <div className="flex items-center gap-2" aria-label={`Integridade do Sino: ${hud.hp} de ${hud.maxHp}`}>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: hud.maxHp }).map((_, i) => {
                const intact = i < hud.hp;
                return (
                  <span
                    key={i}
                    className={`w-3.5 h-3.5 rounded-full border transition-colors ${
                      intact
                        ? 'bg-[#D4A855] border-[#F2CF83]'
                        : 'bg-[#181B24] border-[#3B4254]'
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-xs font-mono text-[#ABA395] tabular-nums ml-1">
              {hud.runType === 'endless'
                ? `Onda ${hud.waveNumber}`
                : hud.wavesTotal > 0
                  ? `Onda ${hud.waveNumber}/${hud.wavesTotal}`
                  : ''}
            </span>
          </div>
        </div>

        {/* Right: Live Tabular Telemetry + Save / Exit */}
        <div className="flex items-center gap-3 pointer-events-auto">
          <div className="hidden md:flex items-center gap-4 text-xs font-mono tabular-nums text-[#D7D0C3]">
            <div>
              <span className="text-[#8E877B] mr-1">PPM</span>
              <span className="text-[#F2ECE0] font-bold">{hud.wpm}</span>
            </div>
            <div>
              <span className="text-[#8E877B] mr-1">Precisão</span>
              <span className="text-[#45B89A] font-bold">{hud.accuracy}%</span>
            </div>
            <div>
              <span className="text-[#8E877B] mr-1">Combo</span>
              <span className="text-[#F2CF83] font-bold">{hud.combo}</span>
            </div>
            <div>
              <span className="text-[#8E877B] mr-1">Pts</span>
              <span className="text-[#F2ECE0] font-bold">
                {hud.score.toLocaleString('pt-BR')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              if (!isSaved) onSaveReplay();
            }}
            disabled={isSaved}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isSaved
                ? 'bg-[#152420] border-[#45B89A]/50 text-[#45B89A] cursor-default'
                : 'bg-[#161922]/92 hover:bg-[#232938] border-[#B8925A]/40 text-[#F2CF83] cursor-pointer'
            }`}
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Partida Salva</span>
              </>
            ) : (
              <>
                <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Salvar Partida</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onExit();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161922]/92 hover:bg-[#242938] border border-[#3B4254] text-xs font-semibold text-[#D7D0C3] hover:text-[#F2ECE0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Bottom Floating Horological Transport Dock */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 ${dockBottomClass} w-[calc(100%-24px)] max-w-[780px] pointer-events-auto`}
      >
        <div className="rounded-xl bg-[#141720]/96 border border-[#B8925A]/38 px-4 py-2.5 flex flex-col gap-2 shadow-[0_12px_36px_rgba(0,0,0,0.6)]">
          {/* Row 1: Playback Controls, Speed Switcher & Bottleneck Navigator */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (atEnd) {
                    onRestart();
                  } else {
                    onTogglePlay();
                  }
                }}
                aria-label={isPlaying && !atEnd ? 'Pausar replay' : 'Reproduzir replay'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                {isPlaying && !atEnd ? (
                  <>
                    <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{atEnd ? 'Rever' : 'Reproduzir'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                aria-label="Voltar ao início"
                title="Voltar ao início"
                className="w-8 h-8 rounded-md bg-[#1D2230] hover:bg-[#272E40] border border-[#B8925A]/25 flex items-center justify-center text-[#D7D0C3] hover:text-[#F2ECE0] cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={muted ? 'Ativar áudio do replay' : 'Silenciar replay'}
                title={muted ? 'Ativar áudio do replay' : 'Silenciar replay'}
                className="w-8 h-8 rounded-md bg-[#1D2230] hover:bg-[#272E40] border border-[#B8925A]/25 flex items-center justify-center text-[#D7D0C3] hover:text-[#F2ECE0] cursor-pointer shrink-0"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#E05344]" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#D4A855]" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Slow-Motion Speed Selector */}
            <div
              className="flex items-center gap-1 p-0.5 rounded-md bg-[#0E1016] border border-[#B8925A]/20"
              role="group"
              aria-label="Velocidade de reprodução"
            >
              {REPLAY_SPEED_OPTIONS.map((opt) => {
                const active = opt === speed;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onChangeSpeed(opt);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#D4A855] text-[#111318]'
                        : 'text-[#B5AEA1] hover:text-[#F2ECE0] hover:bg-[#1E2330]'
                    }`}
                  >
                    {opt}×
                  </button>
                );
              })}
            </div>

            {/* Bottleneck Jump Control */}
            <button
              type="button"
              disabled={bottlenecks.length === 0}
              onClick={(e) => {
                e.currentTarget.blur();
                onJumpNextBottleneck();
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                bottlenecks.length === 0
                  ? 'bg-[#171A22] border-[#2B3140] text-[#787166] cursor-not-allowed'
                  : 'bg-[#221A1D] hover:bg-[#2E2125] border-[#E05344]/45 text-[#F4B4AC] cursor-pointer'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-[#E05344] shrink-0" aria-hidden="true" />
              <span>
                {bottlenecks.length === 0
                  ? 'Sem gargalos'
                  : `Próximo Gargalo (${bottlenecks.length})`}
              </span>
            </button>
          </div>

          {/* Row 2: Interactive Timeline Scrubber with Bottleneck Tick Markers */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-[#F2CF83] tabular-nums w-12 shrink-0">
              {formatReplayTime(elapsedSec)}
            </span>

            <div className="relative flex-1 h-6 flex items-center">
              {/* Background Track */}
              <div className="absolute left-0 right-0 h-1.5 rounded-full bg-[#242938] overflow-hidden pointer-events-none">
                <div
                  className="h-full bg-[#D4A855]"
                  style={{ width: `${(clampedTick / totalTicks) * 100}%` }}
                />
              </div>

              {/* Bottleneck Tick Markers */}
              {bottlenecks.map((bn) => {
                const pct = Math.max(0, Math.min(100, (bn.tick / totalTicks) * 100));
                const isHesitation = bn.kind === 'hesitation';
                return (
                  <button
                    key={bn.id}
                    type="button"
                    title={`${bn.label} (${formatReplayTime(bn.t)})`}
                    aria-label={`Ir para ${bn.label} em ${formatReplayTime(bn.t)}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onJumpToBottleneck(bn);
                    }}
                    style={{ left: `${pct}%` }}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-3.5 rounded-sm z-10 cursor-pointer transition-transform hover:scale-125 ${
                      isHesitation ? 'bg-[#F2CF83]' : 'bg-[#E05344]'
                    }`}
                  />
                );
              })}

              {/* Range Scrubber */}
              <input
                type="range"
                aria-label="Linha do tempo do replay"
                min={0}
                max={totalTicks}
                value={clampedTick}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="relative z-20 w-full h-5 opacity-0 cursor-pointer"
              />

              {/* Visual Playhead Thumb */}
              <div
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#F2ECE0] border-2 border-[#D4A855] shadow pointer-events-none z-10"
                style={{ left: `${(clampedTick / totalTicks) * 100}%` }}
              />
            </div>

            <span className="font-mono text-[11px] text-[#ABA395] tabular-nums w-12 text-right shrink-0">
              {formatReplayTime(tape.durationSec)}
            </span>
          </div>

          {/* Row 3: Live Diagnostic / Keystroke Rhythm Cue */}
          <div className="flex items-center justify-between gap-3 text-[11px] border-t border-[#B8925A]/15 pt-1.5">
            <span
              className={`truncate font-medium ${
                cueText.tone === 'crimson'
                  ? 'text-[#F4B4AC]'
                  : cueText.tone === 'amber'
                    ? 'text-[#F2CF83]'
                    : 'text-[#C9C1B4]'
              }`}
            >
              {cueText.text}
            </span>
            <div className="hidden sm:flex items-center gap-3 text-[10px] text-[#968E80] shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-2.5 rounded-xs bg-[#E05344] inline-block" />
                Erro
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-1.5 h-2.5 rounded-xs bg-[#F2CF83] inline-block" />
                Pausa (&ge;0.85s)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
