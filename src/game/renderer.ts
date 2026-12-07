import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BossEntity,
  EnemyEntity,
  GameEngineState,
  GameEvent,
} from './engine';
import {
  CANVAS_PALETTES,
  CanvasPaletteId,
  ParticleDensity,
  ShakeIntensity,
  getShakeScale,
} from './settings';

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'spark' | 'ring' | 'dust';
}

interface AmbientMote {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

const PARTICLE_POOL_SIZE = 280;
const AMBIENT_MOTE_COUNT = 38;

export class CarillonRenderer {
  private particles: PooledParticle[];
  private particleCursor = 0;
  private motes: AmbientMote[];
  private astrolabeAngle = 0;
  private titleCenterOffset = 0; // Smooth damp between Title focal X and Playing focal X
  private bgCacheCanvas: HTMLCanvasElement | null = null;
  private bgCacheW = 0;
  private bgCacheH = 0;
  private bgCacheTitle = false;
  private bgCachePalette: CanvasPaletteId = 'obsidian-brass';
  private canvasPalette: CanvasPaletteId = 'obsidian-brass';
  private shakeIntensity: ShakeIntensity = 'normal';
  private particleDensity: ParticleDensity = 'high';

  public setVisualSettings(settings: {
    canvasPalette: CanvasPaletteId;
    shakeIntensity: ShakeIntensity;
    particleDensity: ParticleDensity;
  }) {
    this.canvasPalette = settings.canvasPalette;
    this.shakeIntensity = settings.shakeIntensity;
    this.particleDensity = settings.particleDensity;
  }

