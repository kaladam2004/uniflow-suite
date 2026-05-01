import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

import { letterGradeColor, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";

interface Group    { id: string; name: string; }
interface Subject  { id: string; code: string; name_tg: string; name_ru: string; }
interface Semester { id: string; type: string; is_current: boolean; }
interface Student  { id: string; student_id_number: string; first_name?: string; last_name?: string; }
interface FinalResult {
  student_id: string; subject_id: string;
  r1_score: number | null; r2_score: number | null;
  exam_score: number | null; final_score: number | null;
  letter_grade: string | null; is_passed: boolean | null;
}

function gradeStyle(g: string | null) {
  if (!g) return "text-gray-400";
  if (g === "A" || g === "A+") return "text-blue-700 font-bold";
  if (g === "B") return "text-green-700 font-semibold";
  if (g === "C") return "text-teal-600 font-semibold";
  if (g === "D") return "text-orange-500 font-semibold";
  return "text-red-600 font-semibold";
}

export default function ResultsPage() {
  const labels = useEnumLabels();
  const { hasAnyRole } = useAuth();
  const isStaff = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "curator", "teacher", "registrar"]);

  const [groups,    setGroups]    = useState<Group[]>([]);
  const [subjects,  setSubjects]  = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [students,  setStudents]  = useState<Student[]>([]);
  const [results,   setResults]   = useState<FinalResult[]>([]);
  const [loading,   setLoading]   = useState(false);

  const [groupId,    setGroupId]    = useState("");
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
    const { data: studs } = await supabase.from("students").select("id, user_id, student_id_number").eq("group_id", groupId).is("deleted_at", null);
    const userIds = (studs ?? []).map((s: any) => s.user_id);
    const { data: profs } = userIds.length ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds) : { data: [] as any };
    const merged = (studs ?? []).map((s: any) => {
      const p = (profs ?? []).find((p: any) => p.user_id === s.user_id);
      return { id: s.id, student_id_number: s.student_id_number, first_name: p?.first_name, last_name: p?.last_name };
    }) as Student[];
    merged.sort((a, b) => (a.last_name ?? "").localeCompare(b.last_name ?? ""));
    setStudents(merged);
    const studentIds = merged.map((s) => s.id);
    if (studentIds.length === 0) { setResults([]); setLoading(false); return; }
    const { data: fr, error } = await supabase.from("final_results").select("*").in("student_id", studentIds).eq("semester_id", semesterId);
    if (error) toast.error(error.message);
    setResults((fr ?? []) as FinalResult[]);
    setLoading(false);
  };

  useEffect(() => { void load(); }, [groupId, semesterId]);

  const usedSubjectIds = Array.from(new Set(results.map((r) => r.subject_id)));
  const usedSubjects   = subjects.filter((s) => usedSubjectIds.includes(s.id));
  const cellFor = (sid: string, subId: string) =>
    results.find((r) => r.student_id === sid && r.subject_id === subId);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="smart-page-h1">Натиҷаҳо</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="border-green-600 text-green-700 hover:bg-green-50"
            disabled={!students.length || !usedSubjects.length}
            onClick={() => {
              const header = ["#", "Ном ва насаб", "ID", ...usedSubjects.map((sb) => `${sb.code} (R1/R2/Имт/Итог/Баҳо)`)];
              const lines = [header.join(",")];
              students.forEach((s, i) => {
                const cols = usedSubjects.map((sb) => {
                  const c = cellFor(s.id, sb.id);
                  if (!c) return "";
                  return `"${c.r1_score ?? ""}/${c.r2_score ?? ""}/${c.exam_score ?? ""}/${c.final_score?.toFixed(1) ?? ""}/${c.letter_grade ?? ""}"`;
                });
                lines.push([i + 1, `"${s.last_name ?? ""} ${s.first_name ?? ""}"`, s.student_id_number, ...cols].join(","));
              });
              const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a"); a.href = url; a.download = `results-${new Date().toISOString().slice(0,10)}.csv`; a.click();
              URL.revokeObjectURL(url);
              toast.success("CSV содирот шуд");
            }}>
            <Download className="h-4 w-4 mr-2" /> Экспорт (CSV)
          </Button>
          <Button size="sm" className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white" onClick={() => window.print()}>
            <FileText className="h-4 w-4 mr-2" /> Чоп кардан
          </Button>
        </div>
      </div>

      {/* Filters */}
      <PremiumCard className="p-4">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="min-w-[140px]">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Семестр</p>
            <Select value={semesterId} onValueChange={setSemesterId}>
              <SelectTrigger className="h-10 bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>
                {semesters.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[160px]">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Гурӯҳ</p>
            <Select value={groupId} onValueChange={setGroupId}>
              <SelectTrigger className="h-10 bg-background"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
              <SelectContent>
                {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </PremiumCard>

      {/* Table */}
      {!groupId ? (
        <PremiumCard className="py-12 text-center text-sm text-muted-foreground">
          Гурӯҳро интихоб кунед
        </PremiumCard>
      ) : loading ? (
        <PremiumCard className="py-12 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
          <span className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          Боркунӣ...
        </PremiumCard>
      ) : students.length === 0 ? (
        <PremiumCard className="py-12 text-center text-sm text-muted-foreground">
          Донишҷӯ ёфт нашуд
        </PremiumCard>
      ) : (
        <PremiumCard className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="smart-table w-full">
              <thead>
                <tr>
                  <th className="w-12 text-center sticky left-0 z-10 bg-muted/50">№</th>
                  <th className="sticky left-12 z-10 bg-muted/50 min-w-[200px]">Ном ва насаб</th>
                  {usedSubjects.map((sb) => (
                    <th key={sb.id} className="text-center min-w-[120px]">
                      <div className="font-bold">{sb.code}</div>
                      <div className="text-[9px] font-normal text-muted-foreground truncate max-w-[110px] mt-0.5">{sb.name_tg}</div>
                    </th>
                  ))}
                  {usedSubjects.length === 0 && <th className="text-center">Фан</th>}
                </tr>
              </thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                    <td className="text-center font-mono text-xs text-muted-foreground sticky left-0 z-10 bg-background">{i + 1}</td>
                    <td className="sticky left-12 z-10 bg-background">
                      <div className="font-bold text-foreground text-sm">{s.last_name} {s.first_name}</div>
                      <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{s.student_id_number}</div>
                    </td>
                    {usedSubjects.map((sb) => {
                      const c = cellFor(s.id, sb.id);
                      if (!c) return <td key={sb.id} className="text-center text-muted-foreground/30">—</td>;
                      return (
                        <td key={sb.id} className="text-center">
                          <div className={`text-base font-black leading-tight ${gradeStyle(c.letter_grade)}`}>
                            {c.final_score !== null ? Number(c.final_score).toFixed(1) : "—"}
                          </div>
                          <div className={`text-[10px] font-bold ${gradeStyle(c.letter_grade)} mt-0.5`}>{c.letter_grade ?? ""}</div>
                          {isStaff && (
                            <div className="text-[9px] text-muted-foreground font-mono mt-1 opacity-60">
                              {c.r1_score ?? "−"}/{c.r2_score ?? "−"}/{c.exam_score ?? "−"}
                            </div>
                          )}
                        </td>
                      );
                    })}
                    {usedSubjects.length === 0 && <td className="text-center text-muted-foreground/30">—</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PremiumCard>
      )}

      {/* Grade legend + formula */}
      {usedSubjects.length > 0 && (
        <div className="space-y-2 px-1">
          <div className="flex gap-3 flex-wrap text-xs text-gray-500">
            {[["A","90–100"],["B","76–89"],["C","70–75"],["D","50–69"],["F","0–49"]].map(([g, r]) => (
              <span key={g} className={`${gradeStyle(g)} font-semibold`}>{g}: {r}</span>
            ))}
          </div>
          {isStaff && (
            <div className="text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2 font-mono">
              Формулаи ниҳоӣ: <span className="text-gray-600 font-semibold">((R1+R2)/4 − 1) + (Имтиҳон/2 + 1)</span>
              <span className="ml-2 text-gray-300">· Ҳуҷайра: R1/R2/Имт</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
