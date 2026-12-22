import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllReceipts,
  exportBackupJson,
  getAllReceipts,
  importReceiptsToDb,
} from "../../db/database";
import { parseCostcoJson } from "../parser";
import { SAMPLE_RECEIPTS } from "../../data/sampleReceipts";

describe("IndexedDB persistence & deduplication", () => {
  beforeEach(async () => {
    await clearAllReceipts();
  });

  it("deduplicates within a batch and across incremental imports", async () => {
    const parsed = parseCostcoJson(SAMPLE_RECEIPTS.slice(0, 5)).receipts;

    // Duplicate within first batch
    const first = await importReceiptsToDb([parsed[0], parsed[0], parsed[1], parsed[2]]);
    expect(first).toEqual({ added: 3, skippedDuplicates: 1 });

    // Overlapping second batch
    const second = await importReceiptsToDb(parsed);
    expect(second).toEqual({ added: 2, skippedDuplicates: 3 });

    const stored = await getAllReceipts();
    expect(stored).toHaveLength(5);
  });

  it("exports backup JSON and round-trips cleanly", async () => {
    const parsed = parseCostcoJson(SAMPLE_RECEIPTS.slice(0, 4)).receipts;
    await importReceiptsToDb(parsed);

    const backupText = await exportBackupJson();
    await clearAllReceipts();
    expect(await getAllReceipts()).toHaveLength(0);

    const reParsed = parseCostcoJson(JSON.parse(backupText));
    expect(reParsed.isAppBackup).toBe(true);
    expect(reParsed.receipts).toHaveLength(4);

    const restored = await importReceiptsToDb(reParsed.receipts);
    expect(restored.added).toBe(4);
    expect(await getAllReceipts()).toHaveLength(4);
  });
});
