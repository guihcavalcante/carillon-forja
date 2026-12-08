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
  startDailyRun,
  startEndlessRun,
  stepSimulation,
  triggerCarriageReturn,
} from './game/engine';
import { LayoutId, LAYOUT_ORDER } from './game/layouts';
import { ACTS } from './game/curriculum';
import { getDailyDateKey, RunType } from './game/modes';
import {
  applyReplayEvent,
  buildMatchReplayTape,
  deleteReplayFromCollection,
  loadSavedReplays,
  MatchReplayTape,
  renameReplayInCollection,
  REPLAY_FIXED_DT,
  ReplayBottleneck,
  ReplayInputEvent,
  ReplaySpeed,
  saveReplayToCollection,
  seekReplayState,
} from './game/replay';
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
  publishDailyScore,
  publishEndlessScore,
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
import { ReplayOverlay } from './components/ReplayOverlay';
import { SavedReplaysModal } from './components/SavedReplaysModal';
import { KeyboardCheatSheetModal } from './components/KeyboardCheatSheetModal';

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
  bestEndlessWave: number;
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
      const bestEndlessWave =
        typeof parsed.bestEndlessWave === 'number' && parsed.bestEndlessWave >= 0
          ? Math.floor(parsed.bestEndlessWave)
          : 0;
      const guideMode: GuideMode =
        parsed.guideMode === 'always' ||
        parsed.guideMode === 'hidden' ||
        parsed.guideMode === 'adaptive'
          ? parsed.guideMode
          : 'adaptive';
      return { layoutId, highestUnlockedAct, bestScore, bestEndlessWave, guideMode };
    }
  } catch {
    // Ignore storage access failures in restricted frames
  }
  return {
    layoutId: 'us-ansi',
    highestUnlockedAct: 0,
    bestScore: 0,
    bestEndlessWave: 0,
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
  const wavesTotal =
    state.runType === 'daily' && state.dailySpec
      ? state.dailySpec.wavesCount
      : state.runType === 'endless'
        ? 0
        : act.wavesCount;
  const waveNumber =
    state.runType === 'endless'
      ? state.waveIndex + 1
      : Math.min(state.waveIndex + 1, Math.max(1, wavesTotal));

  return {
    runType: state.runType,
    dailySeedCode: state.dailySpec?.seedCode ?? null,
    endlessTierLabel: state.endlessTierLabel,
    bossesDefeated: state.bossesDefeated,
    hp: state.hp,
    maxHp: state.maxHp,
    crackedFlash: state.crackedFlashTimer > 0,
    actRoman: act.roman,
    actTitle: act.title,
    waveNumber,
    wavesTotal,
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
    a.runType !== b.runType ||
    a.dailySeedCode !== b.dailySeedCode ||
    a.endlessTierLabel !== b.endlessTierLabel ||
    a.bossesDefeated !== b.bossesDefeated ||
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
  const [selectedMode, setSelectedMode] = useState<RunType>('campaign');
  const [selectedAct, setSelectedAct] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(initialSave.current.bestScore);
  const [bestEndlessWave, setBestEndlessWave] = useState<number>(
    initialSave.current.bestEndlessWave
  );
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
  const [cheatSheetOpen, setCheatSheetOpen] = useState<boolean>(false);
  const pausedByModalRef = useRef<boolean>(false);

  // Match Replay & Saved Replays Archive state
  const [savedReplays, setSavedReplays] = useState<MatchReplayTape[]>(() => loadSavedReplays());
  const [savedReplaysOpen, setSavedReplaysOpen] = useState<boolean>(false);
  const [lastRunTape, setLastRunTape] = useState<MatchReplayTape | null>(null);
  const [activeReplayTape, setActiveReplayTape] = useState<MatchReplayTape | null>(null);
  const [replayPlaying, setReplayPlaying] = useState<boolean>(false);
  const [replaySpeed, setReplaySpeed] = useState<ReplaySpeed>(0.5);
  const [replayTick, setReplayTick] = useState<number>(0);
  const [replayRecentEvent, setReplayRecentEvent] = useState<ReplayInputEvent | null>(null);
  const replayReturnTargetRef = useRef<'summary' | 'saved' | 'title'>('title');
  const savedGameoverStateRef = useRef<{
    state: GameEngineState;
    summary: FrozenRunSummary;
  } | null>(null);

  // Recording buffers & deterministic fixed-step accumulators
  const recordingEventsRef = useRef<ReplayInputEvent[]>([]);
  const lastRecordedKeyMsRef = useRef<number | null>(null);
  const finalizedRunSeedRef = useRef<string | null>(null);
  const simAccumRef = useRef<number>(0);
  const replayTapeRef = useRef<MatchReplayTape | null>(null);
  const replayEventCursorRef = useRef<number>(0);
  const replayPlayingRef = useRef<boolean>(false);
  const replaySpeedRef = useRef<ReplaySpeed>(0.5);
  const mutedRef = useRef<boolean>(false);
  const needsCanvasRedrawRef = useRef<boolean>(true);

  // Firebase Auth & Global Leaderboard UI state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [leaderboardMode, setLeaderboardMode] = useState<RunType>('campaign');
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
  const bestEndlessWaveRef = useRef<number>(bestEndlessWave);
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
    anyOverlayOpenRef.current =
      leaderboardOpen ||
      audioArchiveOpen ||
      settingsOpen ||
      savedReplaysOpen ||
      cheatSheetOpen;
  }, [
    leaderboardOpen,
    audioArchiveOpen,
    settingsOpen,
    savedReplaysOpen,
    cheatSheetOpen,
  ]);

  useEffect(() => {
    replayPlayingRef.current = replayPlaying;
  }, [replayPlaying]);

  useEffect(() => {
    replaySpeedRef.current = replaySpeed;
  }, [replaySpeed]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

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
      bestEndlessWave: bestEndlessWaveRef.current,
      guideMode,
    });
  }, [guideMode]);

  useEffect(() => {
    document.body.dataset.state = mode;
  }, [mode]);

  const recordRunProgress = useCallback((frozen: FrozenRunSummary) => {
    const newBest = Math.max(bestScoreRef.current, frozen.score);
    let newUnlocked = highestUnlockedRef.current;
    if (
      frozen.runType === 'campaign' &&
      frozen.outcome === 'victory' &&
      frozen.actIndex + 1 > newUnlocked
    ) {
      newUnlocked = Math.min(ACTS.length - 1, frozen.actIndex + 1);
    }
    const newEndlessWave =
      frozen.runType === 'endless'
        ? Math.max(bestEndlessWaveRef.current, frozen.waveReached)
        : bestEndlessWaveRef.current;

    if (
      newBest !== bestScoreRef.current ||
      newUnlocked !== highestUnlockedRef.current ||
      newEndlessWave !== bestEndlessWaveRef.current
    ) {
      bestScoreRef.current = newBest;
      highestUnlockedRef.current = newUnlocked;
      bestEndlessWaveRef.current = newEndlessWave;
      setBestScore(newBest);
      setHighestUnlockedAct(newUnlocked);
      setBestEndlessWave(newEndlessWave);
      persistProgress({
        layoutId: layoutIdRef.current,
        highestUnlockedAct: newUnlocked,
        bestScore: newBest,
        bestEndlessWave: newEndlessWave,
        guideMode: guideModeRef.current,
      });
    }
  }, []);

  const finalizeLastRunTape = useCallback((st: GameEngineState) => {
    if (!st.frozenSummary) return;
    if (finalizedRunSeedRef.current === st.runSeed) return;
    finalizedRunSeedRef.current = st.runSeed;

    const tape = buildMatchReplayTape({
      seed: st.runSeed,
      runType: st.runType,
      actIndex: st.actIndex,
      dailyDateKey: st.dailyDateKey,
      layoutId: st.layoutId,
      totalTicks: Math.max(1, st.simTick),
      events: [...recordingEventsRef.current],
      summary: st.frozenSummary,
    });
    setLastRunTape(tape);
  }, []);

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
      recordRunProgress(st.frozenSummary);
      finalizeLastRunTape(st);
    }
  }, [mode, recordRunProgress, finalizeLastRunTape]);

  const handleSelectLayout = useCallback((nextLayout: LayoutId) => {
    layoutIdRef.current = nextLayout;
    setLayoutId(nextLayout);
    stateRef.current.layoutId = nextLayout;
    persistProgress({
      layoutId: nextLayout,
      highestUnlockedAct: highestUnlockedRef.current,
      bestScore: bestScoreRef.current,
      bestEndlessWave: bestEndlessWaveRef.current,
      guideMode: guideModeRef.current,
    });
  }, []);

  const activateFreshRun = useCallback((fresh: GameEngineState) => {
    soundRef.current?.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    recordingEventsRef.current = [];
    lastRecordedKeyMsRef.current = null;
    finalizedRunSeedRef.current = null;
    simAccumRef.current = 0;
    replayTapeRef.current = null;
    replayEventCursorRef.current = 0;
    savedGameoverStateRef.current = null;
    setActiveReplayTape(null);
    setLastRunTape(null);
    setReplayPlaying(false);
    setReplayTick(0);
    setReplayRecentEvent(null);

    stateRef.current = fresh;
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

  const handleStart = useCallback(
    (actIdx?: number) => {
      const targetAct = actIdx !== undefined ? actIdx : stateRef.current.actIndex;
      const fresh = startActRun(
        stateRef.current,
        targetAct,
        layoutIdRef.current,
        bestScoreRef.current
      );
      setSelectedMode('campaign');
      setSelectedAct(targetAct);
      activateFreshRun(fresh);
    },
    [activateFreshRun]
  );

  const handleStartDaily = useCallback(() => {
    const fresh = startDailyRun(layoutIdRef.current, getDailyDateKey(), bestScoreRef.current);
    setSelectedMode('daily');
    activateFreshRun(fresh);
  }, [activateFreshRun]);

  const handleStartEndless = useCallback(() => {
    const fresh = startEndlessRun(layoutIdRef.current, bestScoreRef.current);
    setSelectedMode('endless');
    activateFreshRun(fresh);
  }, [activateFreshRun]);

  const handleRestartCurrent = useCallback(() => {
    const currentRunType = stateRef.current.runType;
    if (currentRunType === 'daily') {
      handleStartDaily();
    } else if (currentRunType === 'endless') {
      handleStartEndless();
    } else {
      handleStart(stateRef.current.actIndex);
    }
  }, [handleStart, handleStartDaily, handleStartEndless]);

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
    replayTapeRef.current = null;
    replayEventCursorRef.current = 0;
    simAccumRef.current = 0;
    savedGameoverStateRef.current = null;
    setActiveReplayTape(null);
    setReplayPlaying(false);
    setReplayTick(0);
    setReplayRecentEvent(null);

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
      mutedRef.current = next;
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
    if (st.mode !== 'playing') return;
    if (triggerCarriageReturn(st)) {
      recordingEventsRef.current.push({
        tick: st.simTick,
        t: st.simTick * REPLAY_FIXED_DT,
        kind: 'carriage',
      });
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

  const handleSaveReplay = useCallback((tape: MatchReplayTape) => {
    setSavedReplays((prev) => saveReplayToCollection(prev, tape));
  }, []);

  const handleDeleteSavedReplay = useCallback((replayId: string) => {
    setSavedReplays((prev) => deleteReplayFromCollection(prev, replayId));
  }, []);

  const handleRenameSavedReplay = useCallback((replayId: string, nextTitle: string) => {
    setSavedReplays((prev) => renameReplayInCollection(prev, replayId, nextTitle));
  }, []);

  const startReplayPlayback = useCallback(
    (
      tape: MatchReplayTape,
      speed: ReplaySpeed = 0.5,
      returnTarget: 'summary' | 'saved' | 'title' = 'title'
    ) => {
      soundRef.current?.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      if (returnTarget === 'summary' && stateRef.current.mode === 'gameover' && summary) {
        savedGameoverStateRef.current = {
          state: stateRef.current,
          summary,
        };
      }
      replayReturnTargetRef.current = returnTarget;
      setSavedReplaysOpen(false);
      setLeaderboardOpen(false);
      setAudioArchiveOpen(false);
      setSettingsOpen(false);

      const { state: replayState, eventCursor } = seekReplayState(tape, 0);
      stateRef.current = replayState;
      replayTapeRef.current = tape;
      replayEventCursorRef.current = eventCursor;
      simAccumRef.current = 0;

      setActiveReplayTape(tape);
      setReplaySpeed(speed);
      replaySpeedRef.current = speed;
      setReplayPlaying(true);
      replayPlayingRef.current = true;
      setReplayTick(0);
      setReplayRecentEvent(null);
      setPressedCodes({});

      document.body.dataset.state = 'replay';
      setMode('replay');
      const nextHud = buildHudSnapshot(replayState);
      lastHudRef.current = nextHud;
      setHud(nextHud);
      const suggested = getSuggestedTarget(replayState);
      const nc = suggested?.nextChar ?? null;
      lastNextCharRef.current = nc;
      setNextChar(nc);
      lastDimmedRef.current = false;
      setIsAdaptiveDimmed(false);
    },
    [summary]
  );

  const handleSeekReplay = useCallback((targetTick: number) => {
    const tape = replayTapeRef.current;
    if (!tape) return;
    const { state: soughtState, eventCursor, recentEvent } = seekReplayState(tape, targetTick);
    stateRef.current = soughtState;
    replayEventCursorRef.current = eventCursor;
    simAccumRef.current = 0;
    needsCanvasRedrawRef.current = true;
    setReplayTick(soughtState.simTick);
    setReplayRecentEvent(recentEvent);
    setPressedCodes({});

    const nextHud = buildHudSnapshot(soughtState);
    lastHudRef.current = nextHud;
    setHud(nextHud);
    const suggested = getSuggestedTarget(soughtState);
    const nc = suggested?.nextChar ?? null;
    lastNextCharRef.current = nc;
    setNextChar(nc);
  }, []);

  const handleRestartReplay = useCallback(() => {
    handleSeekReplay(0);
    setReplayPlaying(true);
    replayPlayingRef.current = true;
  }, [handleSeekReplay]);

  const handleToggleReplayPlay = useCallback(() => {
    const tape = replayTapeRef.current;
    if (!tape) return;
    if (stateRef.current.simTick >= tape.totalTicks) {
      handleRestartReplay();
      return;
    }
    setReplayPlaying((prev) => {
      const next = !prev;
      replayPlayingRef.current = next;
      return next;
    });
  }, [handleRestartReplay]);

  const handleJumpToBottleneck = useCallback(
    (bn: ReplayBottleneck) => {
      // Jump 0.6s (36 ticks) ahead of the bottleneck so player sees buildup in slow motion
      const leadTick = Math.max(0, bn.tick - 36);
      handleSeekReplay(leadTick);
      setReplayPlaying(true);
      replayPlayingRef.current = true;
    },
    [handleSeekReplay]
  );

  const handleJumpNextBottleneck = useCallback(() => {
    const tape = replayTapeRef.current;
    if (!tape || tape.diagnostics.bottlenecks.length === 0) return;
    const nowTick = stateRef.current.simTick;
    const nextBn =
      tape.diagnostics.bottlenecks.find((b) => b.tick > nowTick + 45) ??
      tape.diagnostics.bottlenecks[0];
    handleJumpToBottleneck(nextBn);
  }, [handleJumpToBottleneck]);

  const handleExitReplay = useCallback(() => {
    replayTapeRef.current = null;
    replayEventCursorRef.current = 0;
    simAccumRef.current = 0;
    setActiveReplayTape(null);
    setReplayPlaying(false);
    replayPlayingRef.current = false;
    setReplayTick(0);
    setReplayRecentEvent(null);
    setPressedCodes({});

    const target = replayReturnTargetRef.current;
    if (target === 'summary' && savedGameoverStateRef.current) {
      const saved = savedGameoverStateRef.current;
      stateRef.current = saved.state;
      setSummary(saved.summary);
      document.body.dataset.state = 'gameover';
      setMode('gameover');
      const nextHud = buildHudSnapshot(saved.state);
      lastHudRef.current = nextHud;
      setHud(nextHud);
      return;
    }

    handleReturnToTitle();
    if (target === 'saved') {
      setSavedReplaysOpen(true);
    }
  }, [handleReturnToTitle]);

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
      needsCanvasRedrawRef.current = true;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(document.documentElement);

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;
    let idleRenderAccum = 0;
    let lastStateMode: GameMode = stateRef.current.mode;
    let lastRenderedGuide: GuideMode = guideModeRef.current;

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const st = stateRef.current;
      let visualDt = dt;

      if (st.mode === 'playing') {
        simAccumRef.current = Math.min(simAccumRef.current + dt, REPLAY_FIXED_DT * 5);
        while (simAccumRef.current >= REPLAY_FIXED_DT && st.mode === 'playing') {
          stepSimulation(st, REPLAY_FIXED_DT);
          simAccumRef.current -= REPLAY_FIXED_DT;
        }
      } else if (st.mode === 'replay') {
        const tape = replayTapeRef.current;
        if (tape && replayPlayingRef.current && st.simTick < tape.totalTicks) {
          const scaledDt = dt * replaySpeedRef.current;
          visualDt = scaledDt;
          simAccumRef.current = Math.min(simAccumRef.current + scaledDt, REPLAY_FIXED_DT * 6);
          let latestEvent: ReplayInputEvent | null = null;
          while (
            simAccumRef.current >= REPLAY_FIXED_DT &&
            st.simTick < tape.totalTicks &&
            replayPlayingRef.current
          ) {
            while (
              replayEventCursorRef.current < tape.events.length &&
              tape.events[replayEventCursorRef.current].tick <= st.simTick
            ) {
              const ev = tape.events[replayEventCursorRef.current];
              const res = applyReplayEvent(st, ev);
              latestEvent = ev;
              if (ev.kind === 'key') {
                flashKeyCode(ev.code, res.hit ? 'hit' : 'miss');
              } else if (ev.kind === 'carriage') {
                flashKeyCode('Enter', 'hit');
              }
              replayEventCursorRef.current++;
            }
            stepSimulation(st, REPLAY_FIXED_DT);
            simAccumRef.current -= REPLAY_FIXED_DT;
          }
          if (latestEvent) {
            setReplayRecentEvent(latestEvent);
          }
          if (st.simTick >= tape.totalTicks) {
            replayPlayingRef.current = false;
            setReplayPlaying(false);
            setReplayTick(tape.totalTicks);
          }
        } else {
          visualDt = 0;
        }
      } else {
        stepSimulation(st, dt);
      }

      // Process newly emitted events for procedural audio + particle bursts
      if (st.events.length > 0) {
        if (!mutedRef.current) {
          soundRef.current?.processEvents(st.events);
        }
        rendererRef.current?.emitFromEvents(st.events);
        st.events.length = 0;
      }

      // Render canvas at 60fps during live action; throttle behind static pause/summary modals
      const isStaticBackground =
        st.mode === 'paused' ||
        st.mode === 'gameover' ||
        (st.mode === 'replay' && !replayPlayingRef.current) ||
        (st.mode === 'title' && anyOverlayOpenRef.current);

      idleRenderAccum += dt;
      const shouldRenderCanvas =
        !isStaticBackground ||
        needsCanvasRedrawRef.current ||
        st.mode !== lastStateMode ||
        guideModeRef.current !== lastRenderedGuide ||
        idleRenderAccum >= 0.4;

      if (shouldRenderCanvas) {
        idleRenderAccum = 0;
        needsCanvasRedrawRef.current = false;
        lastRenderedGuide = guideModeRef.current;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const reservedKeyboardPx =
          st.mode === 'title'
            ? 0
            : st.mode === 'replay'
              ? guideModeRef.current === 'hidden'
                ? 156
                : 364
              : guideModeRef.current === 'hidden'
                ? 44
                : 212;
        rendererRef.current?.render(ctx, width, height, st, visualDt, reservedKeyboardPx);
        ctx.restore();
      }

      // Only reconcile React HUD when discrete values actually change
      hudAccum += dt;
      if (hudAccum >= 0.1 || st.mode !== lastStateMode) {
        const prevMode = lastStateMode;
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

        const dimmed = st.mode === 'playing' && st.combo >= 14 && st.hesitationTimer < 1.35;
        if (dimmed !== lastDimmedRef.current) {
          lastDimmedRef.current = dimmed;
          setIsAdaptiveDimmed(dimmed);
        }

        if (st.mode === 'replay') {
          setReplayTick(st.simTick);
        }

        if (
          st.mode === 'gameover' &&
          st.frozenSummary &&
          (prevMode !== 'gameover' || finalizedRunSeedRef.current !== st.runSeed)
        ) {
          setMode('gameover');
          setSummary(st.frozenSummary);
          finalizeLastRunTape(st);
          const frozen = st.frozenSummary;
          const newBest = Math.max(bestScoreRef.current, frozen.score);
          let newUnlocked = highestUnlockedRef.current;
          if (
            frozen.runType === 'campaign' &&
            frozen.outcome === 'victory' &&
            frozen.actIndex + 1 > newUnlocked
          ) {
            newUnlocked = Math.min(ACTS.length - 1, frozen.actIndex + 1);
          }
          const newEndlessWave =
            frozen.runType === 'endless'
              ? Math.max(bestEndlessWaveRef.current, frozen.waveReached)
              : bestEndlessWaveRef.current;
          if (
            newBest !== bestScoreRef.current ||
            newUnlocked !== highestUnlockedRef.current ||
            newEndlessWave !== bestEndlessWaveRef.current
          ) {
            bestScoreRef.current = newBest;
            highestUnlockedRef.current = newUnlocked;
            bestEndlessWaveRef.current = newEndlessWave;
            setBestScore(newBest);
            setHighestUnlockedAct(newUnlocked);
            setBestEndlessWave(newEndlessWave);
            persistProgress({
              layoutId: layoutIdRef.current,
              highestUnlockedAct: newUnlocked,
              bestScore: newBest,
              bestEndlessWave: newEndlessWave,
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
  }, [finalizeLastRunTape, flashKeyCode]);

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
            if (selectedMode === 'daily') {
              handleStartDaily();
            } else if (selectedMode === 'endless') {
              handleStartEndless();
            } else {
              handleStart(selectedAct);
            }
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

      if (st.mode === 'replay') {
        if (e.key === 'Escape' && !e.repeat) {
          e.preventDefault();
          handleExitReplay();
          return;
        }
        if (e.key === ' ' && !e.repeat) {
          e.preventDefault();
          handleToggleReplayPlay();
          return;
        }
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
        recordingEventsRef.current.push({
          tick: st.simTick,
          t: st.simTick * REPLAY_FIXED_DT,
          kind: 'tab',
        });
        const suggested = getSuggestedTarget(st);
        const nc = suggested?.nextChar ?? null;
        lastNextCharRef.current = nc;
        setNextChar(nc);
        return;
      }

      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        if (triggerCarriageReturn(st)) {
          recordingEventsRef.current.push({
            tick: st.simTick,
            t: st.simTick * REPLAY_FIXED_DT,
            kind: 'carriage',
          });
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
        const expectedBefore = getSuggestedTarget(st)?.nextChar;
        const res = handleKeyInput(st, e.key);
        const nowTick = st.simTick;
        const nowMs = Math.round(nowTick * REPLAY_FIXED_DT * 1000);
        const deltaMs =
          lastRecordedKeyMsRef.current === null
            ? 0
            : Math.max(0, nowMs - lastRecordedKeyMsRef.current);
        lastRecordedKeyMsRef.current = nowMs;
        recordingEventsRef.current.push({
          tick: nowTick,
          t: nowTick * REPLAY_FIXED_DT,
          kind: 'key',
          char: e.key,
          code: e.code,
          hit: res.hit,
          expected: expectedBefore,
          deltaMs,
        });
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
    selectedMode,
    selectedAct,
    handleStart,
    handleStartDaily,
    handleStartEndless,
    handlePause,
    handleResume,
    handleCycleGuide,
    handleToggleMute,
    handleExitReplay,
    handleToggleReplayPlay,
    flashKeyCode,
    syncUiFromEngine,
  ]);

  const handleNextAct = useCallback(() => {
    const nextIdx = Math.min(ACTS.length - 1, stateRef.current.actIndex + 1);
    handleStart(nextIdx);
  }, [handleStart]);

  const handleOpenLeaderboard = useCallback(
    (modeTab: RunType = 'campaign', actFilter: number | 'all' = 'all') => {
      setLeaderboardMode(modeTab);
      setLeaderboardActFilter(actFilter);
      setLeaderboardOpen(true);
    },
    []
  );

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
      if (summary.runType === 'daily') {
        return await publishDailyScore(activeUser, chosenName, summary, layoutIdRef.current);
      }
      if (summary.runType === 'endless') {
        return await publishEndlessScore(activeUser, chosenName, summary, layoutIdRef.current);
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

  const isLastRunSaved = Boolean(
    lastRunTape && savedReplays.some((r) => r.id === lastRunTape.id)
  );
  const isActiveReplaySaved = Boolean(
    activeReplayTape && savedReplays.some((r) => r.id === activeReplayTape.id)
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
          selectedMode={selectedMode}
          selectedAct={selectedAct}
          highestUnlockedAct={highestUnlockedAct}
          bestScore={bestScore}
          bestEndlessWave={bestEndlessWave}
          activeThemeId={activeThemeId}
          musicEnabled={settings.musicEnabled}
          savedReplaysCount={savedReplays.length}
          onSelectLayout={handleSelectLayout}
          onSelectMode={setSelectedMode}
          onSelectAct={setSelectedAct}
          onStart={handleStart}
          onStartDaily={handleStartDaily}
          onStartEndless={handleStartEndless}
          onOpenLeaderboard={(tab) => handleOpenLeaderboard(tab ?? selectedMode, 'all')}
          onOpenSavedReplays={() => setSavedReplaysOpen(true)}
          onOpenAudioArchive={() => setAudioArchiveOpen(true)}
          onOpenSettings={handleOpenSettings}
          onOpenCheatSheet={() => setCheatSheetOpen(true)}
        />
      )}

      {/* Active Gameplay HUD & Diegetic Mechanical Keyboard Console */}
      {mode !== 'title' && mode !== 'replay' && (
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
      )}

      {/* Slow-Motion Match Replay Overlay */}
      {mode === 'replay' && activeReplayTape && (
        <ReplayOverlay
          tape={activeReplayTape}
          hud={hud}
          currentTick={replayTick}
          isPlaying={replayPlaying}
          speed={replaySpeed}
          muted={muted}
          guideMode={guideMode}
          isSaved={isActiveReplaySaved}
          recentEvent={replayRecentEvent}
          onTogglePlay={handleToggleReplayPlay}
          onRestart={handleRestartReplay}
          onChangeSpeed={setReplaySpeed}
          onSeek={handleSeekReplay}
          onJumpToBottleneck={handleJumpToBottleneck}
          onJumpNextBottleneck={handleJumpNextBottleneck}
          onToggleMute={handleToggleMute}
          onSaveReplay={() => handleSaveReplay(activeReplayTape)}
          onExit={handleExitReplay}
        />
      )}

      {/* Diegetic Mechanical Keyboard Console (active during gameplay and slow-motion replay) */}
      {mode !== 'title' && (
        <DiegeticKeyboard
          layoutId={mode === 'replay' && activeReplayTape ? activeReplayTape.layoutId : layoutId}
          nextChar={nextChar}
          pressedCodes={pressedCodes}
          guideMode={mode === 'replay' ? (guideMode === 'hidden' ? 'hidden' : 'always') : guideMode}
          isAdaptiveDimmed={mode === 'replay' ? false : isAdaptiveDimmed}
          carriageReady={hud.carriageCharge >= 100}
          onCycleGuide={handleCycleGuide}
        />
      )}

      {/* Pause, Victory, or Defeat Modal */}
      {(mode === 'paused' || mode === 'gameover') &&
        !settingsOpen &&
        !audioArchiveOpen &&
        !savedReplaysOpen &&
        !cheatSheetOpen && (
          <StatusModal
            mode={mode}
            runType={stateRef.current.runType}
            layoutId={layoutId}
            summary={summary}
            lastRunTape={lastRunTape}
            isLastRunSaved={isLastRunSaved}
            currentActIndex={stateRef.current.actIndex}
            user={user}
            authLoading={authLoading}
            savedNickname={savedNickname}
            onResume={handleResume}
            onRestart={handleRestartCurrent}
            onNextAct={handleNextAct}
            onSelectLayout={handleSelectLayout}
            onReturnToTitle={handleReturnToTitle}
            onPublishScore={handlePublishScore}
            onOpenLeaderboard={handleOpenLeaderboard}
            onWatchReplay={(tape, speed = 0.5) => startReplayPlayback(tape, speed, 'summary')}
            onSaveReplay={handleSaveReplay}
            onOpenSavedReplays={() => setSavedReplaysOpen(true)}
            onOpenCheatSheet={() => setCheatSheetOpen(true)}
          />
        )}

      {/* Saved Replays Archive Modal */}
      <SavedReplaysModal
        open={savedReplaysOpen}
        replays={savedReplays}
        onClose={() => setSavedReplaysOpen(false)}
        onWatch={(tape, speed) => startReplayPlayback(tape, speed, 'saved')}
        onDelete={handleDeleteSavedReplay}
        onRename={handleRenameSavedReplay}
      />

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
        onOpenCheatSheet={() => {
          setSettingsOpen(false);
          setCheatSheetOpen(true);
        }}
      />

      {/* Interactive Keyboard Layout Cheat-Sheet Modal */}
      <KeyboardCheatSheetModal
        open={cheatSheetOpen}
        layoutId={layoutId}
        onSelectLayout={handleSelectLayout}
        onClose={() => {
          setCheatSheetOpen(false);
          if (pausedByModalRef.current && stateRef.current.mode === 'paused') {
            pausedByModalRef.current = false;
            handleResume();
          }
        }}
      />

      {/* Global Firebase Leaderboard Modal */}
      <LeaderboardModal
        open={leaderboardOpen}
        user={user}
        authLoading={authLoading}
        initialMode={leaderboardMode}
        initialActFilter={leaderboardActFilter}
        onClose={() => setLeaderboardOpen(false)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    </main>
  );
}
