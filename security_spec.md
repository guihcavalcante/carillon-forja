# Security Specification — CARILLON Global Leaderboards (Campaign, Daily Challenge, Endless Mode)

## Phase 0: Data Invariants

1. **Zero PII Storage**: `/leaderboardEntries/{entryId}`, `/dailyLeaderboardEntries/{entryId}`, and `/endlessLeaderboardEntries/{entryId}` store only public gameplay metrics and public nicknames. No emails, phone numbers, or addresses are ever written to Firestore.
2. **Verified Identity Ownership**: Only authenticated users with verified emails (`request.auth.token.email_verified == true`) may create, update, or delete entries across all three collections.
3. **Deterministic Slot Integrity**:
   - Campaign: `{request.auth.uid}_act_{actIndex}`
   - Daily Challenge: `{request.auth.uid}_daily_{dateKey}`
   - Endless Mode: `{request.auth.uid}_endless`
   All document IDs must pass `isValidId(entryId)`, preventing document spam and cross-user overwrites.
4. **Strict Schema & Bounds**: Exact 13 required fields (`hasAll` + `hasOnly`) per collection, preventing shadow/ghost fields. Realistic upper bounds enforced on `wpm <= 350`, `accuracy <= 100`, `score <= 10000000` (campaign/daily) or `50000000` (endless), `waveReached in 1..500`, `bossesDefeated in 0..100`, `enemiesDefeated in 0..50000`, `dateKey` strict `YYYY-MM-DD`, `seedCode` strict `^#[0-9A-F]{4}$`, and `playerName` 2..24 safe characters.
5. **Immutable Audit Fields & Server Timestamps**: `userId`, `isPublic`, `createdAt`, plus mode-identifying keys (`actIndex`/`actRoman` for campaign, `dateKey`/`seedCode` for daily) are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
6. **Bounded Public List Queries**: `allow list` validates `resource.data` filter constraints (statistically provable single-field queries without composite indexes) and strictly enforces `request.query.limit <= 50`.

## The "Dirty Dozen" Adversarial Payloads (Must All Be Rejected)

1. **Unauthenticated Create**: Anonymous/signed-out client attempts to create an entry in Campaign, Daily, or Endless collections.
2. **Unverified Email Spoof**: Signed-in user with `email_verified: false` attempts to write any leaderboard record.
3. **Identity Impersonation**: User `uid_A` attempts to create `/dailyLeaderboardEntries/uid_B_daily_2026-12-06` or `/endlessLeaderboardEntries/uid_B_endless` with `userId: "uid_B"`.
4. **Slot Mismatch Spam**: User `uid_A` attempts to create `/dailyLeaderboardEntries/uid_A_daily_fake` or `/endlessLeaderboardEntries/uid_A_endless_2` (violates deterministic slot naming).
5. **Shadow / Ghost Field Injection**: User includes an extra field `isAdmin: true` or `verified: true` in a Daily or Endless create/update payload.
6. **Value Poisoning (Impossible WPM / Wave)**: User submits `wpm: 99999` or `waveReached: 99999` (exceeds `350` / `500` caps).
7. **Value Poisoning (Out-of-Bounds Accuracy / Zero Wave)**: User submits `accuracy: 150` or `waveReached: 0`.
8. **Type Poisoning**: User submits `score: "999999"` or `waveReached: "10"` (string instead of int) or `playerName: 12345`.
9. **Resource Exhaustion / XSS Nickname / Forged DateKey**: User submits a 2,000-char `playerName`, `<script>`, or `dateKey: "today"` instead of `YYYY-MM-DD`.
10. **Client Timestamp Tampering**: User submits a forged client timestamp for `createdAt` or `updatedAt` instead of `request.time` (`serverTimestamp()`).
11. **Immutable Field Mutation on Update**: User updates an existing Daily entry trying to change `dateKey`, `seedCode`, `createdAt`, or `userId`, or alters `isPublic: false` on Endless.
12. **Unbounded Scraping Query**: Client executes a `list` query on any leaderboard collection with `limit(500)` or without a `limit` (exceeds `request.query.limit <= 50`) or queries `/dailyLeaderboardEntries` without filtering `dateKey`.
