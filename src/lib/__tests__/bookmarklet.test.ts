// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildBookmarkletSource,
  buildBookmarkletUrl,
  decodeCompressedPayload,
  encodeCompressedPayload,
  MAX_FRAGMENT_CHARS,
} from "../bookmarklet";
import { SAMPLE_RECEIPTS } from "../../data/sampleReceipts";

describe("bookmarklet & compression codec", () => {
  it("generates a compact, lossless, pure-ASCII bookmarklet with desktop pre-open", () => {
    const target = "https://dineshgds.github.io/costco_app/";
    const source = buildBookmarkletSource(target);
    const url = buildBookmarkletUrl(target);

    expect(url.startsWith("javascript:")).toBe(true);
    const decoded = decodeURIComponent(url.slice("javascript:".length));
    expect(decoded).toBe(source); // lossless encoding check

    expect(source.startsWith("void(")).toBe(true);
    expect(() => new Function(source)).not.toThrow();
    expect(source).not.toMatch(/[^\x00-\x7F]/); // pure ASCII
    expect(source).not.toMatch(/membershipNumber|displayAccountNumber/);
    expect(source).toContain(target);
    expect(source).toContain('window.open("", "_blank")'); // desktop pre-open
    expect(source).toContain('window.open(full, "_blank")');
    expect(source).not.toMatch(/window\.open\([^)]*noopener/);
    expect(source).not.toContain("window.location.href");
    expect(source).toContain("maxYears");
    expect(source).toContain("emptyStreak");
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
