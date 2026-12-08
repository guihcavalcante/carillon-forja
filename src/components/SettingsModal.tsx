import React, { useEffect } from 'react';
import { Keyboard, Music, RotateCcw, Sliders, Volume2, VolumeX } from 'lucide-react';
import {
  CANVAS_PALETTES,
  CanvasPaletteId,
  ClickProfile,
  METRONOME_BPMS,
  ParticleDensity,
  ShakeIntensity,
  UserSettings,
} from '../game/settings';
import { KEYBOARD_LAYOUTS, LAYOUT_ORDER, LayoutId } from '../game/layouts';
import { GuideMode } from './DiegeticKeyboard';
import { PROCEDURAL_THEMES, ThemeId, isThemeUnlocked } from '../audio/themes';

interface SettingsModalProps {
  open: boolean;
  settings: UserSettings;
  muted: boolean;
  layoutId: LayoutId;
  guideMode: GuideMode;
  highestUnlockedAct: number;
  activeThemeId: ThemeId;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onResetSettings: () => void;
  onToggleMute: () => void;
  onSelectLayout: (layout: LayoutId) => void;
  onSelectGuideMode: (mode: GuideMode) => void;
  onOpenAudioArchive: () => void;
  onOpenCheatSheet: () => void;
}

const CLICK_PROFILES: { id: ClickProfile; label: string }[] = [
  { id: 'classic', label: 'Sino Clássico' },
  { id: 'typewriter', label: 'Máquina Vintage' },
  { id: 'velvet', label: 'Veludo Suave' },
];

const SHAKE_OPTIONS: { id: ShakeIntensity; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'subtle', label: 'Suave' },
  { id: 'off', label: 'Desligado' },
];

const PARTICLE_OPTIONS: { id: ParticleDensity; label: string }[] = [
  { id: 'high', label: 'Alta' },
  { id: 'reduced', label: 'Reduzida' },
];

const GUIDE_OPTIONS: { id: GuideMode; label: string }[] = [
  { id: 'adaptive', label: 'Adaptativo' },
  { id: 'always', label: 'Sempre' },
  { id: 'hidden', label: 'Oculto' },
];

