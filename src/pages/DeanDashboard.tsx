import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell, DashboardStat, DashboardSection } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/button";
import {
  Users,
  GraduationCap,
  Building2,
  Award,
  DollarSign,
  CheckCircle,
  AlertCircle,
  BarChart3,
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router-dom";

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

  const dashboardStats: DashboardStat[] = [
    {
      icon: <Users className="h-6 w-6" />,
      title: "Донишҷӯён",
      value: stats?.facultyStudents || 0,
      color: "text-blue-600"
    },
    {
      icon: <GraduationCap className="h-6 w-6" />,
      title: "Омӯзгорон",
      value: stats?.facultyTeachers || 0,
      color: "text-green-600"
    },
    {
      icon: <Building2 className="h-6 w-6" />,
      title: "Гурӯҳҳо",
      value: stats?.facultyGroups || 0,
      color: "text-purple-600"
    },
    {
      icon: <AlertCircle className="h-6 w-6" />,
      title: "Дар интизор",
      value: stats?.pendingApprovals || 0,
      color: "text-orange-600"
    }
  ];

  const sections: DashboardSection[] = [
    {
      id: 1,
      title: "Шартномаҳо",
      description: "Тасдиқи шартномаҳо ва маблағҳо",
      children: (
        <div className="text-center py-8">
          <DollarSign className="h-12 w-12 mx-auto text-muted-foreground opacity-40 mb-3" />
          <p className="text-muted-foreground mb-4">Шартномаҳо ва расомӣ</p>
          <Button variant="default" asChild>
            <Link to="/admin/approval-inbox" className="gap-2">
              <CheckCircle className="h-4 w-4" />
              Идора кунед <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      ),
    },
    {
      id: 2,
      title: "Донишҷӯён",
      description: "Идоракунии донишҷӯёни факултет",
      children: (
        <div className="text-center py-8">
          <Users className="h-12 w-12 mx-auto text-muted-foreground opacity-40 mb-3" />
          <p className="text-muted-foreground mb-4">Рӯйхати донишҷӯён</p>
          <Button variant="default" asChild>
            <Link to="/students" className="gap-2">
              <Users className="h-4 w-4" />
              Намоиш <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      ),
    },
    {
      id: 3,
      title: "Рейтингҳо",
      description: "Назорат ва тасдиқи рейтингҳо",
      children: (
        <div className="text-center py-8">
          <Award className="h-12 w-12 mx-auto text-muted-foreground opacity-40 mb-3" />
          <p className="text-muted-foreground mb-4">Рейтингҳои донишҷӯён</p>
          <Button variant="default" asChild>
            <Link to="/ratings" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              Бозиш <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <DashboardShell
      title="Лавҳаи декан"
      subtitle="Идораи факултет ва донишҷӯён"
      stats={dashboardStats}
      sections={sections}
    />
  );
}