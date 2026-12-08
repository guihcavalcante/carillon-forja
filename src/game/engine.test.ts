import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getKeyInstruction,
  isWordCompatibleWithLayout,
} from './layouts';
import {
  ACTS,
  getCompatiblePoolForAct,
  generateBossSequence,
} from './curriculum';
import {
  createInitialState,
  handleKeyInput,
  spawnActBoss,
  spawnWaveEnemy,
  startDailyRun,
  startEndlessRun,
  stepSimulation,
  triggerCarriageReturn,
} from './engine';

test('US-ANSI layout maps home row, symbols, and opposite-hand Shift accurately', () => {
  const fKey = getKeyInstruction('us-ansi', 'f');
  assert.ok(fKey);
  assert.equal(fKey.key.code, 'KeyF');
  assert.equal(fKey.key.homing, true);
  assert.equal(fKey.needsShift, false);
  assert.equal(fKey.finger.id, 'L_INDEX');

  // Left-hand capital 'A' requires Right Shift
  const capA = getKeyInstruction('us-ansi', 'A');
  assert.ok(capA);
  assert.equal(capA.needsShift, true);
  assert.equal(capA.shiftCode, 'ShiftRight');

  // Right-hand shifted symbol ':' (Semicolon) requires Left Shift
  const colon = getKeyInstruction('us-ansi', ':');
  assert.ok(colon);
  assert.equal(colon.key.code, 'Semicolon');
  assert.equal(colon.needsShift, true);
  assert.equal(colon.shiftCode, 'ShiftLeft');

  // ANSI backslash key
  const pipe = getKeyInstruction('us-ansi', '|');
  assert.ok(pipe);
  assert.equal(pipe.key.code, 'Backslash');
  assert.equal(pipe.shiftCode, 'ShiftLeft');
});

test('ABNT2 and Dvorak layouts adapt home row and special keys', () => {
  const cedilla = getKeyInstruction('pt-br-abnt2', 'ç');
  assert.ok(cedilla);
  assert.equal(cedilla.key.code, 'Semicolon');
  assert.equal(cedilla.key.row, 2);
  assert.equal(cedilla.finger.id, 'R_PINKY');

  // US-ANSI should NOT map ç as a direct key, so Act I pool on ANSI avoids ç
  assert.equal(getKeyInstruction('us-ansi', 'ç'), null);

  const dvorakHome = getCompatiblePoolForAct('us-dvorak', 0, 0);
  assert.ok(dvorakHome.length >= 8);
  for (const w of dvorakHome) {
    assert.equal(isWordCompatibleWithLayout('us-dvorak', w, [2], false), true, `Word ${w} must fit Dvorak home row`);
  }

  const ansiHome = getCompatiblePoolForAct('us-ansi', 0, 0);
  assert.ok(ansiHome.length >= 8);
  for (const w of ansiHome) {
    assert.equal(isWordCompatibleWithLayout('us-ansi', w, [2], false), true, `Word ${w} must fit ANSI home row`);
  }
});

test('Organic curriculum scales cleanly across all 6 Acts for US-ANSI and ABNT2', () => {
  for (const layoutId of ['us-ansi', 'pt-br-abnt2'] as const) {
    for (const act of ACTS) {
      const pool = getCompatiblePoolForAct(layoutId, act.index, 1);
      assert.ok(pool.length >= 8, `Act ${act.roman} on ${layoutId} should have >= 8 words`);
      for (const word of pool) {
        assert.equal(
          isWordCompatibleWithLayout(layoutId, word, act.allowedRows, act.allowShift),
          true,
          `Act ${act.roman} word "${word}" incompatible with ${layoutId}`
        );
      }
      const bossSeq = generateBossSequence(layoutId, act.index, 0, () => 0.25);
      assert.ok(bossSeq.length >= 5);
    }
  }
});

test('Typing locks on, damages, cracks beetle armor, and defeats enemies with combo', () => {
  const state = createInitialState('us-ansi', 0, 0, 'playing');
  const enemy = spawnWaveEnemy(state, () => 0.5, 'beetle');
  enemy.word = 'fada';

  const r1 = handleKeyInput(state, 'f');
  assert.equal(r1.hit, true);
  assert.equal(state.lockedTargetId, enemy.id);
  assert.equal(state.combo, 1);
  assert.equal(enemy.armor, 1);

  handleKeyInput(state, 'a');
  // Halfway cracked armor
  assert.equal(enemy.armor, 0);

  handleKeyInput(state, 'd');
  const r4 = handleKeyInput(state, 'a');
  assert.equal(r4.hit, true);
  assert.equal(r4.completed, true);
  assert.equal(enemy.state, 'dying');
  assert.equal(state.lockedTargetId, null);
  assert.equal(state.enemiesDefeatedTotal, 1);
  assert.ok(state.score > 0);
});

