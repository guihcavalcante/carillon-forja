import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Bookmark, BookmarkCheck, Keyboard, Play } from 'lucide-react';
import { FrozenRunSummary } from '../game/engine';
import {
  KEYBOARD_LAYOUTS,
  LAYOUT_ORDER,
  LayoutId,
  getKeyInstruction,
} from '../game/layouts';
import { ACTS } from '../game/curriculum';
import {
  PLAYER_NAME_MAX,
  PLAYER_NAME_MIN,
  isValidPlayerName,
  sanitizePlayerName,
} from '../firebase/leaderboardValidation';
import { PublishResult } from '../firebase/leaderboardService';
import {
  parseFirebaseError,
  ParsedFirebaseError,
} from '../firebase/errorHandling';
import { RunType } from '../game/modes';
import { MatchReplayTape, ReplaySpeed } from '../game/replay';

interface StatusModalProps {
  mode: 'paused' | 'gameover';
  runType: RunType;
  layoutId: LayoutId;
  summary: FrozenRunSummary | null;
  lastRunTape: MatchReplayTape | null;
  isLastRunSaved: boolean;
  currentActIndex: number;
  user: User | null;
  authLoading: boolean;
  savedNickname: string;
  onResume: () => void;
  onRestart: () => void;
  onNextAct: () => void;
  onSelectLayout: (layout: LayoutId) => void;
  onReturnToTitle: () => void;
  onPublishScore: (playerName: string) => Promise<PublishResult>;
  onOpenLeaderboard: (mode?: RunType, actFilter?: number | 'all') => void;
  onWatchReplay: (tape: MatchReplayTape, speed?: ReplaySpeed) => void;
  onSaveReplay: (tape: MatchReplayTape) => void;
  onOpenSavedReplays: () => void;
  onOpenCheatSheet: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  mode,
  runType,
  layoutId,
  summary,
  lastRunTape,
  isLastRunSaved,
  currentActIndex,
  user,
  authLoading,
  savedNickname,
  onResume,
  onRestart,
  onNextAct,
  onSelectLayout,
  onReturnToTitle,
  onPublishScore,
  onOpenLeaderboard,
  onWatchReplay,
  onSaveReplay,
  onOpenSavedReplays,
  onOpenCheatSheet,
}) => {
  const [nickname, setNickname] = useState<string>(
    savedNickname || sanitizePlayerName(user?.displayName || '')
  );
  const [publishing, setPublishing] = useState<boolean>(false);
  const [publishResult, setPublishResult] = useState<PublishResult | null>(null);
  const [publishError, setPublishError] = useState<ParsedFirebaseError | null>(null);
  const [copiedDomain, setCopiedDomain] = useState<boolean>(false);

  useEffect(() => {
    if (!nickname && (savedNickname || user?.displayName)) {
      setNickname(savedNickname || sanitizePlayerName(user?.displayName || ''));
    }
  }, [savedNickname, user?.displayName, nickname]);

  useEffect(() => {
    // Reset submission feedback whenever a new run summary arrives
    setPublishResult(null);
    setPublishError(null);
    setPublishing(false);
  }, [summary]);

  if (mode === 'paused') {
    const act = ACTS[currentActIndex] ?? ACTS[0];
    const pauseEyebrow =
      runType === 'daily'
        ? 'Desafio Diário · Sequência de 24h'
        : runType === 'endless'
          ? 'Modo Infinito · Sobrevivência'
          : `Ato ${act.roman} · ${act.subtitle}`;
    const restartLabel =
      runType === 'daily'
        ? 'Reiniciar Desafio'
        : runType === 'endless'
          ? 'Reiniciar Infinito'
          : 'Reiniciar Ato';
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0D12]/80 p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <div className="w-full max-w-md rounded-xl bg-[#161922] border border-[#B8925A]/40 p-7 flex flex-col gap-6 shadow-[0_24px_64px_rgba(0,0,0,0.7)]">
          <div className="border-b border-[#B8925A]/20 pb-3">
            <div className="text-xs text-[#D4A855] font-mono">
              {pauseEyebrow}
            </div>
            <h2
              id="pause-title"
              className="font-display text-3xl font-bold text-[#F2ECE0] mt-1"
            >
              Pausado
            </h2>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#ABA395]">Trocar layout do teclado físico</span>
              <button
                type="button"
                onClick={onOpenCheatSheet}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4A855] hover:text-[#F2CF83] cursor-pointer whitespace-nowrap"
              >
                <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mapa de Teclas</span>
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20">
              {LAYOUT_ORDER.map((id) => {
                const lay = KEYBOARD_LAYOUTS[id];
                const active = id === layoutId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectLayout(id)}
                    className={`py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#D4A855] text-[#111318]'
                        : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
                    }`}
                  >
                    {lay.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-lg bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              Continuar
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="py-2.5 rounded-lg bg-[#202532] hover:bg-[#2B3142] border border-[#B8925A]/25 text-[#F2ECE0] font-semibold text-sm cursor-pointer whitespace-nowrap"
              >
                {restartLabel}
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="py-2.5 rounded-lg bg-[#1A1E29] hover:bg-[#242938] border border-[#31384A] text-[#C9C1B4] font-semibold text-sm cursor-pointer whitespace-nowrap"
              >
                Menu Principal
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!summary) return null;

  const isDaily = summary.runType === 'daily';
  const isEndless = summary.runType === 'endless';
  const isVictory = summary.outcome === 'victory';
  const hasNextAct = summary.runType === 'campaign' && summary.actIndex + 1 < ACTS.length;
  const canSubmit = summary.score > 0;

  const rankingLabel = isDaily
    ? 'Ranking do Desafio Diário'
    : isEndless
      ? 'Ranking do Modo Infinito'
      : 'Ranking Global';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || publishing) return;
    const cleaned = sanitizePlayerName(nickname || user?.displayName || '');
    if (cleaned && !isValidPlayerName(cleaned)) {
      setPublishError({
        code: null,
        message: `Use entre ${PLAYER_NAME_MIN} e ${PLAYER_NAME_MAX} caracteres (letras, números, espaço, _ . -).`,
        isUnauthorizedDomain: false,
        currentHostname: null,
        consoleAuthSettingsUrl: '',
      });
      return;
    }
    setPublishing(true);
    setPublishError(null);
    setCopiedDomain(false);
    try {
      const res = await onPublishScore(cleaned);
      setPublishResult(res);
    } catch (err) {
      setPublishError(parseFirebaseError(err));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0B0D12]/84 p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#161922] border border-[#B8925A]/45 p-6 sm:p-7 flex flex-col gap-5 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
        <div className="border-b border-[#B8925A]/20 pb-3.5">
          <div className="flex items-center justify-between text-xs">
            <span
              className={`font-mono font-bold ${
                isEndless
                  ? 'text-[#F2CF83]'
                  : isVictory
                    ? 'text-[#45B89A]'
                    : 'text-[#E05344]'
              }`}
            >
              {isEndless
                ? 'FIM DA FORJA INFINITA'
                : isDaily
                  ? isVictory
                    ? 'DESAFIO DIÁRIO CONCLUÍDO'
                    : 'DESAFIO DIÁRIO INTERROMPIDO'
                  : isVictory
                    ? 'ATO CONCLUÍDO'
                    : 'SINO ESTILHAÇADO'}
            </span>
            <span className="text-[#ABA395] font-mono">
              {isDaily
                ? `${summary.dailyDateKey ?? ''} · ${summary.dailySeedCode ?? ''}`
                : isEndless
                  ? `Onda ${summary.waveReached} · ${summary.bossesDefeated} Sentinela${summary.bossesDefeated === 1 ? '' : 's'}`
                  : `Ato ${summary.actRoman} · ${summary.actTitle}`}
            </span>
          </div>
          <h2
            id="summary-title"
            className="font-display text-3xl font-bold text-[#F2ECE0] mt-1"
          >
            {isEndless
              ? `Onda ${summary.waveReached} Alcançada`
              : isVictory
                ? 'Ressonância Completa'
                : 'O Silêncio Avançou'}
          </h2>
        </div>

        {/* 3 Primary Mastery / Progress Stat Tiles */}
        <div className="grid grid-cols-3 gap-3">
          {isEndless ? (
            <>
              <div className="p-3.5 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                <div className="text-[11px] text-[#ABA395]">Onda Alcançada</div>
                <div className="font-mono text-2xl font-bold text-[#F2CF83] tabular-nums mt-0.5">
                  {summary.waveReached}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                <div className="text-[11px] text-[#ABA395]">Velocidade</div>
                <div className="font-mono text-2xl font-bold text-[#F2ECE0] tabular-nums mt-0.5">
                  {summary.wpm} <span className="text-xs font-normal text-[#968E80]">PPM</span>
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                <div className="text-[11px] text-[#ABA395]">Precisão</div>
                <div className="font-mono text-2xl font-bold text-[#45B89A] tabular-nums mt-0.5">
                  {summary.accuracy}%
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="p-3.5 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                <div className="text-[11px] text-[#ABA395]">Velocidade</div>
                <div className="font-mono text-2xl font-bold text-[#F2ECE0] tabular-nums mt-0.5">
                  {summary.wpm} <span className="text-xs font-normal text-[#968E80]">PPM</span>
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                <div className="text-[11px] text-[#ABA395]">Precisão</div>
                <div className="font-mono text-2xl font-bold text-[#45B89A] tabular-nums mt-0.5">
                  {summary.accuracy}%
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                <div className="text-[11px] text-[#ABA395]">Maior Combo</div>
                <div className="font-mono text-2xl font-bold text-[#F2CF83] tabular-nums mt-0.5">
                  {summary.maxCombo}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Secondary Score / Goal Row */}
        <div className="flex items-center justify-between text-xs text-[#C9C1B4] px-1">
          <span>
            Pontuação:{' '}
            <strong className="font-mono text-[#F2ECE0] tabular-nums">
              {summary.score.toLocaleString('pt-BR')}
            </strong>{' '}
            {isEndless ? (
              <>
                · Combo:{' '}
                <strong className="font-mono text-[#F2CF83] tabular-nums">
                  {summary.maxCombo}
                </strong>
              </>
            ) : (
              <>
                · Recorde:{' '}
                <strong className="font-mono text-[#F2CF83] tabular-nums">
                  {summary.bestScore.toLocaleString('pt-BR')}
                </strong>
              </>
            )}
          </span>
          <span className="font-mono tabular-nums">
            {isEndless
              ? `${summary.elapsedSec}s · ${summary.enemiesDefeated} alvos`
              : isVictory
                ? `${summary.elapsedSec}s · ${summary.enemiesDefeated} alvos`
                : `Onda ${summary.waveReached}/${summary.totalWaves}`}
          </span>
        </div>

        {/* Global Leaderboard Submission Section */}
        <div className="border-t border-[#B8925A]/20 pt-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#F2ECE0]">{rankingLabel}</span>
            <button
              type="button"
              onClick={() =>
                onOpenLeaderboard(
                  summary.runType,
                  summary.runType === 'campaign' ? summary.actIndex : 'all'
                )
              }
              className="text-[#D4A855] hover:text-[#F2CF83] font-semibold cursor-pointer"
            >
              Ver Ranking
            </button>
          </div>

          {!canSubmit ? (
            <p className="text-xs text-[#968E80]">
              Acerte ao menos um alvo nesta partida para registrar sua marca no ranking global.
            </p>
          ) : publishResult ? (
            <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-[#111318] border border-[#45B89A]/40 text-xs">
              <span className="text-[#45B89A] font-medium">
                {publishResult.status === 'kept_higher_existing'
                  ? isDaily
                    ? `Sua marca superior no Desafio de ${summary.dailyDateKey} (${publishResult.savedWpm} PPM · ${publishResult.savedAccuracy}%) foi mantida.`
                    : isEndless
                      ? `Seu recorde superior no Modo Infinito (${publishResult.savedScore.toLocaleString('pt-BR')} pts · ${publishResult.savedWpm} PPM) foi mantido.`
                      : `Seu recorde superior no Ato ${summary.actRoman} (${publishResult.savedWpm} PPM · ${publishResult.savedAccuracy}%) foi mantido.`
                  : isDaily
                    ? `Marca publicada no Desafio Diário (${summary.dailyDateKey}) · ${publishResult.savedWpm} PPM · ${publishResult.savedAccuracy}%`
                    : isEndless
                      ? `Marca publicada no Modo Infinito · Onda ${summary.waveReached} · ${publishResult.savedScore.toLocaleString('pt-BR')} pts`
                      : `Marca publicada no Ato ${summary.actRoman} · ${publishResult.savedWpm} PPM · ${publishResult.savedAccuracy}%`}
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="leaderboard-nickname" className="sr-only">
                Apelido no Ranking Global
              </label>
              <input
                id="leaderboard-nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value.slice(0, PLAYER_NAME_MAX))}
                placeholder={user?.displayName ? sanitizePlayerName(user.displayName) : 'Seu apelido no ranking'}
                maxLength={PLAYER_NAME_MAX}
                className="flex-1 px-3 py-2 rounded-lg bg-[#111318] border border-[#B8925A]/30 text-sm text-[#F2ECE0] placeholder:text-[#787166] focus:outline-none focus:border-[#F2CF83]"
              />
              <button
                type="submit"
                disabled={publishing || authLoading}
                className="px-4 py-2 rounded-lg bg-[#232A3A] hover:bg-[#2E374B] border border-[#D4A855]/50 text-[#F2CF83] font-semibold text-xs cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {publishing || authLoading
                  ? 'Publicando...'
                  : user
                    ? 'Publicar Marca'
                    : 'Entrar com Google e Publicar'}
              </button>
            </form>
          )}

          {publishError && (
            <div
              role="alert"
              className="rounded-lg bg-[#1F1518] border border-[#E05344]/40 px-3 py-2.5 flex flex-col gap-2 text-xs"
            >
              <p className="text-[#F4B4AC] leading-relaxed">{publishError.message}</p>
              {publishError.isUnauthorizedDomain && (
                <div className="flex flex-wrap items-center gap-2">
                  {publishError.currentHostname && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(publishError.currentHostname!)
                          .then(() => setCopiedDomain(true))
                          .catch(() => {});
                      }}
                      className="px-2.5 py-1 rounded bg-[#2B1D20] hover:bg-[#3A272B] border border-[#E05344]/40 font-mono text-[11px] text-[#F2ECE0] cursor-pointer"
                    >
                      {copiedDomain
                        ? `Copiado: ${publishError.currentHostname}`
                        : `Copiar domínio: ${publishError.currentHostname}`}
                    </button>
                  )}
                  <a
                    href={publishError.consoleAuthSettingsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-[11px] whitespace-nowrap"
                  >
                    Autorizar no Firebase Console
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Real Actionable Touch-Typing Diagnostic: Weakest Keys + Exact Finger */}
        {summary.weakestKeys.length > 0 && (
          <div className="border-t border-[#B8925A]/20 pt-3.5 flex flex-col gap-2">
            <div className="text-xs font-medium text-[#D7D0C3]">
              Teclas para reforçar na memória muscular ({KEYBOARD_LAYOUTS[layoutId].shortName})
            </div>
            <div className="flex flex-wrap gap-3">
              {summary.weakestKeys.map((wk) => {
                const inst = getKeyInstruction(layoutId, wk.char);
                return (
                  <div
                    key={wk.char}
                    className="flex items-center gap-2 text-xs text-[#C9C1B4]"
                  >
                    <span className="inline-flex items-center justify-center min-w-[26px] h-[26px] px-1.5 rounded bg-[#222733] border border-[#E05344]/50 font-mono font-bold text-[#F2ECE0]">
                      {wk.char}
                    </span>
                    <span>
                      {inst ? inst.finger.shortPt : ''} ({wk.misses}×)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Match Replay & Save Section */}
        {lastRunTape && (
          <div className="border-t border-[#B8925A]/20 pt-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-[#F2ECE0]">
                Replay da Partida
              </span>
              <span className="font-mono text-[11px] text-[#ABA395] tabular-nums">
                {lastRunTape.diagnostics.bottlenecks.length === 0
                  ? 'Ritmo limpo · sem gargalos'
                  : `${lastRunTape.diagnostics.bottlenecks.length} ${lastRunTape.diagnostics.bottlenecks.length === 1 ? 'gargalo detectado' : 'gargalos detectados'}`}
                {lastRunTape.diagnostics.avgIntervalMs > 0
                  ? ` · ${lastRunTape.diagnostics.avgIntervalMs}ms/tecla`
                  : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onWatchReplay(lastRunTape, 0.5)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#232A3A] hover:bg-[#2E374B] border border-[#D4A855]/50 text-[#F2CF83] font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Assistir Replay (0.5×)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isLastRunSaved) onSaveReplay(lastRunTape);
                }}
                disabled={isLastRunSaved}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border font-semibold text-xs whitespace-nowrap transition-colors ${
                  isLastRunSaved
                    ? 'bg-[#152420] border-[#45B89A]/50 text-[#45B89A] cursor-default'
                    : 'bg-[#1D2230] hover:bg-[#272E40] border-[#B8925A]/35 text-[#F2ECE0] cursor-pointer'
                }`}
              >
                {isLastRunSaved ? (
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

              {isLastRunSaved && (
                <button
                  type="button"
                  onClick={onOpenSavedReplays}
                  className="px-3 py-2.5 rounded-lg bg-[#1A1E29] hover:bg-[#252B3B] border border-[#31384A] text-[#D4A855] font-semibold text-xs cursor-pointer whitespace-nowrap"
                >
                  Ver Salvas
                </button>
              )}
            </div>
          </div>
        )}

        {/* Primary Action CTAs */}
        <div className="flex items-center gap-3 pt-1">
          {isVictory && hasNextAct ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextAct}
              className="flex-1 py-3 rounded-lg bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              Próximo Ato ({ACTS[summary.actIndex + 1].roman})
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="flex-1 py-3 rounded-lg bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              {isVictory ? 'Jogar Novamente' : 'Tentar Novamente'}
            </button>
          )}

          {isVictory && hasNextAct && (
            <button
              type="button"
              onClick={onRestart}
              className="px-4 py-3 rounded-lg bg-[#202532] hover:bg-[#2B3142] border border-[#B8925A]/25 text-[#F2ECE0] font-semibold text-sm cursor-pointer whitespace-nowrap"
            >
              Repetir
            </button>
          )}

          <button
            type="button"
            onClick={onReturnToTitle}
            className="px-4 py-3 rounded-lg bg-[#1A1E29] hover:bg-[#242938] border border-[#31384A] text-[#C9C1B4] font-semibold text-sm cursor-pointer whitespace-nowrap"
          >
            Menu
          </button>
        </div>
      </div>
    </div>
  );
};
