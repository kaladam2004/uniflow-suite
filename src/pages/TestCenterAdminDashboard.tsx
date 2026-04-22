import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  TestTube,
  Users,
  Calendar,
  AlertTriangle,
  CheckCircle,
  FileText,
  BarChart3,
  Settings,
} from "lucide-react";

export default function TestCenterAdminDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch test center admin data
  const { data: stats } = useQuery({
    queryKey: ["test-center-admin-stats"],
    queryFn: async () => {
      const [
        { count: totalTests },
        { data: scheduledTests },
        { data: completedTests },
        { data: testCenters },
        { data: pendingApprovals }
      ] = await Promise.all([
        supabase.from("tests").select("*", { count: "exact", head: true }),
        supabase.from("tests").select("*").gte("scheduled_date", new Date().toISOString().split('T')[0]).order("scheduled_date").limit(5),
        supabase.from("test_results").select("*"),
        supabase.from("test_centers").select("*").eq("is_active", true),
        supabase.from("test_approvals").select("*").eq("status", "pending")
      ]);

      return {
        totalTests: totalTests || 0,
        scheduledTests: scheduledTests?.length || 0,
        completedTests: completedTests?.length || 0,
        activeCenters: testCenters?.length || 0,
        pendingApprovals: pendingApprovals?.length || 0
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.totalTests"),
      value: stats?.totalTests || 0,
      icon: TestTube,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.scheduledTests"),
      value: stats?.scheduledTests || 0,
      icon: Calendar,
      color: "text-orange-600"
    },
    {
      title: t("dashboard.completedTests"),
      value: stats?.completedTests || 0,
      icon: CheckCircle,
      color: "text-green-600"
    },
    {
      title: t("dashboard.pendingApprovals"),
      value: stats?.pendingApprovals || 0,
      icon: AlertTriangle,
      color: "text-red-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.manageTests"),
      description: t("dashboard.manageTestsDesc"),
      path: "/test-center",
      icon: TestTube
    },
    {
      title: t("dashboard.testScheduling"),
      description: t("dashboard.testSchedulingDesc"),
      path: "/test-center",
      icon: Calendar
    },
    {
      title: t("dashboard.centerManagement"),
      description: t("dashboard.centerManagementDesc"),
      path: "/test-center",
      icon: Settings
    },
    {
      title: t("dashboard.approvalProcess"),
      description: t("dashboard.approvalProcessDesc"),
      path: "/test-center",
      icon: CheckCircle
    },
    {
      title: t("dashboard.testResults"),
      description: t("dashboard.testResultsDesc"),
      path: "/results",
      icon: FileText
    },
    {
      title: t("dashboard.testReports"),
      description: t("dashboard.testReportsDesc"),
      path: "/test-center",
      icon: BarChart3
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.testCenterAdminTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}