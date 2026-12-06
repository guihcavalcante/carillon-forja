import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLeaderboardSlotId,
  evaluateCreateInvariant,
  evaluateListQueryInvariant,
  evaluateUpdateInvariant,
  isBetterLeaderboardRun,
  sanitizePlayerName,
  sortLeaderboardEntries,
  LeaderboardEntryRecord,
} from './leaderboardValidation';

const SERVER_TIME = Symbol('request.time');

function makeValidPayload(uid = 'user_alpha_123', actIndex = 0): Record<string, unknown> {
  return {
    userId: uid,
    playerName: 'Mestre Bronze',
    score: 2450,
    wpm: 88,
    accuracy: 97,
    maxCombo: 42,
    actIndex,
    actRoman: 'I',
    layoutId: 'us-ansi',
    outcome: 'victory',
    isPublic: true,
    createdAt: SERVER_TIME,
    updatedAt: SERVER_TIME,
  };
}

test('Valid verified player create & personal-best update succeed', () => {
  const auth = { uid: 'user_alpha_123', emailVerified: true };
  const payload = makeValidPayload(auth.uid, 0);
  const slotId = buildLeaderboardSlotId(auth.uid, 0);

  const createRes = evaluateCreateInvariant(auth, slotId, payload, SERVER_TIME);
  assert.equal(createRes.allowed, true);

  const updated = {
    ...payload,
    wpm: 102,
    accuracy: 99,
    score: 3600,
    updatedAt: SERVER_TIME,
  };
  const updateRes = evaluateUpdateInvariant(auth, slotId, payload, updated, SERVER_TIME);
  assert.equal(updateRes.allowed, true);
});

test('Dirty Dozen #1-#4: Auth, unverified email, impersonation, and slot spam are rejected', () => {
  const payload = makeValidPayload('user_alpha_123', 0);
  const slot = buildLeaderboardSlotId('user_alpha_123', 0);

  // 1. Unauthenticated
  assert.equal(evaluateCreateInvariant(null, slot, payload, SERVER_TIME).allowed, false);

  // 2. Unverified email spoof
  assert.equal(
    evaluateCreateInvariant({ uid: 'user_alpha_123', emailVerified: false }, slot, payload, SERVER_TIME).allowed,
    false
  );

  // 3. Identity impersonation
  assert.equal(
    evaluateCreateInvariant({ uid: 'attacker_999', emailVerified: true }, slot, payload, SERVER_TIME).allowed,
    false
  );

  // 4. Deterministic slot mismatch spam
  assert.equal(
    evaluateCreateInvariant(
      { uid: 'user_alpha_123', emailVerified: true },
      'random_spam_id_99',
      payload,
      SERVER_TIME
    ).allowed,
    false
  );
});

test('Dirty Dozen #5-#9: Shadow fields, impossible WPM/accuracy, type poisoning, and XSS names are rejected', () => {
  const auth = { uid: 'user_alpha_123', emailVerified: true };
  const slot = buildLeaderboardSlotId(auth.uid, 0);

  // 5. Shadow field injection
  assert.equal(
    evaluateCreateInvariant(auth, slot, { ...makeValidPayload(), isAdmin: true }, SERVER_TIME).allowed,
    false
  );

  // 6. Impossible WPM
  assert.equal(
    evaluateCreateInvariant(auth, slot, { ...makeValidPayload(), wpm: 99999 }, SERVER_TIME).allowed,
    false
  );

  // 7. Out-of-bounds accuracy
  assert.equal(
    evaluateCreateInvariant(auth, slot, { ...makeValidPayload(), accuracy: 150 }, SERVER_TIME).allowed,
    false
  );
  assert.equal(
    evaluateCreateInvariant(auth, slot, { ...makeValidPayload(), accuracy: -5 }, SERVER_TIME).allowed,
    false
  );

  // 8. Type poisoning
  assert.equal(
    evaluateCreateInvariant(auth, slot, { ...makeValidPayload(), score: '999999' }, SERVER_TIME).allowed,
    false
  );

  // 9. XSS / oversized playerName
  assert.equal(
    evaluateCreateInvariant(
      auth,
      slot,
      { ...makeValidPayload(), playerName: '<script>alert(1)</script>' },
      SERVER_TIME
    ).allowed,
    false
  );
  assert.equal(
    evaluateCreateInvariant(
      auth,
      slot,
      { ...makeValidPayload(), playerName: 'A'.repeat(200) },
      SERVER_TIME
    ).allowed,
    false
  );
});

