// A4 profile/CV PDF — client-side, real jsPDF layout (not a page screenshot).
// Cyrillic/Tajik-safe via an embedded Unicode font (see pdfFonts.ts).
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import { registerTajikFont, TAJIK_FONT_NAME } from "./pdfFonts";

export interface ProfilePdfSection {
  title: string;
  columns: { key: string; label: string }[];
  rows: Record<string, unknown>[];
}

export interface ProfilePdfOptions {
  role: "teacher" | "student";
  photoUrl?: string | null;
  fullName: string;
  headline: string;        // position, or "Донишҷӯ · Курси 1"
  idText: string;          // "ID: S20250001" / email
  badges: string[];
  infoRows: { label: string; value: string }[];
  sections: ProfilePdfSection[];
  qrPayload: string;
  universityName?: string;
}

async function loadImageDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch { return null; }
}

function imgFormat(dataUrl: string): "JPEG" | "PNG" {
  return dataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
}

export async function exportProfilePdf(opts: ProfilePdfOptions): Promise<void> {
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  registerTajikFont(doc);
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 40;

  const [logoData, photoData, qrData] = await Promise.all([
    loadImageDataUrl("/logoUMS.jpg"),
    opts.photoUrl ? loadImageDataUrl(opts.photoUrl) : Promise.resolve(null),
    QRCode.toDataURL(opts.qrPayload, { margin: 1, width: 200 }).catch(() => null),
  ]);

  // ── Header: logo + university name ──
  if (logoData) { try { doc.addImage(logoData, imgFormat(logoData), margin, y, 32, 32); } catch { /* skip */ } }
  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(13);
  doc.setTextColor(20);
  doc.text(opts.universityName || "SMART UMS", margin + (logoData ? 42 : 0), y + 14);
  doc.setFont(TAJIK_FONT_NAME, "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(opts.role === "teacher" ? "Профили хизматии омӯзгор" : "Профили академии донишҷӯ", margin + (logoData ? 42 : 0), y + 27);
  doc.setDrawColor(220);
  doc.line(margin, y + 42, pageWidth - margin, y + 42);
  y += 60;

  // ── Photo + identity block ──
  const photoSize = 78;
  if (photoData) {
    try { doc.addImage(photoData, imgFormat(photoData), margin, y, photoSize, photoSize); } catch { /* skip */ }
  } else {
    doc.setFillColor(230, 234, 245);
    doc.roundedRect(margin, y, photoSize, photoSize, 6, 6, "F");
  }
  const textX = margin + photoSize + 18;
  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(16);
  doc.setTextColor(15);
  doc.text(opts.fullName, textX, y + 18);
  doc.setFont(TAJIK_FONT_NAME, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(90);
  doc.text(opts.headline, textX, y + 35);
  doc.setFontSize(9.5);
  doc.setTextColor(130);
  doc.text(opts.idText, textX, y + 50);
  doc.setFontSize(9);
  doc.setTextColor(60);
  doc.text(opts.badges.join("   ·   "), textX, y + 65, { maxWidth: pageWidth - textX - margin - 90 });

  if (qrData) { try { doc.addImage(qrData, "PNG", pageWidth - margin - 70, y, 70, 70); } catch { /* skip */ } }
  y += photoSize + 24;

  // ── Info grid ──
  doc.setDrawColor(230);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;
  const colW = (pageWidth - margin * 2) / 2;
  opts.infoRows.forEach((row, i) => {
    const col = i % 2, line = Math.floor(i / 2);
    const x = margin + col * colW;
    const ry = y + line * 20;
    doc.setFont(TAJIK_FONT_NAME, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(140);
    doc.text(row.label, x, ry);
    doc.setFont(TAJIK_FONT_NAME, "bold");
    doc.setFontSize(10);
    doc.setTextColor(30);
    doc.text(row.value || "—", x, ry + 13, { maxWidth: colW - 12 });
  });
  y += Math.ceil(opts.infoRows.length / 2) * 20 + 20;

  // ── Data sections (tables) ──
  for (const section of opts.sections) {
    if (y > doc.internal.pageSize.getHeight() - 120) { doc.addPage(); y = 40; }
    doc.setFont(TAJIK_FONT_NAME, "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(20);
    doc.text(section.title, margin, y);
    y += 10;
    if (section.rows.length === 0) {
      doc.setFont(TAJIK_FONT_NAME, "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(140);
      doc.text("Маълумот сабт нашудааст", margin, y + 14);
      y += 30;
      continue;
    }
    autoTable(doc, {
      startY: y + 6,
      head: [section.columns.map(c => c.label)],
      body: section.rows.map(r => section.columns.map(c => {
        const v = r[c.key];
        return v === null || v === undefined ? "—" : String(v);
      })),
      styles: { font: TAJIK_FONT_NAME, fontSize: 9, cellPadding: 5, overflow: "linebreak" },
      headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 248, 250] },
      margin: { left: margin, right: margin },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 24;
  }

  // ── Footer on every page ──
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(230);
    doc.line(margin, doc.internal.pageSize.getHeight() - 34, pageWidth - margin, doc.internal.pageSize.getHeight() - 34);
    doc.setFont(TAJIK_FONT_NAME, "normal");
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`SMART UMS  ·  Тавлид шуд: ${new Date().toLocaleDateString("tg-TJ")}`, margin, doc.internal.pageSize.getHeight() - 20);
    doc.text(`Саҳ. ${i} / ${pageCount}`, pageWidth - margin, doc.internal.pageSize.getHeight() - 20, { align: "right" });
  }

  doc.save(`${opts.role === "teacher" ? "profile-teacher" : "profile-student"}-${opts.fullName.replace(/\s+/g, "_")}.pdf`);
}
