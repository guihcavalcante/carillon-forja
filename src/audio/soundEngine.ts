import { GameEvent, GameMode } from '../game/engine';
import { ClickProfile } from '../game/settings';
import { ProceduralTheme, THEME_BY_ID, ThemeId } from './themes';

interface GameplayAudioContext {
  mode: GameMode;
  combo: number;
  bossActive: boolean;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private sfxVolume = 0.85;
  private musicVolume = 0.55;
  private musicEnabled = false;
  private clickProfile: ClickProfile = 'classic';
  private activeThemeId: ThemeId = 'industrial-forge';
  private previewThemeId: ThemeId | null = null;

  private gameplayCtx: GameplayAudioContext = {
    mode: 'title',
    combo: 0,
    bossActive: false,
  };

  // Procedural Music Sequencer state
  private seqTimer: number | null = null;
  private seqStep = 0;
  private nextStepTime = 0;

  // Horological Metronome state
  private metronomeEnabled = false;
  private metronomeBpm = 100;
  private metroTimer: number | null = null;
  private metroBeat = 0;
  private nextMetroTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.42;
        this.masterGain.connect(this.ctx.destination);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxVolume;
        this.sfxGain.connect(this.masterGain);

        this.musicFilter = this.ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = 3800;
        this.musicFilter.Q.value = 0.7;

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicVolume * 0.45;
        this.musicFilter.connect(this.musicGain);
        this.musicGain.connect(this.masterGain);

        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private getCurrentTheme(): ProceduralTheme {
    const id = this.previewThemeId ?? this.activeThemeId;
    return THEME_BY_ID[id] ?? THEME_BY_ID['industrial-forge'];
  }

