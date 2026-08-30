import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollText, Plus, Download, Search, Printer, GraduationCap, FileCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useParentChildren, childName, childInitials } from "./parent/parentData";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { registerTajikFont, TAJIK_FONT_NAME } from "@/lib/pdfFonts";

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary", issued: "default", submitted: "secondary", approved: "default",
  archived: "outline", revoked: "destructive",
};

/* ═══════════════════════ PDF generation (Cyrillic/Tajik-safe) ═══════════════════════
 * Uses the same embedded-Unicode-font approach as exportProfilePdf.ts / exportOrderPdf.ts
 * (see src/lib/pdfFonts.ts) — the standard jsPDF "helvetica" font only covers WinAnsi/Latin-1
 * and renders Tajik/Cyrillic text as garbage or blank glyphs, so every text/table call below
 * goes through TAJIK_FONT_NAME instead. Generation is fully synchronous (no network fetches),
 * so doc.save() always fires directly from the click — nothing here can be blocked by a
 * popup blocker the way a delayed window.open() after an await would be. */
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

export default function TranscriptPage() {
  const { user, profile, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const { t } = useTranslation();
  const isStudent = hasAnyRole(["student"]);
  const isParent = hasAnyRole(["parent"]);
  const canIssue = hasAnyRole(["super_admin", "registrar", "dean", "vice_dean", "rector"]);
  const [search, setSearch] = useState("");
  const [createDialog, setCreateDialog] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedTranscript, setSelectedTranscript] = useState<any>(null);
  const [selectedChild, setSelectedChild] = useState<string>("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);

  const { children: parentChildren, loading: parentChildrenLoading } = useParentChildren();
  const activeChildId = selectedChild || parentChildren[0]?.id || "";
  const activeChild = parentChildren.find((c) => c.id === activeChildId);

  const { data: childResults = [], isLoading: childResultsLoading } = useQuery({
    queryKey: ["transcript-parent-child-results", activeChildId],
    enabled: isParent && !!activeChildId,
    queryFn: async () => {
      const { data } = await supabase.from("final_results").select("*, subject:subjects(name_tg)").eq("student_id", activeChildId).order("created_at");
      return data ?? [];
    },
  });

  const STATUS_LABELS: Record<string, string> = {
    draft: t('transcript.statusDraft'),
    issued: t('transcript.statusIssued'),
    revoked: t('transcript.statusRevoked'),
    submitted: "Пешниҳод шуд",
    approved: "Тасдиқ шуд",
    archived: "Бойгонӣ шуд",
  };

  const { data: myStudent } = useQuery({
    queryKey: ["transcript-my-student", profile?.user_id],
    queryFn: async () => {
      if (!profile?.id) return null;
      const { data } = await (supabase.from("students") as any)
        .select("id, student_id_number, course, total_credits_earned, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name), faculty:faculties(name_tg)")
        .eq("user_id", profile.user_id)
        .maybeSingle();
      return data;
    },
    enabled: !!profile?.id && isStudent,
  });

  const { data: myResults = [] } = useQuery({
    queryKey: ["transcript-my-results", myStudent?.id],
    queryFn: async () => {
      const { data } = await supabase.from("final_results").select("*, subject:subjects(name_tg)").eq("student_id", myStudent!.id).order("created_at");
      return data ?? [];
    },
    enabled: !!myStudent?.id,
  });

  const { data: myTranscripts = [] } = useQuery({
    queryKey: ["my-transcripts", myStudent?.id],
    queryFn: async () => {
      const { data } = await supabase.from("transcripts").select("*").eq("student_id", myStudent!.id).order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!myStudent?.id,
  });

  const { data: students = [] } = useQuery({
    queryKey: ["transcript-students", search],
    queryFn: async () => {
      let q = supabase.from("students").select("id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name), faculty:faculties(name_tg)").is("deleted_at", null).order("created_at", { ascending: false }).limit(30);
      if (search) q = q.or(`student_id_number.ilike.%${search}%`);
      const { data } = await q;
      return data ?? [];
    },
    enabled: !isStudent && canIssue,
  });

  const { data: transcripts = [] } = useQuery({
    queryKey: ["all-transcripts"],
    queryFn: async () => {
      const { data } = await supabase.from("transcripts").select("*, student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name))").order("created_at", { ascending: false }).limit(100);
      return data ?? [];
    },
    enabled: canIssue,
  });

  const { data: transcriptItems = [] } = useQuery({
    queryKey: ["transcript-items", selectedTranscript?.id],
    queryFn: async () => {
      const { data } = await supabase.from("transcript_items").select("*, subject:subjects(name_tg)").eq("transcript_id", selectedTranscript!.id).order("created_at");
      return data ?? [];
    },
    enabled: !!selectedTranscript?.id,
  });

  const { data: studentResults = [] } = useQuery({
    queryKey: ["transcript-student-results", selectedStudentId],
    queryFn: async () => {
      const { data } = await supabase.from("final_results").select("*, subject:subjects(id, name_tg)").eq("student_id", selectedStudentId);
      return data ?? [];
    },
    enabled: !!selectedStudentId,
  });

  const createTranscript = useMutation({
    mutationFn: async () => {
      const { data: tr, error: trErr } = await supabase.from("transcripts").insert({
        student_id: selectedStudentId,
        status: "issued",
        issued_by: user!.id,
        issued_at: new Date().toISOString(),
        document_number: `TR-${Date.now()}`,
      } as any).select("id").single();
      if (trErr) throw trErr;

      if (studentResults.length > 0) {
        const items = (studentResults as any[]).map((r: any) => ({
          transcript_id: (tr as any).id,
          subject_id: r.subject_id,
          semester_id: r.semester_id,
          credits: 0,
          r1_score: r.r1_score,
          r2_score: r.r2_score,
          exam_score: r.exam_score,
          final_score: r.final_score,
          letter_grade: r.letter_grade,
          is_passed: r.is_passed,
        }));
        const { error: itErr } = await supabase.from("transcript_items").insert(items as any);
        if (itErr) {
          // avoid leaving a half-created transcript with zero items behind
          await supabase.from("transcripts").delete().eq("id", (tr as any).id);
          throw itErr;
        }
      }
      return (tr as any).id as string;
    },
    onSuccess: async (newId: string) => {
      setCreateDialog(false);
      setSelectedStudentId("");
      toast.success(t('transcript.created'));
      await qc.invalidateQueries({ queryKey: ["all-transcripts"] });
      const { data: full } = await supabase.from("transcripts")
        .select("*, student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name))")
        .eq("id", newId).maybeSingle();
      if (full) setSelectedTranscript(full);
    },
    onError: (e: any) => toast.error(e?.message ?? "Хатогӣ дар сохтани транскрипт"),
  });

  const filteredStudents = students.filter(s => {
    const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""} ${s.student_id_number ?? ""}`.toLowerCase();
    return !search || name.includes(search.toLowerCase());
  });

  const filteredTranscripts = (transcripts as any[]).filter((tr) => {
    const q = search.toLowerCase();
    const name = `${tr.student?.profile?.last_name ?? ""} ${tr.student?.profile?.first_name ?? ""} ${tr.student?.student_id_number ?? ""}`.toLowerCase();
    return !search || name.includes(q) || (tr.document_number ?? "").toLowerCase().includes(q);
  });

  const handleAdminDownloadPdf = async () => {
    if (!selectedTranscript) return;
    setPdfBusy(true);
    try {
      await generateTranscriptPdf({
        studentName: `${selectedTranscript.student?.profile?.last_name ?? ""} ${selectedTranscript.student?.profile?.first_name ?? ""}`.trim() || "—",
        studentIdNumber: selectedTranscript.student?.student_id_number ?? "—",
        documentNumber: selectedTranscript.document_number,
        issuedAt: selectedTranscript.issued_at || selectedTranscript.created_at,
        items: (transcriptItems as any[]).map((it) => ({
          subjectName: it.subject?.name_tg ?? "—", credits: it.credits, r1: it.r1_score, r2: it.r2_score,
          exam: it.exam_score, final: it.final_score, letter: it.letter_grade,
        })),
      });
    } catch (e: any) {
      toast.error(e?.message ?? "Хатогӣ дар тайёр кардани PDF");
    } finally {
      setPdfBusy(false);
    }
  };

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

  if (isParent) {
    const passed = childResults.filter((r: any) => r.is_passed).length;
    const avg = childResults.length > 0 && childResults.some((r: any) => r.final_score != null)
      ? (childResults.reduce((s: number, r: any) => s + (r.final_score ?? 0), 0) / childResults.filter((r: any) => r.final_score != null).length).toFixed(1)
      : "—";
    const isLoading = parentChildrenLoading || childResultsLoading;

    return (
      <div className="space-y-5 w-full">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Транскрипти фарзанд</h1>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷаҳои ниҳоии фарзандони шумо аз рӯи фанҳо</p>
          </div>
          {parentChildren.length > 1 && (
            <div className="flex items-center gap-1.5 p-1 rounded-xl flex-wrap" style={{ background: "hsl(var(--muted))" }}>
              {parentChildren.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedChild(c.id)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors"
                  style={activeChildId === c.id
                    ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 2px hsl(var(--foreground) / 0.06)" }
                    : { color: "hsl(var(--muted-foreground))" }}
                >
                  <span className="h-5 w-5 rounded-md flex items-center justify-center text-[9px] font-bold flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.15)", color: "hsl(258 76% 50%)" }}>
                    {childInitials(c)}
                  </span>
                  {childName(c)}
                </button>
              ))}
            </div>
          )}
        </div>

        {parentChildren.length === 0 && !parentChildrenLoading ? (
          <div className="rounded-2xl py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <ScrollText className="h-9 w-9" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фарзанд пайваст нашудааст</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { label: "Фанҳои гузашта", value: passed, icon: GraduationCap, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
                { label: "Балли миёна", value: avg, icon: ScrollText, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
                { label: "Ҳамагӣ натиҷа", value: childResults.length, icon: FileCheck, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
                    <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
                  </div>
                  <div>
                    <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{isLoading ? "—" : s.value}</p>
                    <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <ScrollText className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Натиҷаҳои ниҳоӣ — {activeChild ? childName(activeChild) : ""}</h2>
              </div>
              {isLoading ? (
                <div className="p-5 space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 rounded-xl" />)}</div>
              ) : childResults.length === 0 ? (
                <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Натиҷа ҳанӯз ворид нашудааст</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[12.5px]">
                    <thead>
                      <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                        {["Фан", "R1", "R2", "Имтиҳон", "Ниҳоӣ", "Баҳо", "Ҳолат"].map((h) => (
                          <th key={h} className="text-left px-5 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(childResults as any[]).map((r) => (
                        <tr key={r.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                          <td className="px-5 py-3 font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.subject?.name_tg ?? "—"}</td>
                          <td className="px-5 py-3" style={{ color: "hsl(var(--foreground))" }}>{r.r1_score ?? "—"}</td>
                          <td className="px-5 py-3" style={{ color: "hsl(var(--foreground))" }}>{r.r2_score ?? "—"}</td>
                          <td className="px-5 py-3" style={{ color: "hsl(var(--foreground))" }}>{r.exam_score ?? "—"}</td>
                          <td className="px-5 py-3 font-bold" style={{ color: "hsl(258 76% 50%)" }}>{r.final_score?.toFixed(1) ?? "—"}</td>
                          <td className="px-5 py-3">
                            {r.letter_grade ? (
                              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>{r.letter_grade}</span>
                            ) : "—"}
                          </td>
                          <td className="px-5 py-3">
                            {r.is_passed == null ? (
                              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>Интизор</span>
                            ) : r.is_passed ? (
                              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>Гузашт</span>
                            ) : (
                              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>Нагузашт</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (isStudent) {
    const passed = myResults.filter((r: any) => r.is_passed).length;
    const totalCredits = myStudent?.total_credits_earned ?? 0;
    const avg = myResults.length > 0 ? (myResults.reduce((s: number, r: any) => s + (r.final_score ?? 0), 0) / myResults.filter((r: any) => r.final_score).length).toFixed(2) : "—";

    return (
      <div className="space-y-5 w-full">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('transcript.myTitle')}</h1>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              ID: {myStudent?.student_id_number || "—"} · {myStudent?.faculty?.name_tg} · {t('transcript.groupLabel')}: {myStudent?.group?.name ?? "—"}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl gap-1.5 font-bold text-[13px] h-10" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />{t('transcript.print')}
            </Button>
            <Button className="rounded-xl gap-1.5 font-bold text-[13px] h-10" disabled={pdfBusy || myResults.length === 0} onClick={handleMyResultsPdf}>
              {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { label: t('transcript.passedSubjects'), value: passed, icon: GraduationCap, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
            { label: t('transcript.creditsEarned'), value: totalCredits, icon: FileCheck, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
            { label: t('transcript.gpa'), value: avg, icon: ScrollText, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
                <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <ScrollText className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('transcript.results')}</h2>
          </div>
          {myResults.length === 0 ? (
            <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('transcript.noResults')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    {[t('transcript.subjectCol'), "R1", "R2", t('transcript.examCol'), t('transcript.totalCol'), t('transcript.gradeCol')].map((h) => (
                      <th key={h} className="text-left px-5 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(myResults as any[]).map((r) => (
                    <tr key={r.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                      <td className="px-5 py-3 font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.subject?.name_tg ?? "—"}</td>
                      <td className="px-5 py-3" style={{ color: "hsl(var(--foreground))" }}>{r.r1_score ?? "—"}</td>
                      <td className="px-5 py-3" style={{ color: "hsl(var(--foreground))" }}>{r.r2_score ?? "—"}</td>
                      <td className="px-5 py-3" style={{ color: "hsl(var(--foreground))" }}>{r.exam_score ?? "—"}</td>
                      <td className="px-5 py-3 font-bold" style={{ color: "hsl(258 76% 50%)" }}>{r.final_score?.toFixed(1) ?? "—"}</td>
                      <td className="px-5 py-3">
                        {r.letter_grade ? (
                          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>{r.letter_grade}</span>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {myTranscripts.length > 0 && (
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <FileCheck className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('transcript.officialTranscripts')}</h2>
            </div>
            <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {(myTranscripts as any[]).map((tr) => (
                <div
                  key={tr.id}
                  onClick={() => setSelectedTranscript(tr.id === selectedTranscript?.id ? null : tr)}
                  className="flex items-center gap-3.5 px-5 py-3.5 transition-colors cursor-pointer flex-wrap"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                    <ScrollText className="h-4 w-4" style={{ color: "hsl(217 80% 48%)" }} />
                  </div>
                  <div className="min-w-[140px]">
                    <p className="text-[13px] font-semibold font-mono" style={{ color: "hsl(var(--foreground))" }}>{tr.document_number}</p>
                    <p className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(tr.issued_at || tr.created_at).toLocaleDateString("ru-RU")}</p>
                  </div>
                  <Badge variant={STATUS_VARIANTS[tr.status] ?? "secondary"} className="text-[10px] font-bold rounded-lg">{STATUS_LABELS[tr.status] ?? tr.status}</Badge>
                  <div className="flex items-center gap-2 ml-auto">
                    <Button
                      size="sm" variant="outline" className="rounded-xl h-8 text-[12px] font-semibold gap-1"
                      disabled={pdfBusyId === tr.id}
                      onClick={(e) => { e.stopPropagation(); handleOfficialTranscriptPdf(tr); }}
                    >
                      {pdfBusyId === tr.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      {t('transcript.get')}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {selectedTranscript && (
          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div>
                <h2 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{t('transcript.details')}</h2>
                <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{selectedTranscript.document_number} · {new Date(selectedTranscript.issued_at || selectedTranscript.created_at).toLocaleDateString("ru-RU")}</p>
              </div>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full flex-shrink-0" onClick={() => setSelectedTranscript(null)}>
                <Plus className="h-4 w-4 rotate-45" />
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    {[t('transcript.subjectCol'), t('transcript.creditCol'), t('transcript.totalCol'), t('transcript.gradeCol')].map((h) => (
                      <th key={h} className="text-left px-5 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transcriptItems.length === 0 ? (
                    <tr><td colSpan={4} className="text-center py-10 text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('transcript.noInfo')}</td></tr>
                  ) : (transcriptItems as any[]).map((item) => (
                    <tr key={item.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                      <td className="px-5 py-3 font-semibold" style={{ color: "hsl(var(--foreground))" }}>{item.subject?.name_tg}</td>
                      <td className="px-5 py-3" style={{ color: "hsl(var(--foreground))" }}>{item.credits ?? "—"}</td>
                      <td className="px-5 py-3 font-bold" style={{ color: "hsl(258 76% 50%)" }}>{item.final_score?.toFixed(1) ?? "—"}</td>
                      <td className="px-5 py-3">
                        {item.letter_grade ? (
                          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>{item.letter_grade}</span>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Admin / registrar view
  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('transcript.title')}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{transcripts.length} транскрипт</p>
        </div>
        <Button className="rounded-xl gap-1.5 font-bold text-[13px] h-10" onClick={() => setCreateDialog(true)}>
          <Plus className="h-4 w-4" />{t('transcript.createBtn')}
        </Button>
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="px-4 py-3.5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input placeholder={t('transcript.searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9 rounded-xl text-[13px]" />
            </div>
          </div>
          <div className="divide-y max-h-[560px] overflow-y-auto" style={{ borderColor: "hsl(var(--border))" }}>
            {filteredTranscripts.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-3">
                <ScrollText className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('transcript.selectTranscript')}</p>
              </div>
            ) : filteredTranscripts.map((tr) => (
              <div
                key={tr.id}
                onClick={() => setSelectedTranscript(tr.id === selectedTranscript?.id ? null : tr)}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors"
                style={tr.id === selectedTranscript?.id ? { background: "hsl(var(--accent)/0.5)" } : undefined}
                onMouseEnter={(e) => { if (tr.id !== selectedTranscript?.id) e.currentTarget.style.background = "hsl(var(--accent)/0.3)"; }}
                onMouseLeave={(e) => { if (tr.id !== selectedTranscript?.id) e.currentTarget.style.background = "transparent"; }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{tr.student?.profile?.last_name} {tr.student?.profile?.first_name}</p>
                    <Badge variant={STATUS_VARIANTS[tr.status] ?? "secondary"} className="text-[9.5px] font-bold rounded-lg flex-shrink-0">{STATUS_LABELS[tr.status] ?? tr.status}</Badge>
                  </div>
                  <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{tr.student?.student_id_number} · {tr.document_number}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          {!selectedTranscript ? (
            <div className="py-24 flex flex-col items-center gap-3">
              <ScrollText className="h-9 w-9" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('transcript.selectTranscript')}</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div>
                  <h2 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{selectedTranscript.student?.profile?.last_name} {selectedTranscript.student?.profile?.first_name}</h2>
                  <p className="text-[11.5px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{selectedTranscript.document_number} · {selectedTranscript.student?.student_id_number}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge variant={STATUS_VARIANTS[selectedTranscript.status] ?? "secondary"} className="text-[10px] font-bold rounded-lg">{STATUS_LABELS[selectedTranscript.status] ?? selectedTranscript.status}</Badge>
                  <Button size="sm" variant="outline" className="rounded-xl h-8 text-[12px] font-semibold gap-1" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5" />{t('transcript.print')}
                  </Button>
                  <Button size="sm" className="rounded-xl h-8 text-[12px] font-semibold gap-1" disabled={pdfBusy} onClick={handleAdminDownloadPdf}>
                    {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} PDF
                  </Button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[12.5px]">
                  <thead>
                    <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                      {[t('transcript.subjectCol'), t('transcript.creditCol'), t('transcript.totalCol'), t('transcript.gradeCol')].map((h) => (
                        <th key={h} className="text-left px-5 py-3 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {transcriptItems.length === 0 ? (
                      <tr><td colSpan={4} className="text-center py-10 text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('transcript.noInfo')}</td></tr>
                    ) : (transcriptItems as any[]).map((item) => (
                      <tr key={item.id} style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                        <td className="px-5 py-3 font-semibold" style={{ color: "hsl(var(--foreground))" }}>{item.subject?.name_tg}</td>
                        <td className="px-5 py-3" style={{ color: "hsl(var(--foreground))" }}>{item.credits ?? "—"}</td>
                        <td className="px-5 py-3 font-bold" style={{ color: "hsl(258 76% 50%)" }}>{item.final_score?.toFixed(1) ?? "—"}</td>
                        <td className="px-5 py-3">
                          {item.letter_grade ? (
                            <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>{item.letter_grade}</span>
                          ) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader><DialogTitle className="text-[16px] font-bold">{t('transcript.createTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input placeholder={t('transcript.searchStudent')} value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9 rounded-xl text-[13px]" />
            </div>
            <div className="max-h-48 overflow-y-auto rounded-xl" style={{ border: "1px solid hsl(var(--border))" }}>
              {filteredStudents.length === 0 ? (
                <div className="py-8 text-center text-[12.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>—</div>
              ) : filteredStudents.map(s => (
                <button key={s.id} onClick={() => setSelectedStudentId(s.id)}
                  className="w-full text-left px-3 py-2.5 text-[13px] transition-colors border-b last:border-b-0"
                  style={{ borderColor: "hsl(var(--border))", background: s.id === selectedStudentId ? "hsl(var(--accent)/0.5)" : "transparent", color: "hsl(var(--foreground))" }}>
                  {s.profile?.last_name} {s.profile?.first_name} <span className="font-mono text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>({s.student_id_number})</span>
                </button>
              ))}
            </div>
            {selectedStudentId && studentResults.length > 0 && (
              <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{t('transcript.resultsFound', { count: studentResults.length })}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => { setCreateDialog(false); setSelectedStudentId(""); }}>{t('common.cancel')}</Button>
            <Button className="rounded-xl gap-1.5" onClick={() => { if (!selectedStudentId) return; createTranscript.mutate(); }} disabled={createTranscript.isPending || !selectedStudentId}>
              {createTranscript.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('common.create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
