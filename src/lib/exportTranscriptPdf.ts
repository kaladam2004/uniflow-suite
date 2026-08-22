// Транскрипти академии A4 — jsPDF+autoTable воқеӣ (на screenshot), ҳамон
// забони чопии exportProfilePdf.ts: лого, QR, ҷадвал барои ҳар семестр.
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import { UNIVERSITY_NAME } from "@/lib/documentDesign";
import type { TranscriptData } from "@/pages/rector/transcript/useTranscriptData";
import { fullName } from "@/pages/rector/transcript/useTranscriptData";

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

const SEM_TYPE_LABEL: Record<string, string> = { autumn: "Тирамоҳ", spring: "Баҳор", summer: "Тобистон" };

export async function exportTranscriptPdf(data: TranscriptData): Promise<void> {
  const { student } = data;
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 40;

  const [logoData, qrData] = await Promise.all([
    loadImageDataUrl("/logoUMS.jpg"),
    QRCode.toDataURL(`transcript:${student.id}:${new Date().toISOString()}`, { margin: 1, width: 200 }).catch(() => null),
  ]);

  if (logoData) { try { doc.addImage(logoData, imgFormat(logoData), margin, y, 32, 32); } catch { /* skip */ } }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(20);
  doc.text(UNIVERSITY_NAME, margin + (logoData ? 42 : 0), y + 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("Донишгоҳи давлатӣ · Ҳуҷҷати расмии академӣ", margin + (logoData ? 42 : 0), y + 27);
  if (qrData) { try { doc.addImage(qrData, "PNG", pageWidth - margin - 60, y - 6, 60, 60); } catch { /* skip */ } }
  doc.setDrawColor(20);
  doc.setLineWidth(1.2);
  doc.line(margin, y + 42, pageWidth - margin, y + 42);
  y += 60;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(15);
  doc.text("ТРАНСКРИПТИ АКАДЕМӢ", pageWidth / 2, y, { align: "center" });
  y += 26;

  const name = fullName(student.profile);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15);
  doc.text(name, margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100);
  doc.text(`ID: ${student.student_id_number}`, pageWidth - margin, y, { align: "right" });
  y += 20;

  const infoRows: [string, string][] = [
    ["Факултет", student.faculty?.name_tg ?? "—"],
    ["Гурӯҳ", student.group?.name ?? "—"],
    ["Курс", `Курси ${student.course}`],
    ["Соли қабул", String(student.admission_year)],
    ["Баҳои миёнаи вазнидор", data.cumulativeGpa != null ? `${data.cumulativeGpa} / 5` : "—"],
    ["Кредит (гирифта/азхудшуда)", `${data.cumulativeCreditsEarned} / ${data.cumulativeCreditsAttempted}`],
  ];
  const colW = (pageWidth - margin * 2) / 3;
  infoRows.forEach((row, i) => {
    const col = i % 3, line = Math.floor(i / 3);
    const x = margin + col * colW;
    const ry = y + line * 30;
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(140);
    doc.text(row[0], x, ry);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(30);
    doc.text(row[1], x, ry + 13, { maxWidth: colW - 10 });
  });
  y += Math.ceil(infoRows.length / 3) * 30 + 16;

  for (const sg of data.semesters) {
    if (y > doc.internal.pageSize.getHeight() - 140) { doc.addPage(); y = 40; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(20);
    doc.text(`Семестри ${sg.ordinal} · ${SEM_TYPE_LABEL[sg.type] ?? sg.type} ${sg.academicYearName}  (миёна: ${sg.semesterAvg ?? "—"}/5, кредит: ${sg.creditsEarned}/${sg.semesterCredits})`, margin, y);
    y += 8;
    autoTable(doc, {
      startY: y + 6,
      head: [["Фан", "Кредит", "Р1", "Р2", "Имтиҳон", "Ниҳоӣ", "Ҳарф", "5-хола", "Ҳолат"]],
      body: sg.rows.map(r => [
        r.subjectName, r.credits ?? "—", r.r1 ?? "—", r.r2 ?? "—", r.exam ?? "—",
        r.final != null ? r.final.toFixed(1) : "—", r.letter ?? "—", r.numeric ?? "—",
        r.isNb ? "Н/Б" : r.isPassed === false ? "Қарз" : r.final == null ? "Дар раванд" : r.retakes.length > 0 ? "Такрорӣ" : "Гузашт",
      ]),
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 4, overflow: "linebreak" },
      headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [248, 248, 250] },
      margin: { left: margin, right: margin },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 20;
  }

  if (data.debtRows.length > 0) {
    if (y > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); y = 40; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(180, 30, 30);
    doc.text(`Қарзи академӣ (${data.debtRows.length})`, margin, y);
    y += 14;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(120, 30, 30);
    data.debtRows.forEach(d => {
      doc.text(`• ${d.row.subjectName} (${d.semesterLabel})`, margin, y);
      y += 13;
    });
    y += 10;
  }

  if (data.orders.length > 0) {
    if (y > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); y = 40; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(20);
    doc.text("Таърихи расмии тағйирот", margin, y);
    y += 6;
    autoTable(doc, {
      startY: y + 6,
      head: [["Сана", "Намуд", "Рақам", "Сабаб"]],
      body: data.orders.map(o => [o.order_date ?? "—", o.order_type, o.order_number ?? "—", o.reason ?? "—"]),
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [70, 70, 80], textColor: 255, fontStyle: "bold" },
      margin: { left: margin, right: margin },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 20;
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(230);
    doc.line(margin, doc.internal.pageSize.getHeight() - 34, pageWidth - margin, doc.internal.pageSize.getHeight() - 34);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(150);
    doc.text(`${UNIVERSITY_NAME}  ·  Тавлид шуд: ${new Date().toLocaleDateString("tg-TJ")}`, margin, doc.internal.pageSize.getHeight() - 20);
    doc.text(`Саҳ. ${i} / ${pageCount}`, pageWidth - margin, doc.internal.pageSize.getHeight() - 20, { align: "right" });
  }

  doc.save(`transcript-${student.student_id_number}.pdf`);
}