test('Mistype breaks combo and records weakest key stats', () => {
  const state = createInitialState('us-ansi', 0, 0, 'playing');
  const enemy = spawnWaveEnemy(state, () => 0.5, 'moth');
  enemy.word = 'sala';

  handleKeyInput(state, 's');
  assert.equal(state.combo, 1);

  const miss = handleKeyInput(state, 'z');
  assert.equal(miss.hit, false);
  assert.equal(state.combo, 0);
  assert.equal(state.keyMisses['a'], 1);
});

test('Carriage Return overdrive stuns enemies, clears shards, and spends full charge', () => {
  const state = createInitialState('us-ansi', 0, 0, 'playing');
  const moth = spawnWaveEnemy(state, () => 0.5, 'moth');
  moth.y = 400;
  const shard = spawnWaveEnemy(state, () => 0.5, 'shard');
  shard.y = 420;

  assert.equal(triggerCarriageReturn(state), false);
  state.carriageCharge = 100;
  assert.equal(triggerCarriageReturn(state), true);
  assert.equal(state.carriageCharge, 0);
  assert.equal(shard.state, 'dying');
  assert.ok(moth.stunTimer > 1);
  assert.ok(moth.y < 360);
});

test('Boss multi-phase defeat triggers victory and freezes summary snapshot', () => {
  const state = createInitialState('us-ansi', 0, 0, 'playing');
  const boss = spawnActBoss(state, () => 0.2);
  boss.phasesTotal = 2;
  boss.state = 'active';
  boss.sequence = 'as df';

  for (const ch of 'as df') {
    handleKeyInput(state, ch, () => 0.3);
  }
  assert.equal(boss.phaseIndex, 1);
  assert.equal(boss.state, 'phase_break');

  // Step past phase_break recovery
  stepSimulation(state, 0.05);
  state.hitstopTimer = 0;
  boss.state = 'active';
  boss.sequence = 'jk';
  for (const ch of 'jk') {
    handleKeyInput(state, ch, () => 0.3);
  }
  assert.equal(boss.state, 'defeated');
  assert.equal(state.pendingOutcome, 'victory');

  // Advance defeat/victory beat timer
  for (let i = 0; i < 25; i++) {
    stepSimulation(state, 0.04, () => 0.3);
  }
  assert.equal(state.mode, 'gameover');
  assert.equal(state.outcome, 'victory');
  assert.ok(state.frozenSummary);
  assert.equal(state.frozenSummary.bossDefeated, true);
});

test('Game survives first 3 seconds idle and reaches natural defeat if player never types', () => {
  const state = createInitialState('us-ansi', 0, 0, 'playing');
  // 3 seconds idle -> full HP still intact
  for (let i = 0; i < 60; i++) {
    stepSimulation(state, 0.05, () => 0.5);
  }
  assert.equal(state.hp, 5);
  assert.equal(state.mode, 'playing');

  // Long idle -> enemies reach Bell Core and naturally deplete HP to 0 -> gameover
  for (let i = 0; i < 1600 && state.mode === 'playing'; i++) {
    stepSimulation(state, 0.05, () => 0.5);
  }
  assert.equal(state.hp, 0);
  assert.equal(state.mode, 'gameover');
  assert.equal(state.outcome, 'defeat');
  assert.ok(state.frozenSummary);
});

test('Daily Challenge spawns exact deterministic enemy sequence and boss phases for the same UTC date', () => {
  const runA = startDailyRun('us-ansi', '2026-12-06', 0);
  const runB = startDailyRun('us-ansi', '2026-12-06', 0);

  assert.equal(runA.runType, 'daily');
  assert.equal(runA.dailyDateKey, '2026-12-06');

  const spawnedA: string[] = [];
  const spawnedB: string[] = [];
  for (let i = 0; i < 4; i++) {
    const eA = spawnWaveEnemy(runA);
    runA.enemiesSpawnedInWave++;
    const eB = spawnWaveEnemy(runB);
    runB.enemiesSpawnedInWave++;
    spawnedA.push(`${eA.archetype}:${eA.word}:${Math.round(eA.x)}`);
    spawnedB.push(`${eB.archetype}:${eB.word}:${Math.round(eB.x)}`);
  }

  assert.deepEqual(spawnedA, spawnedB);

  const bossA = spawnActBoss(runA);
  const bossB = spawnActBoss(runB);
  assert.equal(bossA.name, bossB.name);
  assert.equal(bossA.sequence, bossB.sequence);
  assert.equal(bossA.phasesTotal, 3);
});

