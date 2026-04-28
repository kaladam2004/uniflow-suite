import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  FileCheck,
  AlertCircle,
  CheckCircle,
  DollarSign,
  BarChart3,
  Calendar,
  Award,
  Zap,
  TrendingUp,
  Clock,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { format } from "date-fns";

export default function ViceDeanDashboard() {
  const { t } = useTranslation();
  const { user, roles, profile } = useAuth();

  // Get faculty ID for this vice dean
  const facultyId = roles.find(r => r.role === 'vice_dean')?.faculty_id;

  // Fetch vice dean data
  const { data: stats, isLoading } = useQuery({
    queryKey: ["vice-dean-stats", facultyId],
    queryFn: async () => {
      if (!facultyId) return null;

      const [
        { count: pendingContracts },
        { count: verifiedContracts },
        { count: rejectedContracts },
        { count: totalStudents },
        { data: recentActivity }
      ] = await Promise.all([
        supabase.from("student_contracts").select("*", { count: "exact", head: true }).eq("status", "submitted"),
        supabase.from("student_contracts").select("*", { count: "exact", head: true }).eq("status", "verified"),
        supabase.from("student_contracts").select("*", { count: "exact", head: true }).eq("status", "rejected"),
        supabase.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
        supabase
          .from("student_contracts")
          .select("id, status, updated_at, students!inner(profile:profiles(first_name, last_name))")
          .order("updated_at", { ascending: false })
          .limit(5)
      ]);

      return {
        pendingContracts: pendingContracts || 0,
        approvedContracts: verifiedContracts || 0,
        rejectedContracts: rejectedContracts || 0,
        totalStudents: totalStudents || 0,
        recentActivity: recentActivity || []
      };
    },
    enabled: !!facultyId
  });

  return (
    <div className="space-y-8 pb-10">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-gradient-to-br from-indigo-900 to-slate-900 p-8 rounded-3xl text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs uppercase tracking-widest">
            <Zap className="h-4 w-4" />
            Панели идоракунии муовини декан
          </div>
          <h2 className="text-3xl font-black">
            {t("dashboard.welcome")}, {profile?.first_name || "Муовини декан"}!
          </h2>
          <p className="text-indigo-200 font-medium">
            Имрӯз {format(new Date(), "d MMMM yyyy")}. Сатҳи тасдиқи шартномаҳо: <b>85%</b>
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap gap-3">
          <Button asChild size="lg" className="rounded-full bg-indigo-600 hover:bg-indigo-700 border-0 shadow-lg shadow-indigo-500/20">
            <Link to="/vice-dean/approvals">
              <FileCheck className="h-4 w-4 mr-2" />
              Тасдиқи шартномаҳо
            </Link>
          </Button>
        </div>
        <div className="absolute right-[-20px] top-[-20px] w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      <EightBlockGrid>
        {/* Block 1: Pending */}
        <PremiumCard
          title="Дартинтизор"
          description="Шартномаҳои нав"
          icon={AlertCircle}
          iconColor="text-orange-500"
          className="bg-orange-50/30 border-orange-100"
        >
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black text-orange-600">{stats?.pendingContracts || 0}</span>
            <Badge variant="outline" className="bg-orange-100/50 border-orange-200 text-orange-700">Нав</Badge>
          </div>
        </PremiumCard>

        {/* Block 2: Approved */}
        <PremiumCard
          title="Тасдиқшуда"
          description="Шартномаҳои санҷидашуда"
          icon={CheckCircle}
          iconColor="text-emerald-500"
          className="bg-emerald-50/30 border-emerald-100"
        >
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black text-emerald-600">{stats?.approvedContracts || 0}</span>
            <div className="smart-trend-bar w-12 mb-2">
              <span style={{ width: '80%' }} />
            </div>
          </div>
        </PremiumCard>

        {/* Block 3: Students */}
        <PremiumCard
          title="Донишҷӯён"
          description="Шумораи умумии факултет"
          icon={Users}
          iconColor="text-blue-500"
          className="bg-blue-50/30 border-blue-100"
        >
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black text-blue-600">{stats?.totalStudents || 0}</span>
            <Link to="/vice-dean/students" className="text-xs font-bold text-blue-700 flex items-center hover:underline">
              Рӯйхат <ChevronRight className="h-3 w-3 ml-0.5" />
            </Link>
          </div>
        </PremiumCard>

        {/* Block 4: Rejected */}
        <PremiumCard
          title="Радшуда"
          description="Бо камбудиҳо"
          icon={AlertCircle}
          iconColor="text-rose-500"
          className="bg-rose-50/30 border-rose-100"
        >
          <div className="flex items-end justify-between">
            <span className="text-4xl font-black text-rose-600">{stats?.rejectedContracts || 0}</span>
            <Badge variant="outline" className="bg-rose-100/50 border-rose-200 text-rose-700">Бозгашт</Badge>
          </div>
        </PremiumCard>

        {/* Block 5: Activity Feed (Spans 2) */}
        <PremiumCard
          title="Фаъолияти охирин"
          className="lg:col-span-2"
          glass
          actions={
            <Button variant="ghost" size="sm" asChild className="text-xs font-bold font-mono">
              <Link to="/vice-dean/approval-history">HISTORY <Clock className="h-3 w-3 ml-1" /></Link>
            </Button>
          }
        >
          <div className="space-y-4">
            {stats?.recentActivity?.map((act: any) => (
              <div key={act.id} className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                <div className={cn(
                  "w-2 h-10 rounded-full",
                  act.status === 'verified' ? 'bg-emerald-500' : act.status === 'rejected' ? 'bg-rose-500' : 'bg-orange-500'
                )} />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">
                    {act.students?.profile?.first_name} {act.students?.profile?.last_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Ҳолати шартнома: <span className="font-semibold uppercase text-[10px]">{act.status}</span>
                  </p>
                </div>
                <div className="text-[10px] font-bold text-slate-400">
                  {format(new Date(act.updated_at), "HH:mm")}
                </div>
              </div>
            ))}
          </div>
        </PremiumCard>

        {/* Block 6: Quick Stats */}
        <PremiumCard title="Маълумотнома" className="bg-slate-50 border-slate-200">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted-foreground flex items-center gap-1">
                <TrendingUp className="h-3 w-3" /> Суръати кор
              </span>
              <span className="font-bold text-indigo-600">+12%</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-muted-foreground flex items-center gap-1">
                <DollarSign className="h-3 w-3" /> Пардохтҳо
              </span>
              <span className="font-bold text-emerald-600">92%</span>
            </div>
          </div>
        </PremiumCard>

        {/* Block 7: Analytics Link */}
        <PremiumCard
          title="Таҳлил ва Ҳисобот"
          icon={BarChart3}
          iconColor="text-indigo-500"
          className="border-indigo-100"
        >
          <div className="space-y-2">
            <Button variant="outline" className="w-full justify-start h-9 rounded-xl text-xs font-bold" asChild>
              <Link to="/vice-dean/reports"><BarChart3 className="h-3.5 w-3.5 mr-2" /> Ҳисоботи ҳафтаина</Link>
            </Button>
            <Button variant="outline" className="w-full justify-start h-9 rounded-xl text-xs font-bold" asChild>
              <Link to="/vice-dean/performance"><Award className="h-3.5 w-3.5 mr-2" /> Нишондиҳандаҳо</Link>
            </Button>
          </div>
        </PremiumCard>

        {/* Block 8: AI Assistant */}
        <PremiumCard
          title="AI Ёвар"
          description="Тавсияҳои интеллектуалӣ"
          icon={Sparkles}
          iconColor="text-amber-500"
          glass
          className="bg-amber-50/20 border-amber-200/50"
        >
          <p className="text-[10px] text-amber-900/70 leading-relaxed italic">
            "Дар гурӯҳи <b>2501А</b> нишондиҳандаи давомот нисбат ба ҳафтаи гузашта 5% паст шудааст. Тавсия дода мешавад, ки сабабҳоро бо куратор баррасӣ кунед."
          </p>
        </PremiumCard>
      </EightBlockGrid>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}