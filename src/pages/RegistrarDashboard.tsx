import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  FileText,
  Users,
  GraduationCap,
  AlertCircle,
  CheckCircle,
  Calendar,
  BookOpen,
  TrendingUp,
} from "lucide-react";

export default function RegistrarDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch registrar data
  const { data: stats } = useQuery({
    queryKey: ["registrar-stats"],
    queryFn: async () => {
      const [
        { count: totalStudents },
        { data: pendingRegistrations },
        { data: transcriptRequests },
        { data: graduationCandidates },
        { data: activeContracts }
      ] = await Promise.all([
        supabase.from("students").select("*", { count: "exact", head: true }),
        supabase.from("students").select("*").eq("status", "active").is("registration_completed", false),
        supabase.from("transcript_requests").select("*").eq("status", "pending"),
        supabase.from("students").select("*").eq("course", 4).eq("status", "active"), // Assuming 4th year students
        supabase.from("student_contracts").select("*").in("status", ["submitted", "verified"])
      ]);

      return {
        totalStudents: totalStudents || 0,
        pendingRegistrations: pendingRegistrations?.length || 0,
        transcriptRequests: transcriptRequests?.length || 0,
        graduationCandidates: graduationCandidates?.length || 0,
        activeContracts: activeContracts?.length || 0
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.totalStudents"),
      value: stats?.totalStudents || 0,
      icon: Users,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.pendingRegistrations"),
      value: stats?.pendingRegistrations || 0,
      icon: AlertCircle,
      color: "text-orange-600"
    },
    {
      title: t("dashboard.transcriptRequests"),
      value: stats?.transcriptRequests || 0,
      icon: FileText,
      color: "text-purple-600"
    },
    {
      title: t("dashboard.graduationCandidates"),
      value: stats?.graduationCandidates || 0,
      icon: GraduationCap,
      color: "text-green-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.studentRegistration"),
      description: t("dashboard.studentRegistrationDesc"),
      path: "/registrar",
      icon: Users
    },
    {
      title: t("dashboard.transcriptManagement"),
      description: t("dashboard.transcriptManagementDesc"),
      path: "/transcript",
      icon: FileText
    },
    {
      title: t("dashboard.contractVerification"),
      description: t("dashboard.contractVerificationDesc"),
      path: "/contracts",
      icon: CheckCircle
    },
    {
      title: t("dashboard.graduationProcess"),
      description: t("dashboard.graduationProcessDesc"),
      path: "/registrar",
      icon: GraduationCap
    },
    {
      title: t("dashboard.academicRecords"),
      description: t("dashboard.academicRecordsDesc"),
      path: "/journal",
      icon: BookOpen
    },
    {
      title: t("dashboard.registrationReports"),
      description: t("dashboard.registrationReportsDesc"),
      path: "/registrar",
      icon: TrendingUp
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.registrarTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}