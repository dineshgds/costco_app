// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildBookmarkletUrl,
  decodeCompressedPayload,
  encodeCompressedPayload,
  MAX_FRAGMENT_CHARS,
} from "../bookmarklet";
import { SAMPLE_RECEIPTS } from "../../data/sampleReceipts";

describe("bookmarklet & compression codec", () => {
  it("generates a syntactically valid bookmarklet without sensitive fields", () => {
    const url = buildBookmarkletUrl("https://dineshgds.github.io/costco_app/");
    expect(url.startsWith("javascript:")).toBe(true);
    const code = decodeURIComponent(url.slice("javascript:".length));
    expect(code.startsWith("void(")).toBe(true);
    expect(() => new Function(code)).not.toThrow();
    expect(code).not.toMatch(/[^\x00-\x7F]/); // pure ASCII
    expect(code).not.toMatch(/membershipNumber|displayAccountNumber/);
    expect(code).toContain("https://dineshgds.github.io/costco_app/");
    expect(code).toContain("window.open");
    expect(code).toContain('"_blank"');
    expect(code).not.toMatch(/window\.open\([^)]*noopener/); // noopener feature forces window.open to return null
    expect(code).not.toContain("window.location.href");
    expect(code).toContain("maxYears");
    expect(code).toContain("emptyStreak");
  });

  it("round-trips gzip + base64url payloads faithfully", async () => {
    const json = JSON.stringify(SAMPLE_RECEIPTS);
    const encoded = await encodeCompressedPayload(json);
    expect(encoded.length).toBeLessThan(MAX_FRAGMENT_CHARS);
    expect(encoded).not.toMatch(/[+/=]/); // URL-safe base64url

    const decoded = await decodeCompressedPayload(encoded);
    expect(decoded).toBe(json);
  });
});
