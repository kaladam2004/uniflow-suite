import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ScrollText, Download, Printer, GraduationCap, FileCheck, Loader2, CheckCircle2, XCircle, Hourglass } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { registerTajikFont, TAJIK_FONT_NAME } from "@/lib/pdfFonts";

const STATUS_META: Record<string, { label: string; badge: string }> = {
  draft: { label: "Лоиҳа", badge: "nx-badge-indigo" },
  issued: { label: "Содир шуд", badge: "nx-badge-emerald" },
  submitted: { label: "Пешниҳод шуд", badge: "nx-badge-indigo" },
  approved: { label: "Тасдиқ шуд", badge: "nx-badge-emerald" },
  archived: { label: "Бойгонӣ шуд", badge: "nx-badge-indigo" },
  revoked: { label: "Бекор шуд", badge: "nx-badge-rose" },
};

interface PdfTranscriptItem {
  subjectName: string;
  credits?: number | string | null;
  r1?: number | string | null;
  r2?: number | string | null;
  exam?: number | string | null;
  final?: number | string | null;
  letter?: string | null;
}
interface PdfTranscriptOptions {
  studentName: string;
  studentIdNumber: string;
  documentNumber?: string | null;
  issuedAt?: string | null;
  items: PdfTranscriptItem[];
}

async function generateTranscriptPdf(opts: PdfTranscriptOptions): Promise<void> {
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  registerTajikFont(doc);
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 50;

  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(15);
  doc.setTextColor(20);
  doc.text("ТРАНСКРИПТИ АКАДЕМӢ", pageWidth / 2, y, { align: "center" });
  doc.setDrawColor(220);
  doc.line(margin, y + 14, pageWidth - margin, y + 14);
  y += 34;

  doc.setFont(TAJIK_FONT_NAME, "bold");
  doc.setFontSize(12.5);
  doc.setTextColor(15);
  doc.text(opts.studentName, margin, y);
  doc.setFont(TAJIK_FONT_NAME, "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100);
  doc.text(`ID: ${opts.studentIdNumber || "—"}`, pageWidth - margin, y, { align: "right" });
  y += 18;
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`Рақами ҳуҷҷат: ${opts.documentNumber ?? "—"}`, margin, y);
  doc.text(`Сана: ${opts.issuedAt ? new Date(opts.issuedAt).toLocaleDateString("tg-TJ") : "—"}`, pageWidth - margin, y, { align: "right" });
  y += 22;

  autoTable(doc, {
    startY: y,
    head: [["Фан", "Кредит", "Р1", "Р2", "Имтиҳон", "Ниҳоӣ", "Баҳо"]],
    body: opts.items.map((it) => [
      it.subjectName, it.credits ?? "—", it.r1 ?? "—", it.r2 ?? "—", it.exam ?? "—",
      it.final != null ? Number(it.final).toFixed(1) : "—", it.letter ?? "—",
    ]),
    styles: { font: TAJIK_FONT_NAME, fontSize: 9, cellPadding: 5, overflow: "linebreak" },
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 248, 250] },
    margin: { left: margin, right: margin },
  });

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

  doc.save(`transcript-${opts.studentIdNumber || "student"}.pdf`);
}

