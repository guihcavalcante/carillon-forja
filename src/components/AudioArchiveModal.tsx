import React, { useEffect, useState } from 'react';
import { Lock, Music, Play, Square, Volume2, VolumeX } from 'lucide-react';
import {
  PROCEDURAL_THEMES,
  ThemeId,
  ThemeSelectionMode,
  isThemeUnlocked,
} from '../audio/themes';

interface AudioArchiveModalProps {
  open: boolean;
  highestUnlockedAct: number;
  activeThemeId: ThemeId;
  themeMode: ThemeSelectionMode;
  musicEnabled: boolean;
  onClose: () => void;
  onSelectTheme: (themeId: ThemeId) => void;
  onChangeThemeMode: (mode: ThemeSelectionMode) => void;
  onToggleMusic: () => void;
  onStartPreview: (themeId: ThemeId) => void;
  onStopPreview: () => void;
}

export const AudioArchiveModal: React.FC<AudioArchiveModalProps> = ({
  open,
  highestUnlockedAct,
  activeThemeId,
  themeMode,
  musicEnabled,
  onClose,
  onSelectTheme,
  onChangeThemeMode,
  onToggleMusic,
  onStartPreview,
  onStopPreview,
}) => {
  const [previewingId, setPreviewingId] = useState<ThemeId | null>(null);

  useEffect(() => {
    if (!open && previewingId !== null) {
      setPreviewingId(null);
      onStopPreview();
    }
  }, [open, previewingId, onStopPreview]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPreviewingId(null);
        onStopPreview();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, onStopPreview]);

  if (!open) return null;

  const unlockedCount = PROCEDURAL_THEMES.filter((t) =>
    isThemeUnlocked(t.id, highestUnlockedAct)
  ).length;

  const handleTogglePreview = (id: ThemeId) => {
    if (previewingId === id) {
      setPreviewingId(null);
      onStopPreview();
    } else {
      setPreviewingId(id);
      onStartPreview(id);
    }
  };

  const handleClose = () => {
    setPreviewingId(null);
    onStopPreview();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0D12]/84 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-archive-title"
    >
      <div className="w-full max-w-3xl max-h-[88vh] rounded-xl bg-[#161922] border border-[#B8925A]/40 p-6 flex flex-col gap-5 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#B8925A]/20 pb-3.5">
          <div>
            <div className="text-xs font-mono text-[#D4A855] flex items-center gap-2">
              <Music className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {unlockedCount}/{PROCEDURAL_THEMES.length} temas desbloqueados
              </span>
            </div>
            <h2
              id="audio-archive-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#F2ECE0] mt-0.5"
            >
              Arquivo de Áudio
            </h2>
            <p className="text-xs text-[#ABA395] mt-1">
              Alterne entre trilhas e escalas procedurais de Web Audio desbloqueadas conforme avança pelos Atos.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="px-3.5 py-2 rounded-md text-xs font-semibold text-[#C9C1B4] hover:text-[#F2ECE0] hover:bg-[#232836] cursor-pointer whitespace-nowrap shrink-0"
          >
            Fechar
          </button>
        </div>

        {/* Playback Mode Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={musicEnabled}
              onClick={onToggleMusic}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                musicEnabled
                  ? 'bg-[#D4A855] border-[#D4A855] text-[#111318]'
                  : 'bg-[#1A1E29] border-[#B8925A]/35 text-[#F2ECE0] hover:bg-[#242A38]'
              }`}
            >
              {musicEnabled ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Trilha Musical: {musicEnabled ? 'Ativada' : 'Desativada'}</span>
            </button>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/25"
            role="group"
            aria-label="Modo de seleção dos temas musicais"
          >
            <button
              type="button"
              aria-pressed={themeMode === 'manual'}
              onClick={() => onChangeThemeMode('manual')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                themeMode === 'manual'
                  ? 'bg-[#D4A855] text-[#111318]'
                  : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
              }`}
            >
              Tema Fixo
            </button>
            <button
              type="button"
              aria-pressed={themeMode === 'auto'}
              onClick={() => onChangeThemeMode('auto')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                themeMode === 'auto'
                  ? 'bg-[#D4A855] text-[#111318]'
                  : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
              }`}
            >
              Acompanhar Ato
            </button>
          </div>
        </div>

        {/* Themes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto pr-1">
          {PROCEDURAL_THEMES.map((theme) => {
            const unlocked = isThemeUnlocked(theme.id, highestUnlockedAct);
            const isSelected = activeThemeId === theme.id;
            const isPreviewing = previewingId === theme.id;

            return (
              <div
                key={theme.id}
                className={`p-4 rounded-lg border transition-colors flex flex-col justify-between gap-3 ${
                  !unlocked
                    ? 'bg-[#12151D] border-[#262B38] opacity-65'
                    : isSelected
                      ? 'bg-[#202533] border-[#D4A855]'
                      : 'bg-[#1A1E29] border-[#B8925A]/25 hover:border-[#B8925A]/55'
                }`}
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#ABA395] tabular-nums">
                    <span className={unlocked ? 'text-[#D4A855] font-semibold' : 'text-[#7E786D]'}>
                      Ato {theme.actRoman} · {theme.meterLabel} · {theme.bpm} BPM
                    </span>
                    <span>{theme.scaleLabel}</span>
                  </div>

                  <div className="flex items-baseline gap-2 flex-wrap">
                    <h3 className="font-semibold text-sm text-[#F2ECE0]">{theme.name}</h3>
                    <span className="text-xs text-[#968E80]">{theme.englishName}</span>
                  </div>

                  <p className="text-xs text-[#C9C1B4] leading-relaxed">{theme.description}</p>
                </div>

                {unlocked ? (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#B8925A]/15">
                    <button
                      type="button"
                      onClick={() => handleTogglePreview(theme.id)}
                      aria-label={
                        isPreviewing
                          ? `Parar prévia de ${theme.name}`
                          : `Ouvir prévia de ${theme.name}`
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isPreviewing
                          ? 'bg-[#45B89A] text-[#111318]'
                          : 'bg-[#111318] border border-[#B8925A]/30 text-[#D7D0C3] hover:text-[#F2ECE0] hover:border-[#D4A855]'
                      }`}
                    >
                      {isPreviewing ? (
                        <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                      )}
                      <span>{isPreviewing ? 'Parar' : 'Ouvir Prévia'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectTheme(theme.id)}
                      aria-pressed={isSelected}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-[#D4A855] text-[#111318]'
                          : 'bg-[#242A3A] hover:bg-[#2F374C] text-[#F2CF83]'
                      }`}
                    >
                      {isSelected ? 'Tema Ativo' : 'Selecionar'}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 pt-2 border-t border-[#262B38] text-xs text-[#8E877B]">
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Desbloqueia ao alcançar o Ato {theme.actRoman}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#B8925A]/20 text-xs text-[#968E80]">
          <span>
            {themeMode === 'auto'
              ? 'Modo Automático: o tema muda sozinho conforme o Ato da partida.'
              : 'Cada tema transforma tanto a trilha de fundo quanto a escala das teclas digitadas.'}
          </span>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-lg bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
