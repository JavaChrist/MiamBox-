import { jsPDF } from "jspdf";

export function prefersFileShare(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone = nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  return standalone || window.matchMedia("(pointer: coarse)").matches;
}

export async function deliverPdf(doc: jsPDF, filename: string): Promise<void> {
  const blob = doc.output("blob");
  const file = new File([blob], filename, { type: "application/pdf" });
  if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename.replace(/\.pdf$/i, "") });
      return;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
    }
  }
  doc.save(filename);
}
