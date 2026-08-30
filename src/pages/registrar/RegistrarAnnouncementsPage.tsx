import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Megaphone, Pin, Loader2, Search, X, Calendar, User } from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

const AUDIENCE_OPTIONS = [
  { value: "all", label: "Ҳама" },
  { value: "students", label: "Донишҷӯён" },
  { value: "teachers", label: "Устодон" },
  { value: "parents", label: "Волидайн" },
  { value: "staff", label: "Кормандон" },
] as const;
const AUDIENCE_LABELS: Record<string, string> = Object.fromEntries(AUDIENCE_OPTIONS.map((o) => [o.value, o.label]));

interface Row {
  id: string; title: string; body: string; audience: string;
  publishedAt: string | null; isPinned: boolean; authorName: string;
}

export default function RegistrarAnnouncementsPage() {
  const { user } = useAuth();

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<string>("all");
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      // announcements.author_id has no declared FK to profiles, so an
      // embedded `profiles(...)` select would always fail — resolved as a
      // separate query instead, same two-step pattern used elsewhere.
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, body, audience, published_at, is_pinned, author_id")
        .is("deleted_at", null)
        .order("is_pinned", { ascending: false }).order("created_at", { ascending: false });
      if (error) throw error;

      const authorIds = [...new Set((data ?? []).map((a) => a.author_id).filter(Boolean))];
      const authorMap = new Map<string, { first_name: string | null; last_name: string | null }>();
      if (authorIds.length > 0) {
        const { data: profs } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", authorIds);
        (profs ?? []).forEach((p) => authorMap.set(p.user_id, p));
      }

      setRows((data ?? []).map((a) => {
        const author = authorMap.get(a.author_id);
        const fallback = AUDIENCE_LABELS[a.audience] ?? "Раёсат";
        return {
          id: a.id, title: a.title, body: a.body, audience: a.audience,
          publishedAt: a.published_at, isPinned: a.is_pinned,
          authorName: author ? `${author.last_name ?? ""} ${author.first_name ?? ""}`.trim() || fallback : fallback,
        };
      }));
    } catch (e) {
      toast.error(e instanceof Error ? `Хатогӣ: ${e.message}` : "Хатогӣ");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const create = async () => {
    if (!title.trim() || !user?.id) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("announcements").insert({
        title: title.trim(), body: body.trim() || title.trim(),
        author_id: user.id, audience: audience as "all" | "students" | "teachers" | "parents" | "staff",
        is_published: true, is_pinned: isPinned,
        published_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast.success("Эълон нашр шуд");
      setTitle(""); setBody(""); setIsPinned(false); setAudience("all");
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); } finally { setSubmitting(false); }
  };

  const remove = async (id: string) => {
    if (!(await confirmDialog("Ин эълонро нест мекунед?"))) return;
    const { error } = await supabase.from("announcements").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Эълон нест шуд"); void load(); }
  };

  const filteredRows = useMemo(() => rows.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || r.title.toLowerCase().includes(q) || r.body.toLowerCase().includes(q);
    return matchesSearch && (!pinnedOnly || r.isPinned);
  }), [rows, search, pinnedOnly]);

  return (
    <div className="space-y-5 w-full">

      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Эълонҳо</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати эълонҳои донишгоҳ — нашр барои донишҷӯён, омӯзгорон ва кормандон</p>
      </div>

      <div className="rounded-2xl p-5 space-y-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
          <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Эълони нав</h3>
        </div>
        <div className="space-y-1.5">
          <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Сарлавҳа</Label>
          <Input placeholder="Масалан: Ҷадвали имтиҳонҳои сессия" value={title} onChange={(e) => setTitle(e.target.value)} className="h-10 rounded-xl text-[13px]" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Матни пурра</Label>
          <Textarea placeholder="Тафсилоти эълонро инҷо ворид кунед..." value={body} onChange={(e) => setBody(e.target.value)} rows={4} className="rounded-xl text-[13px] resize-none" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Барои кӣ</Label>
          <Select value={audience} onValueChange={setAudience}>
            <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {AUDIENCE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between px-4 py-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{ background: isPinned ? "hsl(38 92% 50% / 0.12)" : "hsl(var(--muted))", color: isPinned ? "hsl(38 84% 38%)" : "hsl(var(--muted-foreground))" }}>
              <Pin className={isPinned ? "h-4 w-4 rotate-45" : "h-4 w-4"} />
            </div>
            <div>
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Эълони муҳим</p>
              <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Дар болои рӯйхат мемонад</p>
            </div>
          </div>
          <Switch checked={isPinned} onCheckedChange={setIsPinned} />
        </div>
        <div className="flex justify-end">
          <Button onClick={create} disabled={submitting || !title.trim()} className="h-10 px-6 rounded-xl text-[13px] gap-1.5">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />}Нашр кардан
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
          <Megaphone className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />Рӯйхати эълонҳо
        </h3>
        <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{filteredRows.length} / {rows.length} эълон</span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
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
        <button type="button" onClick={() => setPinnedOnly((v) => !v)}
          className="flex items-center gap-1.5 text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
          style={pinnedOnly ? { background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)", border: "1px solid hsl(38 84% 38% / 0.3)" } : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
          <Pin className="h-3.5 w-3.5" />Танҳо муҳим
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : filteredRows.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Megaphone className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{search || pinnedOnly ? "Эълон ёфт нашуд" : "Эълон нест"}</p>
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
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{AUDIENCE_LABELS[r.audience] ?? r.audience}</span>
                </div>
                <p className="text-[12px] mt-0.5 line-clamp-2" style={{ color: "hsl(var(--muted-foreground))" }}>{r.body}</p>
                <div className="flex items-center gap-3 mt-1.5 text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <span>{r.authorName}</span>
                  <span>·</span>
                  <span>{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); void remove(r.id); }} className="h-8 w-8 rounded-lg flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity hover:text-rose-600">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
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
                    <div className="flex items-center gap-1.5 mt-1">
                      {selected.isPinned && <span className="inline-block text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>Муҳим</span>}
                      <span className="inline-block text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{AUDIENCE_LABELS[selected.audience] ?? selected.audience}</span>
                    </div>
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
