import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";
import {
  Building,
  Users,
  AlertTriangle,
  CheckCircle,
  Wrench,
  FileText,
  Calendar,
  DollarSign,
} from "lucide-react";

export default function DormitoryManagerDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Fetch dormitory manager data
  const { data: stats } = useQuery({
    queryKey: ["dormitory-manager-stats"],
    queryFn: async () => {
      const [
        { count: totalRooms },
        { data: occupiedRooms },
        { data: maintenanceRequests },
        { data: pendingPayments },
        { data: totalStudents }
      ] = await Promise.all([
        supabase.from("dormitory_rooms").select("*", { count: "exact", head: true }),
        supabase.from("dormitory_assignments").select("*").eq("status", "active"),
        supabase.from("maintenance_requests").select("*").eq("status", "pending"),
        supabase.from("dormitory_payments").select("*").eq("status", "pending"),
        supabase.from("dormitory_assignments").select("*").eq("status", "active")
      ]);

      return {
        totalRooms: totalRooms || 0,
        occupiedRooms: occupiedRooms?.length || 0,
        maintenanceRequests: maintenanceRequests?.length || 0,
        pendingPayments: pendingPayments?.length || 0,
        totalStudents: totalStudents?.length || 0
      };
    }
  });

  const dashboardStats = [
    {
      title: t("dashboard.totalRooms"),
      value: stats?.totalRooms || 0,
      icon: Building,
      color: "text-blue-600"
    },
    {
      title: t("dashboard.occupiedRooms"),
      value: stats?.occupiedRooms || 0,
      icon: Users,
      color: "text-green-600"
    },
    {
      title: t("dashboard.maintenanceRequests"),
      value: stats?.maintenanceRequests || 0,
      icon: AlertTriangle,
      color: "text-orange-600"
    },
    {
      title: t("dashboard.pendingPayments"),
      value: stats?.pendingPayments || 0,
      icon: DollarSign,
      color: "text-red-600"
    }
  ];

  const quickActions = [
    {
      title: t("dashboard.manageRooms"),
      description: t("dashboard.manageRoomsDesc"),
      path: "/dormitory",
      icon: Building
    },
    {
      title: t("dashboard.roomAssignments"),
      description: t("dashboard.roomAssignmentsDesc"),
      path: "/dormitory",
      icon: Users
    },
    {
      title: t("dashboard.maintenance"),
      description: t("dashboard.maintenanceDesc"),
      path: "/dormitory",
      icon: Wrench
    },
    {
      title: t("dashboard.paymentManagement"),
      description: t("dashboard.paymentManagementDesc"),
      path: "/dormitory",
      icon: DollarSign
    },
    {
      title: t("dashboard.dormitoryReports"),
      description: t("dashboard.dormitoryReportsDesc"),
      path: "/dormitory",
      icon: FileText
    },
    {
      title: t("dashboard.scheduleInspections"),
      description: t("dashboard.scheduleInspectionsDesc"),
      path: "/dormitory",
      icon: Calendar
    }
  ];

  return (
    <RoleDashboard
      title={t("dashboard.dormitoryManagerTitle")}
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}