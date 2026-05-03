import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Users, GraduationCap, AlertTriangle, TrendingDown,
  CalendarDays, BookOpen, ClipboardCheck, ArrowRight,
} from "lucide-react";
import { initials } from "@/lib/utils";
import { useCuratorGroup } from "./curator/useCuratorGroup";

export default function CuratorDashboardPage() {
  const { groupId, group, loading } = useCuratorGroup();

  const { data: students = [] } = useQuery({
    queryKey: ["curator-dash-students", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`id, student_id_number, status, course,
          profile:profiles!students_profile_fkey(first_name, last_name, avatar_url)`)
        .eq("group_id", groupId!)
        .is("deleted_at", null)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const studentIds = students.map((s) => s.id);

  const { data: attendance = [] } = useQuery({
    queryKey: ["curator-dash-att", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("attendance")
        .select("student_id, status")
        .in("student_id", studentIds);
      return data ?? [];
    },
  });

  const { data: finals = [] } = useQuery({
    queryKey: ["curator-dash-finals", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("final_results")
        .select("student_id, final_score, numeric_grade")
        .in("student_id", studentIds);
      return data ?? [];
    },
  });

  // Stats per student
  const stats = students.map((s) => {
    const att = attendance.filter((a: any) => a.student_id === s.id);
    const present = att.filter((a: any) => a.status === "present" || a.status === "late").length;
    const pct = att.length > 0 ? Math.round((present / att.length) * 100) : null;
    const grades = finals.filter((g: any) => g.student_id === s.id && g.final_score != null);
    const avgGpa = grades.length > 0
      ? grades.reduce((a: number, g: any) => a + Number(g.final_score), 0) / grades.length
      : null;
    return { ...s, pct, avgGpa };
  });

  const avgAttendance = stats.filter((s) => s.pct !== null).length > 0
    ? Math.round(stats.filter((s) => s.pct !== null).reduce((a, s) => a + s.pct!, 0) / stats.filter((s) => s.pct !== null).length)
    : 0;

  const avgGpa = stats.filter((s) => s.avgGpa !== null).length > 0
    ? stats.filter((s) => s.avgGpa !== null).reduce((a, s) => a + s.avgGpa!, 0) / stats.filter((s) => s.avgGpa !== null).length
    : 0;

  // Risk = low attendance OR low GPA
  const atRisk = stats.filter((s) =>
    (s.pct !== null && s.pct < 70) || (s.avgGpa !== null && s.avgGpa < 50)
  );

  if (loading) {
    return <div className="p-8 text-sm text-muted-foreground">Боргузорӣ...</div>;
  }
  if (!groupId) {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <GraduationCap className="h-12 w-12 mx-auto mb-3 text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground">Шумо ба ягон гурӯҳ куратор таъин нашудаед.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Куратор · {group?.faculty?.name_tg}
          </p>
          <h1 className="text-2xl font-bold mt-1">{group?.name}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Курси {group?.course} · {students.length} донишҷӯ
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/curator/attendance"><ClipboardCheck className="h-4 w-4 mr-1" />Иштирок</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/curator/students"><Users className="h-4 w-4 mr-1" />Донишҷӯён</Link>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Донишҷӯён</span>
            <Users className="h-4 w-4 text-primary/60" />
          </div>
          <p className="text-2xl font-bold mt-2">{students.length}</p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Иштироки миёна</span>
            <ClipboardCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <p className={`text-2xl font-bold mt-2 ${avgAttendance < 70 ? "text-destructive" : avgAttendance < 85 ? "text-amber-600" : "text-emerald-600"}`}>
            {avgAttendance}%
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">GPA миёна</span>
            <GraduationCap className="h-4 w-4 text-violet-500" />
          </div>
          <p className="text-2xl font-bold mt-2">{avgGpa > 0 ? avgGpa.toFixed(1) : "—"}</p>
        </Card>
        <Card className={`p-4 ${atRisk.length > 0 ? "border-destructive/30" : ""}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Дар хавф</span>
            <AlertTriangle className={`h-4 w-4 ${atRisk.length > 0 ? "text-destructive" : "text-muted-foreground/40"}`} />
          </div>
          <p className={`text-2xl font-bold mt-2 ${atRisk.length > 0 ? "text-destructive" : ""}`}>{atRisk.length}</p>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Risk widget */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-destructive" />
                Аналитикаи хавф
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Иштироки &lt; 70% ё GPA &lt; 50
              </p>
            </div>
            <Badge variant={atRisk.length > 0 ? "destructive" : "secondary"}>
              {atRisk.length} донишҷӯ
            </Badge>
          </div>
          {atRisk.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              Ягон донишҷӯ дар хавф нест ✓
            </div>
          ) : (
            <div className="space-y-2">
              {atRisk.slice(0, 6).map((s) => (
                <Link
                  key={s.id}
                  to={`/shared/students/${s.id}`}
                  className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-destructive/10 text-destructive text-xs font-bold">
                      {initials(s.profile?.first_name, s.profile?.last_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {s.profile?.last_name} {s.profile?.first_name}
                    </p>
                    <p className="text-[11px] text-muted-foreground font-mono">{s.student_id_number}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {s.pct !== null && (
                      <div className="text-right">
                        <p className="text-[10px] text-muted-foreground uppercase">Иштирок</p>
                        <p className={`text-sm font-bold ${s.pct < 70 ? "text-destructive" : ""}`}>{s.pct}%</p>
                      </div>
                    )}
                    {s.avgGpa !== null && (
                      <div className="text-right">
                        <p className="text-[10px] text-muted-foreground uppercase">GPA</p>
                        <p className={`text-sm font-bold ${s.avgGpa < 50 ? "text-destructive" : ""}`}>{s.avgGpa.toFixed(0)}</p>
                      </div>
                    )}
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* Quick actions */}
        <Card className="p-5">
          <h3 className="font-semibold mb-4">Тезкор</h3>
          <div className="space-y-2">
            <Link to="/curator/schedule" className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
              <CalendarDays className="h-4 w-4 text-blue-500" />
              <span className="text-sm flex-1">Ҷадвали ҳафта</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link to="/curator/homework" className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
              <BookOpen className="h-4 w-4 text-emerald-500" />
              <span className="text-sm flex-1">Вазифаҳо</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link to="/curator/journal" className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
              <GraduationCap className="h-4 w-4 text-violet-500" />
              <span className="text-sm flex-1">Журнал</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link to="/curator/attendance" className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
              <ClipboardCheck className="h-4 w-4 text-amber-500" />
              <span className="text-sm flex-1">Иштирок</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </div>

          {avgAttendance > 0 && (
            <div className="mt-5 pt-4 border-t">
              <p className="text-xs text-muted-foreground mb-1.5">Иштироки умумии гурӯҳ</p>
              <Progress value={avgAttendance} className="h-2" />
              <p className="text-[11px] text-muted-foreground mt-1">{avgAttendance}% аз 100%</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
