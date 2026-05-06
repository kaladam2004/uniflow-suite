import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ClipboardList } from "lucide-react";

export default function HodCurriculumPage() {
  const { user } = useAuth();
  const [planId, setPlanId] = useState<string>("");

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-curr", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("department_id, faculty_id")
        .eq("user_id", user!.id)
        .eq("role", "head_of_department")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });

  // Department subjects (to filter curriculum rows)
  const { data: deptSubjectIds = [] } = useQuery({
    queryKey: ["hod-curr-dept-subjects", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select("id")
        .eq("department_id", headRole!.department_id!)
        .is("deleted_at", null);
      return (data ?? []).map((s) => s.id as string);
    },
  });

  // All curriculum plans for the faculty
  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ["hod-curr-plans", headRole?.faculty_id],
    enabled: !!headRole?.faculty_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("curriculum_plans")
        .select("id, name, course, study_form, admission_year, status")
        .eq("faculty_id", headRole!.faculty_id!)
        .is("deleted_at", null)
        .order("admission_year", { ascending: false });
      return data ?? [];
    },
  });

  const effectivePlanId = planId || (plans[0] as any)?.id || "";

  const { data: rows = [], isLoading: rowsLoading } = useQuery({
    queryKey: ["hod-curr-rows", effectivePlanId, deptSubjectIds.length],
    enabled: !!effectivePlanId && deptSubjectIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("curriculum_subjects")
        .select(
          "id, semester_number, credits, lecture_hours, seminar_hours, lab_hours, srs_hours, total_hours, weeks, exam_type, is_elective, subject:subjects(name_tg, code)"
        )
        .eq("curriculum_plan_id", effectivePlanId)
        .in("subject_id", deptSubjectIds)
        .order("semester_number");
      return data ?? [];
    },
  });

  const totals = useMemo(() => {
    const acc = { credits: 0, lec: 0, sem: 0, lab: 0, srs: 0 };
    for (const r of rows as any[]) {
      acc.credits += Number(r.credits ?? 0);
      acc.lec += r.lecture_hours ?? 0;
      acc.sem += r.seminar_hours ?? 0;
      acc.lab += r.lab_hours ?? 0;
      acc.srs += r.srs_hours ?? 0;
    }
    return acc;
  }, [rows]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-primary" />
          <div>
            <h1 className="text-xl font-bold">Нақшаи таълимии кафедра</h1>
            <p className="text-sm text-muted-foreground">Фанҳои кафедра дар нақшаҳои таълимии факултет</p>
          </div>
        </div>
        <div className="w-full sm:w-72">
          <Select value={effectivePlanId} onValueChange={setPlanId} disabled={plansLoading || plans.length === 0}>
            <SelectTrigger>
              <SelectValue placeholder={plansLoading ? "Боргузорӣ..." : "Нақшаи таълимиро интихоб кунед"} />
            </SelectTrigger>
            <SelectContent>
              {(plans as any[]).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} · Курс {p.course} · {p.admission_year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="p-3"><p className="text-xs text-muted-foreground">Кредитҳо</p><p className="text-lg font-bold">{totals.credits.toFixed(1)}</p></Card>
        <Card className="p-3"><p className="text-xs text-muted-foreground">Лексия</p><p className="text-lg font-bold">{totals.lec}</p></Card>
        <Card className="p-3"><p className="text-xs text-muted-foreground">Семинар</p><p className="text-lg font-bold">{totals.sem}</p></Card>
        <Card className="p-3"><p className="text-xs text-muted-foreground">Лаборатория</p><p className="text-lg font-bold">{totals.lab}</p></Card>
        <Card className="p-3"><p className="text-xs text-muted-foreground">МДМ</p><p className="text-lg font-bold">{totals.srs}</p></Card>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Сем.</TableHead>
              <TableHead>Код</TableHead>
              <TableHead>Фан</TableHead>
              <TableHead className="text-center">Кредит</TableHead>
              <TableHead className="text-center">Лек.</TableHead>
              <TableHead className="text-center">Сем.</TableHead>
              <TableHead className="text-center">Лаб.</TableHead>
              <TableHead className="text-center">МДМ</TableHead>
              <TableHead className="text-center">Ҳафта</TableHead>
              <TableHead>Назорат</TableHead>
              <TableHead>Намуд</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rowsLoading ? (
              <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground">Боргузорӣ...</TableCell></TableRow>
            ) : (rows as any[]).length === 0 ? (
              <TableRow><TableCell colSpan={11} className="text-center py-8 text-muted-foreground">Маълумот нест</TableCell></TableRow>
            ) : (rows as any[]).map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-xs">{r.semester_number}</TableCell>
                <TableCell className="font-mono text-xs">{r.subject?.code ?? "—"}</TableCell>
                <TableCell className="font-medium text-sm">{r.subject?.name_tg ?? "—"}</TableCell>
                <TableCell className="text-center text-sm">{Number(r.credits).toFixed(1)}</TableCell>
                <TableCell className="text-center text-sm">{r.lecture_hours}</TableCell>
                <TableCell className="text-center text-sm">{r.seminar_hours}</TableCell>
                <TableCell className="text-center text-sm">{r.lab_hours}</TableCell>
                <TableCell className="text-center text-sm">{r.srs_hours}</TableCell>
                <TableCell className="text-center text-sm">{r.weeks}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs">{r.exam_type}</Badge></TableCell>
                <TableCell>{r.is_elective ? <Badge variant="secondary" className="text-xs">Интихобӣ</Badge> : <span className="text-xs text-muted-foreground">Ҳатмӣ</span>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
