// Client-side PDF export with full UTF-8 (Cyrillic/Tajik) support via jsPDF + autotable.
// A Unicode font is embedded via registerTajikFont() since the standard PDF
// fonts (helvetica etc.) only cover Latin-1 and render Cyrillic as garbage.
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { registerTajikFont, TAJIK_FONT_NAME } from "./pdfFonts";

export interface PdfExportOptions {
  filename: string;
  title?: string;
  subtitle?: string;
  rows: Record<string, unknown>[];
  /** Optional column ordering / labels. If omitted, derived from first row keys. */
  columns?: { key: string; label: string }[];
}

/**
 * Generate and trigger download of a PDF report from tabular data.
 * Supports Tajik/Russian/English text. Auto-paginates large datasets.
 */
export function downloadPdf(opts: PdfExportOptions): void {
  const { filename, title, subtitle, rows } = opts;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  registerTajikFont(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  let cursorY = 40;

  // Title
  if (title) {
    doc.setFont(TAJIK_FONT_NAME, "bold");
    doc.setFontSize(16);
    doc.text(title, pageWidth / 2, cursorY, { align: "center" });
    cursorY += 22;
  }
  if (subtitle) {
    doc.setFont(TAJIK_FONT_NAME, "normal");
    doc.setFontSize(10);
    doc.setTextColor(110);
    doc.text(subtitle, pageWidth / 2, cursorY, { align: "center" });
    cursorY += 18;
    doc.setTextColor(0);
  }
  // Meta line
  doc.setFontSize(8);
  doc.setTextColor(140);
  doc.text(`Сана: ${new Date().toLocaleString("tg-TJ")}  •  Сатрҳо: ${rows.length}`, 40, cursorY);
  cursorY += 12;
  doc.setTextColor(0);

  // Columns
  const cols =
    opts.columns ??
    (rows.length > 0 ? Object.keys(rows[0]).map((k) => ({ key: k, label: humanize(k) })) : []);

  if (cols.length === 0 || rows.length === 0) {
    doc.setFontSize(11);
    doc.text("Маълумот нест", 40, cursorY + 20);
  } else {
    autoTable(doc, {
      startY: cursorY + 4,
      head: [cols.map((c) => c.label)],
      body: rows.map((r) => cols.map((c) => formatCell(r[c.key]))),
      styles: { font: TAJIK_FONT_NAME, fontSize: 9, cellPadding: 5, overflow: "linebreak" },
      headStyles: { fillColor: [88, 28, 36], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 248, 250] },
      margin: { left: 30, right: 30 },
    });
  }

  // Footer with page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(
      `SMART UMS  •  Саҳ. ${i} / ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 18,
      { align: "center" },
    );
  }

  doc.save(filename);
}

function formatCell(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : v.toFixed(2);
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function humanize(key: string): string {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