  constructor() {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      life: 0,
      maxLife: 0.4,
      color: '#F2CF83',
      shape: 'spark',
    }));

    this.motes = Array.from({ length: AMBIENT_MOTE_COUNT }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: ((i * 353) % 1000) / 1000,
      r: 0.8 + (i % 4) * 0.55,
      vy: -8 - (i % 5) * 4,
      vx: ((i % 7) - 3) * 2.2,
      alpha: 0.12 + (i % 4) * 0.08,
      phase: i * 0.9,
    }));
  }

  private ensureBgCache(width: number, height: number, isTitle: boolean) {
    if (
      this.bgCacheCanvas &&
      this.bgCacheW === width &&
      this.bgCacheH === height &&
      this.bgCacheTitle === isTitle &&
      this.bgCachePalette === this.canvasPalette
    ) {
      return;
    }
    if (typeof document === 'undefined') return;
    if (!this.bgCacheCanvas) {
      this.bgCacheCanvas = document.createElement('canvas');
    }
    this.bgCacheCanvas.width = Math.max(1, Math.floor(width));
    this.bgCacheCanvas.height = Math.max(1, Math.floor(height));
    this.bgCacheW = width;
    this.bgCacheH = height;
    this.bgCacheTitle = isTitle;
    this.bgCachePalette = this.canvasPalette;

    const palette = CANVAS_PALETTES[this.canvasPalette] ?? CANVAS_PALETTES['obsidian-brass'];
    const bctx = this.bgCacheCanvas.getContext('2d');
    if (!bctx) return;
    const bgGrad = bctx.createRadialGradient(
      width * (isTitle ? 0.66 : 0.5),
      height * (isTitle ? 0.5 : 0.64),
      40,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.85
    );
    bgGrad.addColorStop(0, palette.bgInner);
    bgGrad.addColorStop(0.55, palette.bgMid);
    bgGrad.addColorStop(1, palette.bgOuter);
    bctx.fillStyle = bgGrad;
    bctx.fillRect(0, 0, width, height);
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    shape: 'spark' | 'ring' | 'dust' = 'spark'
  ) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.shape = shape;
  }

  public emitFromEvents(events: GameEvent[]) {
    const densityMult = this.particleDensity === 'reduced' ? 0.45 : 1;
    for (const ev of events) {
      const x = ev.x ?? 500;
      const y = ev.y ?? 320;
      if (ev.type === 'key_hit') {
        const hitCount = Math.max(2, Math.round(6 * densityMult));
        for (let i = 0; i < hitCount; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 55 + Math.random() * 140;
          this.spawnParticle(
            x,
            y,
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            2 + Math.random() * 2.5,
            0.25 + Math.random() * 0.22,
            i % 2 === 0 ? '#F2CF83' : '#45B89A',
            'spark'
          );
        }
      } else if (ev.type === 'enemy_ko' || ev.type === 'armor_crack') {
        const baseCount = ev.type === 'enemy_ko' ? 20 : 12;
        const count = Math.max(5, Math.round(baseCount * densityMult));
        const mainColor =
          ev.archetype === 'spark'
            ? '#45B89A'
            : ev.type === 'armor_crack'
              ? '#D4A855'
              : '#F2CF83';
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 2 * i) / count + Math.random() * 0.25;
          const sp = 85 + Math.random() * 210;
          this.spawnParticle(
            x,
            y,
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            2.4 + Math.random() * 3.2,
            0.35 + Math.random() * 0.35,
            i % 3 === 0 ? '#F2ECE0' : mainColor,
            'spark'
          );
        }
      } else if (ev.type === 'boss_phase_break' || ev.type === 'boss_defeat') {
        const count = ev.type === 'boss_defeat' ? 42 : 26;
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 90 + Math.random() * 320;
          this.spawnParticle(
            x,
            y,
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            3 + Math.random() * 4.5,
            0.45 + Math.random() * 0.55,
            i % 3 === 0 ? '#E05344' : '#F2CF83',
            'spark'
          );
        }
      } else if (ev.type === 'bell_damage') {
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 80 + Math.random() * 220;
          this.spawnParticle(
            x,
            y,
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            2.8 + Math.random() * 3.5,
            0.35 + Math.random() * 0.35,
            '#E05344',
            'spark'
          );
        }
      } else if (ev.type === 'carriage_return') {
        for (let i = 0; i < 36; i++) {
          const a = (Math.PI * 2 * i) / 36;
          const sp = 180 + Math.random() * 240;
          this.spawnParticle(
            x,
            y,
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            2.6 + Math.random() * 3.4,
            0.48 + Math.random() * 0.4,
            i % 2 === 0 ? '#F2CF83' : '#F2ECE0',
            'spark'
          );
        }
      } else if (ev.type === 'key_miss') {
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
          const sp = 40 + Math.random() * 80;
          this.spawnParticle(
            x,
            y - 20,
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            2 + Math.random() * 2,
            0.22 + Math.random() * 0.14,
            '#E05344',
            'dust'
          );
        }
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: GameEngineState,
    dt: number,
    keyboardReservedPx: number
  ) {
    const isActiveArena = state.mode === 'playing' || state.mode === 'replay';
    this.astrolabeAngle += dt * (isActiveArena ? 0.16 + state.multiplier * 0.025 : 0.11);

    // Smoothly shift centerpiece right in Title screen for negative-space composition on left
    const targetOffset = state.mode === 'title' ? 0.16 : 0;
    this.titleCenterOffset += (targetOffset - this.titleCenterOffset) * Math.min(1, dt * 6);

    // Update particles in-place
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.18, dt);
      p.vy *= Math.pow(0.18, dt);
    }

    // 1. Cached Obsidian Lacquer Background
    this.ensureBgCache(width, height, state.mode === 'title');
    if (this.bgCacheCanvas) {
      ctx.drawImage(this.bgCacheCanvas, 0, 0, width, height);
    } else {
      ctx.fillStyle = '#111318';
      ctx.fillRect(0, 0, width, height);
    }

    // Subtle Eclipse / Golden Anomaly atmospheric tint
    if (state.anomalyTimer > 0 && isActiveArena) {
      const a = Math.min(1, state.anomalyTimer / 1.5) * 0.12;
      ctx.fillStyle = `rgba(69, 184, 154, ${a})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Ambient floating brass dust motes across full viewport
    const palette = CANVAS_PALETTES[this.canvasPalette] ?? CANVAS_PALETTES['obsidian-brass'];
    const moteLimit = this.particleDensity === 'reduced' ? 16 : this.motes.length;
    for (let i = 0; i < moteLimit; i++) {
      const m = this.motes[i];
      m.y += (m.vy * dt) / Math.max(400, height);
      m.x += (m.vx * dt) / Math.max(600, width);
      if (m.y < -0.02) m.y = 1.02;
      if (m.x < -0.02) m.x = 1.02;
      if (m.x > 1.02) m.x = -0.02;
      const pulse = 0.65 + 0.35 * Math.sin(this.astrolabeAngle * 6 + m.phase);
      ctx.fillStyle = `rgba(${palette.moteRgb}, ${(m.alpha * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x * width, m.y * height, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compute world-to-screen transform keeping full arena cleanly above the keyboard dock
    const playAreaH = Math.max(280, height - keyboardReservedPx);
    const scale = Math.min(width / ARENA_WIDTH, playAreaH / ARENA_HEIGHT);
    const offsetX = (width - ARENA_WIDTH * scale) * 0.5 + width * this.titleCenterOffset;
    const offsetY = (playAreaH - ARENA_HEIGHT * scale) * 0.5;

    // Trauma-squared screen shake (respects user intensity setting)
    const shakeMag = state.trauma * state.trauma * 14 * getShakeScale(this.shakeIntensity);
    const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

    ctx.save();
    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);

    // 2. Engraved Brass Astrolabe Rings centered on the Bell Core (or mid-height on Title)
    const hubX = state.bellX;
    const hubY = state.mode === 'title' ? ARENA_HEIGHT * 0.5 : state.bellY;
    this.drawAstrolabeRings(ctx, hubX, hubY, state);

    // 3. Shockwaves
    for (const sw of state.shockwaves) {
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Targeting Filaments & Firing Beams
    if (state.mode !== 'title') {
      this.drawTargetingGuides(ctx, state);
    }

    for (const b of state.beams) {
      const t = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = t * 0.92;
      ctx.lineWidth = 2.5 + t * 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.fromX, b.fromY);
      ctx.lineTo(b.toX, b.toY);
      ctx.stroke();

      ctx.strokeStyle = '#FFF9EC';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(b.fromX, b.fromY);
      ctx.lineTo(b.toX, b.toY);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Golden Bell Core
    this.drawBellCore(ctx, hubX, hubY, state);

    // 6. Boss Automaton & Enemies (when playing / paused / gameover)
    if (state.mode !== 'title') {
      if (state.boss && state.boss.state !== 'defeated') {
        this.drawBoss(ctx, state.boss, state.lockedTargetId === 'boss');
      }

      // Draw enemies first, then word plaques on top so plaques are never obscured!
      for (const e of state.enemies) {
        this.drawEnemyBody(ctx, e, state.lockedTargetId === e.id, state.bellX, state.bellY);
      }

      for (const e of state.enemies) {
        if (e.state !== 'dying') {
          this.drawEnemyWordPlaque(ctx, e, state.lockedTargetId === e.id);
        }
      }

      if (state.boss && state.boss.state !== 'defeated') {
        this.drawBossWordPlaque(ctx, state.boss, state.lockedTargetId === 'boss');
      }
    }

    // 7. Pooled Particles
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'spark') {
        ctx.translate(p.x, p.y);
        const angle = Math.atan2(p.vy, p.vx);
        ctx.rotate(angle);
        ctx.fillRect(-p.size * 1.6, -p.size * 0.45, p.size * 3.2, p.size * 0.9);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Floating Score / Combat Callouts
    for (const c of state.callouts) {
      const alpha = Math.min(1, (c.life / c.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(14 * c.scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(13, 15, 20, 0.9)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    // 9. Wave / Boss Banner inside arena
    if (isActiveArena && state.waveBannerTimer > 0) {
      const alpha = Math.min(1, state.waveBannerTimer * 1.4, (2.6 - state.waveBannerTimer) * 3 + 0.2);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.font = '600 22px "Fraunces", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(13, 15, 20, 0.88)';
      ctx.strokeText(state.waveBannerText, ARENA_WIDTH * 0.5, 92);
      ctx.fillStyle = '#F2CF83';
      ctx.fillText(state.waveBannerText, ARENA_WIDTH * 0.5, 92);
      ctx.restore();
    }

    ctx.restore();

    // 10. Peripheral low-HP crimson vignette (gaze-routed warning)
    if (isActiveArena && state.hp <= 2 && state.hp > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.astrolabeAngle * 14);
      const intensity = state.hp === 1 ? 0.26 + pulse * 0.14 : 0.12 + pulse * 0.06;
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.34,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      vig.addColorStop(0, 'rgba(224, 83, 68, 0)');
      vig.addColorStop(1, `rgba(224, 83, 68, ${intensity.toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }
  }

  private drawAstrolabeRings(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    state: GameEngineState
  ) {
    const radii = state.mode === 'title' ? [125, 215, 310] : [130, 265, 415];

    ctx.save();
    // Radial spoke guidelines
    ctx.strokeStyle = 'rgba(184, 146, 90, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + this.astrolabeAngle * 0.25;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
      ctx.lineTo(cx + Math.cos(a) * radii[2], cy + Math.sin(a) * radii[2]);
      ctx.stroke();
    }

    radii.forEach((r, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const rot = this.astrolabeAngle * dir * (1 - idx * 0.22);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      ctx.strokeStyle =
        idx === 0
          ? 'rgba(212, 168, 85, 0.22)'
          : idx === 1
            ? 'rgba(184, 146, 90, 0.14)'
            : 'rgba(184, 146, 90, 0.1)';
      ctx.lineWidth = idx === 0 ? 1.4 : 1;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Engraved brass clockwork ticks
      const ticks = idx === 0 ? 24 : idx === 1 ? 36 : 48;
      for (let t = 0; t < ticks; t++) {
        const a = (Math.PI * 2 * t) / ticks;
        const len = t % 4 === 0 ? 9 : 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - len), Math.sin(a) * (r - len));
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }

      if (idx === 1) {
        const numerals = ['XII', 'III', 'VI', 'IX'];
        ctx.font = '600 10px "Fraunces", Georgia, serif';
        ctx.fillStyle = 'rgba(212, 168, 85, 0.24)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        numerals.forEach((num, nIdx) => {
          const a = -Math.PI / 2 + (Math.PI / 2) * nIdx;
          ctx.save();
          ctx.translate(Math.cos(a) * (r - 18), Math.sin(a) * (r - 18));
          ctx.rotate(a + Math.PI / 2);
          ctx.fillText(num, 0, 0);
          ctx.restore();
        });
      }
      ctx.restore();
    });

    // Subtle breathing pendulum cadence ring around the Bell Core
    if (state.mode === 'playing' || state.mode === 'replay') {
      const beatWave = Math.sin(state.rhythmPhase * Math.PI);
      const pulseR = 62 + beatWave * 14;
      ctx.strokeStyle = `rgba(212, 168, 85, ${(0.12 + beatWave * 0.14).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBellCore(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    state: GameEngineState
  ) {
    ctx.save();
    ctx.translate(cx, cy);

    const scaleBoost = 1 + state.bellPulse * 0.12;
    const isTitle = state.mode === 'title';
    const baseScale = isTitle ? 1.65 : 1;
    ctx.scale(baseScale * scaleBoost, baseScale * scaleBoost);

    // Outer resonance aura
    const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, 62);
    if (state.bellHitFlash > 0) {
      aura.addColorStop(0, 'rgba(224, 83, 68, 0.55)');
      aura.addColorStop(1, 'rgba(224, 83, 68, 0)');
    } else {
      aura.addColorStop(0, `rgba(242, 207, 131, ${(0.28 + state.bellPulse * 0.2).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(212, 168, 85, 0)');
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();

    // Carriage Return Overdrive Arc (around the Bell Core during play)
    if (!isTitle) {
      ctx.strokeStyle = 'rgba(242, 236, 224, 0.12)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 48, Math.PI * 0.85, Math.PI * 2.15);
      ctx.stroke();

      if (state.carriageCharge > 0) {
        const pct = Math.min(1, state.carriageCharge / 100);
        const startA = Math.PI * 0.85;
        const endA = startA + Math.PI * 1.3 * pct;
        ctx.strokeStyle = state.carriageCharge >= 100 ? '#45B89A' : '#E6B450';
        ctx.lineWidth = state.carriageCharge >= 100 ? 5.5 : 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 48, startA, endA);
        ctx.stroke();
      }
    }

    // Rotating gear crown behind the Bell
    ctx.save();
    ctx.rotate(-this.astrolabeAngle * 1.8);
    ctx.strokeStyle = state.bellHitFlash > 0 ? '#E05344' : '#B8925A';
    ctx.fillStyle = '#1C202A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const teeth = 12;
    for (let i = 0; i < teeth * 2; i++) {
      const a = (Math.PI * 2 * i) / (teeth * 2);
      const r = i % 2 === 0 ? 38 : 31;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Stylized Clockwork Bronze Bell Silhouette
    ctx.fillStyle = state.bellHitFlash > 0 ? '#F8D4CF' : '#D4A855';
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.bezierCurveTo(16, -22, 19, -4, 24, 12);
    ctx.lineTo(27, 17);
    ctx.lineTo(-27, 17);
    ctx.lineTo(-24, 12);
    ctx.bezierCurveTo(-19, -4, -16, -22, 0, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular ivory highlight on bell crown
    ctx.strokeStyle = 'rgba(255, 248, 228, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -17);
    ctx.quadraticCurveTo(-12, -4, -14, 10);
    ctx.stroke();

    // Bell clapper
    const clapperSwing = Math.sin(state.rhythmPhase * Math.PI * 2) * (3 + state.bellPulse * 5);
    ctx.fillStyle = '#F2ECE0';
    ctx.beginPath();
    ctx.arc(clapperSwing, 21, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ready Overdrive prompt directly beneath bell
    if (!isTitle && state.carriageCharge >= 100) {
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#45B89A';
      ctx.fillText('ENTER · RETORNO DE CARRO', 0, 66);
    }

    ctx.restore();
  }

  private drawTargetingGuides(ctx: CanvasRenderingContext2D, state: GameEngineState) {
    let tx: number | null = null;
    let ty: number | null = null;

    if (state.lockedTargetId === 'boss' && state.boss && state.boss.state !== 'defeated') {
      tx = state.boss.x;
      ty = state.boss.y + 42;
    } else if (typeof state.lockedTargetId === 'number') {
      const target = state.enemies.find((e) => e.id === state.lockedTargetId && e.state !== 'dying');
      if (target) {
        tx = target.x;
        ty = target.y;
      }
    }

    if (tx !== null && ty !== null) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(242, 207, 131, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(state.bellX, state.bellY - 18);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawEnemyBody(
    ctx: CanvasRenderingContext2D,
    e: EnemyEntity,
    isLocked: boolean,
    bellX: number,
    bellY: number
  ) {
    const dyingAlpha = e.state === 'dying' ? Math.max(0, e.deathTimer / 0.34) : 1;
    const dyingScale = e.state === 'dying' ? 1 + (1 - dyingAlpha) * 0.45 : 1;

    ctx.save();
    ctx.globalAlpha = dyingAlpha;

    // Draw telegraph sight-line BEFORE translating for obelisk or beetle
    if (e.state === 'winding_up' && e.telegraphProgress > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(224, 83, 68, ${(0.35 + e.telegraphProgress * 0.6).toFixed(3)})`;
      ctx.lineWidth = 1.5 + e.telegraphProgress * 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(bellX, bellY);
      ctx.stroke();

      // Expanding warning ring around enemy
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, 26 + (1 - e.telegraphProgress) * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.translate(e.x, e.y);
    ctx.scale(dyingScale, dyingScale);

    // Locked-on brass reticle ring
    if (isLocked && e.state !== 'dying') {
      ctx.strokeStyle = '#F2CF83';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.stroke();
    }

    const flash = e.hitFlash > 0;

    if (e.archetype === 'moth') {
      const flap = Math.sin(e.age * 16 + e.id) * 0.35;
      ctx.fillStyle = flash ? '#FFFFFF' : '#262C3B';
      ctx.strokeStyle = flash ? '#F2CF83' : isLocked ? '#F2CF83' : '#C8A15A';
      ctx.lineWidth = 2;
      // Left wing
      ctx.save();
      ctx.rotate(-0.2 + flap);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-24, -18, -22, 6);
      ctx.quadraticCurveTo(-12, 12, 0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Right wing
      ctx.save();
      ctx.rotate(0.2 - flap);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(24, -18, 22, 6);
      ctx.quadraticCurveTo(12, 12, 0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Body core
      ctx.fillStyle = flash ? '#FFFFFF' : '#F2CF83';
      ctx.beginPath();
      ctx.arc(0, 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.archetype === 'beetle') {
      // Heavy iron-plated hexagon
      ctx.fillStyle = flash
        ? '#FFFFFF'
        : e.state === 'winding_up' || e.state === 'lunging'
          ? '#6B2420'
          : '#242936';
      ctx.strokeStyle = flash
        ? '#FFFFFF'
        : e.armor > 0
          ? '#D4A855'
          : '#E05344';
      ctx.lineWidth = e.armor > 0 ? 3.2 : 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 - Math.PI / 6;
        const r = 21;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner armor chevron if armor intact
      if (e.armor > 0) {
        ctx.strokeStyle = '#F2CF83';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-10, -4);
        ctx.lineTo(0, 7);
        ctx.lineTo(10, -4);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#E05344';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.archetype === 'pendulum') {
      // Swinging crescent clockwork blade
      ctx.rotate(e.age * 2.5 * e.orbitDir);
      ctx.fillStyle = flash ? '#FFFFFF' : '#2C2434';
      ctx.strokeStyle = flash ? '#FFFFFF' : '#E08B53';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0.35, Math.PI * 1.65);
      ctx.quadraticCurveTo(-5, 0, Math.cos(0.35) * 19, Math.sin(0.35) * 19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F2CF83';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.archetype === 'obelisk') {
      // Tall angular monolith
      ctx.fillStyle = flash ? '#FFFFFF' : '#1E2330';
      ctx.strokeStyle =
        e.state === 'winding_up' ? '#E05344' : isLocked ? '#F2CF83' : '#9B89B3';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(16, -6);
      ctx.lineTo(12, 22);
      ctx.lineTo(-12, 22);
      ctx.lineTo(-16, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = e.state === 'winding_up' ? '#E05344' : '#F2CF83';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
    } else if (e.archetype === 'shard') {
      ctx.fillStyle = flash ? '#FFFFFF' : '#E05344';
      ctx.strokeStyle = '#F2ECE0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.archetype === 'spark') {
      // Golden Verdigris bonus star
      ctx.rotate(e.age * 3);
      ctx.fillStyle = flash ? '#FFFFFF' : '#45B89A';
      ctx.strokeStyle = '#F2CF83';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const r = i % 2 === 0 ? 18 : 7;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Stunned ring cue
    if (e.stunTimer > 0) {
      ctx.strokeStyle = '#45B89A';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawEnemyWordPlaque(
    ctx: CanvasRenderingContext2D,
    e: EnemyEntity,
    isLocked: boolean
  ) {
    ctx.save();
    ctx.font = '700 17px "JetBrains Mono", monospace';
    const textW = ctx.measureText(e.word).width;
    const padX = 12;
    const boxW = Math.max(38, textW + padX * 2);
    const boxH = 30;
    const px = Math.max(boxW / 2 + 8, Math.min(ARENA_WIDTH - boxW / 2 - 8, e.x));
    const py = e.y - 38;

    // Dark lacquer plaque
    ctx.fillStyle = isLocked ? 'rgba(22, 26, 36, 0.98)' : 'rgba(14, 17, 24, 0.92)';
    ctx.strokeStyle = isLocked
      ? '#F2CF83'
      : e.archetype === 'shard' || e.state === 'winding_up'
        ? '#E05344'
        : e.archetype === 'spark'
          ? '#45B89A'
          : 'rgba(184, 146, 90, 0.55)';
    ctx.lineWidth = isLocked ? 2.2 : 1.3;

    this.roundRect(ctx, px - boxW / 2, py - boxH / 2, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    // Render characters individually: typed (verdigris), next (gold + caret), remaining (ivory)
    const startX = px - textW / 2;
    let cursorX = startX;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    for (let i = 0; i < e.word.length; i++) {
      const ch = e.word[i];
      const cw = ctx.measureText(ch).width;
      if (i < e.typedCount) {
        ctx.fillStyle = '#45B89A';
      } else if (i === e.typedCount) {
        ctx.fillStyle = isLocked ? '#F2CF83' : '#FFF8E8';
      } else {
        ctx.fillStyle = '#D7D0C3';
      }
      ctx.fillText(ch, cursorX, py + 1);

      // Underline next expected character when locked or single-glyph shard
      if (i === e.typedCount && (isLocked || e.word.length === 1)) {
        ctx.fillStyle = '#F2CF83';
        ctx.fillRect(cursorX, py + 10, cw, 2.2);
      }
      cursorX += cw;
    }

    ctx.restore();
  }

  private drawBoss(ctx: CanvasRenderingContext2D, boss: BossEntity, isLocked: boolean) {
    ctx.save();
    const shakeX = boss.shakeOffset > 0 ? (Math.random() * 2 - 1) * boss.shakeOffset : 0;
    ctx.translate(boss.x + shakeX, boss.y);

    // Telegraph warning arc
    if (boss.state === 'telegraphing') {
      ctx.save();
      ctx.strokeStyle = `rgba(224, 83, 68, ${(0.35 + boss.telegraphProgress * 0.6).toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 74 + (1 - boss.telegraphProgress) * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const flash = boss.hitFlash > 0;

    // Left & right interlocking clockwork side gears
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 68, -6);
      ctx.rotate(boss.gearAngle * side * 1.4);
      ctx.fillStyle = flash ? '#FFFFFF' : '#1E2330';
      ctx.strokeStyle = '#B8925A';
      ctx.lineWidth = 2.2;
      this.drawGear(ctx, 32, 24, 10);
      ctx.restore();
    }

    // Main central gear ring
    ctx.save();
    ctx.rotate(-boss.gearAngle * 0.8);
    ctx.fillStyle = flash ? '#FFFFFF' : '#181C26';
    ctx.strokeStyle = isLocked ? '#F2CF83' : '#D4A855';
    ctx.lineWidth = 2.8;
    this.drawGear(ctx, 62, 52, 16);
    ctx.restore();

    // Armored Cast-Iron Faceplate
    ctx.fillStyle = flash ? '#FFF4DC' : '#242A38';
    ctx.strokeStyle = boss.state === 'telegraphing' ? '#E05344' : '#D4A855';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(42, -16);
    ctx.lineTo(32, 34);
    ctx.lineTo(0, 48);
    ctx.lineTo(-32, 34);
    ctx.lineTo(-42, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Automaton Eye Core
    const eyeColor =
      boss.state === 'telegraphing'
        ? '#E05344'
        : boss.state === 'phase_break'
          ? '#45B89A'
          : '#F2CF83';
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111318';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawBossWordPlaque(
    ctx: CanvasRenderingContext2D,
    boss: BossEntity,
    isLocked: boolean
  ) {
    if (boss.state === 'entering' || boss.state === 'phase_break') return;
    ctx.save();
    ctx.font = '700 20px "JetBrains Mono", monospace';
    const displayChars = boss.sequence.split('').map((c) => (c === ' ' ? '␣' : c));
    const displayStr = displayChars.join('');
    const textW = ctx.measureText(displayStr).width;
    const padX = 20;
    const boxW = Math.max(120, textW + padX * 2);
    const boxH = 42;
    const px = boss.x;
    const py = boss.y + 78;

    ctx.fillStyle = 'rgba(14, 17, 24, 0.96)';
    ctx.strokeStyle = isLocked
      ? '#F2CF83'
      : boss.state === 'telegraphing'
        ? '#E05344'
        : '#B8925A';
    ctx.lineWidth = isLocked ? 2.5 : 1.8;

    this.roundRect(ctx, px - boxW / 2, py - boxH / 2, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    let cursorX = px - textW / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    for (let i = 0; i < displayChars.length; i++) {
      const ch = displayChars[i];
      const cw = ctx.measureText(ch).width;
      const isSpace = boss.sequence[i] === ' ';
      if (i < boss.typedCount) {
        ctx.fillStyle = '#45B89A';
      } else if (i === boss.typedCount) {
        ctx.fillStyle = '#F2CF83';
      } else {
        ctx.fillStyle = isSpace ? 'rgba(215, 208, 195, 0.45)' : '#F2ECE0';
      }
      ctx.fillText(ch, cursorX, py + 1);

      if (i === boss.typedCount) {
        ctx.fillStyle = '#F2CF83';
        ctx.fillRect(cursorX, py + 13, cw, 2.8);
      }
      cursorX += cw;
    }
    ctx.restore();
  }

  private drawGear(
    ctx: CanvasRenderingContext2D,
    outerR: number,
    innerR: number,
    teeth: number
  ) {
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (Math.PI * 2 * i) / (teeth * 2);
      const r = i % 2 === 0 ? outerR : innerR;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
