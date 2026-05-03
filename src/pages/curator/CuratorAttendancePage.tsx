import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ClipboardCheck } from "lucide-react";
import { useCuratorGroup } from "./useCuratorGroup";
import { startOfDay, startOfWeek, startOfMonth, formatISO } from "date-fns";

type Period = "day" | "week" | "month" | "all";

export default function CuratorAttendancePage() {
  const { groupId, group, loading } = useCuratorGroup();
  const [period, setPeriod] = useState<Period>("week");

  const since = useMemo(() => {
    const now = new Date();
    if (period === "day") return formatISO(startOfDay(now));
    if (period === "week") return formatISO(startOfWeek(now, { weekStartsOn: 1 }));
    if (period === "month") return formatISO(startOfMonth(now));
    return null;
  }, [period]);

  const { data: students = [] } = useQuery({
    queryKey: ["curator-att-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, profile:profiles!students_profile_fkey(first_name, last_name)")
        .eq("group_id", groupId!)
        .is("deleted_at", null);
      return (data ?? []) as any[];
    },
  });

  const studentIds = students.map((s) => s.id);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["curator-att-rows", studentIds.join(","), since],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      let q = supabase.from("attendance").select("student_id, status, created_at").in("student_id", studentIds);
      if (since) q = q.gte("created_at", since);
      const { data } = await q;
      return data ?? [];
    },
  });

  const summaries = students.map((s) => {
    const rec = rows.filter((r: any) => r.student_id === s.id);
    const present = rec.filter((r: any) => r.status === "present").length;
    const late = rec.filter((r: any) => r.status === "late").length;
    const absent = rec.filter((r: any) => r.status === "absent").length;
    const excused = rec.filter((r: any) => r.status === "excused").length;
    const total = rec.length;
    const pct = total > 0 ? Math.round(((present + late + excused) / total) * 100) : 0;
    return {
      id: s.id,
      name: `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() || "—",
      present, late, absent, excused, total, pct,
    };
  });

  const avgPct = summaries.length > 0 && summaries.some((s) => s.total > 0)
    ? Math.round(summaries.filter((s) => s.total > 0).reduce((a, s) => a + s.pct, 0) / summaries.filter((s) => s.total > 0).length)
    : 0;

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  if (!groupId) return <div className="p-8 text-center text-muted-foreground">Гурӯҳ таъин нашудааст.</div>;

  const pctColor = (p: number) => p >= 80 ? "text-emerald-600" : p >= 60 ? "text-amber-600" : "text-destructive";

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6 text-primary" />
            Иштироки гурӯҳи {group?.name}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Назорати ҳозирӣ бо филтри давра</p>
        </div>
        <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <TabsList>
            <TabsTrigger value="day">Имрӯз</TabsTrigger>
            <TabsTrigger value="week">Ҳафта</TabsTrigger>
            <TabsTrigger value="month">Моҳ</TabsTrigger>
            <TabsTrigger value="all">Ҳама</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4"><p className="text-xs text-muted-foreground">Донишҷӯён</p><p className="text-2xl font-bold mt-1">{students.length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Иштироки миёна</p><p className={`text-2xl font-bold mt-1 ${pctColor(avgPct)}`}>{avgPct}%</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">&lt; 70%</p><p className="text-2xl font-bold mt-1 text-destructive">{summaries.filter((s) => s.total > 0 && s.pct < 70).length}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted-foreground">Ҳамагӣ сабт</p><p className="text-2xl font-bold mt-1">{rows.length}</p></Card>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Донишҷӯ</TableHead>
              <TableHead className="text-center">Ҳозир</TableHead>
              <TableHead className="text-center">Дер</TableHead>
              <TableHead className="text-center">Узрнок</TableHead>
              <TableHead className="text-center">Ғоиб</TableHead>
              <TableHead className="text-center">Ҳамагӣ</TableHead>
              <TableHead className="text-center">%</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Боркунӣ...</TableCell></TableRow>
            ) : summaries.map((s, i) => (
              <TableRow key={s.id}>
                <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                <TableCell className="font-medium text-sm">{s.name}</TableCell>
                <TableCell className="text-center text-emerald-600 font-medium">{s.present}</TableCell>
                <TableCell className="text-center text-amber-600">{s.late}</TableCell>
                <TableCell className="text-center text-blue-600">{s.excused}</TableCell>
                <TableCell className="text-center text-destructive font-medium">{s.absent}</TableCell>
                <TableCell className="text-center">{s.total}</TableCell>
                <TableCell className={`text-center font-bold ${pctColor(s.pct)}`}>{s.total > 0 ? `${s.pct}%` : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
