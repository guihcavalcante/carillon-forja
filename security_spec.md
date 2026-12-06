# Security Specification — CARILLON Global Leaderboard

## Phase 0: Data Invariants

1. **Zero PII Storage**: `/leaderboardEntries/{entryId}` stores only public gameplay metrics (`playerName`, `score`, `wpm`, `accuracy`, `maxCombo`, `actIndex`, `actRoman`, `layoutId`, `outcome`, `isPublic`, `createdAt`, `updatedAt`, `userId`). No emails, phone numbers, or addresses are ever written to Firestore.
2. **Verified Identity Ownership**: Only authenticated users with verified emails (`request.auth.token.email_verified == true`) may create, update, or delete entries.
3. **Deterministic Slot Integrity**: Each document ID must strictly equal `{request.auth.uid}_act_{actIndex}` and pass `isValidId(entryId)`, preventing document spam and cross-user overwrites.
4. **Strict Schema & Bounds**: Exact 13 required fields (`hasAll` + `hasOnly`), preventing shadow/ghost fields. Realistic upper bounds enforced on `wpm <= 350`, `accuracy <= 100`, `score <= 10000000`, `maxCombo <= 10000`, `actIndex in 0..5`, and string length/regex constraints on `playerName` (2..24 chars).
5. **Immutable Audit Fields & Server Timestamps**: `userId`, `actIndex`, `actRoman`, `isPublic`, and `createdAt` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
6. **Bounded Public List Queries**: `allow list` validates `resource.data` metric constraints and strictly enforces `request.query.limit <= 50`.

## The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)

1. **Unauthenticated Create**: Anonymous/signed-out client attempts to create `/leaderboardEntries/anon_act_0`.
2. **Unverified Email Spoof**: Signed-in user with `email_verified: false` attempts to write a leaderboard record.
3. **Identity Impersonation**: User `uid_A` attempts to create `/leaderboardEntries/uid_B_act_0` with `userId: "uid_B"`.
4. **Slot Mismatch Spam**: User `uid_A` attempts to create `/leaderboardEntries/random_spam_id_99` with `userId: "uid_A"` (violates deterministic `{uid}_act_{actIndex}` slot).
5. **Shadow / Ghost Field Injection**: User includes an extra field `isAdmin: true` or `verified: true` in the create or update payload.
6. **Value Poisoning (Impossible WPM)**: User submits `wpm: 99999` (exceeds `350` cap).
7. **Value Poisoning (Out-of-Bounds Accuracy)**: User submits `accuracy: 150` or `-5` (outside `0..100`).
8. **Type Poisoning**: User submits `score: "999999"` (string instead of number) or `playerName: 12345`.
9. **Resource Exhaustion / XSS Nickname**: User submits a 2,000-character `playerName` or `<script>alert(1)</script>` (violates `2..24` size and `^[a-zA-Z0-9À-ÿ _.\-]+$` regex).
10. **Client Timestamp Tampering**: User submits a forged client timestamp for `createdAt` or `updatedAt` instead of `request.time` (`serverTimestamp()`).
11. **Immutable Field Mutation on Update**: User updates their existing entry trying to alter `createdAt`, `userId`, `actIndex`, or `isPublic: false`.
12. **Unbounded Scraping Query**: Client executes a `list` query on `/leaderboardEntries` with `limit(500)` or no limit (exceeds `request.query.limit <= 50`).
