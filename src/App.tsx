import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  FrozenRunSummary,
  GameEngineState,
  GameMode,
  computeAccuracy,
  computeWpm,
  createInitialState,
  getAct,
  getSuggestedTarget,
  handleKeyInput,
  startActRun,
  stepSimulation,
  triggerCarriageReturn,
} from './game/engine';
import { LayoutId, LAYOUT_ORDER } from './game/layouts';
import { ACTS } from './game/curriculum';
import { CarillonRenderer } from './game/renderer';
import {
  DEFAULT_USER_SETTINGS,
  UserSettings,
  normalizeUserSettings,
} from './game/settings';
import { SoundEngine } from './audio/soundEngine';
import { ThemeId, ThemeSelectionMode, resolveActiveThemeId } from './audio/themes';
import { auth } from './firebase/config';
import {
  publishLeaderboardScore,
  PublishResult,
  signInWithGoogle,
  signOutPlayer,
} from './firebase/leaderboardService';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud, HudSnapshot } from './components/GameHud';
import { DiegeticKeyboard, GuideMode } from './components/DiegeticKeyboard';
import { StatusModal } from './components/StatusModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { AudioArchiveModal } from './components/AudioArchiveModal';
import { SettingsModal } from './components/SettingsModal';

const STORAGE_KEY = 'carillon_save_v1';
const SETTINGS_STORAGE_KEY = 'carillon_settings_v1';

function loadUserSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      return normalizeUserSettings(JSON.parse(raw) as Partial<UserSettings>);
    }
  } catch {
    // Ignore storage access failures
  }
  return { ...DEFAULT_USER_SETTINGS };
}

function persistUserSettings(settings: UserSettings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

interface SavedProgress {
  layoutId: LayoutId;
  highestUnlockedAct: number;
  bestScore: number;
  guideMode: GuideMode;
}

function loadSavedProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      const layoutId =
        parsed.layoutId && LAYOUT_ORDER.includes(parsed.layoutId)
          ? parsed.layoutId
          : 'us-ansi';
      const highestUnlockedAct =
        typeof parsed.highestUnlockedAct === 'number'
          ? Math.max(0, Math.min(ACTS.length - 1, Math.floor(parsed.highestUnlockedAct)))
          : 0;
      const bestScore =
        typeof parsed.bestScore === 'number' && parsed.bestScore >= 0
          ? Math.floor(parsed.bestScore)
          : 0;
      const guideMode: GuideMode =
        parsed.guideMode === 'always' ||
        parsed.guideMode === 'hidden' ||
        parsed.guideMode === 'adaptive'
          ? parsed.guideMode
          : 'adaptive';
      return { layoutId, highestUnlockedAct, bestScore, guideMode };
    }
  } catch {
    // Ignore storage access failures in restricted frames
  }
  return {
    layoutId: 'us-ansi',
    highestUnlockedAct: 0,
    bestScore: 0,
    guideMode: 'adaptive',
  };
}

