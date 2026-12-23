import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImportDataView, type ImportDataViewProps } from "../ImportDataView";

const ORIGINAL_UA = navigator.userAgent;

function setUserAgent(ua: string) {
  Object.defineProperty(navigator, "userAgent", {
    value: ua,
    configurable: true,
  });
}

function makeProps(
  overrides: Partial<ImportDataViewProps> = {}
): ImportDataViewProps {
  return {
    receiptCount: 5,
    isSampleData: false,
    lastSummary: null,
    onImportFiles: vi.fn().mockResolvedValue(undefined),
    onImportPaste: vi.fn().mockResolvedValue(undefined),
    onLoadSample: vi.fn().mockResolvedValue(undefined),
    onExportBackup: vi.fn().mockResolvedValue(undefined),
    onClearAll: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("ImportDataView", () => {
  afterEach(() => {
    setUserAgent(ORIGINAL_UA);
    vi.restoreAllMocks();
  });

  it("renders On a Computer and On a Phone tabs and switches cleanly", () => {
    setUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)");
    render(<ImportDataView {...makeProps()} />);

    const computerTab = screen.getByRole("tab", { name: /on a computer/i });
    const phoneTab = screen.getByRole("tab", { name: /on a phone/i });

    expect(computerTab).toHaveAttribute("aria-selected", "true");
    expect(phoneTab).toHaveAttribute("aria-selected", "false");
    expect(
      screen.getByText(/Option 1: 1-Click Browser Extension/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /get the extension/i })
    ).toHaveAttribute(
      "href",
      "https://github.com/dineshgds/costco_app/tree/main/extension#readme"
    );
    expect(
      screen.getByRole("link", { name: /costco sync/i })
    ).toBeInTheDocument();

    fireEvent.click(phoneTab);

    expect(phoneTab).toHaveAttribute("aria-selected", "true");
    expect(computerTab).toHaveAttribute("aria-selected", "false");
    expect(
      screen.getByText(/Easiest on Android \(Firefox\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Using Chrome on Android/i)).toBeInTheDocument();
    expect(screen.getByText(/star icon/i)).toBeInTheDocument();

    fireEvent.click(computerTab);
    expect(computerTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText(/Option 2: Quick Bookmark \(No install\)/i)
    ).toBeInTheDocument();
  });

  it("auto-selects On a Phone tab on mobile user agents", () => {
    setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36");
    render(<ImportDataView {...makeProps()} />);

    expect(screen.getByRole("tab", { name: /on a phone/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(
      screen.getByText(/Easiest on Android \(Firefox\)/i)
    ).toBeInTheDocument();
  });

  it("shows no developer jargon in the main visible UI when Advanced is closed", () => {
    setUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)");
    const { container } = render(<ImportDataView {...makeProps()} />);

    const forbidden = [
      "receiptsWithCounts",
      "download_costco_receipts.js",
      "IndexedDB",
      "#import=",
    ];

    // Check computer tab content outside <details>
    const computerClone = container.cloneNode(true) as HTMLElement;
    computerClone.querySelectorAll("details").forEach((el) => el.remove());
    const computerText = computerClone.textContent ?? "";
    for (const term of forbidden) {
      expect(computerText).not.toContain(term);
    }

    // Check phone tab content outside <details>
    fireEvent.click(screen.getByRole("tab", { name: /on a phone/i }));
    const phoneClone = container.cloneNode(true) as HTMLElement;
    phoneClone.querySelectorAll("details").forEach((el) => el.remove());
    const phoneText = phoneClone.textContent ?? "";
    for (const term of forbidden) {
      expect(phoneText).not.toContain(term);
    }
  });

  it("keeps Advanced & Data Management closed by default and exposes controls when opened", () => {
    const { container } = render(
      <ImportDataView {...makeProps({ receiptCount: 12 })} />
    );

    const details = container.querySelector("details");
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute("open");

    const summary = screen.getByText(/Advanced & Data Management/i);
    fireEvent.click(summary);
    expect(details).toHaveAttribute("open");

    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === "P" &&
          (el.textContent?.includes("12 receipts saved on this device") ?? false)
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /save backup file/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /load demo data/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /clear all data/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/paste receipt data/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /import pasted data/i })
    ).toBeInTheDocument();
    expect(screen.getByText("javascript:alert('OK')")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /copy 25-char test bookmarklet/i })
    ).toBeInTheDocument();
  });

  it("runs the Clear All confirmation flow and calls onClearAll", async () => {
    const onClearAll = vi.fn().mockResolvedValue(undefined);
    render(<ImportDataView {...makeProps({ receiptCount: 3, onClearAll })} />);

    fireEvent.click(screen.getByText(/Advanced & Data Management/i));
    fireEvent.click(screen.getByRole("button", { name: /clear all data/i }));

    expect(onClearAll).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /confirm delete/i }));
    await waitFor(() => expect(onClearAll).toHaveBeenCalledTimes(1));
  });

  it("invokes onImportFiles when files are selected via the file input", async () => {
    const onImportFiles = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <ImportDataView {...makeProps({ onImportFiles })} />
    );

    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const file = new File(["[]"], "receipts.json", {
      type: "application/json",
    });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => expect(onImportFiles).toHaveBeenCalledTimes(1));
    expect(onImportFiles.mock.calls[0][0][0]).toBe(file);
  });
});
