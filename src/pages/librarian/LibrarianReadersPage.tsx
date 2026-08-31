import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Download, Search, TrendingUp, ArrowUpRight, X } from "lucide-react";

const ROLE_LABEL: Record<string, string> = {
  student: "Донишҷӯ",
  teacher: "Омӯзгор",
  librarian: "Китобдор",
  dean: "Декан",
  vice_dean: "Муовини декан",
  head_of_department: "Мудири кафедра",
  curator: "Куратор",
  parent: "Волидайн",
  registrar: "Регистратор",
  dormitory_manager: "Мудири хобгоҳ",
  exam_manager: "Менеҷери имтиҳон",
  test_center_admin: "Маъмури маркази тест",
  rector: "Ректор",
  academic_council: "Шӯрои илмӣ",
  super_admin: "Супер-маъмур",
};

export default function LibrarianReadersPage() {
  const [search, setSearch] = useState("");

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["librarian-readers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_download_logs")
        .select("user_id, downloaded_at, books(title)")
        .order("downloaded_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return data ?? [];
    },
  });

  const userIds = useMemo(() => [...new Set((rows as any[]).map((r) => r.user_id).filter(Boolean))], [rows]);

  // book_download_logs.user_id has no declared FK to profiles (only book_id_fkey
  // is real), so an embedded profiles(...) select would fail — resolved as a
  // separate query, same pattern used elsewhere in this codebase (see
  // ExamSessionsPage.tsx's loadTeachers).
  const { data: profiles = [] } = useQuery({
    queryKey: ["librarian-readers-profiles", userIds],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", userIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  // Roles live in the separate user_roles table, not on profiles. A user can
  // technically hold multiple active roles; the first one found is used for
  // the display badge.
  const { data: roleRows = [] } = useQuery({
    queryKey: ["librarian-readers-roles", userIds],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds)
        .is("revoked_at", null);
      if (error) throw error;
      return data ?? [];
    },
  });

  const profileMap = useMemo(() => new Map((profiles as any[]).map((p) => [p.user_id, p])), [profiles]);
  const roleMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of roleRows as any[]) {
      if (!m.has(r.user_id)) m.set(r.user_id, r.role);
    }
    return m;
  }, [roleRows]);

  const aggregated = useMemo(() => {
    const map: Record<string, { id: string; name: string; role?: string; count: number; lastAt: string; lastBook: string }> = {};
    (rows as any[]).forEach((r) => {
      const id = r.user_id;
      const profile = profileMap.get(id);
      const name = profile ? `${profile.last_name ?? ""} ${profile.first_name ?? ""}`.trim() : "Номаълум";
      if (!map[id]) {
        map[id] = { id, name: name || "Номаълум", role: roleMap.get(id), count: 0, lastAt: r.downloaded_at, lastBook: r.books?.title ?? "—" };
      }
      map[id].count++;
      if (new Date(r.downloaded_at) > new Date(map[id].lastAt)) {
        map[id].lastAt = r.downloaded_at;
        map[id].lastBook = r.books?.title ?? "—";
      }
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [rows, profileMap, roleMap]);

  const filtered = aggregated.filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()));

  const stats = useMemo(() => {
    const now = Date.now();
    const dl30 = (rows as any[]).filter((r) => now - new Date(r.downloaded_at).getTime() < 30 * 86400000);
    const active30 = new Set(dl30.map((r) => r.user_id)).size;
    return {
      readers: aggregated.length,
      active30,
      totalDl: rows.length,
      avg: aggregated.length ? Math.round((rows.length / aggregated.length) * 10) / 10 : 0,
    };
  }, [aggregated, rows]);

  const mainStats = [
    { label: "Ҳамаи хонандагон", value: stats.readers, icon: Users, color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
    { label: "Фаъол — 30 рӯз", value: stats.active30, icon: TrendingUp, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Зеркашии умумӣ", value: stats.totalDl, icon: Download, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Миёна ба хонанда", value: stats.avg, icon: ArrowUpRight, color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Хонандагони китобхона</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати истифодабарандагон бо омори зеркашӣ</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                {isLoading ? <Skeleton className="h-5 w-8" /> : s.value}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Readers Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Users className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Хонандагон аз рӯи фаъолнокӣ
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex items-center gap-2 p-1.5 rounded-xl w-full sm:w-[220px]" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
            <Search className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder="Ҷустуҷӯи хонанда..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-6 text-[12.5px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }}
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} className="flex items-center flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="px-5 py-3.5">
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Хонанда ёфт нашуд</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}>
                  <th className="text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest w-10" style={{ color: "hsl(var(--muted-foreground))" }}>#</th>
                  <th className="text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Хонанда</th>
                  <th className="text-left px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Нақш</th>
                  <th className="text-left px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Китоби охирин</th>
                  <th className="text-left px-4 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи охирин</th>
                  <th className="text-right px-5 py-3 text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Зеркашӣ</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                {filtered.slice(0, 100).map((r, i) => (
                  <tr
                    key={r.id}
                    className="transition-colors"
                    onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    <td className="px-5 py-4 text-xs font-black" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</td>
                    <td className="px-5 py-4 font-bold" style={{ color: "hsl(var(--foreground))" }}>{r.name}</td>
                    <td className="px-4 py-4">
                      {r.role ? (
                        <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                          {ROLE_LABEL[r.role] ?? r.role}
                        </Badge>
                      ) : "—"}
                    </td>
                    <td className="px-4 py-4 text-xs font-bold max-w-[180px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{r.lastBook}</td>
                    <td className="px-4 py-4 text-xs font-bold" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {new Date(r.lastAt).toLocaleDateString("ru-RU")}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <span className="text-lg font-black" style={{ color: "hsl(var(--primary))" }}>{r.count}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
