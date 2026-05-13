import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Users, BookOpen, AlertTriangle, ArrowUpRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useCuratorGroup } from "./useCuratorGroup";
import { studentName, useCurrentSemester, useCuratorStudents, useCuratorSubjects } from "./curatorData";

type RatingRow = { student_id: string; kind: "R1" | "R2"; score: number };

const statusFor = (avg: number | null) => {
  if (avg === null) return { label: "Маълумот нест", variant: "secondary" as const };
  if (avg >= 90) return { label: "Аъло", variant: "default" as const };
  if (avg >= 76) return { label: "Хуб", variant: "default" as const };
  if (avg >= 70) return { label: "Қаноатбахш", variant: "secondary" as const };
  return { label: "Хатар", variant: "destructive" as const };
};

export default function CuratorRatingsPage() {
  const { groupId, group, loading } = useCuratorGroup();
  const [subjectId, setSubjectId] = useState("");
  const semesterQuery = useCurrentSemester("curator-ratings-active-semester");
  const semester = semesterQuery.data;
  const subjectsQuery = useCuratorSubjects(groupId, semester?.id);
  const studentsQuery = useCuratorStudents(groupId);
  const subjects = subjectsQuery.data ?? [];
  const students = studentsQuery.data ?? [];

  useEffect(() => {
    if (subjects.length === 0) {
      if (subjectId) setSubjectId("");
      return;
    }
    if (!subjectId || !subjects.some((s) => s.id === subjectId)) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

  const studentIds = useMemo(() => students.map((s) => s.id), [students]);

  const ratingsQuery = useQuery({
    queryKey: ["curator-ratings", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ratings")
        .select("student_id, kind, score")
        .eq("group_id", groupId!)
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      if (error) throw error;
      return (data ?? []) as RatingRow[];
    },
  });

  const finalsQuery = useQuery({
    queryKey: ["curator-ratings-finals", groupId, subjectId, semester?.id, studentIds.join(",")],
    enabled: !!groupId && !!subjectId && !!semester && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("final_results")
        .select("student_id, r1_score, r2_score, final_score, letter_grade")
        .eq("subject_id", subjectId)
        .eq("semester_id", semester!.id)
        .in("student_id", studentIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const ratingMap = useMemo(() => {
    const map = new Map<string, { R1?: number; R2?: number; final?: number | null; letter?: string | null }>();
    (finalsQuery.data ?? []).forEach((r: any) => {
      map.set(r.student_id, {
        R1: r.r1_score == null ? undefined : Number(r.r1_score),
        R2: r.r2_score == null ? undefined : Number(r.r2_score),
        final: r.final_score == null ? null : Number(r.final_score),
        letter: r.letter_grade,
      });
    });
    (ratingsQuery.data ?? []).forEach((r) => {
      const row = map.get(r.student_id) ?? {};
      row[r.kind] = Number(r.score);
      map.set(r.student_id, row);
    });
    return map;
  }, [ratingsQuery.data, finalsQuery.data]);

  const rows = students.map((s) => {
    const r = ratingMap.get(s.id);
    const values = [r?.R1, r?.R2].filter((v): v is number => typeof v === "number" && v >= 0);
    const avg = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    return { student: s, rating: r, avg, status: statusFor(avg) };
  });

  const groupAvg = rows.filter((r) => r.avg !== null).length
    ? rows.filter((r) => r.avg !== null).reduce((sum, row) => sum + row.avg!, 0) / rows.filter((r) => r.avg !== null).length
    : null;
  const lowCount = rows.filter((r) => r.avg !== null && r.avg < 70).length;
  const isLoading = loading || semesterQuery.isLoading || subjectsQuery.isLoading || studentsQuery.isLoading || ratingsQuery.isLoading || finalsQuery.isLoading;
  const error = semesterQuery.error || subjectsQuery.error || studentsQuery.error || ratingsQuery.error || finalsQuery.error;

  const statusBadge = (avg: number | null) => {
    if (avg === null) return "bg-slate-100 text-slate-500 border border-slate-200";
    if (avg >= 90) return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    if (avg >= 76) return "bg-blue-50 text-blue-700 border border-blue-200";
    if (avg >= 70) return "bg-amber-50 text-amber-700 border border-amber-200";
    return "bg-rose-50 text-rose-700 border border-rose-200";
  };

  if (loading) return <div className="p-8 text-sm text-slate-400 font-bold">Боргузорӣ...</div>;
  if (!groupId) return (
    <div className="py-24 text-center">
      <TrendingUp className="h-16 w-16 mx-auto mb-4 text-slate-200" />
      <p className="text-slate-400 font-bold">Гурӯҳ таъин нашудааст.</p>
    </div>
  );

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Куратор · {group?.name}</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Рейтингҳои гурӯҳ
          </h1>
          <p className="text-slate-400 font-bold text-lg">R1/R2 ва нишондиҳандаҳои фанҳо</p>
        </div>
        <Select value={subjectId} onValueChange={setSubjectId} disabled={subjects.length === 0}>
          <SelectTrigger className="w-full sm:w-80 h-10 rounded-xl border-slate-200">
            <SelectValue placeholder="Фанро интихоб кунед" />
          </SelectTrigger>
          <SelectContent>
            {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Маълумот гирифта нашуд</AlertTitle>
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: "ДОНИШҶӮЁН", value: students.length, icon: Users, color: "blue", sub: "Умумӣ" },
          { label: "ФАНҲО", value: subjects.length, icon: BookOpen, color: "violet", sub: "Ин семестр" },
          { label: "МИЁНАИ ГУРӮҲ", value: groupAvg === null ? "—" : groupAvg.toFixed(1), icon: TrendingUp, color: "emerald", sub: "Балл" },
          { label: "ДАР ХАВФ", value: lowCount, icon: AlertTriangle, color: "rose", sub: "< 70 балл" },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <PremiumCard className="p-6 h-40 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
              <div className="flex justify-between items-start">
                <div className={cn(
                  "w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                  s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                  s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                  s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                  "bg-rose-50 text-rose-600 shadow-rose-100"
                )}>
                  <s.icon className="h-5 w-5" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div>
                <h3 className="text-3xl font-black text-slate-900 leading-none">{s.value}</h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                </div>
              </div>
            </PremiumCard>
          </motion.div>
        ))}
      </div>

      {/* Ratings Table */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <TrendingUp className="h-5 w-5 text-primary" />
            Ҷадвали рейтинг
            <Badge className="bg-primary text-white rounded-lg font-black">{students.length}</Badge>
          </h3>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : subjects.length === 0 ? (
          <div className="p-16 text-center">
            <BookOpen className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Барои ин гурӯҳ фан ёфт нашуд</p>
          </div>
        ) : students.length === 0 ? (
          <div className="p-16 text-center">
            <Users className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Донишҷӯ ёфт нашуд</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-10">#</th>
                  <th className="text-left px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Донишҷӯ</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">R1</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">R2</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Миёна</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Финалӣ</th>
                  <th className="text-center px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ҳолат</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, index) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 text-xs font-black text-slate-300">{index + 1}</td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900 whitespace-nowrap">{studentName(row.student)}</div>
                      <div className="text-[11px] font-black text-slate-400 font-mono">{row.student.student_id_number ?? "—"}</div>
                    </td>
                    <td className="px-4 py-4 text-center font-black text-slate-700">{row.rating?.R1 === -1 ? "НБ" : (row.rating?.R1 ?? "—")}</td>
                    <td className="px-4 py-4 text-center font-black text-slate-700">{row.rating?.R2 === -1 ? "НБ" : (row.rating?.R2 ?? "—")}</td>
                    <td className="px-4 py-4 text-center font-black text-primary">{row.avg === null ? "—" : row.avg.toFixed(1)}</td>
                    <td className="px-4 py-4 text-center font-black text-slate-700">{row.rating?.final ?? row.rating?.letter ?? "—"}</td>
                    <td className="px-4 py-4 text-center">
                      <Badge className={cn("font-bold rounded-lg text-[10px]", statusBadge(row.avg))}>
                        {row.status.label}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PremiumCard>
    </div>
  );
}