test('Endless Mode Sentinel Boss defeat heals +1 HP and escalates to the next wave instead of ending run', () => {
  const state = startEndlessRun('us-ansi', 0);
  state.waveIndex = 4; // Wave 5 triggers Sentinel Boss
  state.hp = 3;

  const boss = spawnActBoss(state, () => 0.25);
  boss.phasesTotal = 1;
  boss.state = 'active';
  boss.sequence = 'ab';

  handleKeyInput(state, 'a', () => 0.25);
  const fin = handleKeyInput(state, 'b', () => 0.25);
  assert.equal(fin.hit, true);
  assert.equal(fin.completed, true);

  // Endless run continues! Boss cleared, HP repaired +1, wave advanced to 6 (index 5)
  assert.equal(state.mode, 'playing');
  assert.equal(state.pendingOutcome, 'none');
  assert.equal(state.boss, null);
  assert.equal(state.bossesDefeated, 1);
  assert.equal(state.hp, 4);
  assert.equal(state.waveIndex, 5);
  assert.ok(state.waveBannerText.includes('Onda 6'));
});

test('Seeded match replay reproduces exact score, HP, misses, and mid-run seek state', async () => {
  const {
    REPLAY_FIXED_DT,
    applyReplayEvent,
    buildMatchReplayTape,
    seekReplayState,
  } = await import('./replay');

  const live = createInitialState('us-ansi', 0, 0, 'playing', 'seed_replay_check_42');
  const recorded: import('./replay').ReplayInputEvent[] = [];
  let lastKeyMs = 0;

  // Simulate 360 fixed ticks (6 seconds), typing hits on spawned enemies + 1 deliberate miss
  let didMiss = false;
  let midSnapshot: { score: number; enemiesDefeated: number; simTick: number } | null = null;

  for (let i = 0; i < 360; i++) {
    const tick = live.simTick;
    if (live.enemies.length > 0 && tick % 8 === 0) {
      const target = live.enemies.find((e) => e.state !== 'dying' && e.typedCount < e.word.length);
      if (target) {
        const expected = target.word[target.typedCount];
        const charToType = !didMiss && tick >= 64 ? 'z' : expected;
        if (charToType === 'z') didMiss = true;
        const res = handleKeyInput(live, charToType);
        const nowMs = Math.round(tick * REPLAY_FIXED_DT * 1000);
        recorded.push({
          tick,
          t: tick * REPLAY_FIXED_DT,
          kind: 'key',
          char: charToType,
          code: `Key${charToType.toUpperCase()}`,
          hit: res.hit,
          expected,
          deltaMs: recorded.length === 0 ? 0 : nowMs - lastKeyMs,
        });
        lastKeyMs = nowMs;
      }
    }
    stepSimulation(live, REPLAY_FIXED_DT);
    live.events.length = 0;
    if (live.simTick === 220) {
      midSnapshot = {
        score: Math.round(live.score),
        enemiesDefeated: live.enemiesDefeatedTotal,
        simTick: live.simTick,
      };
    }
  }

  assert.ok(recorded.length >= 5, `Should have recorded keystrokes during live simulation (got ${recorded.length})`);
  assert.ok(midSnapshot);

  const tape = buildMatchReplayTape({
    seed: live.runSeed,
    runType: live.runType,
    actIndex: live.actIndex,
    dailyDateKey: live.dailyDateKey,
    layoutId: live.layoutId,
    totalTicks: live.simTick,
    events: recorded,
    summary: {
      runType: 'campaign',
      dailyDateKey: null,
      dailySeedCode: null,
      outcome: 'defeat',
      actIndex: 0,
      actRoman: 'I',
      actTitle: 'Raízes de Bronze',
      score: Math.round(live.score),
      bestScore: Math.round(live.score),
      wpm: 50,
      accuracy: 90,
      maxCombo: live.maxCombo,
      enemiesDefeated: live.enemiesDefeatedTotal,
      bossDefeated: false,
      bossesDefeated: 0,
      bossHpRemainingPct: 100,
      waveReached: 1,
      totalWaves: 2,
      elapsedSec: 3,
      weakestKeys: [],
    },
  });

  // 1. Mid-run seek must land on the exact score and enemy count at tick 220
  const seekMid = seekReplayState(tape, 220);
  assert.equal(seekMid.state.simTick, 220);
  assert.equal(Math.round(seekMid.state.score), midSnapshot.score);
  assert.equal(seekMid.state.enemiesDefeatedTotal, midSnapshot.enemiesDefeated);

  // 2. Continuing playback from seekMid to end must match full live run exactly
  let cursor = seekMid.eventCursor;
  const st = seekMid.state;
  while (st.simTick < tape.totalTicks) {
    while (cursor < tape.events.length && tape.events[cursor].tick <= st.simTick) {
      applyReplayEvent(st, tape.events[cursor]);
      cursor++;
    }
    stepSimulation(st, REPLAY_FIXED_DT);
    st.events.length = 0;
  }

  assert.equal(Math.round(st.score), Math.round(live.score));
  assert.equal(st.hp, live.hp);
  assert.equal(st.maxCombo, live.maxCombo);
  assert.equal(st.enemiesDefeatedTotal, live.enemiesDefeatedTotal);
  assert.deepEqual(st.keyMisses, live.keyMisses);
});

