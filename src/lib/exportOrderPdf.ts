// Ҳуҷҷати расмии фармон — A4, декрет/приказ-и воқеӣ (на mock, на скриншот).
// Ҳамон принсипи exportProfilePdf.ts: jsPDF-и холис, шрифти Unicode-и
// ҷойгиршуда тавассути registerTajikFont() (Cyrillic/Tajik-safe), лого ва QR
// тавассути fetch+dataURL.
import jsPDF from "jspdf";
import QRCode from "qrcode";
import { UNIVERSITY_NAME } from "@/pages/rector/orders/shared";
import { registerTajikFont, TAJIK_FONT_NAME } from "./pdfFonts";

export interface OrderPdfOptions {
  orderNumber: string;
  orderDate: string;   // саблашуда, аллакай форматбандӣ
  statusLabel: string;
  title: string;
  points: string[];
  studentIdNumber: string;
  signatoryName: string;
  signatoryTitle: string;
  preparedByName?: string | null;
  qrPayload: string;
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

export async function exportOrderPdf(opts: OrderPdfOptions): Promise<void> {
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  registerTajikFont(doc);
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 56;
  let y = 50;

  const [logoData, qrData] = await Promise.all([
    loadImageDataUrl("/logoUMS.jpg"),
    QRCode.toDataURL(opts.qrPayload, { margin: 1, width: 200 }).catch(() => null),
  ]);

  // ── Header: лого + номи донишгоҳ ──
  if (logoData) { try { doc.addImage(logoData, imgFormat(logoData), margin, y, 34, 34); } catch { /* skip */ } }
  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(13);
  doc.setTextColor(20);
  doc.text(UNIVERSITY_NAME, margin + (logoData ? 44 : 0), y + 14);
  doc.setFont(TAJIK_FONT_NAME, "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("Ҳуҷҷати расмии идорӣ", margin + (logoData ? 44 : 0), y + 27);
  doc.setDrawColor(30);
  doc.setLineWidth(1.2);
  doc.line(margin, y + 44, pageWidth - margin, y + 44);
  y += 66;

  // ── Сарлавҳа: ФАРМОН + рақам/сана/ҳолат ──
  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(18);
  doc.setTextColor(15);
  doc.text("ФАРМОН", pageWidth / 2, y, { align: "center" });
  y += 20;
  doc.setFont(TAJIK_FONT_NAME, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(80);
  doc.text(`№ ${opts.orderNumber}`, margin, y);
  doc.text(opts.orderDate, pageWidth - margin, y, { align: "right" });
  y += 18;
  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(90);
  doc.text(`Ҳолат: ${opts.statusLabel}`, pageWidth / 2, y, { align: "center" });
  y += 28;

  // ── Мавзӯъ ──
  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(20);
  const titleLines = doc.splitTextToSize(opts.title, pageWidth - margin * 2);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 15 + 16;

  // ── Матни асосии фармон ──
  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(20);
  doc.text("ФАРМОН МЕДИҲАМ:", margin, y);
  y += 20;
  doc.setFont(TAJIK_FONT_NAME, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(30);
  opts.points.forEach((point, i) => {
    const text = `${i + 1}. ${point}`;
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2);
    if (y > doc.internal.pageSize.getHeight() - 200) { doc.addPage(); y = 50; }
    doc.text(lines, margin, y);
    y += lines.length * 15 + 10;
  });
  y += 20;

  // ── Имзо ва муҳр ──
  if (y > doc.internal.pageSize.getHeight() - 170) { doc.addPage(); y = 50; }
  doc.setFont(TAJIK_FONT_NAME, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(30);
  doc.text(opts.signatoryTitle, margin, y);
  doc.setDrawColor(60);
  doc.line(margin + 130, y + 2, margin + 250, y + 2);
  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.text(opts.signatoryName, margin + 260, y);
  y += 40;

  // Ҷои муҳр — доираи холӣ, на муҳри сохта
  doc.setDrawColor(160);
  doc.setLineDashPattern([2, 2], 0);
  doc.circle(margin + 45, y + 25, 40);
  doc.setLineDashPattern([], 0);
  doc.setFont(TAJIK_FONT_NAME, "normal");
  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text("ҶОИ МУҲР", margin + 45, y + 27, { align: "center" });

  if (qrData) { try { doc.addImage(qrData, "PNG", pageWidth - margin - 70, y - 15, 70, 70); } catch { /* skip */ } }
  doc.setFontSize(7.5);
  doc.setTextColor(140);
  doc.text("Тасдиқи ҳаққонияти ҳуҷҷат", pageWidth - margin - 35, y + 60, { align: "center" });

  if (opts.preparedByName) {
    y += 90;
    doc.setFont(TAJIK_FONT_NAME, "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(130);
    doc.text(`Тартиб дода шуд: ${opts.preparedByName}`, margin, y);
  }

  // ── Зерсарлавҳаи ҳар саҳифа ──
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(230);
    doc.line(margin, doc.internal.pageSize.getHeight() - 34, pageWidth - margin, doc.internal.pageSize.getHeight() - 34);
    doc.setFont(TAJIK_FONT_NAME, "normal");
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`${UNIVERSITY_NAME} · Тавлид шуд: ${new Date().toLocaleDateString("tg-TJ")}`, margin, doc.internal.pageSize.getHeight() - 20);
    doc.text(`Саҳ. ${i} / ${pageCount}`, pageWidth - margin, doc.internal.pageSize.getHeight() - 20, { align: "right" });
  }

  doc.save(`Фармон_${opts.orderNumber.replace(/[\\/]/g, "-")}.pdf`);
}
