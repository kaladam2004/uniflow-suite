import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  Users,
  FileCheck,
  AlertCircle,
  CheckCircle,
  DollarSign,
  BarChart3,
  Calendar,
  Award,
} from "lucide-react";

export default function ViceDeanDashboard() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();

  // Get faculty ID for this vice dean
  const facultyId = roles.find(r => r.role === 'vice_dean')?.faculty_id;

  // Fetch vice dean data
  const { data: stats } = useQuery({
    queryKey: ["vice-dean-stats", facultyId],
    queryFn: async () => {
      if (!facultyId) return null;

      const [
        { data: pendingContracts },
        { data: approvedContracts },
        { data: rejectedContracts },
        { data: facultyStudents },
        { data: recentActivity }
      ] = await Promise.all([
        supabase
          .from("student_contracts")
          .select("*, students!inner(faculty_id)")
          .eq("students.faculty_id", facultyId)
          .eq("status", "submitted"),
        supabase
          .from("student_contracts")
          .select("*, students!inner(faculty_id)")
          .eq("students.faculty_id", facultyId)
          .eq("status", "verified"),
        supabase
          .from("student_contracts")
          .select("*, students!inner(faculty_id)")
          .eq("students.faculty_id", facultyId)
          .eq("status", "rejected"),
        supabase.from("students").select("*").eq("faculty_id", facultyId),
        supabase
          .from("student_contracts")
          .select("*, students!inner(faculty_id, profile:profiles(first_name, last_name))")
          .eq("students.faculty_id", facultyId)
          .order("updated_at", { ascending: false })
          .limit(5)
      ]);

      return {
        pendingContracts: pendingContracts?.length || 0,
        approvedContracts: approvedContracts?.length || 0,
        rejectedContracts: rejectedContracts?.length || 0,
        totalStudents: facultyStudents?.length || 0,
        recentActivity: recentActivity || []
      };
    },
    enabled: !!facultyId
  });

  const dashboardStats = [
    {
      title: t("dashboard.pendingApprovals"),
      value: stats?.pendingContracts || 0,
      icon: AlertCircle,
      color: "text-orange-600"
    },
    {
      title: t("dashboard.approvedContracts"),
      value: stats?.approvedContracts || 0,
      icon: CheckCircle,
      color: "text-green-600"
    },
    {
      title: t("dashboard.rejectedContracts"),
      value: stats?.rejectedContracts || 0,
      icon: FileCheck,
      color: "text-red-600"
    },
    {
      title: t("dashboard.facultyStudents"),
      value: stats?.totalStudents || 0,
      icon: Users,
      color: "text-blue-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.reviewContracts"),
      description: t("dashboard.reviewContractsDesc"),
      path: "/admin/approval-inbox",
      icon: FileCheck,
      variant: "default" as const
    },
    {
      title: t("dashboard.contractReports"),
      description: t("dashboard.contractReportsDesc"),
      path: "/contracts",
      icon: BarChart3
    },
    {
      title: t("dashboard.studentManagement"),
      description: t("dashboard.studentManagementDesc"),
      path: "/students",
      icon: Users
    },
    {
      title: t("dashboard.academicCalendar"),
      description: t("dashboard.academicCalendarDesc"),
      path: "/schedule",
      icon: Calendar
    },
    {
      title: t("dashboard.qualityMetrics"),
      description: t("dashboard.qualityMetricsDesc"),
      path: "/ratings",
      icon: Award
    },
    {
      title: t("dashboard.financialReports"),
      description: t("dashboard.financialReportsDesc"),
      path: "/contracts",
      icon: DollarSign
    }
  ];

  // Format recent activity
  const recentActivity = stats?.recentActivity?.map((contract: any) => ({
    id: contract.id,
    title: `${contract.students?.profile?.first_name} ${contract.students?.profile?.last_name}`,
    description: `Contract ${contract.contract_number} - ${contract.status}`,
    timestamp: new Date(contract.updated_at).toLocaleDateString(),
    type: (contract.status === "verified" ? "success" :
           contract.status === "rejected" ? "error" : "info") as "success" | "error" | "info" | "warning"
  }));

  return (
    <RoleDashboard
      title={t("dashboard.viceDeanTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
      recentActivity={recentActivity}
    />
  );
}