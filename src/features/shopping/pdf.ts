import { jsPDF } from "jspdf";
import { formatAmount } from "@/lib/format";
import type { ShoppingItem } from "@/lib/types";

function pdfSafe(value: string): string {
  return value.replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/[’‘]/g, "'").replace(/[–—]/g, "-");
}

export function createShoppingPdf(title: string, items: ShoppingItem[]): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 18;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(pdfSafe(title || "Liste de courses"), 14, y);
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text(pdfSafe(`MiamBox · ${new Date().toLocaleDateString("fr-FR")}`), 14, y);
  y += 10;
  const visible = items.filter((item) => !item.atHome);
  if (!visible.length) doc.text("Aucun article.", 14, y);
  for (const item of visible) {
    if (y > 280) {
      doc.addPage();
      y = 18;
    }
    const amount = formatAmount(item.quantity, item.unit);
    const mark = item.checked ? "[x]" : "[ ]";
    doc.text(pdfSafe(`${mark}  ${amount ? `${amount} ` : ""}${item.name}`), 14, y);
    y += 8;
  }
  return doc;
}

export function downloadShoppingPdf(title: string, items: ShoppingItem[]): void {
  createShoppingPdf(title, items).save("liste-de-courses.pdf");
}