export default function StudentTranscriptPage() {
  const { profile } = useAuth();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);

  const { data: myStudent } = useQuery({
    queryKey: ["stp-student", profile?.user_id],
    enabled: !!profile?.id,
    queryFn: async () =>
      (await (supabase.from("students") as any)
        .select("id, student_id_number, course, total_credits_earned, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name), faculty:faculties(name_tg)")
        .eq("user_id", profile!.user_id)
        .maybeSingle()).data,
  });

  const { data: myResults = [] } = useQuery({
    queryKey: ["stp-results", myStudent?.id],
    enabled: !!myStudent?.id,
    queryFn: async () =>
      (await supabase.from("final_results").select("*, subject:subjects(name_tg)").eq("student_id", myStudent!.id).order("created_at")).data ?? [],
  });

  const { data: myTranscripts = [] } = useQuery({
    queryKey: ["stp-transcripts", myStudent?.id],
    enabled: !!myStudent?.id,
    queryFn: async () =>
      (await supabase.from("transcripts").select("*").eq("student_id", myStudent!.id).order("created_at", { ascending: false })).data ?? [],
  });

  const handleMyResultsPdf = async () => {
    if (!myStudent) return;
    setPdfBusy(true);
    try {
      await generateTranscriptPdf({
        studentName: `${myStudent.profile?.last_name ?? ""} ${myStudent.profile?.first_name ?? ""}`.trim() || "—",
        studentIdNumber: myStudent.student_id_number ?? "—",
        documentNumber: null,
        issuedAt: new Date().toISOString(),
        items: (myResults as any[]).map((r) => ({
          subjectName: r.subject?.name_tg ?? "—", credits: null, r1: r.r1_score, r2: r.r2_score,
          exam: r.exam_score, final: r.final_score, letter: r.letter_grade,
        })),
      });
    } catch (e: any) {
      toast.error(e?.message ?? "Хатогӣ дар тайёр кардани PDF");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleOfficialTranscriptPdf = async (tr: any) => {
    setPdfBusyId(tr.id);
    try {
      const { data: items, error } = await supabase.from("transcript_items").select("*, subject:subjects(name_tg)").eq("transcript_id", tr.id).order("created_at");
      if (error) throw error;
      await generateTranscriptPdf({
        studentName: `${myStudent?.profile?.last_name ?? ""} ${myStudent?.profile?.first_name ?? ""}`.trim() || "—",
        studentIdNumber: myStudent?.student_id_number ?? "—",
        documentNumber: tr.document_number,
        issuedAt: tr.issued_at || tr.created_at,
        items: (items ?? []).map((it: any) => ({
          subjectName: it.subject?.name_tg ?? "—", credits: it.credits, r1: it.r1_score, r2: it.r2_score,
          exam: it.exam_score, final: it.final_score, letter: it.letter_grade,
        })),
      });
    } catch (e: any) {
      toast.error(e?.message ?? "Хатогӣ дар тайёр кардани PDF");
    } finally {
      setPdfBusyId(null);
    }
  };

  const passed = (myResults as any[]).filter((r) => r.is_passed === true).length;
  const failed = (myResults as any[]).filter((r) => r.is_passed === false).length;
  const pending = (myResults as any[]).filter((r) => r.is_passed == null).length;
  const totalCredits = myStudent?.total_credits_earned ?? 0;
  const withFinal = (myResults as any[]).filter((r) => r.final_score);
  const avg = withFinal.length > 0 ? (withFinal.reduce((s, r) => s + (r.final_score ?? 0), 0) / withFinal.length).toFixed(2) : "—";

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap nx-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl nx-accent-violet flex items-center justify-center">
            <ScrollText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Транскрипти ман</p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              ID: {myStudent?.student_id_number || "—"} · {myStudent?.faculty?.name_tg} · Гурӯҳ: {myStudent?.group?.name ?? "—"}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-xl gap-1.5 font-bold text-[13px] h-10" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />Чоп
          </Button>
          <Button className="rounded-xl gap-1.5 font-bold text-[13px] h-10" disabled={pdfBusy || myResults.length === 0} onClick={handleMyResultsPdf}>
            {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="nx-card nx-stat p-5 nx-fade-up">
          <div className="nx-stat-icon nx-accent-emerald mb-2"><GraduationCap className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{passed}</div>
          <div className="nx-stat-label">Фанҳои гузашта</div>
        </div>
        <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "60ms" }}>
          <div className="nx-stat-icon nx-accent-indigo mb-2"><FileCheck className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{totalCredits}</div>
          <div className="nx-stat-label">Кредитҳои гирифташуда</div>
        </div>
        <div className="nx-card nx-stat p-5 nx-fade-up" style={{ animationDelay: "120ms" }}>
          <div className="nx-stat-icon nx-accent-violet mb-2"><ScrollText className="h-4 w-4" /></div>
          <div className="nx-stat-value mb-1">{avg}</div>
          <div className="nx-stat-label">GPA</div>
        </div>
      </div>

      {/* Results-by-status breakdown */}
      {myResults.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap nx-fade-up" style={{ animationDelay: "160ms" }}>
          <span className="nx-badge nx-badge-emerald gap-1.5">
            <CheckCircle2 className="h-3 w-3" />Гузашт: {passed}
          </span>
          {failed > 0 && (
            <span className="nx-badge nx-badge-rose gap-1.5">
              <XCircle className="h-3 w-3" />Афтид: {failed}
            </span>
          )}
          {pending > 0 && (
            <span className="nx-badge nx-badge-indigo gap-1.5">
              <Hourglass className="h-3 w-3" />Дар интизорӣ: {pending}
            </span>
          )}
        </div>
      )}

      {/* Results table */}
      <div className="nx-card overflow-hidden nx-fade-up">
        <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}>
          <ScrollText className="h-4 w-4" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>Натиҷаҳо</p>
        </div>
        {myResults.length === 0 ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--nx-t3))" }}>Натиҷа ҳанӯз ворид нашудааст</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr style={{ borderBottom: "1px solid hsl(var(--nx-line))" }}>
                  {["Фан", "R1", "R2", "Имтиҳон", "Ниҳоӣ", "Баҳо"].map((h) => (
                    <th key={h} className="text-left px-5 py-3 text-[10.5px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--nx-t4))" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(myResults as any[]).map((r) => (
                  <tr key={r.id} className="hover:bg-[hsl(var(--nx-overlay)/0.3)] transition-colors" style={{ borderBottom: "1px solid hsl(var(--nx-line))" }}>
                    <td className="px-5 py-3 font-semibold" style={{ color: "hsl(var(--nx-t1))" }}>{r.subject?.name_tg ?? "—"}</td>
                    <td className="px-5 py-3" style={{ color: "hsl(var(--nx-t2))" }}>{r.r1_score ?? "—"}</td>
                    <td className="px-5 py-3" style={{ color: "hsl(var(--nx-t2))" }}>{r.r2_score ?? "—"}</td>
                    <td className="px-5 py-3" style={{ color: "hsl(var(--nx-t2))" }}>{r.exam_score ?? "—"}</td>
                    <td className="px-5 py-3 font-bold" style={{ color: "hsl(var(--nx-indigo))" }}>{r.final_score?.toFixed(1) ?? "—"}</td>
                    <td className="px-5 py-3">
                      {r.letter_grade ? <span className="nx-badge nx-badge-indigo">{r.letter_grade}</span> : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Official transcripts */}
      {myTranscripts.length > 0 && (
        <div className="nx-card overflow-hidden nx-fade-up">
          <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}>
            <FileCheck className="h-4 w-4" style={{ color: "hsl(var(--nx-t3))" }} />
            <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>Транскриптҳои расмӣ</p>
          </div>
          <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>
            {(myTranscripts as any[]).map((tr) => {
              const meta = STATUS_META[tr.status] ?? { label: tr.status, badge: "nx-badge-indigo" };
              return (
                <div key={tr.id} className="flex items-center gap-3.5 px-5 py-3.5 flex-wrap">
                  <div className="h-9 w-9 rounded-xl nx-accent-indigo flex items-center justify-center flex-shrink-0">
                    <ScrollText className="h-4 w-4" />
                  </div>
                  <div className="min-w-[140px]">
                    <p className="text-[13px] font-semibold font-mono" style={{ color: "hsl(var(--nx-t1))" }}>{tr.document_number}</p>
                    <p className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--nx-t4))" }}>{new Date(tr.issued_at || tr.created_at).toLocaleDateString("ru-RU")}</p>
                  </div>
                  <span className={cn("nx-badge", meta.badge)}>{meta.label}</span>
                  <div className="ml-auto">
                    <Button
                      size="sm" variant="outline" className="rounded-xl h-8 text-[12px] font-semibold gap-1"
                      disabled={pdfBusyId === tr.id}
                      onClick={() => handleOfficialTranscriptPdf(tr)}
                    >
                      {pdfBusyId === tr.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      Гирифтан
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