const PALETTE_ORDER: CanvasPaletteId[] = [
  'obsidian-brass',
  'astral-cobalt',
  'twilight-amber',
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  muted,
  layoutId,
  guideMode,
  highestUnlockedAct,
  activeThemeId,
  onClose,
  onUpdateSettings,
  onResetSettings,
  onToggleMute,
  onSelectLayout,
  onSelectGuideMode,
  onOpenAudioArchive,
  onOpenCheatSheet,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const unlockedThemes = PROCEDURAL_THEMES.filter((t) =>
    isThemeUnlocked(t.id, highestUnlockedAct)
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B0D12]/84 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] rounded-xl bg-[#161922] border border-[#B8925A]/40 p-6 flex flex-col gap-5 shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#B8925A]/20 pb-3.5">
          <div>
            <div className="text-xs font-mono text-[#D4A855] flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Oficina da Engrenagem</span>
            </div>
            <h2
              id="settings-modal-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#F2ECE0] mt-0.5"
            >
              Configurações
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-md text-xs font-semibold text-[#C9C1B4] hover:text-[#F2ECE0] hover:bg-[#232836] cursor-pointer whitespace-nowrap shrink-0"
          >
            Fechar
          </button>
        </div>

        {/* Scrollable Settings Sections */}
        <div className="flex flex-col gap-6 overflow-y-auto pr-1">
          {/* 1. Audio & Procedural Music */}
          <section className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F2ECE0]">
                Trilha Procedural e Áudio
              </h3>
              <button
                type="button"
                onClick={onOpenAudioArchive}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4A855] hover:text-[#F2CF83] cursor-pointer whitespace-nowrap"
              >
                <Music className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Abrir Arquivo de Áudio</span>
              </button>
            </div>

            {/* Primary Music & Master Mute Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={settings.musicEnabled}
                onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
                className={`flex items-center justify-between px-4 py-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  settings.musicEnabled
                    ? 'bg-[#222836] border-[#D4A855] text-[#F2ECE0]'
                    : 'bg-[#111318] border-[#B8925A]/25 text-[#C9C1B4] hover:border-[#B8925A]/50'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-[#F2ECE0]">
                    Música Procedural
                  </div>
                  <div className="text-[11px] text-[#968E80] mt-0.5">
                    Trilha dinâmica que reage ao combo
                  </div>
                </div>
                <span
                  className={`font-mono text-xs font-bold ${
                    settings.musicEnabled ? 'text-[#45B89A]' : 'text-[#8E877B]'
                  }`}
                >
                  {settings.musicEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={!muted}
                onClick={onToggleMute}
                className={`flex items-center justify-between px-4 py-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  !muted
                    ? 'bg-[#222836] border-[#B8925A]/45 text-[#F2ECE0]'
                    : 'bg-[#111318] border-[#E05344]/40 text-[#C9C1B4]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-[#E05344] shrink-0" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#D4A855] shrink-0" aria-hidden="true" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-[#F2ECE0]">
                      Áudio Geral
                    </div>
                    <div className="text-[11px] text-[#968E80] mt-0.5">
                      Atalho rápido: Alt+M
                    </div>
                  </div>
                </div>
                <span
                  className={`font-mono text-xs font-bold ${
                    !muted ? 'text-[#45B89A]' : 'text-[#E05344]'
                  }`}
                >
                  {muted ? 'MUDO' : 'ATIVO'}
                </span>
              </button>
            </div>

            {/* Volume Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between text-[#C9C1B4]">
                  <span>Volume da Música</span>
                  <span className="font-mono text-[#F2CF83] tabular-nums">
                    {Math.round(settings.musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(settings.musicVolume * 100)}
                  onChange={(e) =>
                    onUpdateSettings({ musicVolume: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[#D4A855] cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between text-[#C9C1B4]">
                  <span>Volume dos Sinos e Efeitos</span>
                  <span className="font-mono text-[#F2CF83] tabular-nums">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(settings.sfxVolume * 100)}
                  onChange={(e) =>
                    onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-[#D4A855] cursor-pointer"
                />
              </label>
            </div>

            {/* Quick Theme Switcher */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#C9C1B4]">Tema Musical Ativo</span>
                <span className="text-[#968E80]">
                  {settings.themeMode === 'auto' ? 'Automático por Ato' : 'Tema Fixo'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {unlockedThemes.map((t) => {
                  const active = activeThemeId === t.id && settings.themeMode === 'manual';
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateSettings({
                          themeMode: 'manual',
                          selectedThemeId: t.id,
                        })
                      }
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#D4A855] text-[#111318]'
                          : 'bg-[#111318] border border-[#B8925A]/25 text-[#C9C1B4] hover:text-[#F2ECE0]'
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={settings.themeMode === 'auto'}
                  onClick={() => onUpdateSettings({ themeMode: 'auto' })}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.themeMode === 'auto'
                      ? 'bg-[#D4A855] text-[#111318]'
                      : 'bg-[#111318] border border-[#B8925A]/25 text-[#C9C1B4] hover:text-[#F2ECE0]'
                  }`}
                >
                  Acompanhar Ato
                </button>
              </div>
            </div>

            {/* Click Profile + Rhythmic Metronome */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="flex flex-col gap-2">
                <span className="text-xs text-[#C9C1B4]">Perfil Acústico das Teclas</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                  {CLICK_PROFILES.map((prof) => {
                    const active = settings.clickProfile === prof.id;
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ clickProfile: prof.id })}
                        className={`py-1.5 px-1.5 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#D4A855] text-[#111318]'
                            : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
                        }`}
                      >
                        {prof.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#C9C1B4]">Metrônomo Rítmico</span>
                  <button
                    type="button"
                    aria-pressed={settings.metronomeEnabled}
                    onClick={() =>
                      onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled })
                    }
                    className={`font-mono text-xs font-bold cursor-pointer ${
                      settings.metronomeEnabled ? 'text-[#45B89A]' : 'text-[#968E80] hover:text-[#F2ECE0]'
                    }`}
                  >
                    {settings.metronomeEnabled ? 'Ligado' : 'Desligado'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                  {METRONOME_BPMS.map((bpm) => {
                    const active = settings.metronomeBpm === bpm;
                    return (
                      <button
                        key={bpm}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateSettings({ metronomeBpm: bpm, metronomeEnabled: true })
                        }
                        className={`py-1.5 rounded font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          active && settings.metronomeEnabled
                            ? 'bg-[#45B89A] text-[#111318]'
                            : active
                              ? 'bg-[#262C3B] text-[#F2ECE0]'
                              : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
                        }`}
                      >
                        {bpm}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 2. Visual & Game Feel */}
          <section className="flex flex-col gap-3.5 border-t border-[#B8925A]/20 pt-4">
            <h3 className="text-sm font-semibold text-[#F2ECE0]">
              Visual e Atmosfera da Forja
            </h3>

            {/* Canvas Palettes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PALETTE_ORDER.map((pid) => {
                const pal = CANVAS_PALETTES[pid];
                const active = settings.canvasPalette === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateSettings({ canvasPalette: pid })}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                      active
                        ? 'bg-[#222836] border-[#D4A855]'
                        : 'bg-[#111318] border-[#B8925A]/20 hover:border-[#B8925A]/50'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-md shrink-0 border border-[#F2ECE0]/20"
                      style={{
                        background: `linear-gradient(135deg, ${pal.swatch[0]} 50%, ${pal.swatch[1]} 50%)`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F2ECE0] truncate">
                        {pal.name}
                      </div>
                      <div className="text-[11px] text-[#968E80] truncate">{pal.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-xs text-[#C9C1B4]">Tremor de Tela (Impactos)</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                  {SHAKE_OPTIONS.map((opt) => {
                    const active = settings.shakeIntensity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ shakeIntensity: opt.id })}
                        className={`py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#D4A855] text-[#111318]'
                            : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs text-[#C9C1B4]">Densidade de Partículas</span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                  {PARTICLE_OPTIONS.map((opt) => {
                    const active = settings.particleDensity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ particleDensity: opt.id })}
                        className={`py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#D4A855] text-[#111318]'
                            : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 3. Keyboard & Ergonomics */}
          <section className="flex flex-col gap-3.5 border-t border-[#B8925A]/20 pt-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#F2ECE0]">Teclado e Guia de Dedos</h3>
              <button
                type="button"
                onClick={onOpenCheatSheet}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4A855] hover:text-[#F2CF83] cursor-pointer whitespace-nowrap"
              >
                <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Abrir Mapa de Teclas</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-xs text-[#C9C1B4]">Layout Físico</span>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                  {LAYOUT_ORDER.map((id) => {
                    const lay = KEYBOARD_LAYOUTS[id];
                    const active = id === layoutId;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectLayout(id)}
                        className={`py-1.5 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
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

              <div className="flex flex-col gap-2">
                <span className="text-xs text-[#C9C1B4]">Guia Visual de Dedos (F1)</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#111318] border border-[#B8925A]/20">
                  {GUIDE_OPTIONS.map((opt) => {
                    const active = guideMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectGuideMode(opt.id)}
                        className={`py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#D4A855] text-[#111318]'
                            : 'text-[#C9C1B4] hover:text-[#F2ECE0]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#B8925A]/20">
          <button
            type="button"
            onClick={onResetSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold text-[#ABA395] hover:text-[#F2ECE0] hover:bg-[#232836] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restaurar Padrões</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
