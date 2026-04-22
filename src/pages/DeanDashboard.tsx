import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  Users,
  GraduationCap,
  Building2,
  Award,
  DollarSign,
  CheckCircle,
  AlertCircle,
  BarChart3,
} from "lucide-react";

export default function DeanDashboard() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();

  // Get faculty ID for this dean
  const facultyId = roles.find(r => r.role === 'dean')?.faculty_id;

  // Fetch dean-specific data
  const { data: stats } = useQuery({
    queryKey: ["dean-stats", facultyId],
    queryFn: async () => {
      if (!facultyId) return null;

      const [
        { count: facultyStudents },
        { count: facultyTeachers },
        { count: facultyGroups },
        { data: contracts },
        { data: pendingApprovals }
      ] = await Promise.all([
        supabase.from("students").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("faculty_id", facultyId),
        supabase.from("groups").select("*", { count: "exact", head: true }).eq("faculty_id", facultyId),
        supabase
          .from("student_contracts")
          .select("status, amount, paid_amount, students!inner(faculty_id)")
          .eq("students.faculty_id", facultyId),
        supabase
          .from("student_contracts")
          .select("*, students!inner(faculty_id)")
          .eq("students.faculty_id", facultyId)
          .eq("status", "submitted")
      ]);

      const totalRevenue = contracts?.reduce((sum, c) => sum + (c.amount || 0), 0) || 0;

      return {
        facultyStudents: facultyStudents || 0,
        facultyTeachers: facultyTeachers || 0,
        facultyGroups: facultyGroups || 0,
        totalRevenue,
        pendingApprovals: pendingApprovals?.length || 0
      };
    },
    enabled: !!facultyId
  });

  const dashboardStats = [
    {
      title: t("dashboard.facultyStudents"),
      value: stats?.facultyStudents || 0,
      icon: Users,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.facultyTeachers"),
      value: stats?.facultyTeachers || 0,
      icon: GraduationCap,
      color: "text-green-600"
    },
    {
      title: t("dashboard.facultyGroups"),
      value: stats?.facultyGroups || 0,
      icon: Building2,
      color: "text-purple-600"
    },
    {
      title: t("dashboard.pendingApprovals"),
      value: stats?.pendingApprovals || 0,
      icon: AlertCircle,
      color: "text-orange-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.manageStudents"),
      description: t("dashboard.manageStudentsDesc"),
      path: "/students",
      icon: Users
    },
    {
      title: t("dashboard.facultyGroups"),
      description: t("dashboard.facultyGroupsDesc"),
      path: "/admin/groups",
      icon: Building2
    },
    {
      title: t("dashboard.contractApprovals"),
      description: t("dashboard.contractApprovalsDesc"),
      path: "/admin/approval-inbox",
      icon: CheckCircle
    },
    {
      title: t("dashboard.facultyReports"),
      description: t("dashboard.facultyReportsDesc"),
      path: "/ratings",
      icon: BarChart3
    },
    {
      title: t("dashboard.financialOverview"),
      description: t("dashboard.financialOverviewDesc"),
      path: "/contracts",
      icon: DollarSign
    },
    {
      title: t("dashboard.academicPerformance"),
      description: t("dashboard.academicPerformanceDesc"),
      path: "/results",
      icon: Award
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.deanTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}