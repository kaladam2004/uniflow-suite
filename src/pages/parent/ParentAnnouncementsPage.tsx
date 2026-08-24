import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Megaphone, Pin, Search, X, Calendar, User } from "lucide-react";
import { useParentChildren } from "./parentData";

interface Row {
  id: string; title: string; body: string;
  publishedAt: string | null; isPinned: boolean; authorName: string;
}

export default function ParentAnnouncementsPage() {
  const { children, loading: childrenLoading } = useParentChildren();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Row | null>(null);

  const facultyIds = [...new Set(children.map((c) => c.faculty_id).filter(Boolean))];
  const groupIds = [...new Set(children.map((c) => c.group_id).filter(Boolean))];
  const scopeKey = `${facultyIds.join(",")}|${groupIds.join(",")}`;

  useEffect(() => {
    if (childrenLoading) return;
    (async () => {
      setLoading(true);
      // A parent should see: announcements for everyone, ones explicitly
      // targeted at the "parent" role, and ones scoped to a faculty/group
      // any of their children actually belong to — not just audience=all,
      // which excluded most real announcements (faculty/group-scoped ones
      // a curator/dean posts for a specific class).
      const orParts = ["audience.eq.all", "and(audience.eq.role,target_role.eq.parent)"];
      facultyIds.forEach((id) => orParts.push(`and(audience.eq.faculty,faculty_id.eq.${id})`));
      groupIds.forEach((id) => orParts.push(`and(audience.eq.group,group_id.eq.${id})`));

      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, body, published_at, is_pinned, author_id")
        .eq("is_published", true).is("deleted_at", null)
        .or(orParts.join(","))
        .order("is_pinned", { ascending: false }).order("published_at", { ascending: false });
      if (error) { setLoading(false); return; }

      const authorIds = [...new Set((data ?? []).map((a) => a.author_id).filter(Boolean))];
      const authorMap = new Map<string, { first_name: string | null; last_name: string | null }>();
      if (authorIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", authorIds);
        (profs ?? []).forEach((p) => authorMap.set(p.user_id, p));
      }

      setRows((data ?? []).map((a) => {
        const author = authorMap.get(a.author_id);
        return {
          id: a.id, title: a.title, body: a.body,
          publishedAt: a.published_at, isPinned: a.is_pinned,
          authorName: author ? `${author.last_name ?? ""} ${author.first_name ?? ""}`.trim() || "Донишгоҳ" : "Донишгоҳ",
        };
      }));
      setLoading(false);
    })();
  }, [childrenLoading, scopeKey]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.title.toLowerCase().includes(q) || r.body.toLowerCase().includes(q));
  }, [rows, search]);

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Эълонҳо</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Эълонҳои донишгоҳ барои волидайн</p>
      </div>

      <div className="flex items-center gap-2 p-1.5 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input type="text" placeholder="Ҷустуҷӯ бо сарлавҳа ё матн..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
        </div>
        {search && (
          <button type="button" onClick={() => setSearch("")} className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : filteredRows.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Megaphone className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{search ? "Эълон ёфт нашуд" : "Эълон нест"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRows.map((r) => (
            <div key={r.id} className="group flex items-start gap-3.5 px-4 py-3.5 rounded-2xl cursor-pointer transition-colors"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              onClick={() => setSelected(r)}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "hsl(258 76% 50% / 0.3)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}>
              <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: r.isPinned ? "hsl(38 92% 50% / 0.12)" : "hsl(258 83% 58% / 0.12)", color: r.isPinned ? "hsl(38 84% 38%)" : "hsl(258 76% 50%)" }}>
                {r.isPinned ? <Pin className="h-4 w-4 rotate-45" /> : <Megaphone className="h-4 w-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.title}</p>
                  {r.isPinned && <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>Муҳим</span>}
                </div>
                <p className="text-[12px] mt-0.5 line-clamp-2" style={{ color: "hsl(var(--muted-foreground))" }}>{r.body}</p>
                <div className="flex items-center gap-3 mt-1.5 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <span>{r.authorName}</span>
                  <span>·</span>
                  <span>{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="w-full sm:max-w-[40vw] p-0 flex flex-col gap-0">
          {selected && (
            <>
              <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: selected.isPinned ? "hsl(38 92% 50% / 0.12)" : "hsl(258 83% 58% / 0.12)", color: selected.isPinned ? "hsl(38 84% 38%)" : "hsl(258 76% 50%)" }}>
                    {selected.isPinned ? <Pin className="h-5 w-5 rotate-45" /> : <Megaphone className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 text-left">
                    <SheetTitle className="text-[16px] font-bold text-left">{selected.title}</SheetTitle>
                    {selected.isPinned && <span className="inline-block mt-1 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>Муҳим</span>}
                  </div>
                </div>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap" style={{ color: "hsl(var(--foreground))" }}>{selected.body}</p>
              </div>
              <div className="flex-shrink-0 flex items-center gap-4 px-6 py-4 text-[12px]" style={{ borderTop: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
                <span className="flex items-center gap-1.5"><User className="h-3.5 w-3.5" />{selected.authorName}</span>
                <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{selected.publishedAt ? new Date(selected.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
