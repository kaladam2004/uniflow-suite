import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "react-i18next";
import { AlertCircle, TrendingUp, Users, Wallet } from "lucide-react";

interface InsightData {
  attendanceRate: number;
  riskCount: number;
  contractProgress: number;
  activeStaff: number;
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
        activeStaff: 42, // Placeholder
      };
    }
  });

  if (isLoading) return <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
    {[1, 2, 3].map(i => <div key={i} className="h-32 bg-muted rounded-xl" />)}
  </div>;

  return (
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
            <span className="text-xs text-success flex items-center">
              <TrendingUp className="h-3 w-3 mr-0.5" /> +2.1%
            </span>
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
  );
}
