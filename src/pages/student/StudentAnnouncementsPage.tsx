import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Megaphone, Pin, Search, X, Calendar, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface Row {
  id: string; title: string; body: string;
  publishedAt: string | null; isPinned: boolean; authorName: string;
}

export default function StudentAnnouncementsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Row | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, body, published_at, is_pinned, author_id")
        .eq("is_published", true).is("deleted_at", null)
        .or("audience.eq.all,and(audience.eq.role,target_role.eq.student)")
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
  }, []);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.title.toLowerCase().includes(q) || r.body.toLowerCase().includes(q));
  }, [rows, search]);

  return (
    <div className="space-y-5 max-w-6xl w-full mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 nx-fade-up">
        <div className="w-11 h-11 rounded-2xl nx-accent-indigo flex items-center justify-center">
          <Megaphone className="h-5 w-5" />
        </div>
        <div>
          <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Эълонҳо</p>
          <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Эълонҳои донишгоҳ барои донишҷӯён</p>
        </div>
      </div>

      {/* Search */}
      <div
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl nx-fade-up"
        style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))" }}
      >
        <Search className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--nx-t4))" }} />
        <input
          type="text"
          placeholder="Ҷустуҷӯ бо сарлавҳа ё матн..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-8 text-[12.5px] bg-transparent border-0 outline-none"
          style={{ color: "hsl(var(--nx-t1))" }}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="flex items-center text-[11px] px-2 py-1 rounded-lg transition-colors flex-shrink-0"
            style={{ color: "hsl(var(--nx-t3))" }}
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="nx-card p-5 animate-pulse h-20" />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3">
          <Megaphone className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>
            {search ? "Эълон ёфт нашуд" : "Эълон нест"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredRows.map((r, i) => (
            <div
              key={r.id}
              className="nx-card nx-card-lift p-4 flex items-start gap-3.5 cursor-pointer nx-fade-up"
              style={{ animationDelay: `${i * 50}ms` }}
              onClick={() => setSelected(r)}
            >
              <div
                className={cn("w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0", r.isPinned ? "nx-accent-amber" : "nx-accent-indigo")}
              >
                {r.isPinned ? <Pin className="h-4 w-4 rotate-45" /> : <Megaphone className="h-4 w-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[13.5px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{r.title}</p>
                  {r.isPinned && <span className="nx-badge nx-badge-amber">Муҳим</span>}
                </div>
                <p className="text-[12px] mt-0.5 line-clamp-2" style={{ color: "hsl(var(--nx-t3))" }}>{r.body}</p>
                <div className="flex items-center gap-3 mt-1.5 text-[10.5px]" style={{ color: "hsl(var(--nx-t4))" }}>
                  <span>{r.authorName}</span>
                  <span>·</span>
                  <span>{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail panel */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-[440px] p-0 flex flex-col gap-0 bg-[hsl(var(--card))] border-[hsl(var(--nx-line))]"
        >
          {selected && (
            <>
              <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--nx-line))" }}>
                <div className="flex items-center gap-3">
                  <div
                    className={cn("h-10 w-10 flex items-center justify-center rounded-xl flex-shrink-0", selected.isPinned ? "nx-accent-amber" : "nx-accent-indigo")}
                  >
                    {selected.isPinned ? <Pin className="h-5 w-5 rotate-45" /> : <Megaphone className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 text-left">
                    <SheetTitle className="text-[16px] font-bold text-left" style={{ color: "hsl(var(--nx-t1))" }}>{selected.title}</SheetTitle>
                    {selected.isPinned && <span className="inline-block mt-1.5 nx-badge nx-badge-amber">Муҳим</span>}
                  </div>
                </div>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap" style={{ color: "hsl(var(--nx-t2))" }}>{selected.body}</p>
              </div>
              <div className="flex-shrink-0 flex items-center gap-4 px-6 py-4 text-[12px]" style={{ borderTop: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t4))" }}>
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
