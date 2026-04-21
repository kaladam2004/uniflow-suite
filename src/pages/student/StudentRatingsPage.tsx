import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TrendingUp, Lock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const scoreColor = (s: number | null) => {
  if (s === null) return "text-muted-foreground";
  if (s === -1) return "text-rose-600";
  if (s >= 76) return "text-emerald-600";
  if (s >= 50) return "text-amber-600";
  return "text-rose-600";
};

export default function StudentRatingsPage() {
  const { user } = useAuth();

  const { data: student } = useQuery({
    queryKey: ["student-self-mini3", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ["student-ratings-page", student?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("ratings")
        .select(`*, subject:subjects(id, name_tg, code), semester:semesters(type, academic_year:academic_years(name))`)
        .eq("student_id", student!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!student?.id,
  });

  // Group by subject
  const bySubject: Record<string, any> = {};
  ratings.forEach((r: any) => {
    const key = r.subject?.id ?? "unknown";
    if (!bySubject[key]) {
      bySubject[key] = { subject: r.subject, semester: r.semester, R1: null, R2: null };
    }
    bySubject[key][r.kind] = r;
  });

  const items = Object.values(bySubject);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <TrendingUp className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Рейтинги ман</h1>
          <p className="text-sm text-muted-foreground">Баҳоҳои R1 ва R2 аз омӯзгорон</p>
        </div>
      </div>

      <Card className="border-none shadow-premium bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardContent className="p-5 text-sm text-slate-700">
          <p className="font-bold mb-2">Чӣ тавр ҳисоб мешавад?</p>
          <p>Баҳои нихоӣ = (R1 + R2) / 4 − 1 + Имтиҳон / 2 + 1. Барои гузаштан баҳои нихоӣ бояд ≥ 50 бошад. <strong>NB</strong> маънои набудани иҷозат ба имтиҳонро дорад.</p>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full" />)}</div>
      ) : items.length === 0 ? (
        <Card className="p-12 text-center">
          <TrendingUp className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-30" />
          <h3 className="font-semibold">Рейтинг нест</h3>
          <p className="text-sm text-muted-foreground">Рейтингҳои шумо пас аз баҳогузории омӯзгор дар ин ҷо нишон дода мешаванд.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((it: any) => {
            const r1 = it.R1?.score;
            const r2 = it.R2?.score;
            const sum = (r1 != null && r1 !== -1 ? r1 : 0) + (r2 != null && r2 !== -1 ? r2 : 0);
            const isNB = r1 === -1 || r2 === -1;
            const pct = isNB ? 0 : Math.min((sum / 200) * 100, 100);
            return (
              <Card key={it.subject?.id} className="border-none shadow-premium bg-white">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base truncate">{it.subject?.name_tg}</CardTitle>
                      <p className="text-[10px] font-mono text-muted-foreground mt-1">{it.subject?.code}</p>
                    </div>
                    {isNB && <Badge variant="destructive" className="text-[10px]">NB</Badge>}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-muted/30 p-3 text-center">
                      <div className="flex items-center justify-center gap-1 text-[10px] uppercase font-bold text-muted-foreground">
                        R1 {it.R1?.is_locked && <Lock className="h-2.5 w-2.5" />}
                      </div>
                      <p className={`text-2xl font-black mt-1 ${scoreColor(r1 ?? null)}`}>
                        {r1 == null ? "—" : r1 === -1 ? "NB" : r1}
                      </p>
                    </div>
                    <div className="rounded-lg bg-muted/30 p-3 text-center">
                      <div className="flex items-center justify-center gap-1 text-[10px] uppercase font-bold text-muted-foreground">
                        R2 {it.R2?.is_locked && <Lock className="h-2.5 w-2.5" />}
                      </div>
                      <p className={`text-2xl font-black mt-1 ${scoreColor(r2 ?? null)}`}>
                        {r2 == null ? "—" : r2 === -1 ? "NB" : r2}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Маҷмӯъ</span>
                      <span className="font-bold">{isNB ? "—" : `${sum} / 200`}</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
