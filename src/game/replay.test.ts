import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeReplayBottlenecks,
  buildMatchReplayTape,
  formatReplayTime,
  ReplayInputEvent,
} from './replay';
import { FrozenRunSummary } from './engine';

const SAMPLE_SUMMARY: FrozenRunSummary = {
  runType: 'campaign',
  dailyDateKey: null,
  dailySeedCode: null,
  outcome: 'victory',
  actIndex: 0,
  actRoman: 'I',
  actTitle: 'Raízes de Bronze',
  score: 3200,
  bestScore: 3200,
  wpm: 74,
  accuracy: 91,
  maxCombo: 22,
  enemiesDefeated: 12,
  bossDefeated: true,
  bossesDefeated: 1,
  bossHpRemainingPct: 0,
  waveReached: 2,
  totalWaves: 2,
  elapsedSec: 34,
  weakestKeys: [{ char: 'k', misses: 2 }],
};

test('analyzeReplayBottlenecks identifies accuracy errors, miss streaks, and rhythm hesitations', () => {
  const events: ReplayInputEvent[] = [
    { tick: 60, t: 1.0, kind: 'key', char: 'f', code: 'KeyF', hit: true, expected: 'f', deltaMs: 0 },
    { tick: 72, t: 1.2, kind: 'key', char: 'a', code: 'KeyA', hit: true, expected: 'a', deltaMs: 200 },
    // Hesitation > 850ms
    { tick: 144, t: 2.4, kind: 'key', char: 'd', code: 'KeyD', hit: true, expected: 'd', deltaMs: 1200 },
    // 2 consecutive misses (miss streak + 2 miss markers)
    { tick: 162, t: 2.7, kind: 'key', char: 'z', code: 'KeyZ', hit: false, expected: 'a', deltaMs: 300 },
    { tick: 174, t: 2.9, kind: 'key', char: 'x', code: 'KeyX', hit: false, expected: 'a', deltaMs: 200 },
    { tick: 186, t: 3.1, kind: 'key', char: 'a', code: 'KeyA', hit: true, expected: 'a', deltaMs: 200 },
  ];

  const diag = analyzeReplayBottlenecks(events);
  assert.equal(diag.totalKeystrokes, 6);
  assert.equal(diag.hits, 4);
  assert.equal(diag.misses, 2);
  assert.ok(diag.avgIntervalMs > 0);
  assert.ok(diag.bottlenecks.some((b) => b.kind === 'hesitation' && b.tick === 144));
  assert.ok(diag.bottlenecks.some((b) => b.kind === 'miss_streak' && b.tick === 162));
  assert.equal(diag.bottlenecks.filter((b) => b.kind === 'miss').length, 2);
});

test('buildMatchReplayTape constructs complete tape and formats replay timestamps cleanly', () => {
  const tape = buildMatchReplayTape({
    seed: 'run_seed_42',
    runType: 'campaign',
    actIndex: 0,
    dailyDateKey: null,
    layoutId: 'us-ansi',
    totalTicks: 300,
    events: [
      { tick: 30, t: 0.5, kind: 'key', char: 'a', code: 'KeyA', hit: true, expected: 'a', deltaMs: 0 },
    ],
    summary: SAMPLE_SUMMARY,
    nowMs: 1700000000000,
  });

  assert.equal(tape.durationSec, 5);
  assert.equal(tape.title, 'Ato I · Raízes de Bronze');
  assert.equal(tape.diagnostics.hits, 1);
  assert.equal(formatReplayTime(0), '0:00.0');
  assert.equal(formatReplayTime(65.46), '1:05.4');
});
