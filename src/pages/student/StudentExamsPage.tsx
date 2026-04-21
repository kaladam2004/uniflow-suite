import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GraduationCap, CalendarDays, MapPin, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const SESSION_LABELS: Record<string, string> = {
  regular: "Сессияи асосӣ",
  retake: "Бозсупорӣ",
  commission: "Комиссия",
};

export default function StudentExamsPage() {
  const { user } = useAuth();

  const { data: student } = useQuery({
    queryKey: ["student-self-mini", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id, group_id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["student-exams-list", student?.group_id, student?.id],
    queryFn: async () => {
      if (!student?.group_id) return [];
      const { data: rows } = await supabase
        .from("exams")
        .select(`
          id, exam_date, duration_minutes, session, is_published, status,
          subject:subjects(id, name_tg, code, credits),
          classroom:classrooms(building, number),
          examiner:profiles!exams_examiner_id_fkey(first_name, last_name)
        `)
        .eq("group_id", student.group_id)
        .eq("is_published", true)
        .order("exam_date");

      const ids = (rows ?? []).map((e: any) => e.id);
      const { data: results } = ids.length
        ? await supabase.from("exam_results").select("exam_id, score, is_absent").eq("student_id", student.id).in("exam_id", ids)
        : { data: [] };

      return (rows ?? []).map((e: any) => ({
        ...e,
        result: (results ?? []).find((r: any) => r.exam_id === e.id),
      }));
    },
    enabled: !!student?.group_id,
  });

  const now = new Date();
  const upcoming = exams.filter((e: any) => new Date(e.exam_date) >= now && !e.result);
  const past = exams.filter((e: any) => new Date(e.exam_date) < now || e.result);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <GraduationCap className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Имтиҳонҳои ман</h1>
          <p className="text-sm text-muted-foreground">Ҷадвал ва натиҷаҳои сессия</p>
        </div>
      </div>

      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">
            <Clock className="h-3.5 w-3.5 mr-1.5" />Оянда
            {upcoming.length > 0 && <Badge variant="secondary" className="ml-2 h-4 px-1.5 text-[10px]">{upcoming.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="past">
            <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />Гузашта
            {past.length > 0 && <Badge variant="outline" className="ml-2 h-4 px-1.5 text-[10px]">{past.length}</Badge>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-3 mt-4">
          {isLoading ? (
            <>{[1, 2].map(i => <Skeleton key={i} className="h-24 w-full" />)}</>
          ) : upcoming.length === 0 ? (
            <Card className="p-12 text-center">
              <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-30" />
              <h3 className="font-semibold">Имтиҳони оянда нест</h3>
              <p className="text-sm text-muted-foreground">Ҳамаи имтиҳонҳои нашршуда дар поён нишон дода мешаванд.</p>
            </Card>
          ) : upcoming.map((e: any) => {
            const date = new Date(e.exam_date);
            const daysLeft = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            const isUrgent = daysLeft <= 3;
            return (
              <Card key={e.id} className={`border-none shadow-premium ${isUrgent ? "ring-2 ring-amber-200 bg-amber-50/30" : "bg-white"}`}>
                <CardContent className="p-5 flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div className="h-14 w-14 rounded-xl bg-primary/10 text-primary flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] uppercase font-bold">{date.toLocaleDateString("tg-TJ", { month: "short" })}</span>
                      <span className="text-xl font-extrabold leading-none">{date.getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-base">{e.subject?.name_tg}</p>
                      <p className="text-xs text-muted-foreground">{e.subject?.code} • {e.subject?.credits} кредит</p>
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{date.toLocaleTimeString("tg-TJ", { hour: "2-digit", minute: "2-digit" })} ({e.duration_minutes} дақ.)</span>
                        {e.classroom && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{e.classroom.building}-{e.classroom.number}</span>}
                        {e.examiner && <span>👤 {e.examiner.last_name} {e.examiner.first_name}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <Badge variant="outline">{SESSION_LABELS[e.session] ?? e.session}</Badge>
                    <span className={`text-xs font-bold ${isUrgent ? "text-amber-600" : "text-muted-foreground"}`}>
                      {daysLeft === 0 ? "Имрӯз" : daysLeft === 1 ? "Пагоҳ" : `${daysLeft} рӯз монд`}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="past" className="space-y-3 mt-4">
          {past.length === 0 ? (
            <Card className="p-12 text-center">
              <CheckCircle2 className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-30" />
              <p className="text-sm text-muted-foreground">Имтиҳони гузашта нест</p>
            </Card>
          ) : past.map((e: any) => {
            const r = e.result;
            const passed = r && r.score !== null && Number(r.score) >= 50;
            return (
              <Card key={e.id} className="border-none shadow-premium bg-white">
                <CardContent className="p-5 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${
                      r?.is_absent ? "bg-muted text-muted-foreground" : passed ? "bg-emerald-100 text-emerald-600" : r ? "bg-rose-100 text-rose-600" : "bg-muted"
                    }`}>
                      {r?.is_absent ? <AlertCircle className="h-5 w-5" /> : passed ? <CheckCircle2 className="h-5 w-5" /> : <GraduationCap className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm">{e.subject?.name_tg}</p>
                      <p className="text-xs text-muted-foreground">{new Date(e.exam_date).toLocaleDateString("tg-TJ")} • {SESSION_LABELS[e.session]}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    {r?.is_absent ? (
                      <Badge variant="secondary">Ғоиб</Badge>
                    ) : r?.score !== null && r?.score !== undefined ? (
                      <div className="flex items-center gap-2">
                        <span className={`text-2xl font-black ${passed ? "text-emerald-600" : "text-rose-600"}`}>{Number(r.score).toFixed(1)}</span>
                        <Badge variant={passed ? "default" : "destructive"}>{passed ? "Гузашт" : "Афтид"}</Badge>
                      </div>
                    ) : (
                      <Badge variant="outline">Дар интизорӣ</Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>
    </div>
  );
}