test('Keyboard cheat-sheet helpers resolve homing keys, finger counts, opposite-hand Shift, and layout highlights for all layouts', async () => {
  const {
    FINGER_ORDER,
    LAYOUT_ORDER,
    getKeyByCode,
    getLayoutCheatSheetSummary,
    getOppositeShiftInfo,
  } = await import('./layouts');

  for (const layoutId of LAYOUT_ORDER) {
    const summary = getLayoutCheatSheetSummary(layoutId);
    assert.equal(summary.homingLabels.length, 2, `${layoutId} must have 2 homing keys`);
    assert.ok(summary.homeRowKeys.length >= 10, `${layoutId} must have at least 10 home row keys`);
    assert.equal(summary.distinctiveKeys.length, 4, `${layoutId} must expose 4 distinctive highlights`);

    for (const highlight of summary.distinctiveKeys) {
      const lookup = getKeyByCode(layoutId, highlight.code);
      assert.ok(lookup, `${layoutId} distinctive key ${highlight.code} must exist in layout`);
    }

    for (const finger of FINGER_ORDER) {
      assert.ok(
        summary.fingerKeyCounts[finger] >= 1,
        `${layoutId} finger ${finger} must own at least 1 character key`
      );
      assert.ok(summary.fingerHomeKeys[finger].length > 0);
    }
  }

  // Spot-check layout-specific differences
  const abnt2 = getLayoutCheatSheetSummary('pt-br-abnt2');
  assert.deepEqual(abnt2.homingLabels, ['F', 'J']);
  assert.equal(abnt2.fingerHomeKeys.R_PINKY, 'Ç');
  assert.equal(getKeyByCode('pt-br-abnt2', 'Semicolon')?.unshifted, 'ç');

  const isoUk = getLayoutCheatSheetSummary('iso-uk');
  assert.equal(getKeyByCode('iso-uk', 'Digit3')?.shifted, '£');
  assert.equal(getKeyByCode('iso-uk', 'Quote')?.shifted, '@');
  assert.deepEqual(isoUk.homingLabels, ['F', 'J']);

  const dvorak = getLayoutCheatSheetSummary('us-dvorak');
  assert.deepEqual(dvorak.homingLabels, ['U', 'H']);
  assert.equal(dvorak.fingerHomeKeys.L_INDEX, 'U');
  assert.equal(dvorak.fingerHomeKeys.R_INDEX, 'H');

  // Opposite-hand Shift ergonomics rule
  const leftKey = getKeyByCode('us-ansi', 'KeyF');
  const rightKey = getKeyByCode('us-ansi', 'KeyJ');
  const spaceKey = getKeyByCode('us-ansi', 'Space');
  assert.ok(leftKey && rightKey && spaceKey);
  assert.equal(getOppositeShiftInfo(leftKey)?.shiftCode, 'ShiftRight');
  assert.equal(getOppositeShiftInfo(rightKey)?.shiftCode, 'ShiftLeft');
  assert.equal(getOppositeShiftInfo(spaceKey), null);
});


