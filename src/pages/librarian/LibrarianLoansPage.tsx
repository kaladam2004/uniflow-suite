import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BookOpen, Download, Users, Search, Clock, BookMarked, X } from "lucide-react";

// Real app_role enum values only (see src/integrations/supabase/types.ts) — there is
// no separate "admin" role, only "super_admin". Only roles plausible for someone to
// have downloaded a book from the library are labeled here.
const ROLE_LABEL: Record<string, string> = {
  student: "Донишҷӯ",
  teacher: "Омӯзгор",
  librarian: "Китобдор",
  dean: "Декан",
  vice_dean: "Муовини декан",
  head_of_department: "Мудири кафедра",
  curator: "Куратор",
  super_admin: "Супер-маъмур",
};

const ROLE_TONE: Record<string, { bg: string; color: string }> = {
  student: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  teacher: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  librarian: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
  dean: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" },
  vice_dean: { bg: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" },
  head_of_department: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
  curator: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)" },
  super_admin: { bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" },
};
const roleTone = (r: string) => ROLE_TONE[r] ?? { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };

export default function LibrarianLoansPage() {
  const [search, setSearch] = useState("");

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["librarian-loans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_download_logs")
        .select("id, downloaded_at, user_id, book:books(title, author, language)")
        .order("downloaded_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  const userIds = useMemo(
    () => [...new Set((logs as any[]).map((l) => l.user_id).filter(Boolean))],
    [logs],
  );

  // book_download_logs.user_id has no declared FK to profiles (the table's only real
  // relationship is book_download_logs_book_id_fkey → books), so an embedded
  // profile:profiles(...) select can't be resolved by PostgREST — resolved here as a
  // separate query instead, the same pattern used by ExamSessionsPage's loadTeachers.
  const { data: profiles = [] } = useQuery({
    queryKey: ["librarian-loans-profiles", userIds],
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
  const profileMap = useMemo(
    () => new Map((profiles as any[]).map((p) => [p.user_id, p])),
    [profiles],
  );

  // profiles has no role column (roles live in user_roles) — resolved separately too.
  const { data: roleRows = [] } = useQuery({
    queryKey: ["librarian-loans-roles", userIds],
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
  // A user can technically hold multiple active roles; the first one found per
  // user_id is shown as the display badge — good enough for a read-only log view.
  const roleMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of roleRows as any[]) {
      if (!m.has(r.user_id)) m.set(r.user_id, r.role);
    }
    return m;
  }, [roleRows]);

  const filtered = (logs as any[]).filter((l) => {
    if (!search) return true;
    const profile = profileMap.get(l.user_id);
    const name = `${profile?.last_name ?? ""} ${profile?.first_name ?? ""}`.toLowerCase();
    const title = (l.book?.title ?? "").toLowerCase();
    const q = search.toLowerCase();
    return name.includes(q) || title.includes(q);
  });

  const uniqueBooks = new Set((logs as any[]).map((l) => l.book?.title)).size;

  const mainStats = [
    { label: "Ҷамъи зеркашиҳо", value: logs.length, icon: Download, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Китобҳои беназир", value: uniqueBooks, icon: BookOpen, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Хонандагони беназир", value: userIds.length, icon: Users, color: "hsl(263 76% 52%)", bg: "hsl(263 80% 60% / 0.12)" },
    { label: "Нишон дода мешавад", value: Math.min(filtered.length, 200), icon: BookMarked, color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Таърихи зеркашиҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати пурраи боргиришҳои PDF-китобҳо</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table Card */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Download className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхати зеркашиҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex items-center gap-2 p-1.5 rounded-xl w-full sm:w-[260px]" style={{ background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
            <Search className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder="Китоб ё хонандаро ҷустуҷӯ кунед..."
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
          <div className="p-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Download className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Зеркашӣ ёфт нашуд</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                    <th className="text-left px-5 py-2.5 text-[10.5px] font-semibold uppercase tracking-wide w-10" style={{ color: "hsl(var(--muted-foreground))" }}>#</th>
                    <th className="text-left px-5 py-2.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Китоб</th>
                    <th className="text-left px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Хонанда</th>
                    <th className="text-left px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Нақш</th>
                    <th className="text-left px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Забон</th>
                    <th className="text-right px-5 py-2.5 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>Сана</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                  {filtered.slice(0, 200).map((log: any, i: number) => {
                    const profile = profileMap.get(log.user_id);
                    const role = roleMap.get(log.user_id);
                    return (
                      <tr key={log.id} className="transition-colors hover:bg-[hsl(var(--muted)/0.4)]">
                        <td className="px-5 py-3" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</td>
                        <td className="px-5 py-3">
                          <div className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{log.book?.title ?? "—"}</div>
                          {log.book?.author && (
                            <div className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{log.book.author}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium" style={{ color: "hsl(var(--foreground))" }}>
                          {profile ? `${profile.last_name ?? ""} ${profile.first_name ?? ""}`.trim() || "—" : "—"}
                        </td>
                        <td className="px-4 py-3">
                          {role ? (
                            <span className="inline-flex items-center text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: roleTone(role).bg, color: roleTone(role).color }}>
                              {ROLE_LABEL[role] ?? role}
                            </span>
                          ) : "—"}
                        </td>
                        <td className="px-4 py-3">
                          {log.book?.language && (
                            <span className="inline-flex items-center text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                              {log.book.language.toUpperCase()}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
                            <Clock className="h-3 w-3" />
                            {log.downloaded_at
                              ? new Date(log.downloaded_at).toLocaleString("ru-RU", {
                                  day: "2-digit", month: "2-digit", year: "numeric",
                                  hour: "2-digit", minute: "2-digit",
                                })
                              : "—"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filtered.length > 200 && (
              <div className="px-5 py-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <p className="text-[11.5px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>Фақат 200 аввали {filtered.length} натиҷа нишон дода мешавад</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
