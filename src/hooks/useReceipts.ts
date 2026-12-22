import { useCallback, useEffect, useState } from "react";
import {
  clearAllReceipts,
  exportBackupJson,
  getAllReceipts,
  getMeta,
  importReceiptsToDb,
} from "../db/database";
import { SAMPLE_RECEIPTS } from "../data/sampleReceipts";
import { decodeCompressedPayload } from "../lib/bookmarklet";
import { parseCostcoJson } from "../lib/parser";
import type { ImportSummary, Receipt } from "../types/receipt";

export interface PendingSampleReplace {
  receipts: Receipt[];
  malformedCount: number;
  errors: string[];
  sourceLabel: string;
}

export function useReceipts() {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [isSampleData, setIsSampleData] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lastSummary, setLastSummary] = useState<ImportSummary | null>(null);
  const [pendingReplace, setPendingReplace] = useState<PendingSampleReplace | null>(
    null
  );

  const reload = useCallback(async () => {
    const [all, sampleFlag] = await Promise.all([
      getAllReceipts(),
      getMeta<boolean>("isSampleData", false),
    ]);
    setReceipts(all);
    setIsSampleData(all.length > 0 && sampleFlag);
    setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const commitParsedReceipts = useCallback(
    async (
      parsed: Receipt[],
      malformedCount: number,
      errors: string[],
      sourceLabel: string,
      options?: { replaceExisting?: boolean; markSample?: boolean }
    ): Promise<ImportSummary> => {
      const { added, skippedDuplicates } = await importReceiptsToDb(parsed, {
        replaceExisting: options?.replaceExisting,
        isSampleData: options?.markSample ?? false,
      });
      const summary: ImportSummary = {
        totalFound: parsed.length + malformedCount,
        added,
        skippedDuplicates,
        malformedCount,
        errors,
        sourceLabel,
      };
      setLastSummary(summary);
      await reload();
      return summary;
    },
    [reload]
  );

  const importParsedInputs = useCallback(
    async (
      inputs: unknown[],
      sourceLabel: string,
      options?: { forceReplace?: boolean }
    ): Promise<ImportSummary | "NEEDS_REPLACE_CONFIRM"> => {
      const combined: Receipt[] = [];
      const errors: string[] = [];
      let malformedCount = 0;

      for (const raw of inputs) {
        const res = parseCostcoJson(raw);
        combined.push(...res.receipts);
        malformedCount += res.malformedCount;
        for (const err of res.errors) {
          if (errors.length < 10) errors.push(err);
        }
      }

      if (isSampleData && !options?.forceReplace && combined.length > 0) {
        setPendingReplace({
          receipts: combined,
          malformedCount,
          errors,
          sourceLabel,
        });
        return "NEEDS_REPLACE_CONFIRM";
      }

      return commitParsedReceipts(
        combined,
        malformedCount,
        errors,
        sourceLabel,
        { replaceExisting: Boolean(options?.forceReplace), markSample: false }
      );
    },
    [commitParsedReceipts, isSampleData]
  );

  const importRawJsonFiles = useCallback(
    async (files: FileList | File[]): Promise<ImportSummary | "NEEDS_REPLACE_CONFIRM"> => {
      const list = Array.from(files);
      const parsedPayloads: unknown[] = [];
      for (const file of list) {
        const text = await file.text();
        try {
          parsedPayloads.push(JSON.parse(text));
        } catch {
          throw new Error(`"${file.name}" is not valid JSON.`);
        }
      }
      const label =
        list.length === 1 ? `File: ${list[0].name}` : `${list.length} JSON files`;
      return importParsedInputs(parsedPayloads, label);
    },
    [importParsedInputs]
  );

  const importPastedText = useCallback(
    async (rawText: string, sourceLabel = "Pasted data") => {
      const trimmed = rawText.trim();
      if (!trimmed) throw new Error("Input is empty.");
      let jsonText = trimmed;
      if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) {
        const payload = trimmed.startsWith("#import=")
          ? trimmed.slice("#import=".length)
          : trimmed;
        jsonText = await decodeCompressedPayload(payload);
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        throw new Error("Could not parse JSON data.");
      }
      return importParsedInputs([parsed], sourceLabel);
    },
    [importParsedInputs]
  );

  const importCompressedFragment = useCallback(
    async (encoded: string) => {
      const jsonText = await decodeCompressedPayload(encoded);
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        throw new Error("Decoded URL payload is not valid JSON.");
      }
      return importParsedInputs([parsed], "Bookmarklet sync");
    },
    [importParsedInputs]
  );

  const confirmReplaceSampleWithReal = useCallback(async () => {
    if (!pendingReplace) return null;
    const target = pendingReplace;
    setPendingReplace(null);
    return commitParsedReceipts(
      target.receipts,
      target.malformedCount,
      target.errors,
      target.sourceLabel,
      { replaceExisting: true, markSample: false }
    );
  }, [commitParsedReceipts, pendingReplace]);

  const cancelReplaceSample = useCallback(() => {
    setPendingReplace(null);
  }, []);

  const loadSampleData = useCallback(async () => {
    const res = parseCostcoJson(SAMPLE_RECEIPTS);
    return commitParsedReceipts(
      res.receipts,
      res.malformedCount,
      res.errors,
      "Sample dataset",
      { replaceExisting: true, markSample: true }
    );
  }, [commitParsedReceipts]);

  const clearAll = useCallback(async () => {
    await clearAllReceipts();
    setLastSummary(null);
    setPendingReplace(null);
    await reload();
  }, [reload]);

  const exportBackup = useCallback(async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `costco-explorer-backup-${date}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  return {
    receipts,
    isSampleData,
    loading,
    lastSummary,
    setLastSummary,
    pendingReplace,
    importRawJsonFiles,
    importPastedText,
    importCompressedFragment,
    confirmReplaceSampleWithReal,
    cancelReplaceSample,
    loadSampleData,
    clearAll,
    exportBackup,
  };
}
