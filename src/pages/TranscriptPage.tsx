import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollText, Plus, Download, Search, Printer } from "lucide-react";
import { toast } from "sonner";

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary", issued: "default", revoked: "destructive",
};
const STATUS_LABELS: Record<string, string> = {
  draft: "Пешнавис", issued: "Дода шуд", revoked: "Бекор шуд",
};
const GRADE_COLORS: Record<string, string> = {
  A: "bg-green-100 text-green-800", B: "bg-blue-100 text-blue-800",
  C: "bg-yellow-100 text-yellow-800", D: "bg-orange-100 text-orange-800", F: "bg-red-100 text-red-800",
};

export default function TranscriptPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isStudent = hasAnyRole(["student"]);
  const canIssue = hasAnyRole(["super_admin", "registrar", "dean", "vice_dean", "rector"]);
  const [search, setSearch] = useState("");
  const [createDialog, setCreateDialog] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedTranscript, setSelectedTranscript] = useState<any>(null);

  // Student: own transcript items via final_results
  const { data: myStudent } = useQuery({
    queryKey: ["transcript-my-student", user?.id],
    queryFn: async () => {
      const { data } = await (supabase.from("students") as any).select("id, student_id_number, course, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name), faculty:faculties(name_tg)").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user && isStudent,
  });

  const { data: myResults = [] } = useQuery({
    queryKey: ["transcript-my-results", myStudent?.id],
    queryFn: async () => {
      const { data } = await supabase.from("final_results").select("*, subject:subjects(name_tg, credits)").eq("student_id", myStudent!.id).order("created_at");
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

  // Admin/registrar: search students and manage transcripts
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
      const { data } = await supabase.from("transcripts").select("*, student:students(student_id_number, profile:profiles!students_profile_fkey(first_name, last_name)), issuer:profiles!transcripts_issued_by_fkey(first_name, last_name)").order("created_at", { ascending: false }).limit(100);
      return data ?? [];
    },
    enabled: canIssue,
  });

  const { data: transcriptItems = [] } = useQuery({
    queryKey: ["transcript-items", selectedTranscript?.id],
    queryFn: async () => {
      const { data } = await supabase.from("transcript_items").select("*, subject:subjects(name_tg, credits)").eq("transcript_id", selectedTranscript!.id).order("created_at");
      return data ?? [];
    },
    enabled: !!selectedTranscript?.id,
  });

  const { data: studentResults = [] } = useQuery({
    queryKey: ["transcript-student-results", selectedStudentId],
    queryFn: async () => {
      const { data } = await supabase.from("final_results").select("*, subject:subjects(id, name_tg, credits)").eq("student_id", selectedStudentId);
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
          credits: r.subject?.credits ?? 0,
          r1_score: r.r1_score,
          r2_score: r.r2_score,
          exam_score: r.exam_score,
          final_score: r.final_score,
          letter_grade: r.letter_grade,
          numeric_grade: r.numeric_grade,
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
      toast.success("Транскрипт сохта шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filteredStudents = students.filter(s => {
    const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""} ${s.student_id_number ?? ""}`.toLowerCase();
    return !search || name.includes(search.toLowerCase());
  });

  if (isStudent) {
    const passed = myResults.filter((r: any) => r.is_passed).length;
    const totalCredits = myResults.filter((r: any) => r.is_passed).reduce((sum: number, r: any) => sum + (r.subject?.credits ?? 0), 0);
    const avg = myResults.length > 0 ? (myResults.reduce((s: number, r: any) => s + (r.numeric_grade ?? 0), 0) / myResults.filter((r: any) => r.numeric_grade).length).toFixed(2) : "—";

    return (
      <div className="p-6 space-y-6 max-w-4xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ScrollText className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Транскрипт</h1>
          </div>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" /> Чоп кардан
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="p-4 rounded-lg bg-muted/40 text-center"><p className="text-xs text-muted-foreground">Гузашт</p><p className="text-3xl font-bold">{passed}</p></div>
          <div className="p-4 rounded-lg bg-muted/40 text-center"><p className="text-xs text-muted-foreground">Кредитҳо</p><p className="text-3xl font-bold">{totalCredits}</p></div>
          <div className="p-4 rounded-lg bg-muted/40 text-center"><p className="text-xs text-muted-foreground">Миёна</p><p className="text-3xl font-bold">{avg}</p></div>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Натиҷаҳои таҳсил</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Фан</TableHead>
                  <TableHead className="text-center">Кредит</TableHead>
                  <TableHead className="text-center">R1</TableHead>
                  <TableHead className="text-center">R2</TableHead>
                  <TableHead className="text-center">Имт</TableHead>
                  <TableHead className="text-center">Итог</TableHead>
                  <TableHead className="text-center">Баҳо</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {myResults.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Натиҷа нест</TableCell></TableRow>
                ) : (myResults as any[]).map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-sm">{r.subject?.name_tg}</TableCell>
                    <TableCell className="text-center text-sm">{r.subject?.credits ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm">{r.r1_score ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm">{r.r2_score ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm">{r.exam_score ?? "—"}</TableCell>
                    <TableCell className="text-center text-sm font-bold">{r.final_score?.toFixed(1) ?? "—"}</TableCell>
                    <TableCell className="text-center">
                      {r.letter_grade ? <span className={`px-2 py-0.5 rounded text-xs font-bold ${GRADE_COLORS[r.letter_grade] ?? ""}`}>{r.letter_grade} ({r.numeric_grade})</span> : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {myTranscripts.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Расмии транскриптҳо</CardTitle></CardHeader>
            <CardContent>
              {(myTranscripts as any[]).map(t => (
                <div key={t.id} className="flex items-center justify-between p-2 rounded hover:bg-muted/50">
                  <div>
                    <p className="font-mono text-sm">{t.transcript_number}</p>
                    <p className="text-xs text-muted-foreground">{new Date(t.issued_at || t.created_at).toLocaleDateString("tg-TJ")}</p>
                  </div>
                  <Badge variant={STATUS_VARIANTS[t.status] ?? "secondary"} className="text-xs">{STATUS_LABELS[t.status]}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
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
          <h1 className="text-2xl font-bold">Транскриптҳо</h1>
        </div>
        <Button onClick={() => setCreateDialog(true)}><Plus className="h-4 w-4 mr-1" />Транскрипт сохтан</Button>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Ҷустуҷӯи транскрипт…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <div className="space-y-1">
            {(transcripts as any[]).filter(t => {
              const q = search.toLowerCase();
              const name = `${t.student?.profile?.last_name ?? ""} ${t.student?.profile?.first_name ?? ""} ${t.student?.student_id_number ?? ""}`.toLowerCase();
              return !search || name.includes(q) || (t.transcript_number ?? "").toLowerCase().includes(q);
            }).map(t => (
              <button key={t.id} onClick={() => setSelectedTranscript(t.id === selectedTranscript?.id ? null : t)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${t.id === selectedTranscript?.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                <div className="flex items-center justify-between">
                  <p className="font-medium text-sm">{t.student?.profile?.last_name} {t.student?.profile?.first_name}</p>
                  <Badge variant={STATUS_VARIANTS[t.status] ?? "secondary"} className="text-xs">{STATUS_LABELS[t.status]}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">{t.student?.student_id_number} • {t.transcript_number}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3">
          {!selectedTranscript ? (
            <div className="text-center py-16 text-muted-foreground">
              <ScrollText className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>Транскриптро интихоб кунед</p>
            </div>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{selectedTranscript.student?.profile?.last_name} {selectedTranscript.student?.profile?.first_name}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">{selectedTranscript.transcript_number} • {selectedTranscript.student?.student_id_number}</p>
                  </div>
                  <Badge variant={STATUS_VARIANTS[selectedTranscript.status] ?? "secondary"}>{STATUS_LABELS[selectedTranscript.status]}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Фан</TableHead>
                      <TableHead className="text-center">Кредит</TableHead>
                      <TableHead className="text-center">Итог</TableHead>
                      <TableHead className="text-center">Баҳо</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transcriptItems.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-6 text-muted-foreground">Маълумот нест</TableCell></TableRow>
                    ) : (transcriptItems as any[]).map(item => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-sm">{item.subject?.name_tg}</TableCell>
                        <TableCell className="text-center text-sm">{item.credits ?? "—"}</TableCell>
                        <TableCell className="text-center text-sm font-bold">{item.final_score?.toFixed(1) ?? "—"}</TableCell>
                        <TableCell className="text-center">
                          {item.letter_grade ? <span className={`px-2 py-0.5 rounded text-xs font-bold ${GRADE_COLORS[item.letter_grade] ?? ""}`}>{item.letter_grade} ({item.numeric_grade})</span> : "—"}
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
          <DialogHeader><DialogTitle>Транскрипт сохтан</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Ҷустуҷӯи донишҷӯ…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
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
              <p className="text-sm text-muted-foreground">{studentResults.length} натиҷа ёфт шуд</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCreateDialog(false); setSelectedStudentId(""); }}>Бекор</Button>
            <Button onClick={() => { if (!selectedStudentId) return; createTranscript.mutate(); }} disabled={createTranscript.isPending || !selectedStudentId}>Сохтан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
