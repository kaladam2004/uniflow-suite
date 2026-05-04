import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Building2, Users, AlertTriangle, DollarSign, Wrench, FileText, Calendar, BedDouble, ClipboardList } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DormitoryManagerDashboard() {
  const navigate = useNavigate();

  const { data: stats } = useQuery({
    queryKey: ["dormitory-manager-stats"],
    queryFn: async () => {
      const [
        { count: totalRooms },
        { count: occupiedBeds },
        { count: freeBeds },
        { count: maintenanceBeds },
        { count: pendingApplications },
        { count: activeResidents },
      ] = await Promise.all([
        supabase.from("dorm_rooms").select("id", { count: "exact", head: true }),
        supabase.from("dorm_beds").select("id", { count: "exact", head: true }).eq("status", "occupied"),
        supabase.from("dorm_beds").select("id", { count: "exact", head: true }).eq("status", "free"),
        supabase.from("dorm_beds").select("id", { count: "exact", head: true }).eq("status", "maintenance"),
        supabase
          .from("dorm_applications")
          .select("id", { count: "exact", head: true })
          .in("status", ["submitted", "under_review", "waitlisted"])
          .is("deleted_at", null),
        supabase.from("dorm_allocations").select("id", { count: "exact", head: true }).eq("is_active", true),
      ]);
      return {
        totalRooms:          totalRooms          ?? 0,
        occupiedBeds:        occupiedBeds        ?? 0,
        freeBeds:            freeBeds            ?? 0,
        maintenanceBeds:     maintenanceBeds     ?? 0,
        pendingApplications: pendingApplications ?? 0,
        activeResidents:     activeResidents     ?? 0,
      };
    },
  });

  const statCards = [
    { label: "Ҳуҷраҳо (ҷамъ)",      value: stats?.totalRooms          ?? 0, icon: Building2,    color: "text-blue-600"   },
    { label: "Ҷойҳои банд",          value: stats?.occupiedBeds        ?? 0, icon: BedDouble,    color: "text-rose-600"   },
    { label: "Ҷойҳои холӣ",         value: stats?.freeBeds            ?? 0, icon: BedDouble,    color: "text-green-600"  },
    { label: "Дархостҳои нав",       value: stats?.pendingApplications ?? 0, icon: ClipboardList, color: "text-amber-600" },
    { label: "Сокинони фаъол",       value: stats?.activeResidents     ?? 0, icon: Users,        color: "text-violet-600" },
    { label: "Таъмирдар",            value: stats?.maintenanceBeds     ?? 0, icon: AlertTriangle, color: "text-orange-600"},
  ];

  const quickActions = [
    { title: "Идораи ҳуҷраҳо",       desc: "Ҳуҷраҳо ва ҷойҳоро идора кунед",      path: "/dormitory-manager/rooms",        icon: Building2    },
    { title: "Сокинон",              desc: "Рӯйхати сокинони ҳозира",             path: "/dormitory-manager/residents",    icon: Users        },
    { title: "Дархостҳо",           desc: "Дархостҳои нав барои тасдиқ",         path: "/dormitory-manager/applications", icon: ClipboardList },
    { title: "Пардохтҳо",           desc: "Назорати пардохти хобгоҳ",            path: "/dormitory-manager/payments",     icon: DollarSign   },
    { title: "Гузоришот",           desc: "Рӯйхати ариза ва ҳолати умумӣ",       path: "/dormitory-manager/applications", icon: FileText     },
    { title: "Биноҳо",              desc: "Идораи биноҳои хобгоҳ",              path: "/dormitory-manager/buildings",    icon: Calendar     },
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Панели мудири хобгоҳ</h1>
        <p className="text-sm text-muted-foreground">Системаи идоракунии хобгоҳ — панели шумо</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">{s.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <s.icon className={`h-4 w-4 ${s.color}`} />
                <span className="text-2xl font-bold">{s.value}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Амалҳои зуд</CardTitle>
          <p className="text-sm text-muted-foreground">Амалҳои зуд барои корҳои ҳаррӯза</p>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((a) => (
              <button
                key={a.title}
                onClick={() => navigate(a.path)}
                className="flex items-center justify-between rounded-lg border border-border p-4 text-left transition hover:border-primary hover:bg-muted/40 group"
              >
                <div className="flex items-center gap-3">
                  <span className="rounded-md bg-primary/10 p-2 text-primary group-hover:bg-primary group-hover:text-white transition">
                    <a.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold">{a.title}</div>
                    <div className="text-xs text-muted-foreground">{a.desc}</div>
                  </div>
                </div>
                <span className="text-muted-foreground group-hover:text-primary transition">→</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
