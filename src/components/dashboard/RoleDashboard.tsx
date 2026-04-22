import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="text-muted-foreground">
            {t("dashboard.welcome")}
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              {stat.change && (
                <p className="text-xs text-muted-foreground">
                  {stat.change}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>{t("dashboard.quickActions")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((action, index) => (
              <Button
                key={index}
                variant={action.variant || "outline"}
                className="h-auto p-4 flex flex-col items-start space-y-2"
                asChild
              >
                <a href={action.path}>
                  <div className="flex items-center space-x-2">
                    <action.icon className="h-5 w-5" />
                    <span className="font-medium">{action.title}</span>
                  </div>
                  <p className="text-sm text-muted-foreground text-left">
                    {action.description}
                  </p>
                </a>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      {recentActivity && recentActivity.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.recentActivity")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-start space-x-4">
                  <div className={`p-2 rounded-full ${
                    activity.type === "success" ? "bg-green-100 text-green-600" :
                    activity.type === "warning" ? "bg-yellow-100 text-yellow-600" :
                    activity.type === "error" ? "bg-red-100 text-red-600" :
                    "bg-blue-100 text-blue-600"
                  }`}>
                    {activity.type === "success" ? <CheckCircle2 className="h-4 w-4" /> :
                     activity.type === "warning" ? <AlertCircle className="h-4 w-4" /> :
                     activity.type === "error" ? <AlertCircle className="h-4 w-4" /> :
                     <Clock className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium">{activity.title}</p>
                    <p className="text-sm text-muted-foreground">{activity.description}</p>
                    <p className="text-xs text-muted-foreground">{activity.timestamp}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}