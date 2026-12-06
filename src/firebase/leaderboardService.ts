import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider } from './config';
import { handleFirestoreError, OperationType } from './errorHandling';
import {
  ACCURACY_MAX,
  ACT_ROMANS,
  buildLeaderboardSlotId,
  isBetterLeaderboardRun,
  isValidPlayerName,
  LeaderboardEntryRecord,
  LeaderboardMetric,
  MAX_COMBO_MAX,
  MAX_LIST_LIMIT,
  sanitizePlayerName,
  SCORE_MAX,
  sortLeaderboardEntries,
  WPM_MAX,
} from './leaderboardValidation';
import { FrozenRunSummary } from '../game/engine';
import { LayoutId } from '../game/layouts';

const LEADERBOARD_COLLECTION = 'leaderboardEntries';

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutPlayer(): Promise<void> {
  await signOut(auth);
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return 0;
}

export async function fetchGlobalLeaderboard(
  metric: LeaderboardMetric,
  actFilter: number | 'all' = 'all',
  maxItems = 25
): Promise<LeaderboardEntryRecord[]> {
  const boundedLimit = Math.max(1, Math.min(MAX_LIST_LIMIT, maxItems));
  // Single-field range + orderBy uses Firestore's automatic single-field index
  // and satisfies firestore.rules allow list without needing composite indexes.
  const q = query(
    collection(db, LEADERBOARD_COLLECTION),
    where(metric, '>=', 0),
    orderBy(metric, 'desc'),
    limit(actFilter === 'all' ? boundedLimit : MAX_LIST_LIMIT)
  );

  try {
    const snap = await getDocs(q);
    const records: LeaderboardEntryRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d.isPublic !== true) return;
      if (actFilter !== 'all' && d.actIndex !== actFilter) return;
      records.push({
        id: docSnap.id,
        userId: String(d.userId ?? ''),
        playerName: String(d.playerName ?? 'Sineiro'),
        score: Number(d.score ?? 0),
        wpm: Number(d.wpm ?? 0),
        accuracy: Number(d.accuracy ?? 0),
        maxCombo: Number(d.maxCombo ?? 0),
        actIndex: Number(d.actIndex ?? 0),
        actRoman: (ACT_ROMANS[Number(d.actIndex ?? 0)] ?? 'I') as (typeof ACT_ROMANS)[number],
        layoutId: (d.layoutId ?? 'us-ansi') as LayoutId,
        outcome: d.outcome === 'victory' ? 'victory' : 'defeat',
        isPublic: true,
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      });
    });

    return sortLeaderboardEntries(records, metric).slice(0, boundedLimit);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
  }
}

export interface PublishResult {
  status: 'created' | 'updated' | 'kept_higher_existing';
  entryId: string;
  savedWpm: number;
  savedAccuracy: number;
  savedScore: number;
}

export async function publishLeaderboardScore(
  user: User,
  rawPlayerName: string,
  summary: FrozenRunSummary,
  layoutId: LayoutId
): Promise<PublishResult> {
  const playerName = sanitizePlayerName(rawPlayerName || user.displayName || 'Sineiro');
  if (!isValidPlayerName(playerName)) {
    throw new Error('Escolha um apelido entre 2 e 24 caracteres (letras, números, espaços ou _ . -).');
  }

  const actIndex = Math.max(0, Math.min(5, Math.floor(summary.actIndex)));
  const actRoman = ACT_ROMANS[actIndex];
  const score = Math.max(0, Math.min(SCORE_MAX, Math.round(summary.score)));
  const wpm = Math.max(0, Math.min(WPM_MAX, Math.round(summary.wpm)));
  const accuracy = Math.max(0, Math.min(ACCURACY_MAX, Math.round(summary.accuracy)));
  const maxCombo = Math.max(0, Math.min(MAX_COMBO_MAX, Math.round(summary.maxCombo)));

  const entryId = buildLeaderboardSlotId(user.uid, actIndex);
  const entryPath = `${LEADERBOARD_COLLECTION}/${entryId}`;
  const entryRef = doc(db, LEADERBOARD_COLLECTION, entryId);

  let existingSnap;
  try {
    existingSnap = await getDoc(entryRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, entryPath);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(entryRef, {
        userId: user.uid,
        playerName,
        score,
        wpm,
        accuracy,
        maxCombo,
        actIndex,
        actRoman,
        layoutId,
        outcome: summary.outcome,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        status: 'created',
        entryId,
        savedWpm: wpm,
        savedAccuracy: accuracy,
        savedScore: score,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, entryPath);
    }
  }

  const existing = existingSnap.data();
  const prev = {
    wpm: Number(existing.wpm ?? 0),
    accuracy: Number(existing.accuracy ?? 0),
    score: Number(existing.score ?? 0),
  };

  if (!isBetterLeaderboardRun(prev, { wpm, accuracy, score })) {
    // Only update nickname if changed, preserving the player's superior record
    if (existing.playerName !== playerName) {
      try {
        await updateDoc(entryRef, {
          playerName,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, entryPath);
      }
    }
    return {
      status: 'kept_higher_existing',
      entryId,
      savedWpm: prev.wpm,
      savedAccuracy: prev.accuracy,
      savedScore: prev.score,
    };
  }

  try {
    await updateDoc(entryRef, {
      playerName,
      score: Math.max(prev.score, score),
      wpm: Math.max(prev.wpm, wpm),
      accuracy: wpm >= prev.wpm ? accuracy : prev.accuracy,
      maxCombo: Math.max(Number(existing.maxCombo ?? 0), maxCombo),
      layoutId,
      outcome: existing.outcome === 'victory' ? 'victory' : summary.outcome,
      updatedAt: serverTimestamp(),
    });
    return {
      status: 'updated',
      entryId,
      savedWpm: Math.max(prev.wpm, wpm),
      savedAccuracy: wpm >= prev.wpm ? accuracy : prev.accuracy,
      savedScore: Math.max(prev.score, score),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, entryPath);
  }
}

export async function deleteOwnLeaderboardEntry(
  userId: string,
  actIndex: number
): Promise<void> {
  const entryId = buildLeaderboardSlotId(userId, actIndex);
  const entryPath = `${LEADERBOARD_COLLECTION}/${entryId}`;
  try {
    await deleteDoc(doc(db, LEADERBOARD_COLLECTION, entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, entryPath);
  }
}
