import { jsPDF } from "jspdf";
import { formatAmount, formatDuration, formatPeople } from "@/lib/format";
import { COSTS, DIFFICULTIES, type Recipe } from "@/lib/types";

const NAVY: [number, number, number] = [10, 31, 68];
const GOLD: [number, number, number] = [196, 148, 42];
const INK: [number, number, number] = [28, 32, 44];
const MUTED: [number, number, number] = [92, 101, 120];
const CREAM: [number, number, number] = [251, 249, 244];
const MARGIN = 16;
const BOTTOM = 278;

function pdfSafe(value: string): string {
  return value.replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/[’‘]/g, "'").replace(/[–—]/g, "-");
}

function paintFooter(doc: jsPDF): void {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, 284, 194, 284);
    doc.setFont("times", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text("MiamBox", MARGIN, 290);
    doc.text(`${page} / ${pages}`, 194, 290, { align: "right" });
  }
}

function freshPage(doc: jsPDF): number {
  doc.addPage();
  doc.setFillColor(...CREAM);
  doc.rect(0, 0, 210, 297, "F");
  return 18;
}

async function loadLogo(): Promise<string | null> {
  try {
    const response = await fetch("/icons/icon-192.png");
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function loadPhoto(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function buildRecipePdf(recipe: Recipe, notes: string): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logo = await loadLogo();
  const photo = await loadPhoto(recipe.photoUrl);
  let y = 14;

  doc.setFillColor(...CREAM);
  doc.rect(0, 0, 210, 297, "F");
  if (logo) doc.addImage(logo, "PNG", MARGIN, y, 14, 14);
  doc.setFont("times", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...NAVY);
  doc.text("MiamBox", logo ? MARGIN + 18 : MARGIN, y + 9);
  y += 18;
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.6);
  doc.line(MARGIN, y, 194, y);
  y += 10;

  doc.setFont("times", "bold");
  doc.setFontSize(22);
  const titleLines = doc.splitTextToSize(pdfSafe(recipe.title), 178);
  doc.text(titleLines, MARGIN, y);
  y += titleLines.length * 9 + 4;

  if (photo) {
    const props = doc.getImageProperties(photo);
    const width = 178;
    const height = Math.min(70, (width * props.height) / props.width);
    if (y + height > BOTTOM) y = freshPage(doc);
    doc.addImage(photo, "JPEG", MARGIN, y, width, height);
    y += height + 6;
  }

  const difficulty = DIFFICULTIES.find((item) => item.id === recipe.difficulty)?.label ?? "";
  const cost = COSTS.find((item) => item.id === recipe.cost)?.label ?? "";
  const total = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) + (recipe.restMinutes ?? 0);
  const meta = [total ? formatDuration(total) : "", formatPeople(recipe.servings), difficulty, cost].filter(Boolean).join("   ·   ");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...MUTED);
  doc.text(pdfSafe(meta), MARGIN, y);
  y += 8;

  const drawHeading = (label: string) => {
    if (y + 12 > BOTTOM) y = freshPage(doc);
    doc.setFont("times", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...GOLD);
    doc.text(label, MARGIN, y);
    y += 7;
  };

  drawHeading("Ingrédients");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(...INK);
  const ingredientLines = recipe.ingredients.map((item) => {
    const amount = formatAmount(item.quantity, item.unit);
    return pdfSafe(amount ? `${amount}  ${item.name}` : item.name);
  });
  if (!ingredientLines.length) ingredientLines.push("Aucun ingrédient.");
  const boxHeight = ingredientLines.length * 6 + 6;
  if (y + boxHeight <= BOTTOM) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...GOLD);
    doc.roundedRect(MARGIN, y, 178, boxHeight, 2, 2, "FD");
    let lineY = y + 7;
    for (const line of ingredientLines) {
      doc.text(line, MARGIN + 4, lineY);
      lineY += 6;
    }
    y += boxHeight + 8;
  } else {
    for (const line of ingredientLines) {
      if (y + 6 > BOTTOM) y = freshPage(doc);
      doc.text(line, MARGIN, y);
      y += 6;
    }
    y += 4;
  }

  drawHeading("Préparation");
  recipe.steps.forEach((step, index) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(pdfSafe(step.text), 166);
    const block = lines.length * 5.5 + 8;
    if (y + block > BOTTOM) y = freshPage(doc);
    doc.setFont("times", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(`${index + 1}.`, MARGIN, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text(lines, MARGIN + 8, y);
    y += block;
  });

  if (notes.trim()) {
    drawHeading("Notes");
    doc.setFont("helvetica", "italic");
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(pdfSafe(notes.trim()), 178);
    if (y + lines.length * 5.5 > BOTTOM) y = freshPage(doc);
    doc.text(lines, MARGIN, y);
    y += lines.length * 5.5 + 6;
  }

  if (recipe.tags.length) {
    drawHeading("Étiquettes");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    doc.text(pdfSafe(recipe.tags.join("  ·  ")), MARGIN, y);
  }

  paintFooter(doc);
  return doc;
}
