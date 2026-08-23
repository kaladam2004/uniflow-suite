import type { jsPDF } from "jspdf";
import { NOTO_SANS_BASE64 } from "./pdfFontData";

const FONT_NAME = "NotoSans";
const FONT_FILE = "NotoSans.ttf";

/**
 * Embeds a Unicode (Cyrillic/Tajik-capable) TTF into a jsPDF document and
 * switches the active font to it. The standard 14 PDF fonts (helvetica etc.)
 * only support WinAnsi/Latin-1 and render Cyrillic text as garbage symbols,
 * so every PDF export must call this instead of doc.setFont("helvetica", ...).
 *
 * The VFS/font table lives on the jsPDF instance itself, so this must be
 * called once per `doc` (not cached globally across documents).
 *
 * The source is a variable font, so only one weight is embedded — "bold" is
 * mapped to the same instance (jsPDF still lays out/wraps text correctly).
 */
export function registerTajikFont(doc: jsPDF): void {
  doc.addFileToVFS(FONT_FILE, NOTO_SANS_BASE64);
  doc.addFont(FONT_FILE, FONT_NAME, "normal");
  doc.addFont(FONT_FILE, FONT_NAME, "bold");
  doc.addFont(FONT_FILE, FONT_NAME, "italic");
  doc.setFont(FONT_NAME, "normal");
}

export const TAJIK_FONT_NAME = FONT_NAME;
