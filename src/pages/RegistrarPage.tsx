import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Users, UserPlus, ClipboardList, FileCheck, Archive,
  ScrollText, ChevronRight, GraduationCap, Building2,
  TrendingUp, AlertCircle,
} from "lucide-react";

export default function RegistrarPage() {
  const { profile } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ["registrar-dashboard-stats"],
    queryFn: async () => {
      const [
        { count: totalStudents },
        { count: activeStudents },
        { count: pendingOrders },
        { count: totalContracts },
        { count: totalGroups },
        { data: recentStudents },
      ] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active").is("deleted_at", null),
        supabase.from("student_orders").select("id", { count: "exact", head: true }).in("status", ["draft", "submitted"]).is("deleted_at", null),
        supabase.from("student_contracts").select("id", { count: "exact", head: true }),
        supabase.from("groups").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("is_active", true),
        supabase.from("students")
          .select("id, student_id_number, status, created_at, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name)")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      return {
        totalStudents: totalStudents ?? 0,
        activeStudents: activeStudents ?? 0,
        pendingOrders: pendingOrders ?? 0,
        totalContracts: totalContracts ?? 0,
        totalGroups: totalGroups ?? 0,
        recentStudents: recentStudents ?? [],
      };
    },
  });

  const STATUS_LABEL: Record<string, string> = {
    active: "Фаъол", graduated: "Хатм", expelled: "Ихроҷ", applicant: "Довталаб",
    academic_leave: "Таътил", transferred: "Кӯчонда",
  };
  const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    active: "default", graduated: "secondary", expelled: "destructive",
    applicant: "outline", academic_leave: "outline", transferred: "outline",
  };

  const quickLinks = [
    { title: "Қабули донишҷӯи нав", desc: "Сохтан ва ба рӯйхат илова кардан", path: "/registrar/admission", icon: UserPlus, color: "text-blue-600" },
    { title: "Фармонҳои дар кор", desc: "Фармонҳои нав ва тасдиқшаванда", path: "/registrar/orders", icon: ClipboardList, color: "text-amber-600", badge: stats?.pendingOrders },
    { title: "Транскриптҳо", desc: "Нашр ва тасдиқи транскриптҳо", path: "/registrar/transcripts", icon: ScrollText, color: "text-violet-600" },
    { title: "Шартномаҳо", desc: "Шартномаҳои таҳсил", path: "/registrar/contracts", icon: FileCheck, color: "text-green-600" },
    { title: "Бойгонии электронӣ", desc: "Ҳуҷҷатҳои сабтшуда", path: "/registrar/archives", icon: Archive, color: "text-orange-600" },
    { title: "Гурӯҳҳо", desc: "Рӯйхат ва таркиби гурӯҳҳо", path: "/registrar/groups", icon: GraduationCap, color: "text-teal-600" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Дафтари сабт</p>
        <h1 className="text-2xl font-bold mt-0.5">
          Хуш омадед, {profile?.first_name ?? "Регистратор"}
        </h1>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: "Ҳамаи донишҷӯён", value: stats?.totalStudents ?? 0, icon: Users, color: "text-blue-600" },
          { label: "Донишҷӯёни фаъол", value: stats?.activeStudents ?? 0, icon: TrendingUp, color: "text-green-600" },
          { label: "Фармонҳои интизор", value: stats?.pendingOrders ?? 0, icon: AlertCircle, color: "text-amber-600" },
          { label: "Шартномаҳо", value: stats?.totalContracts ?? 0, icon: FileCheck, color: "text-violet-600" },
          { label: "Гурӯҳҳо", value: stats?.totalGroups ?? 0, icon: Building2, color: "text-teal-600" },
        ].map((s) => (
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
        {/* Quick links */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Тезкор</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            {quickLinks.map((l) => (
              <Link
                key={l.path}
                to={l.path}
                className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors group"
              >
                <l.icon className={`h-4 w-4 shrink-0 ${l.color}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{l.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{l.desc}</p>
                </div>
                {l.badge != null && l.badge > 0 && (
                  <Badge variant="destructive" className="text-[10px] h-5 px-1.5">{l.badge}</Badge>
                )}
                <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </Link>
            ))}
          </CardContent>
        </Card>

        {/* Recent students */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              Охирин қайдшудагон
              <Button asChild variant="ghost" size="sm" className="text-xs h-7">
                <Link to="/registrar/students">Ҳама <ChevronRight className="ml-1 h-3 w-3" /></Link>
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {!stats?.recentStudents?.length ? (
              <p className="text-sm text-muted-foreground text-center py-6">Маълумот нест</p>
            ) : (
              <div className="space-y-2">
                {stats.recentStudents.map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30 transition-colors">
                    <div>
                      <p className="text-sm font-medium">
                        {s.profile?.last_name} {s.profile?.first_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {s.student_id_number} · {s.group?.name ?? "—"}
                      </p>
                    </div>
                    <Badge variant={STATUS_VARIANT[s.status] ?? "outline"} className="text-xs">
                      {STATUS_LABEL[s.status] ?? s.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
