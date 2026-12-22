import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TopItemsCard } from "../TopItemsCard";
import { parseCostcoJson } from "../../lib/parser";
import { SAMPLE_RECEIPTS } from "../../data/sampleReceipts";

describe("TopItemsCard", () => {
  const receipts = parseCostcoJson(SAMPLE_RECEIPTS).receipts;

  it("renders the 6 exact columns without Savings and uses YYYY-MM-DD dates", () => {
    render(<TopItemsCard receipts={receipts} onInspectItem={vi.fn()} />);

    const headers = screen.getAllByRole("columnheader").map((th) => th.textContent?.trim());
    expect(headers).toEqual([
      "#",
      "Item",
      "Trips",
      "Units",
      "Last Purchased",
      "Total Spend",
    ]);
    expect(screen.queryByRole("columnheader", { name: /savings/i })).not.toBeInTheDocument();

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.length).toBe(15); // default Top 15
    for (const row of rows) {
      const cells = within(row).getAllByRole("cell");
      expect(cells[4].textContent?.trim()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("sorts by Total Spend descending by default and toggles all sortable columns", () => {
    render(<TopItemsCard receipts={receipts} onInspectItem={vi.fn()} />);

    const spendHeader = screen.getByRole("columnheader", { name: "Total Spend" });
    expect(spendHeader).toHaveAttribute("aria-sort", "descending");

    // Sort by Trips descending then ascending
    const tripsBtn = screen.getByRole("button", { name: "Trips" });
    fireEvent.click(tripsBtn);
    expect(screen.getByRole("columnheader", { name: "Trips" })).toHaveAttribute(
      "aria-sort",
      "descending"
    );
    const tripsDesc = screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => Number(within(r).getAllByRole("cell")[2].textContent));
    expect(tripsDesc[0]).toBeGreaterThanOrEqual(tripsDesc[tripsDesc.length - 1]);

    fireEvent.click(tripsBtn);
    expect(screen.getByRole("columnheader", { name: "Trips" })).toHaveAttribute(
      "aria-sort",
      "ascending"
    );
    const tripsAsc = screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => Number(within(r).getAllByRole("cell")[2].textContent));
    expect(tripsAsc[0]).toBeLessThanOrEqual(tripsAsc[tripsAsc.length - 1]);

    // Sort by Units
    fireEvent.click(screen.getByRole("button", { name: "Units" }));
    expect(screen.getByRole("columnheader", { name: "Units" })).toHaveAttribute(
      "aria-sort",
      "descending"
    );
    const unitsDesc = screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => Number(within(r).getAllByRole("cell")[3].textContent));
    expect(unitsDesc[0]).toBeGreaterThanOrEqual(unitsDesc[unitsDesc.length - 1]);

    // Sort by Last Purchased
    fireEvent.click(screen.getByRole("button", { name: "Last Purchased" }));
    expect(screen.getByRole("columnheader", { name: "Last Purchased" })).toHaveAttribute(
      "aria-sort",
      "descending"
    );
    const datesDesc = screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => within(r).getAllByRole("cell")[4].textContent?.trim() ?? "");
    expect(datesDesc[0] >= datesDesc[datesDesc.length - 1]).toBe(true);

    // Sort by Item defaults ascending
    fireEvent.click(screen.getByRole("button", { name: "Item" }));
    expect(screen.getByRole("columnheader", { name: "Item" })).toHaveAttribute(
      "aria-sort",
      "ascending"
    );
  });

  it("invokes onInspectItem when clicking a row and supports All limit", () => {
    const spy = vi.fn();
    render(<TopItemsCard receipts={receipts} onInspectItem={spy} />);

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.length).toBeGreaterThanOrEqual(15);

    fireEvent.click(rows[0]);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toBeTruthy();
  });
});
