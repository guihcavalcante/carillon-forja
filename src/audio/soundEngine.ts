import { GameEvent } from '../game/engine';

// D Dorian / Pentatonic carillon bronze bell scale (Hz)
const CARILLON_SCALE = [
  293.66, // D4
  329.63, // E4
  349.23, // F4
  440.0,  // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  698.46, // F5
  880.0,  // A5
  987.77, // B5
  1174.66, // D6
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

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
        this.masterGain.gain.value = this.muted ? 0 : 0.36;
        this.masterGain.connect(this.ctx.destination);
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

  public unlock() {
    this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, this.ctx.currentTime, 0.02);
    }
  }

  public processEvents(events: GameEvent[]) {
    if (events.length === 0 || this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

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
    if (!this.noiseBuffer || !this.masterGain) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400 * (0.92 + Math.random() * 0.16);
    filter.Q.value = 2.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(gainAmt, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.022);
  }

  private playBellTone(
    ctx: AudioContext,
    freq: number,
    now: number,
    duration: number,
    volume: number,
    overtoneRatio = 2.0
  ) {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const over = ctx.createOscillator();
    over.type = 'triangle';
    over.frequency.setValueAtTime(freq * overtoneRatio, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(volume * 0.18, now);
    overGain.gain.exponentialRampToValueAtTime(0.0005, now + duration * 0.5);

    osc.connect(env);
    over.connect(overGain);
    overGain.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    over.start(now);
    osc.stop(now + duration + 0.02);
    over.stop(now + duration + 0.02);
  }

  private playKeyHit(ctx: AudioContext, noteIndex: number, combo: number) {
    const now = ctx.currentTime;
    this.playMechanicalClick(ctx, now, 0.28);

    const comboShift = combo >= 25 ? 2 : combo >= 12 ? 1 : 0;
    const idx = Math.min(CARILLON_SCALE.length - 1, (noteIndex + comboShift) % CARILLON_SCALE.length);
    const jitter = 0.992 + Math.random() * 0.016;
    this.playBellTone(ctx, CARILLON_SCALE[idx] * jitter, now, 0.24, 0.24, 2.756);

    // Dynamic combo bass pulse every 4th beat at combo >= 8
    if (combo >= 8 && combo % 4 === 0) {
      this.playBellTone(ctx, 146.83, now, 0.36, 0.22, 1.5); // Warm D3 pulse
    }
  }

  private playMiss(ctx: AudioContext) {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.1);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.28, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(env);
    env.connect(this.masterGain);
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
    const root = combo >= 20 ? 587.33 : 440.0;
    this.playBellTone(ctx, root, now, 0.34, 0.22, 2.0);
    this.playBellTone(ctx, root * 1.5, now + 0.035, 0.38, 0.18, 2.0);
    if (combo >= 15) {
      this.playBellTone(ctx, root * 2.0, now + 0.07, 0.42, 0.14, 2.0);
    }
  }

  private playTelegraph(ctx: AudioContext, isBoss: boolean) {
    if (!this.masterGain) return;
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
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  private playCarriageReturn(ctx: AudioContext) {
    const now = ctx.currentTime;
    // Iconic typewriter bell DING!
    this.playBellTone(ctx, 2217.46, now, 0.55, 0.26, 2.756);
    // Deep cathedral brass gong
    this.playBellTone(ctx, 110.0, now + 0.05, 1.15, 0.42, 2.0);
    this.playBellTone(ctx, 220.0, now + 0.06, 0.95, 0.24, 1.5);
    this.playBellTone(ctx, 329.63, now + 0.08, 0.85, 0.18, 2.0);

    // Mechanical carriage slide noise
    if (this.noiseBuffer && this.masterGain) {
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
      env.connect(this.masterGain);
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
    this.playBellTone(ctx, 293.66, now, 0.65, 0.3, 2.0);
    this.playBellTone(ctx, 440.0, now + 0.06, 0.65, 0.25, 2.0);
    this.playBellTone(ctx, 587.33, now + 0.12, 0.7, 0.22, 2.0);
  }

  private playBellDamage(ctx: AudioContext) {
    const now = ctx.currentTime;
    // Cracked dissonant bronze beating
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
    const notes = [440, 587.33, 659.25];
    notes.forEach((n, idx) => {
      this.playBellTone(ctx, n, now + idx * 0.09, 0.45, 0.2, 2.0);
    });
  }

  private playVictoryFanfare(ctx: AudioContext) {
    const now = ctx.currentTime;
    const notes = [293.66, 440.0, 587.33, 880.0];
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
