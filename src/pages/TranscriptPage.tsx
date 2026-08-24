import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollText, Plus, Download, Search, Printer, GraduationCap, FileCheck } from "lucide-react";
import { toast } from "sonner";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { useTranslation } from "react-i18next";
import { useParentChildren, childName, childInitials } from "./parent/parentData";

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary", issued: "default", revoked: "destructive",
};
const GRADE_COLORS: Record<string, string> = {
  A: "bg-green-100 text-green-800", B: "bg-blue-100 text-blue-800",
  C: "bg-yellow-100 text-yellow-800", D: "bg-orange-100 text-orange-800", F: "bg-red-100 text-red-800",
};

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
  };

  const { data: myStudent } = useQuery({
    queryKey: ["transcript-my-student", profile?.user_id],
    queryFn: async () => {
      if (!profile?.id) return null;
      const { data } = await (supabase.from("students") as any)
        .select("id, student_id_number, course, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name), faculty:faculties(name_tg)")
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
        if (itErr) throw itErr;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-transcripts"] });
      setCreateDialog(false);
      setSelectedStudentId("");
      toast.success(t('transcript.created'));
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filteredStudents = students.filter(s => {
    const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""} ${s.student_id_number ?? ""}`.toLowerCase();
    return !search || name.includes(search.toLowerCase());
  });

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
      <div className="space-y-8 animate-in fade-in duration-700 max-w-7xl mx-auto pb-10">
        {/* Premium Header */}
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary/20 to-blue-500/20 rounded-[32px] blur-xl opacity-50 group-hover:opacity-70 transition duration-1000"></div>
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-background/60 backdrop-blur-xl p-8 rounded-[32px] border border-primary/10">
            <div className="flex items-center gap-6">
              <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
                <ScrollText className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h1 className="text-3xl font-black tracking-tight text-foreground">
                  {t('transcript.myTitle')}
                </h1>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <Badge variant="outline" className="bg-primary/5 border-primary/10 text-primary font-bold">
                     ID: {myStudent?.student_id_number || "—"}
                  </Badge>
                  <Badge variant="outline" className="bg-muted/50 border-primary/5 text-muted-foreground font-bold">
                     {myStudent?.faculty?.name_tg}
                  </Badge>
                  <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-2">
                     {t('transcript.groupLabel')}: {myStudent?.group?.name}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" size="lg" className="h-14 px-6 rounded-2xl border-primary/10 bg-background/50 font-black text-xs uppercase tracking-widest hover:bg-background transition-all" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-2 text-primary" /> {t('transcript.print')}
              </Button>
              <Button variant="outline" size="lg" className="h-14 px-6 rounded-2xl border-primary/10 bg-background/50 font-black text-xs uppercase tracking-widest hover:bg-background transition-all">
                <Download className="h-4 w-4 mr-2 text-primary" /> PDF
              </Button>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
           <PremiumCard className="p-6 text-center border-emerald-500/10 bg-emerald-500/5 group">
              <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2">{t('transcript.passedSubjects')}</p>
              <p className="text-4xl font-black text-emerald-700 group-hover:scale-110 transition-transform duration-500">{passed}</p>
           </PremiumCard>
           <PremiumCard className="p-6 text-center border-primary/10 bg-primary/5 group">
              <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-2">{t('transcript.creditsEarned')}</p>
              <p className="text-4xl font-black text-primary group-hover:scale-110 transition-transform duration-500">{totalCredits}</p>
           </PremiumCard>
           <PremiumCard className="p-6 text-center border-violet-500/10 bg-violet-500/5 group">
              <p className="text-[10px] font-black text-violet-600 uppercase tracking-widest mb-2">{t('transcript.gpa')}</p>
              <p className="text-4xl font-black text-violet-700 group-hover:scale-110 transition-transform duration-500">{avg}</p>
           </PremiumCard>
        </div>

        <PremiumCard className="p-0 overflow-hidden border-primary/5 rounded-[32px] shadow-2xl shadow-primary/5">
          <div className="px-8 py-6 border-b border-primary/10 bg-muted/30">
             <h3 className="text-lg font-black text-foreground">{t('transcript.results')}</h3>
             <p className="text-xs font-medium text-muted-foreground mt-1">{t('transcript.resultsDesc')}</p>
          </div>
          <div className="p-0 overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/20">
                <TableRow className="hover:bg-transparent border-primary/5">
                  <TableHead className="pl-8 font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.subjectCol')}</TableHead>
                  <TableHead className="text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.creditCol')}</TableHead>
                  <TableHead className="text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">R1</TableHead>
                  <TableHead className="text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">R2</TableHead>
                  <TableHead className="text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.examCol')}</TableHead>
                  <TableHead className="text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.totalCol')}</TableHead>
                  <TableHead className="pr-8 text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.gradeCol')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {myResults.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-20 text-muted-foreground italic font-medium">{t('transcript.noResults')}</TableCell></TableRow>
                ) : (myResults as any[]).map(r => (
                  <TableRow key={r.id} className="hover:bg-primary/5 border-primary/5 transition-colors group">
                    <TableCell className="pl-8 font-black text-sm text-foreground group-hover:text-primary transition-colors">{r.subject?.name_tg}</TableCell>
                    <TableCell className="text-center text-xs font-bold text-muted-foreground">—</TableCell>
                    <TableCell className="text-center text-xs font-black text-foreground">{r.r1_score ?? "—"}</TableCell>
                    <TableCell className="text-center text-xs font-black text-foreground">{r.r2_score ?? "—"}</TableCell>
                    <TableCell className="text-center text-xs font-black text-foreground">{r.exam_score ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm font-black text-primary">{r.final_score?.toFixed(1) ?? "—"}</TableCell>
                    <TableCell className="pr-8 text-center">
                      {r.letter_grade ? (
                        <Badge className={`rounded-lg px-3 py-1 text-[10px] font-black border uppercase tracking-widest ${GRADE_COLORS[r.letter_grade] || "bg-muted text-muted-foreground border-border"}`}>
                           {r.letter_grade} ({r.final_score})
                        </Badge>
                      ) : <span className="text-xs font-bold text-muted-foreground/30">—</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </PremiumCard>

        {myTranscripts.length > 0 && (
          <div className="space-y-4">
             <h3 className="text-lg font-black text-foreground px-2">{t('transcript.officialTranscripts')}</h3>
             <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                 {(myTranscripts as any[]).map(tr => (
                   <PremiumCard key={tr.id}
                     className={`p-6 hover:border-primary/20 transition-all cursor-pointer ${tr.id === selectedTranscript?.id ? "border-primary bg-primary/5" : "border-primary/5"}`}
                     onClick={() => setSelectedTranscript(tr.id === selectedTranscript?.id ? null : tr)}
                   >
                    <div className="flex items-start justify-between mb-4">
                      <div className="h-10 w-10 rounded-xl bg-primary/5 flex items-center justify-center border border-primary/10">
                         <ScrollText className="h-5 w-5 text-primary" />
                      </div>
                      <Badge variant={STATUS_VARIANTS[tr.status] ?? "secondary"} className="rounded-lg px-2 py-0.5 text-[9px] font-black border uppercase tracking-widest">
                         {STATUS_LABELS[tr.status]}
                      </Badge>
                    </div>
                    <p className="text-xs font-black text-foreground font-mono truncate">{tr.document_number}</p>
                    <div className="flex items-center justify-between mt-4">
                       <span className="text-[10px] font-bold text-muted-foreground">
                          {new Date(tr.issued_at || tr.created_at).toLocaleDateString("ru-RU")}
                       </span>
                       <Button variant="ghost" size="sm" className="h-7 px-2 text-primary hover:bg-primary/5 font-black text-[9px] uppercase tracking-widest">
                          {t('transcript.get')}
                       </Button>
                    </div>
                  </PremiumCard>
                ))}
             </div>
          </div>
        )}

        {selectedTranscript && (
          <div className="animate-in slide-in-from-bottom-5 duration-500">
             <PremiumCard className="p-0 overflow-hidden border-primary/10 rounded-[32px] shadow-2xl shadow-primary/5">
                <div className="px-8 py-6 border-b border-primary/10 bg-primary/5 flex items-center justify-between">
                   <div>
                      <h3 className="text-lg font-black text-foreground">{t('transcript.details')}</h3>
                      <p className="text-xs font-medium text-muted-foreground mt-1">{selectedTranscript.document_number} • {new Date(selectedTranscript.issued_at || selectedTranscript.created_at).toLocaleDateString("ru-RU")}</p>
                   </div>
                   <Button variant="ghost" size="sm" onClick={() => setSelectedTranscript(null)} className="h-8 w-8 p-0 rounded-full hover:bg-primary/10">
                      <Plus className="h-4 w-4 rotate-45" />
                   </Button>
                </div>
                <div className="p-0">
                   <Table>
                      <TableHeader className="bg-muted/20">
                         <TableRow className="hover:bg-transparent border-primary/5">
                            <TableHead className="pl-8 font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.subjectCol')}</TableHead>
                            <TableHead className="text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.creditCol')}</TableHead>
                            <TableHead className="text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.totalCol')}</TableHead>
                            <TableHead className="pr-8 text-center font-black text-[10px] uppercase tracking-widest text-muted-foreground">{t('transcript.gradeCol')}</TableHead>
                         </TableRow>
                      </TableHeader>
                      <TableBody>
                         {transcriptItems.length === 0 ? (
                            <TableRow><TableCell colSpan={4} className="text-center py-10 text-muted-foreground italic">{t('transcript.noInfo')}</TableCell></TableRow>
                         ) : (transcriptItems as any[]).map(item => (
                            <TableRow key={item.id} className="hover:bg-primary/5 border-primary/5 transition-colors group">
                               <TableCell className="pl-8 font-black text-sm text-foreground group-hover:text-primary transition-colors">{item.subject?.name_tg}</TableCell>
                               <TableCell className="text-center text-xs font-bold text-muted-foreground">{item.credits ?? "—"}</TableCell>
                               <TableCell className="text-center text-sm font-black text-primary">{item.final_score?.toFixed(1) ?? "—"}</TableCell>
                               <TableCell className="pr-8 text-center">
                                  {item.letter_grade ? (
                                     <Badge className={`rounded-lg px-3 py-1 text-[10px] font-black border uppercase tracking-widest ${GRADE_COLORS[item.letter_grade] || "bg-muted text-muted-foreground border-border"}`}>
                                        {item.letter_grade} ({item.final_score})
                                     </Badge>
                                  ) : <span className="text-xs font-bold text-muted-foreground/30">—</span>}
                               </TableCell>
                            </TableRow>
                         ))}
                      </TableBody>
                   </Table>
                </div>
             </PremiumCard>
          </div>
        )}
      </div>
    );
  }

  // Admin view
  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ScrollText className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('transcript.title')}</h1>
        </div>
        <Button onClick={() => setCreateDialog(true)}><Plus className="h-4 w-4 mr-1" />{t('transcript.createBtn')}</Button>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder={t('transcript.searchPlaceholder')} value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <div className="space-y-1">
            {(transcripts as any[]).filter(tr => {
              const q = search.toLowerCase();
              const name = `${tr.student?.profile?.last_name ?? ""} ${tr.student?.profile?.first_name ?? ""} ${tr.student?.student_id_number ?? ""}`.toLowerCase();
              return !search || name.includes(q) || (tr.document_number ?? "").toLowerCase().includes(q);
            }).map(tr => (
              <button key={tr.id} onClick={() => setSelectedTranscript(tr.id === selectedTranscript?.id ? null : tr)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${tr.id === selectedTranscript?.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                <div className="flex items-center justify-between">
                  <p className="font-medium text-sm">{tr.student?.profile?.last_name} {tr.student?.profile?.first_name}</p>
                  <Badge variant={STATUS_VARIANTS[tr.status] ?? "secondary"} className="text-xs">{STATUS_LABELS[tr.status]}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{tr.student?.student_id_number} • {tr.document_number}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3">
          {!selectedTranscript ? (
            <div className="text-center py-16 text-muted-foreground">
              <ScrollText className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>{t('transcript.selectTranscript')}</p>
            </div>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{selectedTranscript.student?.profile?.last_name} {selectedTranscript.student?.profile?.first_name}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">{selectedTranscript.document_number} • {selectedTranscript.student?.student_id_number}</p>
                  </div>
                  <Badge variant={STATUS_VARIANTS[selectedTranscript.status] ?? "secondary"}>{STATUS_LABELS[selectedTranscript.status]}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('transcript.subjectCol')}</TableHead>
                      <TableHead className="text-center">{t('transcript.creditCol')}</TableHead>
                      <TableHead className="text-center">{t('transcript.totalCol')}</TableHead>
                      <TableHead className="text-center">{t('transcript.gradeCol')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transcriptItems.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground">{t('transcript.noInfo')}</TableCell></TableRow>
                    ) : (transcriptItems as any[]).map(item => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-sm">{item.subject?.name_tg}</TableCell>
                        <TableCell className="text-center text-sm">{item.credits ?? "—"}</TableCell>
                        <TableCell className="text-center text-sm font-bold">{item.final_score?.toFixed(1) ?? "—"}</TableCell>
                        <TableCell className="text-center">
                          {item.letter_grade ? <span className={`px-2 py-0.5 rounded text-xs font-bold ${GRADE_COLORS[item.letter_grade] ?? ""}`}>{item.letter_grade} ({item.final_score})</span> : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{t('transcript.createTitle')}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder={t('transcript.searchStudent')} value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1">
              {filteredStudents.map(s => (
                <button key={s.id} onClick={() => setSelectedStudentId(s.id)}
                  className={`w-full text-left p-2 rounded border text-sm transition-colors ${s.id === selectedStudentId ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                  {s.profile?.last_name} {s.profile?.first_name} <span className="text-muted-foreground font-mono text-xs">({s.student_id_number})</span>
                </button>
              ))}
            </div>
            {selectedStudentId && studentResults.length > 0 && (
              <p className="text-sm text-muted-foreground">{t('transcript.resultsFound', { count: studentResults.length })}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCreateDialog(false); setSelectedStudentId(""); }}>{t('common.cancel')}</Button>
            <Button onClick={() => { if (!selectedStudentId) return; createTranscript.mutate(); }} disabled={createTranscript.isPending || !selectedStudentId}>{t('common.create')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
