import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  GraduationCap,
  Building2,
  TrendingUp,
  ShieldOff,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface Stats {
  faculties: number;
  departments: number;
  groups: number;
  users: number;
}

export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { profile, primaryRole, roles } = useAuth();
  const [stats, setStats] = useState<Stats>({ faculties: 0, departments: 0, groups: 0, users: 0 });

  useEffect(() => {
    // Role-based redirection logic
    if (primaryRole) {
      const redirectMap: Record<string, string> = {
        student: "/student-profile",
        teacher: "/teacher-profile",
        curator: "/curator-dashboard",
        parent: "/parent-portal",
        head_of_department: "/head-of-department",
        registrar: "/registrar",
        librarian: "/library",
        dormitory_manager: "/dormitory",
        exam_manager: "/exams",
        test_center_admin: "/test-center",
      };

      const redirectPath = redirectMap[primaryRole];
      // Only redirect if NOT a super_admin or rector (they use the overview)
      if (redirectPath && !["super_admin", "rector", "academic_council"].includes(primaryRole)) {
        navigate(redirectPath, { replace: true });
        return;
      }
    }

    void (async () => {
      const today = new Date();
      const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
      const todayWeekday = weekdays[today.getDay()];

      const [{ count: facCount }, { count: depCount }, { count: grpCount }, { count: todayCount }] = await Promise.all([
        supabase.from("faculties").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("departments").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("groups").select("*", { count: "exact", head: true }).is("deleted_at", null),
        supabase.from("schedule_lessons").select("*", { count: "exact", head: true }).is("deleted_at", null).eq("weekday", todayWeekday),
      ]);
      setStats({
        faculties: facCount ?? 0,
        departments: depCount ?? 0,
        groups: grpCount ?? 0,
        users: todayCount ?? 0,
      });
    })();
  }, [primaryRole, navigate]);

  const fullName = [profile?.last_name, profile?.first_name].filter(Boolean).join(" ") || profile?.email;

  if (roles.length === 0) {
    return (
      <div className="max-w-2xl mx-auto mt-12">
        <Card className="border-warning/40">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-warning/15 text-warning flex items-center justify-center">
                <ShieldOff className="h-5 w-5" />
              </div>
              <CardTitle>{t("dashboard.noRoleTitle")}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{t("dashboard.noRoleDescription")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statCards = [
    {
      label: t("nav.faculties"),
      value: stats.faculties,
      icon: Building2,
      gradient: "from-primary/10 to-primary/5",
      iconColor: "text-primary",
    },
    {
      label: t("nav.departments"),
      value: stats.departments,
      icon: GraduationCap,
      gradient: "from-secondary/10 to-secondary/5",
      iconColor: "text-secondary",
    },
    {
      label: t("nav.groups"),
      value: stats.groups,
      icon: Users,
      gradient: "from-accent/15 to-accent/5",
      iconColor: "text-accent-foreground",
    },
    {
      label: t("dashboard.todayClasses"),
      value: stats.users,
      icon: TrendingUp,
      gradient: "from-success/10 to-success/5",
      iconColor: "text-success",
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Welcome banner */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-hero p-6 md:p-8 text-primary-foreground shadow-elegant">
        <div className="ums-accent-strip absolute top-0 left-0 right-0" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              <span className="text-xs uppercase tracking-wider text-primary-foreground/80">
                SMART UMS
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">
              {t("dashboard.welcome")}, {fullName}
            </h1>
            {primaryRole && (
              <Badge variant="secondary" className="bg-accent text-accent-foreground border-0">
                {t(`roles.${primaryRole}`)}
              </Badge>
            )}
          </div>
        </div>
        <div className="absolute -right-12 -bottom-12 h-48 w-48 rounded-full bg-primary-glow/20 blur-3xl" />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <Card key={s.label} className={`bg-gradient-to-br ${s.gradient} border-border/60`}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {s.label}
                  </p>
                  <p className="text-3xl font-bold mt-2">{s.value}</p>
                </div>
                <div className={`h-10 w-10 rounded-md bg-background/80 flex items-center justify-center ${s.iconColor}`}>
                  <s.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Roles overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("nav.roles")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <Badge key={r.id} variant="outline" className="text-xs">
                {t(`roles.${r.role}`)}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
