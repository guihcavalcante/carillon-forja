import React, { useEffect, useMemo, useState } from 'react';
import { Check, Film, Pencil, Play, Trash2, X } from 'lucide-react';
import { KEYBOARD_LAYOUTS } from '../game/layouts';
import { RunType } from '../game/modes';
import {
  formatReplayTime,
  MatchReplayTape,
  MAX_SAVED_REPLAYS,
  ReplaySpeed,
} from '../game/replay';

interface SavedReplaysModalProps {
  open: boolean;
  replays: MatchReplayTape[];
  onClose: () => void;
  onWatch: (tape: MatchReplayTape, speed: ReplaySpeed) => void;
  onDelete: (replayId: string) => void;
  onRename: (replayId: string, nextTitle: string) => void;
}

type FilterTab = 'all' | RunType;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'campaign', label: 'Campanha' },
  { id: 'daily', label: 'Desafio Diário' },
  { id: 'endless', label: 'Modo Infinito' },
];

function formatSavedDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const SavedReplaysModal: React.FC<SavedReplaysModalProps> = ({
  open,
  replays,
  onClose,
  onWatch,
  onDelete,
  onRename,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState<string>('');

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setDraftTitle('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingId) {
          setEditingId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, editingId, onClose]);

  const filtered = useMemo(() => {
    if (filter === 'all') return replays;
    return replays.filter((r) => r.runType === filter);
  }, [replays, filter]);

  if (!open) return null;

  const commitRename = (replayId: string) => {
    const cleaned = draftTitle.trim();
    if (cleaned) {
      onRename(replayId, cleaned);
    }
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0D12]/84 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-replays-title"
    >
      <div className="w-full max-w-2xl rounded-xl bg-[#161922] border border-[#B8925A]/45 p-6 flex flex-col gap-4 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#B8925A]/20 pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#D4A855]">
              <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Arquivo de Execuções · {replays.length}/{MAX_SAVED_REPLAYS}</span>
            </div>
            <h2
              id="saved-replays-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#F2ECE0] mt-1"
            >
              Partidas Salvas
            </h2>
            <p className="text-xs text-[#ABA395] mt-0.5">
              Reveja suas partidas em câmera lenta na arena para identificar pausas de ritmo e erros recorrentes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Partidas Salvas"
            className="w-9 h-9 rounded-lg bg-[#1C202C] hover:bg-[#262C3D] border border-[#31384A] flex items-center justify-center text-[#C9C1B4] hover:text-[#F2ECE0] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Filter Bar */}
        <div
          className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20"
          role="tablist"
          aria-label="Filtrar partidas salvas por modo"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            const count =
              tab.id === 'all'
                ? replays.length
                : replays.filter((r) => r.runType === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-2 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#242B3A] text-[#F2CF83] border border-[#D4A855]/45'
                    : 'text-[#B5AEA1] hover:text-[#F2ECE0] border border-transparent'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Saved Replays List */}
        <div className="flex flex-col gap-2.5 max-h-[54vh] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="py-12 px-6 rounded-lg bg-[#111318] border border-[#B8925A]/15 text-center flex flex-col items-center gap-2">
              <Film className="w-7 h-7 text-[#6E675C]" aria-hidden="true" />
              <div className="text-sm font-semibold text-[#D7D0C3]">
                {replays.length === 0
                  ? 'Nenhuma partida salva ainda'
                  : 'Nenhuma partida salva neste modo'}
              </div>
              <p className="text-xs text-[#968E80] max-w-sm leading-relaxed">
                Ao final de qualquer partida na Campanha, Desafio Diário ou Modo Infinito, clique em{' '}
                <strong className="text-[#F2CF83]">Salvar Partida</strong> para arquivá-la aqui e assistir em câmera lenta.
              </p>
            </div>
          ) : (
            filtered.map((tape) => {
              const isEditing = editingId === tape.id;
              const layoutName = KEYBOARD_LAYOUTS[tape.layoutId]?.shortName ?? tape.layoutId;
              const outcomeText =
                tape.runType === 'endless'
                  ? `Onda ${tape.summary.waveReached}`
                  : tape.summary.outcome === 'victory'
                    ? 'Vitória'
                    : 'Derrota';
              const outcomeColor =
                tape.runType === 'endless'
                  ? 'text-[#F2CF83]'
                  : tape.summary.outcome === 'victory'
                    ? 'text-[#45B89A]'
                    : 'text-[#E05344]';
              const bnCount = tape.diagnostics.bottlenecks.length;

              return (
                <div
                  key={tape.id}
                  className="p-3.5 rounded-lg bg-[#111318] border border-[#B8925A]/22 hover:border-[#D4A855]/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          commitRename(tape.id);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value.slice(0, 48))}
                          autoFocus
                          aria-label="Novo nome da partida salva"
                          className="flex-1 min-w-0 px-2.5 py-1 rounded bg-[#1B1F2B] border border-[#D4A855]/60 text-xs text-[#F2ECE0] focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Confirmar nome"
                          className="w-7 h-7 rounded bg-[#D4A855] text-[#111318] flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancelar edição"
                          onClick={() => setEditingId(null)}
                          className="w-7 h-7 rounded bg-[#222736] text-[#C9C1B4] flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-sm text-[#F2ECE0] truncate">
                          {tape.title}
                        </span>
                        <span className={`text-[11px] font-mono font-bold shrink-0 ${outcomeColor}`}>
                          · {outcomeText}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[#ABA395] tabular-nums">
                      <span className="text-[#F2ECE0] font-semibold">{tape.summary.wpm} PPM</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#45B89A]">{tape.summary.accuracy}%</span>
                      <span aria-hidden="true">·</span>
                      <span>{tape.summary.score.toLocaleString('pt-BR')} pts</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatReplayTime(tape.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{layoutName}</span>
                      <span aria-hidden="true">·</span>
                      <span className={bnCount > 0 ? 'text-[#F4B4AC]' : 'text-[#8E877B]'}>
                        {bnCount} {bnCount === 1 ? 'gargalo' : 'gargalos'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#7F786D]">{formatSavedDate(tape.savedAtIso)}</span>
                    </div>
                  </div>

                  {/* Single-line Row Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onWatch(tape, 0.5)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Assistir 0.5×</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onWatch(tape, 1)}
                      className="px-2.5 py-2 rounded-md bg-[#1D2230] hover:bg-[#283044] border border-[#B8925A]/30 text-[#F2ECE0] font-mono font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      1×
                    </button>

                    <button
                      type="button"
                      aria-label={`Renomear ${tape.title}`}
                      title="Renomear"
                      onClick={() => {
                        setEditingId(tape.id);
                        setDraftTitle(tape.title);
                      }}
                      className="w-8 h-8 rounded-md bg-[#1A1E29] hover:bg-[#252B3B] border border-[#31384A] flex items-center justify-center text-[#C9C1B4] hover:text-[#F2ECE0] cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      aria-label={`Remover ${tape.title}`}
                      title="Remover"
                      onClick={() => onDelete(tape.id)}
                      className="w-8 h-8 rounded-md bg-[#1F1518] hover:bg-[#2F1E23] border border-[#E05344]/35 flex items-center justify-center text-[#E05344] hover:text-[#F4B4AC] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
