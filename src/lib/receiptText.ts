import type { Receipt } from "../types/receipt";
import { formatCents } from "./money";

export function formatReceiptAsText(receipt: Receipt): string {
  const lines: string[] = [];
  lines.push("COSTCO WHOLESALE");
  lines.push(
    `${receipt.warehouseName}${receipt.warehouseNumber ? ` #${receipt.warehouseNumber}` : ""}`
  );
  if (receipt.warehouseAddress.street) {
    lines.push(receipt.warehouseAddress.street);
  }
  const cityStateZip = [
    receipt.warehouseAddress.city,
    receipt.warehouseAddress.state,
    receipt.warehouseAddress.postalCode,
  ]
    .filter(Boolean)
    .join(" ");
  if (cityStateZip) lines.push(cityStateZip);

  lines.push("");
  lines.push(
    `${receipt.transactionDateTime.replace("T", " ").slice(0, 16)}  ${
      receipt.isRefund ? "REFUND" : receipt.transactionType
    }`
  );
  lines.push("------------------------------------------");

  for (const item of receipt.items) {
    const qty = item.unit !== 1 && item.unit !== -1 && item.unit !== 0 ? ` x${item.unit}` : "";
    const sku = item.itemNumber ? item.itemNumber.padEnd(8) : "        ";
    const desc = `${item.itemDescription01}${qty}`;
    const amt = formatCents(item.amountCents);
    const flag = item.taxFlag ? ` ${item.taxFlag}` : "";
    lines.push(`${sku} ${desc}`);
    lines.push(`         ${amt.padStart(30)}${flag}`);
  }

  lines.push("------------------------------------------");
  lines.push(`SUBTOTAL`.padEnd(28) + formatCents(receipt.subTotalCents).padStart(14));
  lines.push(`TAX`.padEnd(28) + formatCents(receipt.taxCents).padStart(14));
  lines.push(`TOTAL`.padEnd(28) + formatCents(receipt.totalCents).padStart(14));

  if (receipt.instantSavingsCents !== 0) {
    lines.push(
      `INSTANT SAVINGS`.padEnd(28) + formatCents(receipt.instantSavingsCents).padStart(14)
    );
  }

  if (receipt.tenders.length > 0) {
    lines.push("");
    for (const t of receipt.tenders) {
      lines.push(
        t.tenderDescription.slice(0, 26).padEnd(28) +
          formatCents(t.amountCents).padStart(14)
      );
    }
  }

  lines.push("");
  lines.push(`Barcode: ${receipt.transactionBarcode}`);
  return lines.join("\n");
}
