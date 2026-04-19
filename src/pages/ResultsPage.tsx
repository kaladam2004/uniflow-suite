import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { letterGradeColor, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";

interface Group { id: string; name: string; }
interface Subject { id: string; code: string; name_tg: string; name_ru: string; }
interface Semester { id: string; type: string; is_current: boolean; }
interface Student { id: string; student_id_number: string; first_name?: string; last_name?: string; }
interface FinalResult {
  student_id: string; subject_id: string;
  r1_score: number | null; r2_score: number | null;
  exam_score: number | null; final_score: number | null;
  letter_grade: string | null; is_passed: boolean | null;
}

export default function ResultsPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { hasAnyRole } = useAuth();
  const isStaff = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "curator", "teacher", "registrar"]);

  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<FinalResult[]>([]);
  const [loading, setLoading] = useState(false);

  const [groupId, setGroupId] = useState("");
  const [semesterId, setSemesterId] = useState("");

  useEffect(() => {
    void (async () => {
      const [g, s, sem] = await Promise.all([
        supabase.from("groups").select("id, name").is("deleted_at", null).order("name"),
        supabase.from("subjects").select("id, code, name_tg, name_ru").is("deleted_at", null).order("code"),
        supabase.from("semesters").select("id, type, is_current").order("start_date", { ascending: false }),
      ]);
      setGroups((g.data ?? []) as Group[]);
      setSubjects((s.data ?? []) as Subject[]);
      const sems = (sem.data ?? []) as Semester[];
      setSemesters(sems);
      setSemesterId(sems.find((x) => x.is_current)?.id ?? sems[0]?.id ?? "");
    })();
  }, []);

  const load = async () => {
    if (!groupId || !semesterId) return;
    setLoading(true);
    const { data: studs } = await supabase
      .from("students")
      .select("id, user_id, student_id_number")
      .eq("group_id", groupId).is("deleted_at", null);
    const userIds = (studs ?? []).map((s: any) => s.user_id);
    const { data: profs } = userIds.length
      ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds)
      : { data: [] as any };
    const merged = (studs ?? []).map((s: any) => {
      const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
      return { id: s.id, student_id_number: s.student_id_number, first_name: p?.first_name, last_name: p?.last_name };
    }) as Student[];
    merged.sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged);

    const studentIds = merged.map((s) => s.id);
    if (studentIds.length === 0) { setResults([]); setLoading(false); return; }
    const { data: fr, error } = await supabase
      .from("final_results")
      .select("*")
      .in("student_id", studentIds)
      .eq("semester_id", semesterId);
    if (error) toast.error(error.message);
    setResults((fr ?? []) as FinalResult[]);
    setLoading(false);
  };

  useEffect(() => { void load(); }, [groupId, semesterId]);

  // Subjects that have any result for this group/semester
  const usedSubjectIds = Array.from(new Set(results.map((r) => r.subject_id)));
  const usedSubjects = subjects.filter((s) => usedSubjectIds.includes(s.id));

  const cellFor = (studentId: string, subjectId: string) =>
    results.find((r) => r.student_id === studentId && r.subject_id === subjectId);

  return (
    <div className="space-y-4 max-w-[1500px]">
      <PageHeader title={t("results.title")} description={t("results.formula")} />

      <Card>
        <CardContent className="pt-6">
          <div className="grid md:grid-cols-2 gap-3 max-w-2xl">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("schedule.group")}</Label>
              <Select value={groupId} onValueChange={setGroupId}>
                <SelectTrigger><SelectValue placeholder={t("common.select")} /></SelectTrigger>
                <SelectContent>
                  {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Семестр</Label>
              <Select value={semesterId} onValueChange={setSemesterId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {semesters.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {labels.semesterType(s.type as any)}{s.is_current ? " (★)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {!groupId || !semesterId ? (
        <Card><CardContent className="py-10"><EmptyState message={t("common.select") + " " + t("schedule.group")} /></CardContent></Card>
      ) : loading ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">{t("common.loading")}</CardContent></Card>
      ) : students.length === 0 ? (
        <Card><CardContent className="py-10"><EmptyState /></CardContent></Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">№</TableHead>
                    <TableHead className="min-w-[200px] sticky left-0 bg-card">{t("students.fullName")}</TableHead>
                    {usedSubjects.length === 0 && (
                      <TableHead className="text-center">{t("common.noData")}</TableHead>
                    )}
                    {usedSubjects.map((sb) => (
                      <TableHead key={sb.id} className="text-center min-w-[140px]">
                        <div className="font-medium">{sb.code}</div>
                        <div className="text-[10px] font-normal text-muted-foreground truncate">
                          {i18n.language === "ru" ? sb.name_ru : sb.name_tg}
                        </div>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((s, i) => (
                    <TableRow key={s.id}>
                      <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                      <TableCell className="font-medium text-sm sticky left-0 bg-card">
                        {s.last_name} {s.first_name}
                        <div className="text-[10px] text-muted-foreground font-mono">{s.student_id_number}</div>
                      </TableCell>
                      {usedSubjects.map((sb) => {
                        const c = cellFor(s.id, sb.id);
                        if (!c) return <TableCell key={sb.id} className="text-center text-muted-foreground">—</TableCell>;
                        return (
                          <TableCell key={sb.id} className="text-center">
                            <div className={`inline-flex flex-col items-center px-2 py-1 rounded ${letterGradeColor(c.letter_grade)}`}>
                              <div className="font-bold text-base leading-tight">
                                {c.final_score !== null ? Number(c.final_score).toFixed(1) : "—"}
                              </div>
                              <div className="text-[10px] font-bold leading-tight">{c.letter_grade ?? ""}</div>
                            </div>
                            {isStaff && (
                              <div className="text-[9px] text-muted-foreground mt-1 font-mono">
                                {c.r1_score ?? "−"}/{c.r2_score ?? "−"}/{c.exam_score ?? "−"}
                              </div>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {usedSubjects.length > 0 && (
              <div className="mt-3 flex gap-2 flex-wrap text-xs">
                <Badge variant="outline" className={letterGradeColor("A")}>A: 90–100</Badge>
                <Badge variant="outline" className={letterGradeColor("B")}>B: 76–89</Badge>
                <Badge variant="outline" className={letterGradeColor("C")}>C: 70–75</Badge>
                <Badge variant="outline" className={letterGradeColor("D")}>D: 50–69</Badge>
                <Badge variant="outline" className={letterGradeColor("F")}>F: 0–49</Badge>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
