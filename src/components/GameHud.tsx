import React from 'react';
import { Settings } from 'lucide-react';
import { GuideMode } from './DiegeticKeyboard';
import { RunType } from '../game/modes';

export interface HudSnapshot {
  runType: RunType;
  dailySeedCode: string | null;
  endlessTierLabel: string;
  bossesDefeated: number;
  hp: number;
  maxHp: number;
  crackedFlash: boolean;
  actRoman: string;
  actTitle: string;
  waveNumber: number;
  wavesTotal: number;
  score: number;
  wpm: number;
  accuracy: number;
  combo: number;
  multiplier: number;
  carriageCharge: number;
  boss: {
    name: string;
    phaseIndex: number;
    phasesTotal: number;
    phaseProgress: number;
    telegraphing: boolean;
  } | null;
}

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  guideMode: GuideMode;
  onToggleMute: () => void;
  onCycleGuide: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onCarriageReturn: () => void;
}

const BellVitalitySocket: React.FC<{ state: 'full' | 'cracked' | 'empty' }> = ({ state }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-6 h-6 shrink-0"
      aria-hidden="true"
    >
      {/* Dark outer silhouette */}
      <path
        d="M12 3C8.5 3.6 7.5 7 6.3 13.5L5 16.5H19L17.7 13.5C16.5 7 15.5 3.6 12 3Z"
        fill={
          state === 'full'
            ? '#D4A855'
            : state === 'cracked'
              ? '#E05344'
              : '#181C26'
        }
        stroke={
          state === 'full'
            ? '#111318'
            : state === 'cracked'
              ? '#F2ECE0'
              : '#534A3D'
        }
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Top specular highlight on full bell */}
      {state === 'full' && (
        <path
          d="M9.7 6.2C8.9 8 8.4 10.4 8 13"
          stroke="#FFF6DF"
          strokeWidth="1.3"
          strokeLinecap="round"
          fill="none"
          opacity="0.75"
        />
      )}
      {/* Fracture line on freshly cracked socket */}
      {state === 'cracked' && (
        <path
          d="M12.5 5.5L10.5 10L13.5 12L11 16"
          stroke="#111318"
          strokeWidth="1.5"
          fill="none"
        />
      )}
      {/* Bell clapper */}
      <circle
        cx="12"
        cy="19"
        r="2.1"
        fill={state === 'full' ? '#F2ECE0' : state === 'cracked' ? '#E05344' : '#2C3240'}
        stroke="#111318"
        strokeWidth="1"
      />
    </svg>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  guideMode,
  onToggleMute,
  onCycleGuide,
  onOpenSettings,
  onPause,
  onCarriageReturn,
}) => {
  const guideLabel =
    guideMode === 'adaptive' ? 'Guia: Adaptativo' : guideMode === 'always' ? 'Guia: Sempre' : 'Guia: Oculto';

  return (
    <div className="fixed inset-x-0 top-0 z-20 pointer-events-none px-5 py-4 flex items-start justify-between gap-4">
      {/* Top-Left Cluster: Bell Vitality Sockets + Act/Wave */}
      <div className="flex flex-col gap-2 min-w-[200px]">
        <div
          className="flex items-center gap-1.5"
          aria-label={`Integridade do Sino: ${hud.hp} de ${hud.maxHp}`}
        >
          {Array.from({ length: hud.maxHp }).map((_, idx) => {
            const isFull = idx < hud.hp;
            const isFreshCrack = hud.crackedFlash && idx === hud.hp;
            return (
              <BellVitalitySocket
                key={idx}
                state={isFull ? 'full' : isFreshCrack ? 'cracked' : 'empty'}
              />
            );
          })}
          <span className="ml-2 text-xs font-mono font-bold text-[#D7D0C3] tabular-nums">
            {hud.hp}/{hud.maxHp}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#C9C1B4]">
          {hud.runType === 'daily' ? (
            <>
              <span className="font-semibold text-[#F2CF83]">Desafio Diário</span>
              {hud.dailySeedCode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#D4A855]">{hud.dailySeedCode}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {hud.boss ? 'Chefe do Dia' : `Onda ${hud.waveNumber}/${hud.wavesTotal}`}
              </span>
            </>
          ) : hud.runType === 'endless' ? (
            <>
              <span className="font-semibold text-[#F2CF83]">Modo Infinito</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#F2ECE0] tabular-nums">
                Onda {hud.waveNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[180px]">
                {hud.boss ? 'Sentinela' : hud.endlessTierLabel}
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold text-[#F2CF83]">Ato {hud.actRoman}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.actTitle}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {hud.boss ? 'Chefe' : `Onda ${hud.waveNumber}/${hud.wavesTotal}`}
              </span>
            </>
          )}
        </div>

        {hud.carriageCharge >= 100 && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCarriageReturn();
            }}
            className="pointer-events-auto self-start mt-1 px-3 py-1 rounded-md bg-[#45B89A] text-[#111318] font-mono text-xs font-bold tracking-wide cursor-pointer shadow-[0_0_16px_rgba(69,184,154,0.35)]"
          >
            [Enter] Retorno de Carro Pronto
          </button>
        )}
      </div>

      {/* Top-Center Cluster: Boss Bar (only during Boss encounter) */}
      {hud.boss && (
        <div className="flex-1 max-w-md flex flex-col items-center gap-1.5 pt-0.5">
          <div className="flex items-center justify-between w-full text-xs">
            <span className="font-display font-bold text-sm text-[#F2ECE0]">
              {hud.boss.name}
            </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                hud.boss.telegraphing ? 'text-[#E05344]' : 'text-[#D4A855]'
              }`}
            >
              {hud.boss.telegraphing
                ? 'ATAQUE IMINENTE'
                : `Fase ${Math.min(hud.boss.phaseIndex + 1, hud.boss.phasesTotal)}/${hud.boss.phasesTotal}`}
            </span>
          </div>
          <div className="w-full flex gap-1.5 h-2.5">
            {Array.from({ length: hud.boss.phasesTotal }).map((_, idx) => {
              const completed = idx < hud.boss!.phaseIndex;
              const current = idx === hud.boss!.phaseIndex;
              const remainPct = completed
                ? 0
                : current
                  ? Math.max(4, Math.round((1 - hud.boss!.phaseProgress) * 100))
                  : 100;
              return (
                <div
                  key={idx}
                  className="flex-1 h-full rounded-sm bg-[#1A1E29] border border-[#B8925A]/30 overflow-hidden"
                >
                  <div
                    className={`h-full transition-transform origin-left ${
                      hud.boss!.telegraphing ? 'bg-[#E05344]' : 'bg-[#D4A855]'
                    }`}
                    style={{ transform: `scaleX(${remainPct / 100})` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Top-Right Cluster: Tabular Telemetry + Compact Utility Controls */}
      <div className="flex items-start gap-5">
        <div className="flex items-baseline gap-5 text-right">
          <div>
            <div className="text-[10px] tracking-wider uppercase text-[#ABA395]">PPM</div>
            <div className="font-mono text-2xl font-bold text-[#F2ECE0] tabular-nums hud-stroke-sm leading-none">
              {hud.wpm}
            </div>
          </div>
          <div>
            <div className="text-[10px] tracking-wider uppercase text-[#ABA395]">Precisão</div>
            <div className="font-mono text-2xl font-bold text-[#45B89A] tabular-nums hud-stroke-sm leading-none">
              {hud.accuracy}%
            </div>
          </div>
          <div>
            <div className="text-[10px] tracking-wider uppercase text-[#ABA395]">
              Combo · x{hud.multiplier}
            </div>
            <div className="font-mono text-2xl font-bold text-[#F2CF83] tabular-nums hud-stroke-sm leading-none">
              {hud.combo}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-[10px] tracking-wider uppercase text-[#ABA395]">Pontos</div>
            <div className="font-mono text-2xl font-bold text-[#F2ECE0] tabular-nums hud-stroke-sm leading-none">
              {hud.score}
            </div>
          </div>
        </div>

        {/* Square World-Matched SVG Utility Icons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleGuide();
            }}
            aria-label={`${guideLabel} (F1)`}
            title={`${guideLabel} [F1]`}
            className="w-9 h-9 rounded-md bg-[#181C26] hover:bg-[#232938] border border-[#B8925A]/30 flex items-center justify-center text-[#D7D0C3] hover:text-[#F2CF83] transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="2.5" y="6" width="19" height="12" rx="2" />
              <path d="M6 10h2M10 10h2M14 10h4M7 14h10" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Ativar som (Alt+M)' : 'Silenciar som (Alt+M)'}
            title={muted ? 'Ativar som [Alt+M]' : 'Silenciar som [Alt+M]'}
            className="w-9 h-9 rounded-md bg-[#181C26] hover:bg-[#232938] border border-[#B8925A]/30 flex items-center justify-center text-[#D7D0C3] hover:text-[#F2CF83] transition-colors cursor-pointer"
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 5L6 9H3v6h3l5 4V5z" />
                <path d="M22 9l-6 6M16 9l6 6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 5L6 9H3v6h3l5 4V5z" />
                <path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13" strokeLinecap="round" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="Configurações"
            title="Configurações"
            className="w-9 h-9 rounded-md bg-[#181C26] hover:bg-[#232938] border border-[#B8925A]/30 flex items-center justify-center text-[#D7D0C3] hover:text-[#F2CF83] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pausar jogo (Esc)"
            title="Pausar [Esc]"
            className="w-9 h-9 rounded-md bg-[#181C26] hover:bg-[#232938] border border-[#B8925A]/30 flex items-center justify-center text-[#D7D0C3] hover:text-[#F2CF83] transition-colors cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};
