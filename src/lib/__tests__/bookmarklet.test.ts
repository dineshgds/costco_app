// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  buildBookmarkletSource,
  buildBookmarkletUrl,
  decodeCompressedPayload,
  encodeCompressedPayload,
  MAX_FRAGMENT_CHARS,
} from "../bookmarklet";
import { SAMPLE_RECEIPTS } from "../../data/sampleReceipts";

interface FakeEl {
  tagName: string;
  id: string;
  href: string;
  target: string;
  rel: string;
  textContent: string;
  download: string;
  style: { cssText: string };
  children: FakeEl[];
  onclick: (() => void) | null;
  appendChild: (child: FakeEl) => FakeEl;
  remove: () => void;
  click: () => void;
}

function makeFakeElement(tag: string): FakeEl {
  const el: FakeEl = {
    tagName: tag.toUpperCase(),
    id: "",
    href: "",
    target: "",
    rel: "",
    textContent: "",
    download: "",
    style: { cssText: "" },
    children: [],
    onclick: null,
    appendChild(child) {
      el.children.push(child);
      return child;
    },
    remove() {
      el.id = "__removed__";
    },
    click() {},
  };
  return el;
}

describe("bookmarklet & compression codec", () => {
  it("generates a compact (<3,500 chars), lossless, pure-ASCII bookmarklet", () => {
    const target = "https://dineshgds.github.io/costco_app/";
    const source = buildBookmarkletSource(target);
    const url = buildBookmarkletUrl(target);

    expect(url.startsWith("javascript:")).toBe(true);
    expect(url.length).toBeLessThan(3500);
    const decoded = decodeURIComponent(url.slice("javascript:".length));
    expect(decoded).toBe(source);

    expect(source.startsWith("void(")).toBe(true);
    expect(source).not.toMatch(/[\r\n]/);
    expect(source).not.toMatch(/[^\x20-\x7E]/);
    expect(() => new Function(source)).not.toThrow();
    expect(source).not.toMatch(/membershipNumber|displayAccountNumber/);
    expect(source).toContain(target);
    expect(source).not.toContain("window.location.href");
  });

  it("executes end-to-end against mocked Costco GraphQL API and stops after 2 empty years", async () => {
    const target = "https://dineshgds.github.io/costco_app/";
    const source = buildBookmarkletSource(target);
    const sampleBatch = SAMPLE_RECEIPTS.slice(0, 2);

    const byId = new Map<string, FakeEl>();
    const body = makeFakeElement("body");
    const fakeDocument = {
      body,
      getElementById: (id: string) => byId.get(id) ?? null,
      createElement: (tag: string) => {
        const el = makeFakeElement(tag);
        return new Proxy(el, {
          set(obj, prop, val) {
            (obj as unknown as Record<string, unknown>)[String(prop)] = val;
            if (prop === "id" && typeof val === "string") {
              byId.set(val, el);
            }
            return true;
          },
        });
      },
    };

    const openedUrls: string[] = [];
    const fakeWindow = {
      open: vi.fn((u: string) => {
        openedUrls.push(u);
        return { opener: {} as unknown, closed: false, close: vi.fn(), focus: vi.fn() };
      }),
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: { receiptsWithCounts: { receipts: sampleBatch } },
        }),
      })
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: { receiptsWithCounts: { receipts: [] } },
        }),
      });

    const alertMock = vi.fn();
    const fakeLocalStorage = { idToken: "tok-123", clientID: "cid-456" };
    const fakeNavigator = { userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130.0" };

    const runner = new Function(
      "window",
      "document",
      "localStorage",
      "navigator",
      "fetch",
      "alert",
      `return ${source}`
    );

    runner(fakeWindow, fakeDocument, fakeLocalStorage, fakeNavigator, fetchMock, alertMock);

    // Wait for async IIFE inside void(...) to settle
    await vi.waitFor(() => {
      expect(openedUrls.length).toBe(1);
    });

    // 1 populated year + 2 empty years -> stops early at 3 calls total
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(alertMock).not.toHaveBeenCalled();

    // Find generated <a> Open link inside the overlay
    const overlay = byId.get("__cs__");
    expect(overlay).toBeDefined();
    const link = [
      ...overlay!.children,
      ...overlay!.children.flatMap((c) => c.children),
    ].find((el) => el.tagName === "A");
    expect(link).toBeDefined();
    expect(link!.target).toBe("_blank");
    expect(link!.rel).toBe("noopener");
    expect(link!.href.startsWith(`${target}#import=`)).toBe(true);
    expect(openedUrls[0]).toBe(link!.href);

    const encoded = link!.href.slice(`${target}#import=`.length);
    const decodedJson = await decodeCompressedPayload(encoded);
    expect(JSON.parse(decodedJson)).toEqual(sampleBatch);
  });

  it("round-trips gzip + base64url payloads faithfully", async () => {
    const json = JSON.stringify(SAMPLE_RECEIPTS);
    const encoded = await encodeCompressedPayload(json);
    expect(encoded.length).toBeLessThan(MAX_FRAGMENT_CHARS);
    expect(encoded).not.toMatch(/[+/=]/);

    const decoded = await decodeCompressedPayload(encoded);
    expect(decoded).toBe(json);
  });
});
