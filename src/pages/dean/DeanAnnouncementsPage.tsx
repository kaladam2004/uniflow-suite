import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Megaphone, Pin, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

interface Row {
  id: string; title: string; body: string; audience: string;
  publishedAt: string | null; isPinned: boolean; authorName: string;
}

export default function DeanAnnouncementsPage() {
  const { roles, user } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!facultyId) { setLoading(false); return; }
    try {
      setLoading(true);
      // announcements.author_id has no declared FK to profiles, so an
      // embedded `profiles(...)` select would always fail — resolved as a
      // separate query instead, same two-step pattern used elsewhere.
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, body, audience, published_at, is_pinned, author_id")
        .eq("faculty_id", facultyId).is("deleted_at", null)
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
        return {
          id: a.id, title: a.title, body: a.body, audience: a.audience,
          publishedAt: a.published_at, isPinned: a.is_pinned,
          authorName: author ? `${author.last_name ?? ""} ${author.first_name ?? ""}`.trim() || "Деканат" : "Деканат",
        };
      }));
    } catch (e) {
      toast.error(e instanceof Error ? `Хатогӣ: ${e.message}` : "Хатогӣ");
    } finally { setLoading(false); }
  };

  useEffect(() => { if (roles.length > 0) void load(); }, [roles]);

  const create = async () => {
    if (!title.trim() || !facultyId || !user?.id) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("announcements").insert({
        title: title.trim(), body: body.trim() || title.trim(), faculty_id: facultyId,
        author_id: user.id, audience: "faculty", is_published: true, is_pinned: isPinned,
        published_at: new Date().toISOString(),
      });
      if (error) throw error;
      toast.success("Эълон нашр шуд");
      setTitle(""); setBody(""); setIsPinned(false);
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хато"); } finally { setSubmitting(false); }
  };

  const remove = async (id: string) => {
    if (!(await confirmDialog("Ин эълонро нест мекунед?"))) return;
    const { error } = await supabase.from("announcements").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Эълон нест шуд"); void load(); }
  };

  return (
    <div className="space-y-5 w-full">

      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Эълонҳои факултет</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Нашри эълонҳо барои омӯзгорон ва донишҷӯёни факултет</p>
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

      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
          <Megaphone className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />Рӯйхати эълонҳо
        </h3>
        <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{rows.length} эълон</span>
      </div>

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : rows.length === 0 ? (
        <div className="py-20 flex flex-col items-center gap-4">
          <div className="h-16 w-16 rounded-3xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
            <Megaphone className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          </div>
          <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Эълон ёфт нашуд</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start gap-3.5 px-4 py-3.5 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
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
              <Button variant="ghost" size="icon" onClick={() => remove(r.id)} className="h-8 w-8 rounded-lg flex-shrink-0 hover:text-rose-600">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