function persistProgress(data: SavedProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function buildHudSnapshot(state: GameEngineState): HudSnapshot {
  const act = getAct(state.actIndex);
  return {
    hp: state.hp,
    maxHp: state.maxHp,
    crackedFlash: state.crackedFlashTimer > 0,
    actRoman: act.roman,
    actTitle: act.title,
    waveNumber: Math.min(state.waveIndex + 1, act.wavesCount),
    wavesTotal: act.wavesCount,
    score: Math.round(state.score),
    wpm: computeWpm(state),
    accuracy: computeAccuracy(state),
    combo: state.combo,
    multiplier: state.multiplier,
    carriageCharge: Math.round(state.carriageCharge),
    boss:
      state.boss && state.boss.state !== 'defeated'
        ? {
            name: state.boss.name,
            phaseIndex: state.boss.phaseIndex,
            phasesTotal: state.boss.phasesTotal,
            phaseProgress:
              state.boss.typedCount / Math.max(1, state.boss.sequence.length),
            telegraphing: state.boss.state === 'telegraphing',
          }
        : null,
  };
}

function hudEquals(a: HudSnapshot, b: HudSnapshot): boolean {
  if (
    a.hp !== b.hp ||
    a.maxHp !== b.maxHp ||
    a.crackedFlash !== b.crackedFlash ||
    a.actRoman !== b.actRoman ||
    a.waveNumber !== b.waveNumber ||
    a.score !== b.score ||
    a.wpm !== b.wpm ||
    a.accuracy !== b.accuracy ||
    a.combo !== b.combo ||
    a.multiplier !== b.multiplier ||
    a.carriageCharge !== b.carriageCharge
  ) {
    return false;
  }
  if ((a.boss === null) !== (b.boss === null)) return false;
  if (a.boss && b.boss) {
    return (
      a.boss.phaseIndex === b.boss.phaseIndex &&
      a.boss.telegraphing === b.boss.telegraphing &&
      Math.round(a.boss.phaseProgress * 100) === Math.round(b.boss.phaseProgress * 100)
    );
  }
  return true;
}

export default function App() {
  const initialSave = useRef<SavedProgress>(loadSavedProgress());

  const [layoutId, setLayoutId] = useState<LayoutId>(initialSave.current.layoutId);
  const [highestUnlockedAct, setHighestUnlockedAct] = useState<number>(
    initialSave.current.highestUnlockedAct
  );
  const [selectedAct, setSelectedAct] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(initialSave.current.bestScore);
  const [guideMode, setGuideMode] = useState<GuideMode>(initialSave.current.guideMode);
  const [muted, setMuted] = useState<boolean>(false);

  const [mode, setMode] = useState<GameMode>('title');
  const [hud, setHud] = useState<HudSnapshot>(() =>
    buildHudSnapshot(createInitialState(initialSave.current.layoutId, 0, initialSave.current.bestScore))
  );
  const [nextChar, setNextChar] = useState<string | null>(null);
  const [isAdaptiveDimmed, setIsAdaptiveDimmed] = useState<boolean>(false);
  const [summary, setSummary] = useState<FrozenRunSummary | null>(null);
  const [pressedCodes, setPressedCodes] = useState<
    Record<string, 'hit' | 'miss' | 'neutral'>
  >({});

  // User Audio & Visual Settings + Archive/Gear Modals
  const [settings, setSettings] = useState<UserSettings>(() => loadUserSettings());
  const [audioArchiveOpen, setAudioArchiveOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const pausedByModalRef = useRef<boolean>(false);

  // Firebase Auth & Global Leaderboard UI state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [leaderboardActFilter, setLeaderboardActFilter] = useState<number | 'all'>('all');
  const [savedNickname, setSavedNickname] = useState<string>(() => {
    try {
      return localStorage.getItem('carillon_nickname_v1') || '';
    } catch {
      return '';
    }
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameEngineState>(
    createInitialState(initialSave.current.layoutId, 0, initialSave.current.bestScore, 'title')
  );
  const rendererRef = useRef<CarillonRenderer | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const settingsRef = useRef<UserSettings>(settings);
  const guideModeRef = useRef<GuideMode>(guideMode);
  const highestUnlockedRef = useRef<number>(highestUnlockedAct);
  const bestScoreRef = useRef<number>(bestScore);
  const layoutIdRef = useRef<LayoutId>(layoutId);
  const keyFlashTimersRef = useRef<Record<string, number>>({});
  const lastHudRef = useRef<HudSnapshot>(hud);
  const lastNextCharRef = useRef<string | null>(null);
  const lastDimmedRef = useRef<boolean>(false);
  const anyOverlayOpenRef = useRef<boolean>(false);

  const activeActForTheme = mode === 'title' ? selectedAct : stateRef.current.actIndex;
  const activeThemeId: ThemeId = resolveActiveThemeId(
    settings.themeMode,
    settings.selectedThemeId,
    activeActForTheme,
    highestUnlockedAct
  );
  const activeThemeIdRef = useRef<ThemeId>(activeThemeId);

  useEffect(() => {
    anyOverlayOpenRef.current = leaderboardOpen || audioArchiveOpen || settingsOpen;
  }, [leaderboardOpen, audioArchiveOpen, settingsOpen]);

  useEffect(() => {
    settingsRef.current = settings;
    activeThemeIdRef.current = activeThemeId;
    persistUserSettings(settings);

    const sound = soundRef.current;
    if (sound) {
      sound.setTheme(activeThemeId);
      sound.setMusicEnabled(settings.musicEnabled);
      sound.setMusicVolume(settings.musicVolume);
      sound.setSfxVolume(settings.sfxVolume);
      sound.setClickProfile(settings.clickProfile);
      sound.setMetronome(settings.metronomeEnabled, settings.metronomeBpm);
    }

    rendererRef.current?.setVisualSettings({
      canvasPalette: settings.canvasPalette,
      shakeIntensity: settings.shakeIntensity,
      particleDensity: settings.particleDensity,
    });
  }, [settings, activeThemeId]);

  useEffect(() => {
    soundRef.current?.setGameplayContext({
      mode,
      combo: hud.combo,
      bossActive: Boolean(hud.boss),
    });
  }, [mode, hud.combo, hud.boss]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    guideModeRef.current = guideMode;
    persistProgress({
      layoutId: layoutIdRef.current,
      highestUnlockedAct: highestUnlockedRef.current,
      bestScore: bestScoreRef.current,
      guideMode,
    });
  }, [guideMode]);

  useEffect(() => {
    document.body.dataset.state = mode;
  }, [mode]);

  const syncUiFromEngine = useCallback(() => {
    const st = stateRef.current;
    const nextHud = buildHudSnapshot(st);
    if (!hudEquals(lastHudRef.current, nextHud)) {
      lastHudRef.current = nextHud;
      setHud(nextHud);
    }
    const suggested = getSuggestedTarget(st);
    const nc = suggested?.nextChar ?? null;
    if (nc !== lastNextCharRef.current) {
      lastNextCharRef.current = nc;
      setNextChar(nc);
    }
    const dimmed = st.combo >= 14 && st.hesitationTimer < 1.35;
    if (dimmed !== lastDimmedRef.current) {
      lastDimmedRef.current = dimmed;
      setIsAdaptiveDimmed(dimmed);
    }
    if (st.mode !== mode) {
      setMode(st.mode);
    }
    if (st.mode === 'gameover' && st.frozenSummary) {
      setSummary(st.frozenSummary);
      const newBest = Math.max(bestScoreRef.current, st.frozenSummary.score);
      let newUnlocked = highestUnlockedRef.current;
      if (
        st.frozenSummary.outcome === 'victory' &&
        st.frozenSummary.actIndex + 1 > newUnlocked
      ) {
        newUnlocked = Math.min(ACTS.length - 1, st.frozenSummary.actIndex + 1);
      }
      if (newBest !== bestScoreRef.current || newUnlocked !== highestUnlockedRef.current) {
        bestScoreRef.current = newBest;
        highestUnlockedRef.current = newUnlocked;
        setBestScore(newBest);
        setHighestUnlockedAct(newUnlocked);
        persistProgress({
          layoutId: layoutIdRef.current,
          highestUnlockedAct: newUnlocked,
          bestScore: newBest,
          guideMode: guideModeRef.current,
        });
      }
    }
  }, [mode]);

  const handleSelectLayout = useCallback((nextLayout: LayoutId) => {
    layoutIdRef.current = nextLayout;
    setLayoutId(nextLayout);
    stateRef.current.layoutId = nextLayout;
    persistProgress({
      layoutId: nextLayout,
      highestUnlockedAct: highestUnlockedRef.current,
      bestScore: bestScoreRef.current,
      guideMode: guideModeRef.current,
    });
  }, []);

  const handleStart = useCallback((actIdx?: number) => {
    const targetAct = actIdx !== undefined ? actIdx : stateRef.current.actIndex;
    soundRef.current?.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const fresh = startActRun(
      stateRef.current,
      targetAct,
      layoutIdRef.current,
      bestScoreRef.current
    );
    stateRef.current = fresh;
    setSelectedAct(targetAct);
    setSummary(null);
    setPressedCodes({});
    document.body.dataset.state = 'playing';
    setMode('playing');
    const nextHud = buildHudSnapshot(fresh);
    lastHudRef.current = nextHud;
    setHud(nextHud);
    lastNextCharRef.current = null;
    setNextChar(null);
    lastDimmedRef.current = false;
    setIsAdaptiveDimmed(false);
  }, []);

  const handlePause = useCallback(() => {
    const st = stateRef.current;
    if (st.mode !== 'playing') return;
    st.mode = 'paused';
    document.body.dataset.state = 'paused';
    setMode('paused');
    setPressedCodes({});
  }, []);

  const handleResume = useCallback(() => {
    const st = stateRef.current;
    if (st.mode !== 'paused') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    st.mode = 'playing';
    document.body.dataset.state = 'playing';
    setMode('playing');
  }, []);

  const handleReturnToTitle = useCallback(() => {
    const fresh = createInitialState(
      layoutIdRef.current,
      selectedAct,
      bestScoreRef.current,
      'title'
    );
    stateRef.current = fresh;
    setSummary(null);
    setPressedCodes({});
    document.body.dataset.state = 'title';
    setMode('title');
    const nextHud = buildHudSnapshot(fresh);
    lastHudRef.current = nextHud;
    setHud(nextHud);
    lastNextCharRef.current = null;
    setNextChar(null);
    lastDimmedRef.current = false;
    setIsAdaptiveDimmed(false);
  }, [selectedAct]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleCycleGuide = useCallback(() => {
    setGuideMode((prev) =>
      prev === 'adaptive' ? 'always' : prev === 'always' ? 'hidden' : 'adaptive'
    );
  }, []);

  const handleCarriageReturn = useCallback(() => {
    const st = stateRef.current;
    if (triggerCarriageReturn(st)) {
      if (st.events.length > 0) {
        soundRef.current?.processEvents(st.events);
        rendererRef.current?.emitFromEvents(st.events);
        st.events.length = 0;
      }
      const nextHud = buildHudSnapshot(st);
      lastHudRef.current = nextHud;
      setHud(nextHud);
    }
  }, []);

  const flashKeyCode = useCallback((code: string, status: 'hit' | 'miss' | 'neutral') => {
    setPressedCodes((prev) => ({ ...prev, [code]: status }));
    if (keyFlashTimersRef.current[code]) {
      window.clearTimeout(keyFlashTimersRef.current[code]);
    }
    keyFlashTimersRef.current[code] = window.setTimeout(() => {
      setPressedCodes((prev) => {
        if (!(code in prev)) return prev;
        const copy = { ...prev };
        delete copy[code];
        return copy;
      });
    }, 150);
  }, []);

  // Support ?autostart=1 for instant entry into gameplay
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      handleStart(0);
    }
  }, [handleStart]);

  // Mount Canvas2D renderer and decoupled 60fps simulation loop ONCE
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderer = new CarillonRenderer();
    renderer.setVisualSettings({
      canvasPalette: settingsRef.current.canvasPalette,
      shakeIntensity: settingsRef.current.shakeIntensity,
      particleDensity: settingsRef.current.particleDensity,
    });
    rendererRef.current = renderer;

    const sound = new SoundEngine();
    sound.setTheme(activeThemeIdRef.current);
    sound.setMusicEnabled(settingsRef.current.musicEnabled);
    sound.setMusicVolume(settingsRef.current.musicVolume);
    sound.setSfxVolume(settingsRef.current.sfxVolume);
    sound.setClickProfile(settingsRef.current.clickProfile);
    sound.setMetronome(settingsRef.current.metronomeEnabled, settingsRef.current.metronomeBpm);
    soundRef.current = sound;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(document.documentElement);

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;
    let lastStateMode: GameMode = stateRef.current.mode;

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const st = stateRef.current;
      stepSimulation(st, dt);

      // Process newly emitted events for procedural audio + particle bursts
      if (st.events.length > 0) {
        soundRef.current?.processEvents(st.events);
        rendererRef.current?.emitFromEvents(st.events);
        st.events.length = 0;
      }

      // Render 60fps canvas
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const reservedKeyboardPx =
        st.mode === 'title'
          ? 0
          : guideModeRef.current === 'hidden'
            ? 44
            : 212;
      rendererRef.current?.render(ctx, width, height, st, dt, reservedKeyboardPx);
      ctx.restore();

      // Only reconcile React HUD when discrete values actually change
      hudAccum += dt;
      if (hudAccum >= 0.14 || st.mode !== lastStateMode) {
        hudAccum = 0;
        lastStateMode = st.mode;

        const nextHud = buildHudSnapshot(st);
        if (!hudEquals(lastHudRef.current, nextHud)) {
          lastHudRef.current = nextHud;
          setHud(nextHud);
        }

        const suggested = getSuggestedTarget(st);
        const nc = suggested?.nextChar ?? null;
        if (nc !== lastNextCharRef.current) {
          lastNextCharRef.current = nc;
          setNextChar(nc);
        }

        const dimmed = st.combo >= 14 && st.hesitationTimer < 1.35;
        if (dimmed !== lastDimmedRef.current) {
          lastDimmedRef.current = dimmed;
          setIsAdaptiveDimmed(dimmed);
        }

        if (st.mode === 'gameover' && st.frozenSummary) {
          setMode('gameover');
          setSummary(st.frozenSummary);
          const newBest = Math.max(bestScoreRef.current, st.frozenSummary.score);
          let newUnlocked = highestUnlockedRef.current;
          if (
            st.frozenSummary.outcome === 'victory' &&
            st.frozenSummary.actIndex + 1 > newUnlocked
          ) {
            newUnlocked = Math.min(ACTS.length - 1, st.frozenSummary.actIndex + 1);
          }
          if (newBest !== bestScoreRef.current || newUnlocked !== highestUnlockedRef.current) {
            bestScoreRef.current = newBest;
            highestUnlockedRef.current = newUnlocked;
            setBestScore(newBest);
            setHighestUnlockedAct(newUnlocked);
            persistProgress({
              layoutId: layoutIdRef.current,
              highestUnlockedAct: newUnlocked,
              bestScore: newBest,
              guideMode: guideModeRef.current,
            });
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      soundRef.current?.dispose();
    };
  }, []);

  // Unified global keyboard hub
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const st = stateRef.current;

      if (e.key === 'F1') {
        e.preventDefault();
        handleCycleGuide();
        return;
      }

      if (e.altKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (st.mode === 'title') {
        if (anyOverlayOpenRef.current) return;
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          const active = document.activeElement;
          const insideDialog = active?.closest('[role="dialog"]');
          if (!insideDialog) {
            e.preventDefault();
            handleStart(selectedAct);
          }
        }
        return;
      }

      if (st.mode === 'paused') {
        if (anyOverlayOpenRef.current) return;
        if (e.key === 'Escape' && !e.repeat) {
          e.preventDefault();
          handleResume();
        }
        return;
      }

      if (st.mode === 'gameover') {
        return;
      }

      // Playing mode input hygiene
      if (e.key === 'Escape' && !e.repeat) {
        e.preventDefault();
        handlePause();
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        st.lockedTargetId = null;
        const suggested = getSuggestedTarget(st);
        const nc = suggested?.nextChar ?? null;
        lastNextCharRef.current = nc;
        setNextChar(nc);
        return;
      }

      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        if (triggerCarriageReturn(st)) {
          flashKeyCode('Enter', 'hit');
          if (st.events.length > 0) {
            soundRef.current?.processEvents(st.events);
            rendererRef.current?.emitFromEvents(st.events);
            st.events.length = 0;
          }
          syncUiFromEngine();
        } else {
          flashKeyCode('Enter', 'neutral');
        }
        return;
      }

      if (e.key === 'Shift') {
        setPressedCodes((prev) => ({ ...prev, [e.code]: 'neutral' }));
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.length === 1) {
        if (e.key === ' ') e.preventDefault();
        soundRef.current?.unlock();
        const res = handleKeyInput(st, e.key);
        flashKeyCode(e.code, res.hit ? 'hit' : 'miss');
        if (st.events.length > 0) {
          soundRef.current?.processEvents(st.events);
          rendererRef.current?.emitFromEvents(st.events);
          st.events.length = 0;
        }
        syncUiFromEngine();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setPressedCodes((prev) => {
          if (!(e.code in prev)) return prev;
          const copy = { ...prev };
          delete copy[e.code];
          return copy;
        });
      }
    };

    const clearStuckKeys = () => {
      setPressedCodes({});
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearStuckKeys);
    document.addEventListener('visibilitychange', clearStuckKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearStuckKeys);
      document.removeEventListener('visibilitychange', clearStuckKeys);
    };
  }, [
    selectedAct,
    handleStart,
    handlePause,
    handleResume,
    handleCycleGuide,
    handleToggleMute,
    flashKeyCode,
    syncUiFromEngine,
  ]);

  const handleNextAct = useCallback(() => {
    const nextIdx = Math.min(ACTS.length - 1, stateRef.current.actIndex + 1);
    handleStart(nextIdx);
  }, [handleStart]);

  const handleOpenLeaderboard = useCallback((actFilter: number | 'all' = 'all') => {
    setLeaderboardActFilter(actFilter);
    setLeaderboardOpen(true);
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    soundRef.current?.unlock();
    setSettings((prev) => {
      const next = normalizeUserSettings({ ...prev, ...patch });
      if (patch.selectedThemeId && patch.selectedThemeId !== prev.selectedThemeId) {
        soundRef.current?.playThemeSampleChord(patch.selectedThemeId);
      }
      if (patch.clickProfile && patch.clickProfile !== prev.clickProfile) {
        soundRef.current?.setClickProfile(patch.clickProfile);
        soundRef.current?.playThemeSampleChord(activeThemeIdRef.current);
      }
      return next;
    });
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_USER_SETTINGS });
  }, []);

  const handleOpenSettings = useCallback(() => {
    if (stateRef.current.mode === 'playing') {
      pausedByModalRef.current = true;
      handlePause();
    } else {
      pausedByModalRef.current = false;
    }
    setSettingsOpen(true);
  }, [handlePause]);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    if (pausedByModalRef.current && stateRef.current.mode === 'paused') {
      pausedByModalRef.current = false;
      handleResume();
    }
  }, [handleResume]);

  const handleSelectArchiveTheme = useCallback((themeId: ThemeId) => {
    soundRef.current?.unlock();
    soundRef.current?.playThemeSampleChord(themeId);
    setSettings((prev) => ({
      ...prev,
      themeMode: 'manual',
      selectedThemeId: themeId,
    }));
  }, []);

  const handleChangeThemeMode = useCallback((nextMode: ThemeSelectionMode) => {
    setSettings((prev) => ({ ...prev, themeMode: nextMode }));
  }, []);

  const handleToggleMusic = useCallback(() => {
    soundRef.current?.unlock();
    setSettings((prev) => ({ ...prev, musicEnabled: !prev.musicEnabled }));
  }, []);

  const handleStartPreview = useCallback((themeId: ThemeId) => {
    soundRef.current?.startPreview(themeId);
  }, []);

  const handleStopPreview = useCallback(() => {
    soundRef.current?.stopPreview();
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutPlayer();
  }, []);

  const handlePublishScore = useCallback(
    async (playerName: string): Promise<PublishResult> => {
      if (!summary) {
        throw new Error('Resumo da partida indisponível.');
      }
      let activeUser = auth.currentUser ?? user;
      if (!activeUser) {
        setAuthLoading(true);
        try {
          activeUser = await signInWithGoogle();
        } finally {
          setAuthLoading(false);
        }
      }
      const chosenName = playerName || activeUser.displayName || 'Sineiro';
      if (chosenName) {
        setSavedNickname(chosenName);
        try {
          localStorage.setItem('carillon_nickname_v1', chosenName);
        } catch {
          // ignore
        }
      }
      return await publishLeaderboardScore(
        activeUser,
        chosenName,
        summary,
        layoutIdRef.current
      );
    },
    [summary, user]
  );

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#111318]">
      {/* Isolated Full-Viewport 60fps Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full"
      />

      {/* Title Screen Overlay */}
      {mode === 'title' && (
        <TitleOverlay
          layoutId={layoutId}
          selectedAct={selectedAct}
          highestUnlockedAct={highestUnlockedAct}
          bestScore={bestScore}
          activeThemeId={activeThemeId}
          musicEnabled={settings.musicEnabled}
          onSelectLayout={handleSelectLayout}
          onSelectAct={setSelectedAct}
          onStart={handleStart}
          onOpenLeaderboard={() => handleOpenLeaderboard('all')}
          onOpenAudioArchive={() => setAudioArchiveOpen(true)}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {/* Active Gameplay HUD & Diegetic Mechanical Keyboard Console */}
      {mode !== 'title' && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            guideMode={guideMode}
            onToggleMute={handleToggleMute}
            onCycleGuide={handleCycleGuide}
            onOpenSettings={handleOpenSettings}
            onPause={handlePause}
            onCarriageReturn={handleCarriageReturn}
          />
          <DiegeticKeyboard
            layoutId={layoutId}
            nextChar={nextChar}
            pressedCodes={pressedCodes}
            guideMode={guideMode}
            isAdaptiveDimmed={isAdaptiveDimmed}
            carriageReady={hud.carriageCharge >= 100}
            onCycleGuide={handleCycleGuide}
          />
        </>
      )}

      {/* Pause, Victory, or Defeat Modal */}
      {(mode === 'paused' || mode === 'gameover') && !settingsOpen && !audioArchiveOpen && (
        <StatusModal
          mode={mode}
          layoutId={layoutId}
          summary={summary}
          currentActIndex={stateRef.current.actIndex}
          user={user}
          authLoading={authLoading}
          savedNickname={savedNickname}
          onResume={handleResume}
          onRestart={() => handleStart(stateRef.current.actIndex)}
          onNextAct={handleNextAct}
          onSelectLayout={handleSelectLayout}
          onReturnToTitle={handleReturnToTitle}
          onPublishScore={handlePublishScore}
          onOpenLeaderboard={handleOpenLeaderboard}
        />
      )}

      {/* Audio Archive Modal */}
      <AudioArchiveModal
        open={audioArchiveOpen}
        highestUnlockedAct={highestUnlockedAct}
        activeThemeId={activeThemeId}
        themeMode={settings.themeMode}
        musicEnabled={settings.musicEnabled}
        onClose={() => {
          setAudioArchiveOpen(false);
          if (pausedByModalRef.current && stateRef.current.mode === 'paused') {
            pausedByModalRef.current = false;
            handleResume();
          }
        }}
        onSelectTheme={handleSelectArchiveTheme}
        onChangeThemeMode={handleChangeThemeMode}
        onToggleMusic={handleToggleMusic}
        onStartPreview={handleStartPreview}
        onStopPreview={handleStopPreview}
      />

      {/* Settings (Gear) Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        muted={muted}
        layoutId={layoutId}
        guideMode={guideMode}
        highestUnlockedAct={highestUnlockedAct}
        activeThemeId={activeThemeId}
        onClose={handleCloseSettings}
        onUpdateSettings={handleUpdateSettings}
        onResetSettings={handleResetSettings}
        onToggleMute={handleToggleMute}
        onSelectLayout={handleSelectLayout}
        onSelectGuideMode={setGuideMode}
        onOpenAudioArchive={() => {
          setSettingsOpen(false);
          setAudioArchiveOpen(true);
        }}
      />

      {/* Global Firebase Leaderboard Modal */}
      <LeaderboardModal
        open={leaderboardOpen}
        user={user}
        authLoading={authLoading}
        initialActFilter={leaderboardActFilter}
        onClose={() => setLeaderboardOpen(false)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    </main>
  );
}
