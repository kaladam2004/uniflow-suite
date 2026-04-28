import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

import { letterGradeColor, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";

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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Натиҷаҳо</h1>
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
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="min-w-[140px]">
            <p className="text-xs text-gray-500 mb-1">Семестр</p>
            <Select value={semesterId} onValueChange={setSemesterId}>
              <SelectTrigger className="h-9 text-sm border-gray-200"><SelectValue /></SelectTrigger>
              <SelectContent>
                {semesters.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{labels.semesterType(s.type as any)}{s.is_current ? " ★" : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[160px]">
            <p className="text-xs text-gray-500 mb-1">Гурӯҳ</p>
            <Select value={groupId} onValueChange={setGroupId}>
              <SelectTrigger className="h-9 text-sm border-gray-200"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
              <SelectContent>
                {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Table */}
      {!groupId ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm py-12 text-center text-sm text-gray-400">
          Гурӯҳро интихоб кунед
        </div>
      ) : loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm py-12 text-center text-sm text-gray-400">
          Боркунӣ...
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm py-12 text-center text-sm text-gray-400">
          Донишҷӯ ёфт нашуд
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-400 border-b border-gray-100 bg-gray-50">
                <th className="px-4 py-3 text-left font-medium sticky left-0 bg-gray-50">№</th>
                <th className="px-4 py-3 text-left font-medium sticky left-8 bg-gray-50 min-w-[180px]">Ном ва насаб</th>
                {usedSubjects.map((sb) => (
                  <th key={sb.id} className="px-4 py-3 text-center font-medium min-w-[110px]">
                    <div>{sb.code}</div>
                    <div className="text-[10px] font-normal text-gray-300 truncate max-w-[100px]">{sb.name_tg}</div>
                  </th>
                ))}
                {usedSubjects.length === 0 && <th className="px-4 py-3 text-center font-medium">Фан</th>}
              </tr>
            </thead>
            <tbody>
              {students.map((s, i) => (
                <tr key={s.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50">
                  <td className="px-4 py-3 text-gray-400 sticky left-0 bg-white">{i + 1}</td>
                  <td className="px-4 py-3 sticky left-8 bg-white">
                    <div className="font-medium text-gray-800">{s.last_name} {s.first_name}</div>
                    <div className="text-[11px] text-gray-400 font-mono">{s.student_id_number}</div>
                  </td>
                  {usedSubjects.map((sb) => {
                    const c = cellFor(s.id, sb.id);
                    if (!c) return <td key={sb.id} className="px-4 py-3 text-center text-gray-300">—</td>;
                    return (
                      <td key={sb.id} className="px-4 py-3 text-center">
                        <div className={`text-base leading-tight ${gradeStyle(c.letter_grade)}`}>
                          {c.final_score !== null ? Number(c.final_score).toFixed(1) : "—"}
                        </div>
                        <div className={`text-xs font-bold ${gradeStyle(c.letter_grade)}`}>{c.letter_grade ?? ""}</div>
                        {isStaff && (
                          <div className="text-[10px] text-gray-300 font-mono">
                            {c.r1_score ?? "−"}/{c.r2_score ?? "−"}/{c.exam_score ?? "−"}
                          </div>
                        )}
                      </td>
                    );
                  })}
                  {usedSubjects.length === 0 && <td className="px-4 py-3 text-center text-gray-300">—</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
