import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TestTube, Users, FileText, AlertCircle, CheckCircle,
  BarChart3, Calendar, Award, ChevronRight, RotateCcw,
  ClipboardCheck, Download,
} from "lucide-react";
import { format } from "date-fns";

export default function ExamManagerDashboard() {
  const { profile } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ["exam-manager-stats"],
    queryFn: async () => {
      const [
        { count: totalExams },
        { data: upcoming },
        { count: totalResults },
        { count: nbStudents },
        { data: recentResults },
      ] = await Promise.all([
        supabase.from("exams").select("id", { count: "exact", head: true }),
        supabase
          .from("exams")
          .select("id, title, exam_date, session, group:groups(name), subject:subjects(name)")
          .gte("exam_date", new Date().toISOString().split("T")[0])
          .order("exam_date")
          .limit(5),
        supabase.from("exam_results").select("id", { count: "exact", head: true }),
        supabase
          .from("nb_records")
          .select("id", { count: "exact", head: true })
          .eq("is_nb", true),
        supabase
          .from("exam_results")
          .select("id, score, passed, created_at, student:students(student_id_number, profile:profiles(first_name, last_name)), exam:exams(title)")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      return {
        totalExams: totalExams ?? 0,
        upcomingExams: upcoming ?? [],
        totalResults: totalResults ?? 0,
        nbStudents: nbStudents ?? 0,
        recentResults: recentResults ?? [],
      };
    },
  });

  const statCards = [
    { label: "Ҷамъи имтиҳонҳо", value: stats?.totalExams ?? 0, icon: TestTube, color: "text-blue-600" },
    { label: "Наздикшаванда", value: stats?.upcomingExams?.length ?? 0, icon: Calendar, color: "text-orange-600" },
    { label: "Натиҷаҳо сабт", value: stats?.totalResults ?? 0, icon: CheckCircle, color: "text-green-600" },
    { label: "НБ-донишҷӯён", value: stats?.nbStudents ?? 0, icon: AlertCircle, color: "text-red-600" },
  ];

  const SESSION_LABEL: Record<string, string> = {
    regular: "Асосӣ", retake1: "Такрорӣ-1", retake2: "Такрорӣ-2", commission: "Комиссия",
  };
  const SESSION_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
    regular: "default", retake1: "secondary", retake2: "outline", commission: "destructive",
  };

  const navCards = [
    { title: "Сесияҳои имтиҳон", desc: "Ҷадвал ва идоракунии имтиҳонҳо", path: "/exam-manager/sessions", icon: TestTube },
    { title: "Санҷиши иҷозат", desc: "Донишҷӯёни иҷозатдор ба имтиҳон", path: "/exam-manager/eligibility", icon: ClipboardCheck },
    { title: "Воридкунии бал", desc: "Воридкунии натиҷаҳои имтиҳон", path: "/exam-manager/oral-entry", icon: FileText },
    { title: "Имтиҳонҳои қайта", desc: "Такрорӣ-1, Такрорӣ-2, Комиссия", path: "/exam-manager/retakes", icon: RotateCcw },
    { title: "Гузоришот", desc: "Содироти натиҷаҳо ва оморҳо", path: "/exam-manager/exports", icon: Download },
    { title: "Ҷадвали имтиҳон", desc: "Ҷадвали умумии имтиҳонҳо", path: "/exam-manager/schedule", icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Мудири имтиҳон</p>
        <h1 className="text-2xl font-bold mt-0.5">
          Хуш омадед, {profile?.first_name ?? "Мудир"}
        </h1>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
                {s.label}
                <s.icon className={`h-4 w-4 ${s.color}`} />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Upcoming exams */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              Имтиҳонҳои наздикшаванда
              <Button asChild variant="ghost" size="sm" className="text-xs h-7">
                <Link to="/exam-manager/sessions">Ҳама <ChevronRight className="ml-1 h-3 w-3" /></Link>
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!stats?.upcomingExams?.length ? (
              <p className="text-sm text-muted-foreground text-center py-4">Имтиҳони наздикшаванда нест</p>
            ) : (
              <div className="space-y-2">
                {stats.upcomingExams.map((e: any) => (
                  <div key={e.id} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted/50 transition-colors">
                    <div>
                      <p className="text-sm font-medium">{e.title ?? (e.subject as any)?.name ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">{(e.group as any)?.name ?? "—"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={SESSION_VARIANT[e.session] ?? "outline"} className="text-xs">
                        {SESSION_LABEL[e.session] ?? e.session}
                      </Badge>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {e.exam_date ? format(new Date(e.exam_date), "dd.MM.yy") : "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick nav */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Тезкор</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 p-4 pt-0">
            {navCards.map((n) => (
              <Link
                key={n.path}
                to={n.path}
                className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors group"
              >
                <n.icon className="h-4 w-4 text-primary/70 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{n.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{n.desc}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Recent results */}
      {!!stats?.recentResults?.length && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              Охирин натиҷаҳо
              <Button asChild variant="ghost" size="sm" className="text-xs h-7">
                <Link to="/exam-manager/oral-entry">Ҳама <ChevronRight className="ml-1 h-3 w-3" /></Link>
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.recentResults.map((r: any) => {
                const p = (r.student as any)?.profile as any;
                return (
                  <div key={r.id} className="flex items-center justify-between p-2 rounded-lg text-sm">
                    <div>
                      <span className="font-medium">{p?.last_name} {p?.first_name}</span>
                      <span className="text-xs text-muted-foreground ml-2">{(r.exam as any)?.title ?? "—"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold tabular-nums">{r.score ?? "—"}</span>
                      <Badge variant={r.passed ? "default" : "destructive"} className="text-xs">
                        {r.passed ? "Гузашт" : "Нагузашт"}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
