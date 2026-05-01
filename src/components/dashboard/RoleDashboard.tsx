import { useTranslation } from "react-i18next";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { EightBlockGrid } from "@/components/dashboard/EightBlockGrid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Users,
  GraduationCap,
  Building2,
  TrendingUp,
  BookOpen,
  CalendarDays,
  CreditCard,
  Bell,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  BarChart3,
  Settings,
  UserCheck,
  Award,
  Home,
  TestTube,
  Library,
  Calculator,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

interface RoleDashboardProps {
  title: string;
  stats: Array<{
    title: string;
    value: string | number;
    change?: string;
    icon: React.ElementType;
    color: string;
  }>;
  quickActions: Array<{
    title: string;
    description: string;
    path: string;
    icon: React.ElementType;
    variant?: "default" | "secondary" | "outline";
  }>;
  recentActivity?: Array<{
    id: string;
    title: string;
    description: string;
    timestamp: string;
    type: "info" | "success" | "warning" | "error";
  }>;
}

export function RoleDashboard({ title, stats, quickActions, recentActivity }: RoleDashboardProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-8 pb-10 animate-in fade-in duration-500">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-800 to-slate-900 p-8 text-white shadow-xl">
        <div className="relative z-10 space-y-3">
          <div className="flex items-center gap-2 text-slate-400 font-bold text-xs uppercase tracking-widest">
            <TrendingUp className="h-4 w-4 text-amber-500" />
            Панели идоракунии Smart UMS
          </div>
          <h1 className="smart-page-h1 text-white border-none pb-0">{title}</h1>
          <p className="text-slate-400 text-sm font-medium">Система дар ҳолати муқаррарӣ кор мекунад</p>
        </div>
        <div className="absolute -right-12 -bottom-12 h-64 w-64 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
      </div>

      {/* Stats Grid */}
      <EightBlockGrid>
        {stats.map((stat, index) => (
          <PremiumCard key={index} title={stat.title} icon={stat.icon} iconColor={stat.color}>
            <div className="flex items-end justify-between">
              <span className="text-3xl font-black">{stat.value}</span>
              {stat.change && (
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-100 text-[10px] font-bold">
                  {stat.change}
                </Badge>
              )}
            </div>
          </PremiumCard>
        ))}
      </EightBlockGrid>

      {/* Quick Actions & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-xl font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <Settings className="h-5 w-5 text-indigo-500" />
            {t("dashboard.quickActions")}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {quickActions.map((action, index) => (
              <Button
                key={index}
                variant="outline"
                className="h-auto p-5 flex flex-col items-start space-y-2 rounded-3xl border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-all group"
                asChild
              >
                <a href={action.path}>
                  <div className="flex items-center space-x-3">
                    <div className="p-2 rounded-xl bg-slate-100 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <action.icon className="h-5 w-5" />
                    </div>
                    <span className="font-bold text-slate-700 group-hover:text-indigo-600 transition-colors">{action.title}</span>
                  </div>
                  <p className="text-xs text-slate-400 text-left leading-relaxed">
                    {action.description}
                  </p>
                </a>
              </Button>
            ))}
          </div>
        </div>

        {recentActivity && recentActivity.length > 0 && (
          <div className="space-y-6">
            <h2 className="text-xl font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
              <Clock className="h-5 w-5 text-indigo-500" />
              {t("dashboard.recentActivity")}
            </h2>
            <PremiumCard className="p-4 space-y-4">
              {recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-start space-x-4 p-2 rounded-2xl hover:bg-slate-50 transition-colors">
                  <div className={cn(
                    "p-2 rounded-xl shrink-0",
                    activity.type === "success" ? "bg-emerald-100 text-emerald-600" :
                    activity.type === "warning" ? "bg-amber-100 text-amber-600" :
                    activity.type === "error" ? "bg-rose-100 text-rose-600" :
                    "bg-blue-100 text-blue-600"
                  )}>
                    {activity.type === "success" ? <CheckCircle2 className="h-4 w-4" /> :
                     activity.type === "warning" ? <AlertCircle className="h-4 w-4" /> :
                     activity.type === "error" ? <AlertCircle className="h-4 w-4" /> :
                     <Clock className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">{activity.title}</p>
                    <p className="text-xs text-slate-500 line-clamp-2">{activity.description}</p>
                    <p className="text-[10px] font-black text-slate-400 mt-1 uppercase tracking-tighter">{activity.timestamp}</p>
                  </div>
                </div>
              ))}
            </PremiumCard>
          </div>
        )}
      </div>
    </div>
  );
}