test('Dirty Dozen #10-#12: Client timestamps, immutable mutations, and unbounded list queries are rejected', () => {
  const auth = { uid: 'user_alpha_123', emailVerified: true };
  const slot = buildLeaderboardSlotId(auth.uid, 0);
  const existing = makeValidPayload(auth.uid, 0);

  // 10. Client timestamp tampering
  assert.equal(
    evaluateCreateInvariant(
      auth,
      slot,
      { ...existing, createdAt: '2026-01-01T00:00:00Z' },
      SERVER_TIME
    ).allowed,
    false
  );

  // 11. Immutable field mutation on update
  assert.equal(
    evaluateUpdateInvariant(
      auth,
      slot,
      existing,
      { ...existing, createdAt: Symbol('fake'), updatedAt: SERVER_TIME },
      SERVER_TIME
    ).allowed,
    false
  );
  assert.equal(
    evaluateUpdateInvariant(
      auth,
      slot,
      existing,
      { ...existing, actIndex: 3, actRoman: 'IV', updatedAt: SERVER_TIME },
      SERVER_TIME
    ).allowed,
    false
  );

  // 12. Unbounded list query
  assert.equal(evaluateListQueryInvariant(null).allowed, false);
  assert.equal(evaluateListQueryInvariant(500).allowed, false);
  assert.equal(evaluateListQueryInvariant(25).allowed, true);
});

test('Leaderboard sorting tie-breakers and sanitizer behave deterministically', () => {
  assert.equal(sanitizePlayerName('  <Ana!>   Silva_01  '), 'Ana Silva_01');

  const base: Omit<LeaderboardEntryRecord, 'id' | 'playerName' | 'wpm' | 'accuracy' | 'score'> = {
    userId: 'u1',
    maxCombo: 20,
    actIndex: 0,
    actRoman: 'I',
    layoutId: 'us-ansi',
    outcome: 'victory',
    isPublic: true,
    createdAtMs: 1,
    updatedAtMs: 1,
  };

  const rows: LeaderboardEntryRecord[] = [
    { ...base, id: '1', playerName: 'A', wpm: 92, accuracy: 95, score: 3000 },
    { ...base, id: '2', playerName: 'B', wpm: 92, accuracy: 99, score: 2800 },
    { ...base, id: '3', playerName: 'C', wpm: 80, accuracy: 100, score: 4500 },
  ];

  // WPM mode: B beats A on accuracy tie-breaker
  assert.deepEqual(
    sortLeaderboardEntries(rows, 'wpm').map((r) => r.playerName),
    ['B', 'A', 'C']
  );

  // Accuracy mode: C (100%) first, then B (99%), then A (95%)
  assert.deepEqual(
    sortLeaderboardEntries(rows, 'accuracy').map((r) => r.playerName),
    ['C', 'B', 'A']
  );

  // Score mode: C (4500) first
  assert.deepEqual(
    sortLeaderboardEntries(rows, 'score').map((r) => r.playerName),
    ['C', 'A', 'B']
  );

  assert.equal(
    isBetterLeaderboardRun({ wpm: 80, accuracy: 95, score: 2000 }, { wpm: 85, accuracy: 92, score: 1900 }),
    true
  );
  assert.equal(
    isBetterLeaderboardRun({ wpm: 80, accuracy: 98, score: 2500 }, { wpm: 75, accuracy: 96, score: 2100 }),
    false
  );
});
