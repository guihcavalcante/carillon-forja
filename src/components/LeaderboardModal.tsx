import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Flame, Infinity as InfinityIcon } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  deleteOwnDailyEntry,
  deleteOwnEndlessEntry,
  deleteOwnLeaderboardEntry,
  fetchDailyLeaderboard,
  fetchEndlessLeaderboard,
  fetchGlobalLeaderboard,
} from '../firebase/leaderboardService';
import {
  DailyLeaderboardEntryRecord,
  EndlessLeaderboardEntryRecord,
  EndlessLeaderboardMetric,
  LeaderboardEntryRecord,
  LeaderboardMetric,
} from '../firebase/leaderboardValidation';
import {
  extractReadableFirebaseError,
  parseFirebaseError,
  ParsedFirebaseError,
} from '../firebase/errorHandling';
import { ACTS } from '../game/curriculum';
import { KEYBOARD_LAYOUTS } from '../game/layouts';
import {
  formatResetCountdown,
  generateDailyChallenge,
  getDailyDateKey,
  getMsUntilNextDailyReset,
  getPreviousDailyDateKey,
  RunType,
} from '../game/modes';

interface LeaderboardModalProps {
  open: boolean;
  user: User | null;
  authLoading: boolean;
  initialMode?: RunType;
  initialActFilter?: number | 'all';
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const MODE_TABS: Array<{
  id: RunType;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'campaign', label: 'Campanha', icon: Flame },
  { id: 'daily', label: 'Desafio Diário', icon: Calendar },
  { id: 'endless', label: 'Modo Infinito', icon: InfinityIcon },
];

const STANDARD_METRIC_TABS: Array<{ id: LeaderboardMetric; label: string }> = [
  { id: 'wpm', label: 'Maior PPM' },
  { id: 'accuracy', label: 'Precisão %' },
  { id: 'score', label: 'Pontuação' },
];

