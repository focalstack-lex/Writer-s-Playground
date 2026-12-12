// =============================================
// snapshots.ts - Document snapshots and tiered retention policy
// =============================================
import { db, type LanternDatabase } from "@/lib/db";
import type { Doc, Snapshot, SnapshotReason } from "@/types/lantern";

export const MAX_SNAPSHOTS_PER_DOC = 60;

const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * ONE_HOUR_MS;
const SEVEN_DAYS_MS = 7 * ONE_DAY_MS;
const THIRTY_DAYS_MS = 30 * ONE_DAY_MS;

function isProtectedBeforeRestore(snapshot: Snapshot, now: number): boolean {
  if (snapshot.reason !== "before-restore") {
    return false;
  }
  const age = now - snapshot.createdAt;
  return age <= SEVEN_DAYS_MS;
}

function compareNewestFirst(a: Snapshot, b: Snapshot): number {
  if (b.createdAt !== a.createdAt) {
    return b.createdAt - a.createdAt;
  }
  return b.id.localeCompare(a.id);
}

/**
 * Applies Lantern's tiered retention policy to a single document's snapshots:
 * - Keeps every snapshot from the last 1 hour
 * - Keeps 1 snapshot per hour for the last 24 hours
 * - Keeps 1 snapshot per day for the last 30 days
 * - Protects `before-restore` snapshots for at least 7 days
 * - Enforces a hard cap of 60 snapshots per document (oldest pruned first)
 */
export function pruneSnapshots(
  snapshots: Snapshot[],
  now: number = Date.now(),
): Snapshot[] {
  if (snapshots.length === 0) {
    return [];
  }

  const sorted = [...snapshots].sort(compareNewestFirst);
  const protectedList: Snapshot[] = [];
  const tierKeptUnprotected: Snapshot[] = [];
  const seenBuckets = new Set<string>();

  for (const snapshot of sorted) {
    if (isProtectedBeforeRestore(snapshot, now)) {
      protectedList.push(snapshot);
      continue;
    }

    const age = now - snapshot.createdAt;

    if (age <= ONE_HOUR_MS) {
      tierKeptUnprotected.push(snapshot);
      continue;
    }

    if (age <= ONE_DAY_MS) {
      const hourBucket = Math.floor((age - 1) / ONE_HOUR_MS);
      const key = `hour:${hourBucket}`;
      if (!seenBuckets.has(key)) {
        seenBuckets.add(key);
        tierKeptUnprotected.push(snapshot);
      }
      continue;
    }

    if (age <= THIRTY_DAYS_MS) {
      const dayBucket = Math.floor((age - 1) / ONE_DAY_MS);
      const key = `day:${dayBucket}`;
      if (!seenBuckets.has(key)) {
        seenBuckets.add(key);
        tierKeptUnprotected.push(snapshot);
      }
    }
  }

  const keptProtected = protectedList.slice(0, MAX_SNAPSHOTS_PER_DOC);
  const remainingSlots = Math.max(0, MAX_SNAPSHOTS_PER_DOC - keptProtected.length);
  const keptUnprotected = tierKeptUnprotected.slice(0, remainingSlots);

  return [...keptProtected, ...keptUnprotected].sort(compareNewestFirst);
}

export async function getSnapshotsForDoc(
  docId: string,
  database: LanternDatabase = db,
): Promise<Snapshot[]> {
  const rows = await database.snapshots.where("docId").equals(docId).toArray();
  return rows.sort(compareNewestFirst);
}

export async function saveSnapshot(
  doc: Doc,
  reason: SnapshotReason,
  database: LanternDatabase = db,
): Promise<Snapshot> {
  const createdAt = Date.now();
  const snapshot: Snapshot = {
    id: crypto.randomUUID(),
    docId: doc.id,
    contentJSON: structuredClone(doc.contentJSON),
    wordCount: doc.wordCount,
    reason,
    createdAt,
  };

  await database.transaction("rw", database.snapshots, async () => {
    await database.snapshots.put(snapshot);
    const all = await database.snapshots.where("docId").equals(doc.id).toArray();
    const kept = pruneSnapshots(all, createdAt);
    const keptIds = new Set(kept.map((item) => item.id));
    const toDelete = all.filter((item) => !keptIds.has(item.id)).map((item) => item.id);
    if (toDelete.length > 0) {
      await database.snapshots.bulkDelete(toDelete);
    }
  });

  return snapshot;
}
