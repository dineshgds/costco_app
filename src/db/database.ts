import Dexie, { type Table } from "dexie";
import type { AppBackupFile, Receipt } from "../types/receipt";

interface MetaRecord {
  key: string;
  value: unknown;
}

class CostcoDatabase extends Dexie {
  receipts!: Table<Receipt, string>;
  meta!: Table<MetaRecord, string>;

  constructor() {
    super("costco_app_db");
    this.version(1).stores({
      receipts: "&id, transactionDate, transactionType, warehouseNumber",
      meta: "&key",
    });
  }
}

export const db = new CostcoDatabase();

export async function getAllReceipts(): Promise<Receipt[]> {
  const rows = await db.receipts.toArray();
  return rows.sort((a, b) => b.transactionDateTime.localeCompare(a.transactionDateTime));
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await db.meta.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

export async function importReceiptsToDb(
  receipts: Receipt[],
  options?: { replaceExisting?: boolean; isSampleData?: boolean }
): Promise<{ added: number; skippedDuplicates: number }> {
  return db.transaction("rw", db.receipts, db.meta, async () => {
    if (options?.replaceExisting) {
      await db.receipts.clear();
    }

    const existingKeys = options?.replaceExisting
      ? new Set<string>()
      : new Set<string>((await db.receipts.toCollection().primaryKeys()) as string[]);

    const seenInBatch = new Set<string>();
    const toInsert: Receipt[] = [];
    let skippedDuplicates = 0;

    for (const r of receipts) {
      if (existingKeys.has(r.id) || seenInBatch.has(r.id)) {
        skippedDuplicates++;
        continue;
      }
      seenInBatch.add(r.id);
      toInsert.push(r);
    }

    if (toInsert.length > 0) {
      await db.receipts.bulkAdd(toInsert);
    }

    if (options?.isSampleData !== undefined) {
      await db.meta.put({ key: "isSampleData", value: options.isSampleData });
    }

    return { added: toInsert.length, skippedDuplicates };
  });
}

export async function exportBackupJson(): Promise<string> {
  const receipts = await getAllReceipts();
  const payload: AppBackupFile = {
    version: 1,
    source: "costco_app",
    exportedAt: new Date().toISOString(),
    receipts,
  };
  return JSON.stringify(payload, null, 2);
}

export async function clearAllReceipts(): Promise<void> {
  await db.transaction("rw", db.receipts, db.meta, async () => {
    await db.receipts.clear();
    await db.meta.put({ key: "isSampleData", value: false });
  });
}
