import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeededRng,
  formatResetCountdown,
  generateDailyChallenge,
  getDailyDateKey,
  getEndlessWaveConfig,
  getMsUntilNextDailyReset,
} from './modes';

test('Seeded PRNG and Daily Challenge generator are 100% deterministic for the same UTC date', () => {
  const rngA = createSeededRng('2026-12-06');
  const rngB = createSeededRng('2026-12-06');
  const seqA = Array.from({ length: 12 }, () => rngA());
  const seqB = Array.from({ length: 12 }, () => rngB());
  assert.deepEqual(seqA, seqB);

  const dailyA = generateDailyChallenge('2026-12-06', 'us-ansi');
  const dailyB = generateDailyChallenge('2026-12-06', 'us-ansi');
  const dailyNext = generateDailyChallenge('2026-12-07', 'us-ansi');

  assert.deepEqual(dailyA, dailyB);
  assert.notEqual(dailyA.seedCode, dailyNext.seedCode);
  assert.equal(dailyA.wavesCount, 3);
  assert.equal(dailyA.waveEnemies.length, 3);
  assert.equal(dailyA.waveEnemies[0].length, dailyA.enemiesPerWave);
  assert.equal(dailyA.bossPhases.length, 3);
  assert.ok(dailyA.previewWords.length >= 4);
});

test('UTC date key and reset countdown compute cleanly', () => {
  const sample = new Date('2026-12-06T22:30:15.000Z');
  assert.equal(getDailyDateKey(sample), '2026-12-06');
  const ms = getMsUntilNextDailyReset(sample);
  assert.equal(formatResetCountdown(ms), '01:29:45');
});

test('Endless Mode escalates speed, spawn rate, vocabulary tier, and Sentinel Bosses every 5 waves', () => {
  const w1 = getEndlessWaveConfig(0);
  const w5 = getEndlessWaveConfig(4);
  const w10 = getEndlessWaveConfig(9);
  const w15 = getEndlessWaveConfig(14);

  assert.equal(w1.waveNumber, 1);
  assert.equal(w1.isBossAfterWave, false);

  assert.ok(w5.baseSpeed > w1.baseSpeed);
  assert.ok(w5.spawnInterval < w1.spawnInterval);
  assert.ok(w5.enemiesPerWave > w1.enemiesPerWave);
  assert.equal(w5.isBossAfterWave, true);
  assert.equal(w5.effectiveActIndex, 3);

  assert.ok(w10.baseSpeed > w5.baseSpeed);
  assert.ok(w10.spawnInterval < w5.spawnInterval);
  assert.equal(w10.isBossAfterWave, true);
  assert.equal(w10.effectiveActIndex, 4);

  assert.ok(w15.baseSpeed >= w10.baseSpeed);
  assert.equal(w15.isBossAfterWave, true);
  assert.equal(w15.effectiveActIndex, 5);
  assert.ok(w15.bossPhases >= w5.bossPhases);
});
