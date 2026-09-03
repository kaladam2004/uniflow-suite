import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "react-i18next";
import { AlertCircle, Users, Wallet } from "lucide-react";
import { AIInsightCard, type QuickInsight } from "@/components/profile360/AIInsightCard";

interface InsightData {
  attendanceRate: number;
  riskCount: number;
  contractProgress: number;
}

export function InsightWidgets() {
  const { t } = useTranslation();

  const { data: insights, isLoading } = useQuery({
    queryKey: ["dashboard-insights"],
    queryFn: async (): Promise<InsightData> => {
      // 1. Attendance Rate for today
      const today = new Date().toISOString().split("T")[0];
      const { data: instances } = await supabase
        .from("lesson_instances")
        .select("id")
        .eq("lesson_date", today);
      
      let attendanceRate = 0;
      if (instances && instances.length > 0) {
        const ids = instances.map(i => i.id);
        const { data: attData } = await supabase
          .from("attendance")
          .select("status")
          .in("lesson_instance_id", ids);
        
        if (attData && attData.length > 0) {
          const present = attData.filter(a => a.status === "present").length;
          attendanceRate = Math.round((present / attData.length) * 100);
        }
      }

      // 2. Risk Count (unresolved high/critical)
      const { count: riskCount } = await supabase
        .from("risk_alerts")
        .select("*", { count: "exact", head: true })
        .eq("is_resolved", false);

      // 3. Contract/Revenue Progress (based on amount + paid_amount)
      const { data: contracts } = await supabase
        .from("student_contracts")
        .select("amount, paid_amount");
      
      let contractProgress = 0;
      if (contracts && contracts.length > 0) {
        const total = contracts.reduce((acc: number, c: any) => acc + (Number(c.amount) || 0), 0);
        const paid = contracts.reduce((acc: number, c: any) => acc + (Number(c.paid_amount) || 0), 0);
        contractProgress = total > 0 ? Math.round((paid / total) * 100) : 0;
      }

      return {
        attendanceRate,
        riskCount: riskCount ?? 0,
        contractProgress,
      };
    }
  });

  const aiPrompt = useMemo(() => {
    if (!insights) return null;
    const dataSummary = [
      `Ҳозирии имрӯза: ${insights.attendanceRate}%`,
      `Огоҳиҳои хатари фаъол: ${insights.riskCount}`,
      `Фоизи ситонии маблағи шартномавӣ: ${insights.contractProgress}%`,
    ].join("\n");
    return `Ту ёрдамчии таҳлилии Smart UMS ҳастӣ. Бе даъвати ягон tool, танҳо дар асоси рақамҳои зерин 2-3 ҷумлаи кӯтоҳи хулосавӣ бо забони тоҷикӣ бинавис — муҳимтарин масъала ва як тавсияи амалӣ. Бе сарлавҳа, бе рӯйхат, танҳо матни равон:\n\n${dataSummary}`;
  }, [insights]);

  const quickInsights: QuickInsight[] = useMemo(() => {
    if (!insights) return [];
    const out: QuickInsight[] = [];
    if (insights.attendanceRate > 0 && insights.attendanceRate < 75) out.push({ text: `Ҳозирии имрӯза танҳо ${insights.attendanceRate}% аст.`, tone: "warning" });
    if (insights.riskCount > 0) out.push({ text: `${insights.riskCount} огоҳии хатари ҳалнашуда мавҷуд аст.`, tone: insights.riskCount > 10 ? "critical" : "warning" });
    if (insights.contractProgress > 0 && insights.contractProgress < 60) out.push({ text: `Фоизи ситонии маблағи шартномавӣ танҳо ${insights.contractProgress}% аст.`, tone: "warning" });
    if (out.length === 0) out.push({ text: "Ҳама нишондиҳандаҳои асосӣ дар доираи мӯътадил қарор доранд.", tone: "good" });
    return out;
  }, [insights]);

  if (isLoading) return <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
    {[1, 2, 3].map(i => <div key={i} className="h-32 bg-muted rounded-xl" />)}
  </div>;

  return (
    <div className="space-y-4">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Attendance Widget */}
      <Card className="overflow-hidden border-none shadow-sm bg-background/50 backdrop-blur-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase">{t("dashboard.todayAttendance")}</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold">{insights?.attendanceRate}%</span>
          </div>
          <Progress value={insights?.attendanceRate} className="h-1.5 mt-3" />
        </CardContent>
      </Card>

      {/* Risk Alert Widget */}
      <Card className="overflow-hidden border-none shadow-sm bg-background/50 backdrop-blur-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase">{t("dashboard.riskAlerts")}</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold">{insights?.riskCount}</span>
            <span className="text-xs text-muted-foreground">{t("dashboard.activeAlerts")}</span>
          </div>
          <div className="flex gap-1 mt-3">
            {[1, 2, 3, 4, 5].map(i => (
              <div 
                key={i} 
                className={`h-1.5 flex-1 rounded-full ${i <= (insights?.riskCount || 0) / 10 ? 'bg-destructive' : 'bg-muted'}`} 
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Finance/Contract Widget */}
      <Card className="overflow-hidden border-none shadow-sm bg-background/50 backdrop-blur-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground uppercase">{t("dashboard.financeStatus")}</CardTitle>
            <Wallet className="h-4 w-4 text-secondary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold">{insights?.contractProgress}%</span>
            <span className="text-xs text-muted-foreground">{t("dashboard.collected")}</span>
          </div>
          <Progress value={insights?.contractProgress} className="h-1.5 mt-3 bg-secondary/20" />
        </CardContent>
      </Card>
    </div>
    <AIInsightCard prompt={aiPrompt} insights={quickInsights} gradientFrom="#4338ca" gradientTo="#7c3aed" />
    </div>
  );
}
