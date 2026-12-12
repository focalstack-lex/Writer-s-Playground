// =============================================
// snapshots.test.ts - Tiered snapshot retention and Dexie persistence tests
// =============================================
import { describe, expect, it } from "vitest";
import { LanternDatabase } from "@/lib/db";
import {
  MAX_SNAPSHOTS_PER_DOC,
  getSnapshotsForDoc,
  pruneSnapshots,
  saveSnapshot,
} from "@/lib/snapshots";
import {
  CURRENT_SCHEMA_VERSION,
  type Doc,
  type Snapshot,
  type SnapshotReason,
} from "@/types/lantern";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function makeSnapshot(
  id: string,
  createdAt: number,
  reason: SnapshotReason = "interval",
  wordCount = 100,
): Snapshot {
  return {
    id,
    docId: "doc-1",
    contentJSON: {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: `Version ${id}` }] }],
    },
    wordCount,
    reason,
    createdAt,
  };
}

function makeDoc(id: string, text: string, wordCount: number): Doc {
  const now = Date.now();
  return {
    id,
    title: "Draft",
    mode: "fiction",
    contentJSON: {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    },
    plainText: text,
    wordCount,
    projectId: null,
    order: 0,
    revision: 1,
    deletedAt: null,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
  };
}

describe("pruneSnapshots tiered retention", () => {
  const now = Date.UTC(2026, 11, 12, 12, 0, 0);

  it("keeps all snapshots from the last hour", () => {
    const snaps = Array.from({ length: 10 }, (_, idx) =>
      makeSnapshot(`recent-${idx}`, now - idx * 5 * MINUTE_MS),
    );
    const kept = pruneSnapshots(snaps, now);
    expect(kept).toHaveLength(10);
    expect(kept[0]?.id).toBe("recent-0");
    expect(kept[9]?.id).toBe("recent-9");
  });

  it("keeps one snapshot per hour in the 1h to 24h window", () => {
    const snaps = [
      makeSnapshot("h2-newer", now - 2 * HOUR_MS + 10 * MINUTE_MS),
      makeSnapshot("h2-older", now - 2 * HOUR_MS + 2 * MINUTE_MS),
      makeSnapshot("h5-newer", now - 5 * HOUR_MS + 15 * MINUTE_MS),
      makeSnapshot("h5-older", now - 5 * HOUR_MS + 5 * MINUTE_MS),
    ];

    const kept = pruneSnapshots(snaps, now);
    expect(kept.map((s) => s.id)).toEqual(["h2-newer", "h5-newer"]);
  });

  it("keeps one snapshot per day in the 24h to 30d window and drops older than 30d", () => {
    const snaps = [
      makeSnapshot("d3-newer", now - 3 * DAY_MS + 4 * HOUR_MS),
      makeSnapshot("d3-older", now - 3 * DAY_MS + 1 * HOUR_MS),
      makeSnapshot("d10-only", now - 10 * DAY_MS + 2 * HOUR_MS),
      makeSnapshot("d35-expired", now - 35 * DAY_MS),
    ];

    const kept = pruneSnapshots(snaps, now);
    expect(kept.map((s) => s.id)).toEqual(["d3-newer", "d10-only"]);
  });

  it("enforces the hard cap of 60 snapshots per document, pruning oldest first", () => {
    const snaps = Array.from({ length: 85 }, (_, idx) =>
      makeSnapshot(`s-${String(idx).padStart(2, "0")}`, now - idx * 30_000),
    );

    const kept = pruneSnapshots(snaps, now);
    expect(kept).toHaveLength(MAX_SNAPSHOTS_PER_DOC);
    expect(kept[0]?.id).toBe("s-00");
    expect(kept[kept.length - 1]?.id).toBe("s-59");
  });

  it("protects before-restore snapshots for at least 7 days even under cap and bucket pressure", () => {
    const recentInterval = Array.from({ length: 65 }, (_, idx) =>
      makeSnapshot(`recent-${idx}`, now - idx * 20_000, "interval"),
    );
    const protectedThreeDaysAgo = makeSnapshot(
      "restore-3d",
      now - 3 * DAY_MS,
      "before-restore",
    );
    const protectedSixDaysAgo = makeSnapshot(
      "restore-6d",
      now - 6 * DAY_MS,
      "before-restore",
    );
    const olderRestoreNineDaysAgo = makeSnapshot(
      "restore-9d",
      now - 9 * DAY_MS,
      "before-restore",
    );

    const kept = pruneSnapshots(
      [
        ...recentInterval,
        protectedThreeDaysAgo,
        protectedSixDaysAgo,
        olderRestoreNineDaysAgo,
      ],
      now,
    );

    expect(kept).toHaveLength(MAX_SNAPSHOTS_PER_DOC);
    const ids = new Set(kept.map((s) => s.id));
    expect(ids.has("restore-3d")).toBe(true);
    expect(ids.has("restore-6d")).toBe(true);
    // Older than 7 days is no longer protected and gets pruned by the 60 cap
    expect(ids.has("restore-9d")).toBe(false);
    // 58 newest interval snapshots remain alongside the 2 protected ones
    expect(ids.has("recent-0")).toBe(true);
    expect(ids.has("recent-57")).toBe(true);
    expect(ids.has("recent-58")).toBe(false);
  });
});

describe("saveSnapshot and getSnapshotsForDoc Dexie integration", () => {
  it("persists snapshots sorted newest-first and prunes excess rows in IndexedDB", async () => {
    const testDb = new LanternDatabase(`lantern-snaps-${crypto.randomUUID()}`);
    const doc = makeDoc("doc-alpha", "A quiet cabin in the pines.", 6);

    const baseTime = Date.now() - 20 * MINUTE_MS;
    const seed: Snapshot[] = Array.from({ length: 65 }, (_, idx) => ({
      id: `seed-${idx}`,
      docId: doc.id,
      contentJSON: doc.contentJSON,
      wordCount: 6 + idx,
      reason: "interval",
      createdAt: baseTime + idx * 1000,
    }));
    await testDb.snapshots.bulkPut(seed);

    const saved = await saveSnapshot(doc, "before-restore", testDb);
    const fetched = await getSnapshotsForDoc(doc.id, testDb);

    expect(fetched).toHaveLength(MAX_SNAPSHOTS_PER_DOC);
    expect(fetched[0]?.id).toBe(saved.id);
    expect(fetched[0]?.reason).toBe("before-restore");

    await testDb.delete();
  });
});