  public unlock() {
    this.ensureContext();
    this.syncSequencerLifecycle();
    this.syncMetronomeLifecycle();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.025);
    }
  }

  public setSfxVolume(volume: number) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.025);
    }
  }

  public setMusicVolume(volume: number) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.45, this.ctx.currentTime, 0.04);
    }
  }

  public setClickProfile(profile: ClickProfile) {
    this.clickProfile = profile;
  }

  public setTheme(themeId: ThemeId) {
    if (this.activeThemeId !== themeId) {
      this.activeThemeId = themeId;
      this.seqStep = 0;
    }
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    this.syncSequencerLifecycle();
  }

  public startPreview(themeId: ThemeId) {
    this.previewThemeId = themeId;
    this.seqStep = 0;
    this.ensureContext();
    this.syncSequencerLifecycle();
    this.updateMusicFilterCutoff();
  }

  public stopPreview() {
    if (this.previewThemeId !== null) {
      this.previewThemeId = null;
      this.seqStep = 0;
      this.syncSequencerLifecycle();
      this.updateMusicFilterCutoff();
    }
  }

  public setMetronome(enabled: boolean, bpm: number) {
    this.metronomeEnabled = enabled;
    this.metronomeBpm = Math.max(60, Math.min(180, bpm));
    this.syncMetronomeLifecycle();
  }

  public setGameplayContext(next: GameplayAudioContext) {
    const modeChanged = this.gameplayCtx.mode !== next.mode;
    this.gameplayCtx = next;
    if (modeChanged) {
      this.updateMusicFilterCutoff();
      this.syncSequencerLifecycle();
      this.syncMetronomeLifecycle();
    }
  }

  public playThemeSampleChord(themeId: ThemeId) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const theme = THEME_BY_ID[themeId] ?? THEME_BY_ID['industrial-forge'];
    const now = ctx.currentTime;
    const indices = [0, 3, 5];
    indices.forEach((scIdx, i) => {
      const freq = theme.scale[scIdx % theme.scale.length];
      this.playBellTone(
        ctx,
        freq,
        now + i * 0.065,
        theme.voice.keyDecay * 1.6,
        0.16,
        theme.voice.overtoneRatio,
        this.sfxGain!,
        theme.voice.oscType,
        theme.voice.overtoneType
      );
    });
  }

  private updateMusicFilterCutoff() {
    if (!this.musicFilter || !this.ctx) return;
    const targetHz =
      this.previewThemeId !== null
        ? 4400
        : this.gameplayCtx.mode === 'paused'
          ? 580
          : this.gameplayCtx.mode === 'title'
            ? 2400
            : this.gameplayCtx.bossActive
              ? 4800
              : 3800;
    this.musicFilter.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.08);
  }

  private shouldSequencerRun(): boolean {
    if (this.previewThemeId !== null) return true;
    return this.musicEnabled;
  }

  private syncSequencerLifecycle() {
    if (typeof window === 'undefined') return;
    const shouldRun = this.shouldSequencerRun();

    if (shouldRun && this.seqTimer === null) {
      const ctx = this.ctx;
      if (!ctx) return;
      this.nextStepTime = ctx.currentTime + 0.05;
      this.seqTimer = window.setInterval(() => this.scheduleMusicLookahead(), 45);
    } else if (!shouldRun && this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
  }

  private scheduleMusicLookahead() {
    if (!this.ctx || !this.musicFilter || this.muted || !this.shouldSequencerRun()) return;
    if (this.ctx.state !== 'running') return;

    const theme = this.getCurrentTheme();
    const stepDuration = 60 / theme.bpm / 2; // Eighth-note grid
    const lookahead = 0.14;

    if (this.nextStepTime < this.ctx.currentTime - 0.2) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.triggerSequencerStep(this.ctx, theme, this.seqStep, this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.seqStep = (this.seqStep + 1) % theme.stepsPerBar;
    }
  }

  private triggerSequencerStep(
    ctx: AudioContext,
    theme: ProceduralTheme,
    step: number,
    time: number,
    stepDuration: number
  ) {
    if (!this.musicFilter) return;
    const isPreview = this.previewThemeId !== null;
    const isPlaying = this.gameplayCtx.mode === 'playing';
    const highIntensity = isPreview || this.gameplayCtx.combo >= 10 || this.gameplayCtx.bossActive;

    // 1. Warm cathedral / forge pad chord on bar downbeat
    if (step === 0) {
      const barDuration = stepDuration * theme.stepsPerBar * 0.95;
      this.playPadVoice(ctx, theme.voice.padRootHz, time, barDuration, 0.11, theme.voice.padOscType);
      this.playPadVoice(ctx, theme.voice.padFifthHz, time, barDuration, 0.07, theme.voice.padOscType);
    }

    // 2. Bass ostinato
    const bassHz = theme.bassPattern[step] ?? 0;
    if (bassHz > 0) {
      this.playMusicBass(ctx, bassHz, time, stepDuration * 1.4, theme.voice.bassOscType);
    }

    // 3. Rhythmic horological percussion (active in gameplay or preview)
    const perc = theme.percPattern[step] ?? 0;
    if (perc > 0 && (isPlaying || isPreview)) {
      this.playMusicPerc(ctx, perc, time, this.gameplayCtx.bossActive ? 1.15 : 0.95);
    }

    // 4. Melodic bell / celesta arpeggio (active in preview, high combo, or boss)
    const arpIdx = theme.arpeggioPattern[step] ?? -1;
    if (arpIdx >= 0 && highIntensity) {
      const freq = theme.scale[arpIdx % theme.scale.length];
      this.playBellTone(
        ctx,
        freq,
        time,
        stepDuration * 1.65,
        isPreview ? 0.13 : 0.1,
        theme.voice.overtoneRatio,
        this.musicFilter,
        theme.voice.oscType,
        theme.voice.overtoneType
      );
    }
  }

  private playPadVoice(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
    volume: number,
    oscType: OscillatorType
  ) {
    if (!this.musicFilter) return;
    const osc = ctx.createOscillator();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + Math.min(0.28, duration * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0006, time + duration);

    osc.connect(env);
    env.connect(this.musicFilter);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private playMusicBass(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
    oscType: OscillatorType
  ) {
    if (!this.musicFilter) return;
    const osc = ctx.createOscillator();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.2, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicFilter);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private playMusicPerc(ctx: AudioContext, type: number, time: number, scaleGain: number) {
    if (!this.musicFilter) return;
    if (type === 2) {
      // Deep forge kick / pendulum thud
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, time);
      osc.frequency.exponentialRampToValueAtTime(44, time + 0.11);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.26 * scaleGain, time);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

      osc.connect(env);
      env.connect(this.musicFilter);
      osc.start(time);
      osc.stop(time + 0.14);
    } else if (type === 1 && this.noiseBuffer) {
      // Escapement mechanical tick
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 5400;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.055 * scaleGain, time);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.028);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.musicFilter);
      src.start(time);
      src.stop(time + 0.035);
    } else if (type === 3 && this.noiseBuffer) {
      // Metallic bronze snare / rim hit
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      filter.Q.value = 1.9;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.11 * scaleGain, time);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

      src.connect(filter);
      filter.connect(env);
      env.connect(this.musicFilter);
      src.start(time);
      src.stop(time + 0.09);
    }
  }

  private syncMetronomeLifecycle() {
    if (typeof window === 'undefined') return;
    const shouldRun = this.metronomeEnabled && this.gameplayCtx.mode === 'playing';

    if (shouldRun && this.metroTimer === null) {
      const ctx = this.ctx;
      if (!ctx) return;
      this.metroBeat = 0;
      this.nextMetroTime = ctx.currentTime + 0.06;
      this.metroTimer = window.setInterval(() => this.scheduleMetronomeLookahead(), 40);
    } else if (!shouldRun && this.metroTimer !== null) {
      window.clearInterval(this.metroTimer);
      this.metroTimer = null;
    }
  }

  private scheduleMetronomeLookahead() {
    if (!this.ctx || !this.sfxGain || this.muted || !this.metronomeEnabled) return;
    if (this.gameplayCtx.mode !== 'playing' || this.ctx.state !== 'running') return;

    const beatSec = 60 / this.metronomeBpm;
    if (this.nextMetroTime < this.ctx.currentTime - 0.25) {
      this.nextMetroTime = this.ctx.currentTime + 0.04;
    }
    while (this.nextMetroTime < this.ctx.currentTime + 0.12) {
      const accent = this.metroBeat % 4 === 0;
      this.playMetronomeTick(this.ctx, this.nextMetroTime, accent);
      this.nextMetroTime += beatSec;
      this.metroBeat = (this.metroBeat + 1) % 4;
    }
  }

  private playMetronomeTick(ctx: AudioContext, time: number, accent: boolean) {
    if (!this.sfxGain) return;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, time);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, time + 0.022);

    const env = ctx.createGain();
    env.gain.setValueAtTime(accent ? 0.14 : 0.075, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.028);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(time);
    osc.stop(time + 0.032);
  }

  public dispose() {
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    if (this.metroTimer !== null) {
      window.clearInterval(this.metroTimer);
      this.metroTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  public processEvents(events: GameEvent[]) {
    if (events.length === 0 || this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    for (const ev of events) {
      switch (ev.type) {
        case 'key_hit':
          this.playKeyHit(ctx, ev.noteIndex ?? 0, ev.combo ?? 1);
          break;
        case 'key_miss':
          this.playMiss(ctx);
          break;
        case 'armor_crack':
          this.playArmorCrack(ctx);
          break;
        case 'enemy_ko':
          this.playEnemyKo(ctx, ev.combo ?? 1);
          break;
        case 'telegraph_start':
          this.playTelegraph(ctx, Boolean(ev.isBoss));
          break;
        case 'carriage_return':
          this.playCarriageReturn(ctx);
          break;
        case 'boss_spawn':
          this.playBossSpawn(ctx);
          break;
        case 'boss_phase_break':
          this.playBossPhaseBreak(ctx);
          break;
        case 'boss_defeat':
        case 'act_victory':
          this.playVictoryFanfare(ctx);
          break;
        case 'bell_damage':
          this.playBellDamage(ctx);
          break;
        case 'heal':
          this.playHealChime(ctx);
          break;
        case 'anomaly_start':
          this.playAnomalyShimmer(ctx);
          break;
        case 'wave_clear':
          this.playWaveClear(ctx);
          break;
        case 'game_over':
          this.playDefeatSting(ctx);
          break;
      }
    }
  }

  private playMechanicalClick(ctx: AudioContext, now: number, gainAmt = 0.24) {
    if (this.clickProfile === 'velvet') return;
    if (!this.noiseBuffer || !this.sfxGain) return;

    const isTypewriter = this.clickProfile === 'typewriter';
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (isTypewriter ? 3400 : 2400) * (0.92 + Math.random() * 0.16);
    filter.Q.value = isTypewriter ? 3.8 : 2.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(isTypewriter ? gainAmt * 1.45 : gainAmt, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + (isTypewriter ? 0.024 : 0.018));

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.028);

    if (isTypewriter) {
      // Metallic keybar clack thump
      const clack = ctx.createOscillator();
      clack.type = 'square';
      clack.frequency.setValueAtTime(520, now);
      clack.frequency.exponentialRampToValueAtTime(140, now + 0.016);
      const clackEnv = ctx.createGain();
      clackEnv.gain.setValueAtTime(0.09, now);
      clackEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
      clack.connect(clackEnv);
      clackEnv.connect(this.sfxGain);
      clack.start(now);
      clack.stop(now + 0.02);
    }
  }

  private playBellTone(
    ctx: AudioContext,
    freq: number,
    now: number,
    duration: number,
    volume: number,
    overtoneRatio = 2.0,
    destination: AudioNode | null = this.sfxGain,
    oscType: OscillatorType = 'sine',
    overtoneType: OscillatorType = 'triangle'
  ) {
    if (!destination) return;
    const osc = ctx.createOscillator();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, now);

    const over = ctx.createOscillator();
    over.type = overtoneType;
    over.frequency.setValueAtTime(freq * overtoneRatio, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(volume * 0.16, now);
    overGain.gain.exponentialRampToValueAtTime(0.0005, now + duration * 0.5);

    osc.connect(env);
    over.connect(overGain);
    overGain.connect(env);
    env.connect(destination);

    osc.start(now);
    over.start(now);
    osc.stop(now + duration + 0.02);
    over.stop(now + duration + 0.02);
  }

  private playKeyHit(ctx: AudioContext, noteIndex: number, combo: number) {
    const now = ctx.currentTime;
    const theme = this.getCurrentTheme();
    this.playMechanicalClick(ctx, now, 0.28);

    const comboShift = combo >= 25 ? 2 : combo >= 12 ? 1 : 0;
    const idx = Math.min(theme.scale.length - 1, (noteIndex + comboShift) % theme.scale.length);
    const jitter = 0.992 + Math.random() * 0.016;
    const toneVol = this.clickProfile === 'velvet' ? 0.28 : 0.23;

    this.playBellTone(
      ctx,
      theme.scale[idx] * jitter,
      now,
      theme.voice.keyDecay,
      toneVol,
      theme.voice.overtoneRatio,
      this.sfxGain,
      theme.voice.oscType,
      theme.voice.overtoneType
    );

    // Dynamic combo bass pulse every 4th beat at combo >= 8
    if (combo >= 8 && combo % 4 === 0) {
      this.playBellTone(ctx, theme.voice.padRootHz, now, 0.36, 0.2, 1.5, this.sfxGain);
    }
  }

  private playMiss(ctx: AudioContext) {
    if (!this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.1);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.28, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  private playArmorCrack(ctx: AudioContext) {
    const now = ctx.currentTime;
    this.playBellTone(ctx, 1180, now, 0.18, 0.22, 1.41);
    this.playBellTone(ctx, 880, now + 0.03, 0.22, 0.18, 2.0);
  }

  private playEnemyKo(ctx: AudioContext, combo: number) {
    const now = ctx.currentTime;
    const theme = this.getCurrentTheme();
    const root = combo >= 20 ? theme.scale[5] : theme.scale[3];
    this.playBellTone(ctx, root, now, 0.34, 0.22, 2.0);
    this.playBellTone(ctx, root * 1.5, now + 0.035, 0.38, 0.18, 2.0);
    if (combo >= 15) {
      this.playBellTone(ctx, root * 2.0, now + 0.07, 0.42, 0.14, 2.0);
    }
  }

  private playTelegraph(ctx: AudioContext, isBoss: boolean) {
    if (!this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isBoss ? 190 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(isBoss ? 410 : 560, now + 0.38);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.26);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  private playCarriageReturn(ctx: AudioContext) {
    const now = ctx.currentTime;
    this.playBellTone(ctx, 2217.46, now, 0.55, 0.26, 2.756);
    this.playBellTone(ctx, 110.0, now + 0.05, 1.15, 0.42, 2.0);
    this.playBellTone(ctx, 220.0, now + 0.06, 0.95, 0.24, 1.5);
    this.playBellTone(ctx, 329.63, now + 0.08, 0.85, 0.18, 2.0);

    if (this.noiseBuffer && this.sfxGain) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(2800, now + 0.22);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.24, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.25);
    }
  }

  private playBossSpawn(ctx: AudioContext) {
    const now = ctx.currentTime;
    this.playBellTone(ctx, 146.83, now, 1.2, 0.36, 2.5);
    this.playBellTone(ctx, 110.0, now + 0.26, 1.4, 0.38, 2.0);
  }

  private playBossPhaseBreak(ctx: AudioContext) {
    const now = ctx.currentTime;
    const theme = this.getCurrentTheme();
    this.playBellTone(ctx, theme.scale[0], now, 0.65, 0.3, 2.0);
    this.playBellTone(ctx, theme.scale[3], now + 0.06, 0.65, 0.25, 2.0);
    this.playBellTone(ctx, theme.scale[5], now + 0.12, 0.7, 0.22, 2.0);
  }

  private playBellDamage(ctx: AudioContext) {
    const now = ctx.currentTime;
    this.playBellTone(ctx, 174.61, now, 0.55, 0.36, 1.43);
    this.playBellTone(ctx, 186.5, now, 0.55, 0.32, 1.43);
    this.playBellTone(ctx, 82.41, now, 0.45, 0.34, 1.0);
  }

  private playHealChime(ctx: AudioContext) {
    const now = ctx.currentTime;
    this.playBellTone(ctx, 587.33, now, 0.45, 0.22, 2.0);
    this.playBellTone(ctx, 880.0, now + 0.09, 0.55, 0.22, 2.0);
  }

  private playAnomalyShimmer(ctx: AudioContext) {
    const now = ctx.currentTime;
    this.playBellTone(ctx, 880.0, now, 0.3, 0.16, 2.0);
    this.playBellTone(ctx, 1174.66, now + 0.08, 0.35, 0.16, 2.0);
  }

  private playWaveClear(ctx: AudioContext) {
    const now = ctx.currentTime;
    const theme = this.getCurrentTheme();
    const notes = [theme.scale[3], theme.scale[5], theme.scale[6]];
    notes.forEach((n, idx) => {
      this.playBellTone(ctx, n, now + idx * 0.09, 0.45, 0.2, 2.0);
    });
  }

  private playVictoryFanfare(ctx: AudioContext) {
    const now = ctx.currentTime;
    const theme = this.getCurrentTheme();
    const notes = [theme.scale[0], theme.scale[3], theme.scale[5], theme.scale[8]];
    notes.forEach((n, idx) => {
      this.playBellTone(ctx, n, now + idx * 0.11, 0.9, 0.26, 2.0);
    });
  }

  private playDefeatSting(ctx: AudioContext) {
    const now = ctx.currentTime;
    const notes = [293.66, 261.63, 220.0];
    notes.forEach((n, idx) => {
      this.playBellTone(ctx, n, now + idx * 0.18, 0.85, 0.26, 1.5);
    });
  }
}