const ENDLESS_METRIC_TABS: Array<{ id: EndlessLeaderboardMetric; label: string }> = [
  { id: 'waveReached', label: 'Maior Onda' },
  { id: 'score', label: 'Pontuação' },
  { id: 'wpm', label: 'Maior PPM' },
  { id: 'accuracy', label: 'Precisão %' },
];

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  user,
  authLoading,
  initialMode = 'campaign',
  initialActFilter = 'all',
  onClose,
  onSignIn,
  onSignOut,
}) => {
  const [boardMode, setBoardMode] = useState<RunType>(initialMode);
  const [metric, setMetric] = useState<LeaderboardMetric>('wpm');
  const [endlessMetric, setEndlessMetric] = useState<EndlessLeaderboardMetric>('waveReached');
  const [actFilter, setActFilter] = useState<number | 'all'>(initialActFilter);
  const [dailySlot, setDailySlot] = useState<'today' | 'yesterday'>('today');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [campaignEntries, setCampaignEntries] = useState<LeaderboardEntryRecord[]>([]);
  const [dailyEntries, setDailyEntries] = useState<DailyLeaderboardEntryRecord[]>([]);
  const [endlessEntries, setEndlessEntries] = useState<EndlessLeaderboardEntryRecord[]>([]);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<ParsedFirebaseError | null>(null);
  const [copiedDomain, setCopiedDomain] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setBoardMode(initialMode);
      setActFilter(initialActFilter);
      setNowMs(Date.now());
    }
  }, [open, initialMode, initialActFilter]);

  useEffect(() => {
    if (!open || boardMode !== 'daily') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, boardMode]);

  const nowDate = useMemo(() => new Date(nowMs), [nowMs]);
  const todayKey = getDailyDateKey(nowDate);
  const yesterdayKey = getPreviousDailyDateKey(nowDate);
  const selectedDateKey = dailySlot === 'today' ? todayKey : yesterdayKey;
  const resetCountdown = formatResetCountdown(getMsUntilNextDailyReset(nowDate));
  const dailyMeta = useMemo(
    () => generateDailyChallenge(selectedDateKey, 'us-ansi'),
    [selectedDateKey]
  );

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      if (boardMode === 'campaign') {
        const data = await fetchGlobalLeaderboard(metric, actFilter, 25);
        setCampaignEntries(data);
      } else if (boardMode === 'daily') {
        const data = await fetchDailyLeaderboard(selectedDateKey, metric, 25);
        setDailyEntries(data);
      } else {
        const data = await fetchEndlessLeaderboard(endlessMetric, 25);
        setEndlessEntries(data);
      }
    } catch (err) {
      setErrorMsg(extractReadableFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }, [boardMode, metric, actFilter, selectedDateKey, endlessMetric]);

  useEffect(() => {
    if (open) {
      loadLeaderboard();
    }
  }, [open, loadLeaderboard]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const handleDeleteCampaignEntry = async (entry: LeaderboardEntryRecord) => {
    if (!user || entry.userId !== user.uid) return;
    setDeletingId(entry.id);
    setErrorMsg(null);
    try {
      await deleteOwnLeaderboardEntry(user.uid, entry.actIndex);
      setCampaignEntries((prev) => prev.filter((item) => item.id !== entry.id));
    } catch (err) {
      setErrorMsg(extractReadableFirebaseError(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteDailyEntry = async (entry: DailyLeaderboardEntryRecord) => {
    if (!user || entry.userId !== user.uid) return;
    setDeletingId(entry.id);
    setErrorMsg(null);
    try {
      await deleteOwnDailyEntry(user.uid, entry.dateKey);
      setDailyEntries((prev) => prev.filter((item) => item.id !== entry.id));
    } catch (err) {
      setErrorMsg(extractReadableFirebaseError(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteEndlessEntry = async (entry: EndlessLeaderboardEntryRecord) => {
    if (!user || entry.userId !== user.uid) return;
    setDeletingId(entry.id);
    setErrorMsg(null);
    try {
      await deleteOwnEndlessEntry(user.uid);
      setEndlessEntries((prev) => prev.filter((item) => item.id !== entry.id));
    } catch (err) {
      setErrorMsg(extractReadableFirebaseError(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSignInClick = async () => {
    setAuthError(null);
    setCopiedDomain(false);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(parseFirebaseError(err));
    }
  };

  const handleCopyHostname = async (hostname: string) => {
    try {
      await navigator.clipboard.writeText(hostname);
      setCopiedDomain(true);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  if (!open) return null;

  const rankColorFor = (rank: number) =>
    rank === 1
      ? 'text-[#F2CF83]'
      : rank === 2
        ? 'text-[#E3DDD2]'
        : rank === 3
          ? 'text-[#C98A55]'
          : 'text-[#8E877B]';

  const currentCount =
    boardMode === 'campaign'
      ? campaignEntries.length
      : boardMode === 'daily'
        ? dailyEntries.length
        : endlessEntries.length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0D12]/84 pointer-events-auto p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[88vh] rounded-xl bg-[#161922] border border-[#B8925A]/40 p-6 flex flex-col gap-4 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#B8925A]/20 pb-4">
          <div>
            <h2
              id="leaderboard-modal-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#F2ECE0]"
            >
              Ranking Global do Carilhão
            </h2>
            <p className="text-xs text-[#ABA395] mt-1">
              {boardMode === 'daily'
                ? `Desafio Diário ${selectedDateKey} · Semente ${dailyMeta.seedCode} (${dailyMeta.title})`
                : boardMode === 'endless'
                  ? 'Sobrevivência infinita · Disputa global de maior onda, pontuação e velocidade.'
                  : 'Compita globalmente por velocidade (PPM), precisão e pontuação máxima.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2.5 text-xs text-[#C9C1B4]">
                <span className="truncate max-w-[140px] font-medium text-[#F2ECE0]">
                  {user.displayName || 'Sineiro'}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-2.5 py-1.5 rounded-md bg-[#202532] hover:bg-[#2B3142] text-[#C9C1B4] hover:text-[#F2ECE0] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Sair
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleSignInClick}
                className="px-3.5 py-1.5 rounded-md bg-[#D4A855] hover:bg-[#E5BC6B] disabled:opacity-60 text-[#111318] font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                {authLoading ? 'Conectando...' : 'Entrar com Google'}
              </button>
            )}

            <button
              type="button"
              onClick={loadLeaderboard}
              disabled={loading}
              aria-label="Atualizar ranking global"
              className="px-3 py-1.5 rounded-md bg-[#1E2330] hover:bg-[#272D3D] border border-[#B8925A]/25 text-xs font-semibold text-[#D7D0C3] cursor-pointer whitespace-nowrap"
            >
              Atualizar
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs font-semibold text-[#ABA395] hover:text-[#F2ECE0] hover:bg-[#232836] cursor-pointer whitespace-nowrap"
            >
              Fechar
            </button>
          </div>
        </div>

        {/* Dedicated Auth Error Banner (never hides leaderboard table) */}
        {authError && (
          <div
            role="alert"
            className="rounded-lg bg-[#1F1518] border border-[#E05344]/45 px-4 py-3 flex flex-col gap-2 text-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-[#F4B4AC] leading-relaxed">{authError.message}</p>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-[#ABA395] hover:text-[#F2ECE0] font-semibold cursor-pointer shrink-0"
              >
                Fechar
              </button>
            </div>

            {authError.isUnauthorizedDomain && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {authError.currentHostname && (
                  <button
                    type="button"
                    onClick={() => handleCopyHostname(authError.currentHostname!)}
                    className="px-2.5 py-1.5 rounded bg-[#2B1D20] hover:bg-[#3A272B] border border-[#E05344]/40 font-mono text-[11px] text-[#F2ECE0] cursor-pointer"
                  >
                    {copiedDomain
                      ? `Copiado: ${authError.currentHostname}`
                      : `Copiar domínio: ${authError.currentHostname}`}
                  </button>
                )}
                <a
                  href={authError.consoleAuthSettingsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-[11px] whitespace-nowrap"
                >
                  Abrir Firebase Authorized Domains
                </a>
              </div>
            )}
          </div>
        )}

        {/* Top-Level 3-Mode Switcher: Campaign | Daily Challenge | Endless Mode */}
        <div
          className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/25"
          role="tablist"
          aria-label="Modo do Ranking Global"
        >
          {MODE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = boardMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setBoardMode(tab.id)}
                className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#D4A855] text-[#111318]'
                    : 'text-[#C9C1B4] hover:text-[#F2ECE0] hover:bg-[#1C212D]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mode-Specific Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {boardMode === 'endless' ? (
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/25"
              role="tablist"
              aria-label="Ordenar ranking infinito por métrica"
            >
              {ENDLESS_METRIC_TABS.map((tab) => {
                const active = endlessMetric === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setEndlessMetric(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#252B3B] text-[#F2CF83]'
                        : 'text-[#968E80] hover:text-[#F2ECE0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/25"
              role="tablist"
              aria-label="Ordenar ranking por métrica"
            >
              {STANDARD_METRIC_TABS.map((tab) => {
                const active = metric === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMetric(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#252B3B] text-[#F2CF83]'
                        : 'text-[#968E80] hover:text-[#F2ECE0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {boardMode === 'campaign' && (
            <div
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20"
              role="group"
              aria-label="Filtrar ranking por Ato"
            >
              <button
                type="button"
                aria-pressed={actFilter === 'all'}
                onClick={() => setActFilter('all')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  actFilter === 'all'
                    ? 'bg-[#252B3B] text-[#F2CF83]'
                    : 'text-[#968E80] hover:text-[#F2ECE0]'
                }`}
              >
                Todos
              </button>
              {ACTS.map((act) => {
                const active = actFilter === act.index;
                return (
                  <button
                    key={act.index}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActFilter(act.index)}
                    className={`px-2.5 py-1 rounded text-xs font-mono font-semibold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#252B3B] text-[#F2CF83]'
                        : 'text-[#968E80] hover:text-[#F2ECE0]'
                    }`}
                  >
                    {act.roman}
                  </button>
                );
              })}
            </div>
          )}

          {boardMode === 'daily' && (
            <div className="flex items-center gap-3 text-xs">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20"
                role="group"
                aria-label="Selecionar dia do Desafio Diário"
              >
                <button
                  type="button"
                  aria-pressed={dailySlot === 'today'}
                  onClick={() => setDailySlot('today')}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    dailySlot === 'today'
                      ? 'bg-[#252B3B] text-[#F2CF83]'
                      : 'text-[#968E80] hover:text-[#F2ECE0]'
                  }`}
                >
                  Hoje ({todayKey.slice(5)})
                </button>
                <button
                  type="button"
                  aria-pressed={dailySlot === 'yesterday'}
                  onClick={() => setDailySlot('yesterday')}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    dailySlot === 'yesterday'
                      ? 'bg-[#252B3B] text-[#F2CF83]'
                      : 'text-[#968E80] hover:text-[#F2ECE0]'
                  }`}
                >
                  Ontem ({yesterdayKey.slice(5)})
                </button>
              </div>
              <span className="font-mono text-[#45B89A] tabular-nums hidden sm:inline">
                Reinicia em {resetCountdown}
              </span>
            </div>
          )}

          {boardMode === 'endless' && (
            <span className="text-xs text-[#968E80]">
              Melhor marca de sobrevivência por jogador
            </span>
          )}
        </div>

        {/* Table Content Area */}
        <div className="flex-1 min-h-[240px] overflow-y-auto pr-1">
          {errorMsg ? (
            <div className="py-12 px-6 text-center flex flex-col items-center gap-3">
              <p className="text-sm text-[#E05344]">{errorMsg}</p>
              <button
                type="button"
                onClick={loadLeaderboard}
                className="px-4 py-2 rounded-md bg-[#222733] hover:bg-[#2C3344] border border-[#B8925A]/30 text-xs font-semibold text-[#F2ECE0] cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          ) : loading ? (
            <div className="py-12 text-center text-sm text-[#ABA395]">
              Carregando marcas globais...
            </div>
          ) : currentCount === 0 ? (
            <div className="py-12 px-6 text-center flex flex-col items-center gap-2">
              <p className="text-sm font-semibold text-[#F2ECE0]">
                {boardMode === 'daily'
                  ? `Nenhum registro no Desafio Diário de ${selectedDateKey}.`
                  : boardMode === 'endless'
                    ? 'Nenhum registro publicado no Modo Infinito ainda.'
                    : 'Nenhum registro encontrado neste filtro.'}
              </p>
              <p className="text-xs text-[#968E80] max-w-md">
                {boardMode === 'daily'
                  ? 'Jogue a sequência padronizada de hoje e publique sua marca para inaugurar o ranking diário.'
                  : boardMode === 'endless'
                    ? 'Enfrente ondas cada vez mais rápidas e publique sua marca para estrear o ranking infinito.'
                    : 'Conclua uma partida e publique sua marca para inaugurar o topo do Carilhão Global.'}
              </p>
            </div>
          ) : boardMode === 'endless' ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#B8925A]/20 text-[11px] text-[#968E80] uppercase tracking-wider">
                  <th className="py-2.5 pl-3 pr-2 w-12 font-medium">#</th>
                  <th className="py-2.5 px-2 font-medium">Sineiro</th>
                  <th className="py-2.5 px-3 text-right font-medium">Onda</th>
                  <th className="py-2.5 px-3 text-right font-medium">PPM</th>
                  <th className="py-2.5 px-3 text-right font-medium">Precisão</th>
                  <th className="py-2.5 pl-3 pr-3 text-right font-medium">Pontos</th>
                </tr>
              </thead>
              <tbody>
                {endlessEntries.map((entry, idx) => {
                  const rank = idx + 1;
                  const isOwn = Boolean(user && entry.userId === user.uid);
                  const layoutShort =
                    KEYBOARD_LAYOUTS[entry.layoutId]?.shortName ?? entry.layoutId;

                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-[#B8925A]/10 text-sm transition-colors ${
                        isOwn ? 'bg-[#D4A855]/10' : 'hover:bg-[#1D222E]/70'
                      }`}
                    >
                      <td className={`py-3 pl-3 pr-2 font-mono font-bold tabular-nums ${rankColorFor(rank)}`}>
                        {rank}
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#F2ECE0]">
                            {entry.playerName}
                          </span>
                          {isOwn && (
                            <span className="text-[11px] text-[#F2CF83] font-medium">
                              (Você)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#968E80] mt-0.5">
                          <span>{layoutShort}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {entry.bossesDefeated} Sentinela{entry.bossesDefeated === 1 ? '' : 's'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Combo {entry.maxCombo}</span>
                          {isOwn && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                disabled={deletingId === entry.id}
                                onClick={() => handleDeleteEndlessEntry(entry)}
                                className="text-[#ABA395] hover:text-[#E05344] underline cursor-pointer"
                              >
                                {deletingId === entry.id ? 'Removendo...' : 'Remover'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          endlessMetric === 'waveReached'
                            ? 'font-bold text-[#F2CF83] text-base'
                            : 'text-[#F2ECE0]'
                        }`}
                      >
                        Onda {entry.waveReached}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          endlessMetric === 'wpm'
                            ? 'font-bold text-[#F2CF83] text-base'
                            : 'text-[#F2ECE0]'
                        }`}
                      >
                        {entry.wpm}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          endlessMetric === 'accuracy'
                            ? 'font-bold text-[#45B89A] text-base'
                            : 'text-[#45B89A]'
                        }`}
                      >
                        {entry.accuracy}%
                      </td>
                      <td
                        className={`py-3 pl-3 pr-3 text-right font-mono tabular-nums ${
                          endlessMetric === 'score'
                            ? 'font-bold text-[#F2CF83] text-base'
                            : 'text-[#D7D0C3]'
                        }`}
                      >
                        {entry.score.toLocaleString('pt-BR')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : boardMode === 'daily' ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#B8925A]/20 text-[11px] text-[#968E80] uppercase tracking-wider">
                  <th className="py-2.5 pl-3 pr-2 w-12 font-medium">#</th>
                  <th className="py-2.5 px-2 font-medium">Sineiro</th>
                  <th className="py-2.5 px-3 text-right font-medium">PPM</th>
                  <th className="py-2.5 px-3 text-right font-medium">Precisão</th>
                  <th className="py-2.5 px-3 text-right font-medium">Combo</th>
                  <th className="py-2.5 pl-3 pr-3 text-right font-medium">Pontos</th>
                </tr>
              </thead>
              <tbody>
                {dailyEntries.map((entry, idx) => {
                  const rank = idx + 1;
                  const isOwn = Boolean(user && entry.userId === user.uid);
                  const layoutShort =
                    KEYBOARD_LAYOUTS[entry.layoutId]?.shortName ?? entry.layoutId;

                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-[#B8925A]/10 text-sm transition-colors ${
                        isOwn ? 'bg-[#D4A855]/10' : 'hover:bg-[#1D222E]/70'
                      }`}
                    >
                      <td className={`py-3 pl-3 pr-2 font-mono font-bold tabular-nums ${rankColorFor(rank)}`}>
                        {rank}
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#F2ECE0]">
                            {entry.playerName}
                          </span>
                          {isOwn && (
                            <span className="text-[11px] text-[#F2CF83] font-medium">
                              (Você)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#968E80] mt-0.5">
                          <span className="font-mono text-[#D4A855]">{entry.seedCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{layoutShort}</span>
                          {entry.outcome === 'victory' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#45B89A]">Concluído</span>
                            </>
                          )}
                          {isOwn && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                disabled={deletingId === entry.id}
                                onClick={() => handleDeleteDailyEntry(entry)}
                                className="text-[#ABA395] hover:text-[#E05344] underline cursor-pointer"
                              >
                                {deletingId === entry.id ? 'Removendo...' : 'Remover'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          metric === 'wpm'
                            ? 'font-bold text-[#F2CF83] text-base'
                            : 'text-[#F2ECE0]'
                        }`}
                      >
                        {entry.wpm}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          metric === 'accuracy'
                            ? 'font-bold text-[#45B89A] text-base'
                            : 'text-[#45B89A]'
                        }`}
                      >
                        {entry.accuracy}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#C9C1B4]">
                        {entry.maxCombo}
                      </td>
                      <td
                        className={`py-3 pl-3 pr-3 text-right font-mono tabular-nums ${
                          metric === 'score'
                            ? 'font-bold text-[#F2CF83] text-base'
                            : 'text-[#D7D0C3]'
                        }`}
                      >
                        {entry.score.toLocaleString('pt-BR')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#B8925A]/20 text-[11px] text-[#968E80] uppercase tracking-wider">
                  <th className="py-2.5 pl-3 pr-2 w-12 font-medium">#</th>
                  <th className="py-2.5 px-2 font-medium">Sineiro</th>
                  <th className="py-2.5 px-3 text-right font-medium">PPM</th>
                  <th className="py-2.5 px-3 text-right font-medium">Precisão</th>
                  <th className="py-2.5 px-3 text-right font-medium">Combo</th>
                  <th className="py-2.5 pl-3 pr-3 text-right font-medium">Pontos</th>
                </tr>
              </thead>
              <tbody>
                {campaignEntries.map((entry, idx) => {
                  const rank = idx + 1;
                  const isOwn = Boolean(user && entry.userId === user.uid);
                  const layoutShort =
                    KEYBOARD_LAYOUTS[entry.layoutId]?.shortName ?? entry.layoutId;

                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-[#B8925A]/10 text-sm transition-colors ${
                        isOwn ? 'bg-[#D4A855]/10' : 'hover:bg-[#1D222E]/70'
                      }`}
                    >
                      <td className={`py-3 pl-3 pr-2 font-mono font-bold tabular-nums ${rankColorFor(rank)}`}>
                        {rank}
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#F2ECE0]">
                            {entry.playerName}
                          </span>
                          {isOwn && (
                            <span className="text-[11px] text-[#F2CF83] font-medium">
                              (Você)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#968E80] mt-0.5">
                          <span>Ato {entry.actRoman}</span>
                          <span aria-hidden="true">·</span>
                          <span>{layoutShort}</span>
                          {entry.outcome === 'victory' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#45B89A]">Concluído</span>
                            </>
                          )}
                          {isOwn && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                disabled={deletingId === entry.id}
                                onClick={() => handleDeleteCampaignEntry(entry)}
                                className="text-[#ABA395] hover:text-[#E05344] underline cursor-pointer"
                              >
                                {deletingId === entry.id ? 'Removendo...' : 'Remover'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          metric === 'wpm'
                            ? 'font-bold text-[#F2CF83] text-base'
                            : 'text-[#F2ECE0]'
                        }`}
                      >
                        {entry.wpm}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          metric === 'accuracy'
                            ? 'font-bold text-[#45B89A] text-base'
                            : 'text-[#45B89A]'
                        }`}
                      >
                        {entry.accuracy}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#C9C1B4]">
                        {entry.maxCombo}
                      </td>
                      <td
                        className={`py-3 pl-3 pr-3 text-right font-mono tabular-nums ${
                          metric === 'score'
                            ? 'font-bold text-[#F2CF83] text-base'
                            : 'text-[#D7D0C3]'
                        }`}
                      >
                        {entry.score.toLocaleString('pt-BR')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
