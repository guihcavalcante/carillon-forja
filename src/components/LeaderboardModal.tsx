import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  deleteOwnLeaderboardEntry,
  fetchGlobalLeaderboard,
} from '../firebase/leaderboardService';
import {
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

interface LeaderboardModalProps {
  open: boolean;
  user: User | null;
  authLoading: boolean;
  initialActFilter?: number | 'all';
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const METRIC_TABS: Array<{ id: LeaderboardMetric; label: string }> = [
  { id: 'wpm', label: 'Maior PPM' },
  { id: 'accuracy', label: 'Precisão %' },
  { id: 'score', label: 'Pontuação' },
];

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  user,
  authLoading,
  initialActFilter = 'all',
  onClose,
  onSignIn,
  onSignOut,
}) => {
  const [metric, setMetric] = useState<LeaderboardMetric>('wpm');
  const [actFilter, setActFilter] = useState<number | 'all'>(initialActFilter);
  const [entries, setEntries] = useState<LeaderboardEntryRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<ParsedFirebaseError | null>(null);
  const [copiedDomain, setCopiedDomain] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchGlobalLeaderboard(metric, actFilter, 25);
      setEntries(data);
    } catch (err) {
      setErrorMsg(extractReadableFirebaseError(err));
    } finally {
      setLoading(false);
    }
  }, [metric, actFilter]);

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

  const handleDeleteEntry = async (entry: LeaderboardEntryRecord) => {
    if (!user || entry.userId !== user.uid) return;
    setDeletingId(entry.id);
    setErrorMsg(null);
    try {
      await deleteOwnLeaderboardEntry(user.uid, entry.actIndex);
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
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

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0D12]/84 pointer-events-auto p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[86vh] rounded-xl bg-[#161922] border border-[#B8925A]/40 p-6 flex flex-col gap-5 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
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
              Compita globalmente por velocidade (PPM), precisão e pontuação máxima.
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

        {/* Controls: Metric Tabs + Act Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/25"
            role="tablist"
            aria-label="Ordenar ranking por métrica"
          >
            {METRIC_TABS.map((tab) => {
              const active = metric === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMetric(tab.id)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#D4A855] text-[#111318]'
                      : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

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
          ) : entries.length === 0 ? (
            <div className="py-12 px-6 text-center flex flex-col items-center gap-2">
              <p className="text-sm font-semibold text-[#F2ECE0]">
                Nenhum registro encontrado neste filtro.
              </p>
              <p className="text-xs text-[#968E80] max-w-md">
                Conclua uma partida e publique sua marca para inaugurar o topo do Carilhão Global.
              </p>
            </div>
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
                {entries.map((entry, idx) => {
                  const rank = idx + 1;
                  const isOwn = Boolean(user && entry.userId === user.uid);
                  const layoutShort =
                    KEYBOARD_LAYOUTS[entry.layoutId]?.shortName ?? entry.layoutId;

                  const rankColor =
                    rank === 1
                      ? 'text-[#F2CF83]'
                      : rank === 2
                        ? 'text-[#E3DDD2]'
                        : rank === 3
                          ? 'text-[#C98A55]'
                          : 'text-[#8E877B]';

                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-[#B8925A]/10 text-sm transition-colors ${
                        isOwn ? 'bg-[#D4A855]/10' : 'hover:bg-[#1D222E]/70'
                      }`}
                    >
                      <td className={`py-3 pl-3 pr-2 font-mono font-bold tabular-nums ${rankColor}`}>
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
                                onClick={() => handleDeleteEntry(entry)}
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
