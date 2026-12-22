import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ReceiptBarcode } from "../ReceiptBarcode";

describe("ReceiptBarcode", () => {
  const sampleCode = "21176720200552612201121";

  beforeAll(() => {
    // jsdom lacks canvas 2D context used by JsBarcode SVGRenderer to measure text width
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => {
      return {
        font: "",
        measureText: (text: string) => ({ width: text.length * 8 }),
      } as unknown as CanvasRenderingContext2D;
    });
  });

  it("renders a Code 128 SVG barcode inside a high-contrast white container", () => {
    render(
      <ReceiptBarcode value={sampleCode} subtitle="WESTSIDE · 2026-12-20" />
    );

    const svg = screen.getByRole("img", { name: `Barcode ${sampleCode}` });
    expect(svg).toBeInTheDocument();
    expect(svg.querySelectorAll("rect").length).toBeGreaterThan(5);

    const button = screen.getByRole("button", {
      name: /enlarge barcode for scanner/i,
    });
    expect(button.className).toContain("bg-white");
  });

  it("opens the enlarged scan dialog on click and closes on Escape and Close", () => {
    render(
      <ReceiptBarcode value={sampleCode} subtitle="WESTSIDE · 2026-12-20" />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /enlarge barcode for scanner/i })
    );
    expect(
      screen.getByRole("dialog", { name: /enlarged receipt barcode/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: `Enlarged barcode ${sampleCode}` })
    ).toBeInTheDocument();
    expect(screen.getByText("WESTSIDE · 2026-12-20")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: /enlarged receipt barcode/i })
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /enlarge barcode for scanner/i })
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(
      screen.queryByRole("dialog", { name: /enlarged receipt barcode/i })
    ).not.toBeInTheDocument();
  });

  it("renders nothing when barcode value is empty", () => {
    const { container } = render(<ReceiptBarcode value="   " />);
    expect(container.firstChild).toBeNull();
  });
});
