import { useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { Users, ShieldCheck, Search, ExternalLink, X, Building2 } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

const ROLE_LABEL: Partial<Record<AppRole, string>> = {
  dean: "Декан", vice_dean: "Муовини декан", head_of_department: "Мудири кафедра",
  teacher: "Омӯзгор", curator: "Куратор",
};
const ROLE_BG: Partial<Record<AppRole, { bg: string; color: string }>> = {
  dean:               { bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" },
  vice_dean:          { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  head_of_department: { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)"  },
  teacher:            { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  curator:            { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)" },
};

interface TeacherRow {
  userId: string; fullName: string; role: AppRole;
  departmentName: string | null; email: string | null; avatarUrl: string | null;
}

export default function DeanTeachersPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const { data: teachers = [], isLoading } = useQuery({
    queryKey: ["dean-faculty-teachers", facultyId],
    enabled: !!facultyId,
    queryFn: async () => {
      const { data: rolesData, error } = await supabase
        .from("user_roles").select("user_id, role, department_id")
        .eq("faculty_id", facultyId!)
        .in("role", ["teacher", "head_of_department", "vice_dean", "dean", "curator"])
        .is("revoked_at", null).limit(500);
      if (error) throw error;
      if (!rolesData || rolesData.length === 0) return [];

      const userIds = rolesData.map((r) => r.user_id);
      const depIds = [...new Set(rolesData.map((r) => r.department_id).filter((x): x is string => !!x))];

      const [{ data: profs }, { data: deps }] = await Promise.all([
        supabase.from("profiles").select("user_id, first_name, last_name, email, avatar_url").in("user_id", userIds),
        depIds.length > 0 ? supabase.from("departments").select("id, name_tg").in("id", depIds) : Promise.resolve({ data: [] }),
      ]);
      const pMap = new Map((profs ?? []).map((p) => [p.user_id, p]));
      const dMap = new Map((deps ?? []).map((d) => [d.id, d.name_tg]));

      return rolesData.map((r): TeacherRow => {
        const p = pMap.get(r.user_id);
        return {
          userId: r.user_id,
          fullName: [p?.last_name, p?.first_name].filter(Boolean).join(" ") || "—",
          role: r.role,
          departmentName: r.department_id ? dMap.get(r.department_id) ?? null : null,
          email: p?.email ?? null,
          avatarUrl: p?.avatar_url ?? null,
        };
      });
    },
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return teachers.filter((t) => {
      const matchesSearch = !q || t.fullName.toLowerCase().includes(q) || (t.departmentName ?? "").toLowerCase().includes(q);
      return matchesSearch && (roleFilter === "all" || t.role === roleFilter);
    });
  }, [teachers, search, roleFilter]);

  const stats = useMemo(() => ({
    total: teachers.length,
    teachers: teachers.filter((t) => t.role === "teacher").length,
    heads: teachers.filter((t) => t.role === "head_of_department").length,
    curators: teachers.filter((t) => t.role === "curator").length,
  }), [teachers]);

  const roleOptions: AppRole[] = ["teacher", "head_of_department", "curator", "dean", "vice_dean"];
  const presentRoles = roleOptions.filter((r) => teachers.some((t) => t.role === r));

  return (
    <div className="space-y-5 w-full">

      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҳайати таълимӣ</h1>
          {!isLoading && <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{stats.total} нафар</span>}
        </div>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Мудирияти кадрҳои илмӣ-таълимӣ ва сохтори кафедраҳо</p>
      </div>

      {!isLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: Users, label: "Ҳайати кулл", value: stats.total },
            { icon: ShieldCheck, label: "Омӯзгорон", value: stats.teachers },
            { icon: Building2, label: "Мудирони кафедра", value: stats.heads },
            { icon: Users, label: "Кураторҳо", value: stats.curators },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <s.icon style={{ width: 15, height: 15, color: "hsl(258 76% 50%)" }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[22px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input type="text" placeholder="Ном ё кафедра..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
          </div>
          {search && (
            <button type="button" onClick={() => setSearch("")} className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button type="button" onClick={() => setRoleFilter("all")}
            className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
            style={roleFilter === "all" ? { background: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
            Ҳама
          </button>
          {presentRoles.map((r) => {
            const rl = ROLE_BG[r]!;
            const isOn = roleFilter === r;
            return (
              <button key={r} type="button" onClick={() => setRoleFilter(isOn ? "all" : r)}
                className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
                style={isOn ? { background: rl.bg, color: rl.color, border: `1px solid ${rl.color}44` } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                {ROLE_LABEL[r]}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{search || roleFilter !== "all" ? "Корманд ёфт нашуд" : "Кормандон мавҷуд нестанд"}</p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden shadow-sm" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b transition-colors" style={{ borderBottomColor: "hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
                  <th className="h-10 px-4 align-middle text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Корманд</th>
                  <th className="h-10 px-4 align-middle text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Нақш</th>
                  <th className="h-10 px-4 align-middle text-[11.5px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Почтаи электронӣ</th>
                  <th className="h-10 px-4 align-middle text-[11.5px] font-semibold uppercase tracking-wider text-right" style={{ color: "hsl(var(--muted-foreground))" }}>Кафедра</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const rl = ROLE_BG[t.role] ?? { bg: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" };
                  return (
                    <tr key={`${t.userId}-${t.role}`}
                      className="group cursor-pointer transition-colors border-b last:border-0 hover:bg-[hsl(var(--muted)/0.2)]"
                      style={{ borderBottomColor: "hsl(var(--border))" }}
                      onClick={() => navigate(`/${base}/teachers/${t.userId}`)}>
                      <td className="p-4 align-middle">
                        <div className="flex items-center gap-3.5">
                          <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                            {t.avatarUrl && <AvatarImage src={t.avatarUrl} className="object-cover" />}
                            <AvatarFallback className="rounded-xl text-[11px] font-bold" style={{ background: rl.bg, color: rl.color }}>{initials(t.fullName.split(" ")[0] ?? null, t.fullName.split(" ")[1] ?? null)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t.fullName}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 align-middle">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0" style={{ background: rl.bg, color: rl.color }}>{ROLE_LABEL[t.role] ?? t.role}</span>
                      </td>
                      <td className="p-4 align-middle">
                        <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {t.email ?? "—"}
                        </p>
                      </td>
                      <td className="p-4 align-middle text-right">
                        <div className="flex items-center justify-end gap-3">
                          <p className="text-[12.5px] truncate max-w-[250px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {t.departmentName ?? "—"}
                          </p>
                          <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
