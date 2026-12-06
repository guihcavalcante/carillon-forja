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
