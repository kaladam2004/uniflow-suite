import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { MessageSquare, Plus, Pin } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function StudentForumPage() {
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", body: "" });

  const groupId   = (roles as any[]).find((r) => r.role === "student")?.group_id;
  const facultyId = (roles as any[]).find((r) => r.role === "student")?.faculty_id;

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ["forum-posts", groupId],
    queryFn: async () => {
      const { data } = await supabase
        .from("announcements")
        .select("id, title, body, created_at, is_pinned, author:profiles!announcements_author_id_fkey(first_name, last_name)")
        .eq("is_published", true)
        .is("deleted_at", null)
        .or(
          `audience.eq.all,${groupId ? `and(audience.eq.group,group_id.eq.${groupId})` : ""},${facultyId ? `and(audience.eq.faculty,faculty_id.eq.${facultyId})` : ""}`
        )
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(100);
      return (data ?? []) as any[];
    },
  });

  const createPost = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("announcements").insert({
        title: form.title.trim(),
        body: form.body.trim(),
        author_id: user!.id,
        audience: groupId ? "group" : "all",
        group_id: groupId ?? null,
        faculty_id: facultyId ?? null,
        is_published: true,
        published_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["forum-posts"] });
      setOpen(false);
      setForm({ title: "", body: "" });
      toast.success("Паём нашр шуд");
    },
    onError: () => toast.error("Хато ҳангоми нашр"),
  });

  const canPost = ["teacher", "curator", "vice_dean", "dean", "head_of_department", "student"]
    .some((r) => (roles as any[]).some((ur) => ur.role === r));

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between nx-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl nx-accent-cyan flex items-center justify-center">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
              Форум
            </p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              Мубодилаи маълумот ва эълонҳои гурӯҳ
            </p>
          </div>
        </div>
        {canPost && (
          <button
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-[12px] font-bold text-white transition-all duration-200"
            style={{ background: "var(--gradient-primary)", boxShadow: "0 4px 14px hsl(262 83% 58% / 0.3)" }}
          >
            <Plus className="h-3.5 w-3.5" />
            Нашр кардан
          </button>
        )}
      </div>

      {/* Posts */}
      <div className="nx-card overflow-hidden nx-fade-up nx-fade-up-2">
        <div
          className="px-5 py-3 flex items-center gap-2"
          style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}
        >
          <span className="w-2 h-2 rounded-full" style={{ background: "hsl(var(--nx-cyan))" }} />
          <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t2))" }}>
            Паёмҳо
          </p>
          <span className="ml-auto nx-badge nx-badge-indigo">{posts.length}</span>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-sm" style={{ color: "hsl(var(--nx-t4))" }}>
            Боргузорӣ...
          </div>
        ) : posts.length === 0 ? (
          <div className="py-14 flex flex-col items-center gap-3">
            <MessageSquare className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
            <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>
              Ҳанӯз паёме нест
            </p>
            <p className="text-xs" style={{ color: "hsl(var(--nx-t4))" }}>
              Аввалин бошед!
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ "--divide-color": "hsl(var(--nx-line))" } as any}>
            {posts.map((p: any, i: number) => (
              <div
                key={p.id}
                className="px-5 py-4 group transition-colors duration-150 nx-fade-up"
                style={{
                  borderTop: i > 0 ? "1px solid hsl(var(--nx-line))" : "none",
                  animationDelay: `${i * 40}ms`,
                }}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <p className="font-bold text-[13px]" style={{ color: "hsl(var(--nx-t1))" }}>
                      {p.title}
                    </p>
                    {p.is_pinned && (
                      <span className="nx-badge nx-badge-amber flex items-center gap-1">
                        <Pin className="h-2.5 w-2.5" />
                        САБТ
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] flex-shrink-0" style={{ color: "hsl(var(--nx-t4))" }}>
                    {new Date(p.created_at).toLocaleDateString("tg-TJ")}
                  </span>
                </div>
                <p className="text-[12px] leading-relaxed whitespace-pre-line line-clamp-3 mb-2" style={{ color: "hsl(var(--nx-t3))" }}>
                  {p.body}
                </p>
                <p className="text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>
                  ✍ {p.author?.last_name} {p.author?.first_name}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New post dialog — keeps shadcn Dialog for a11y */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-[hsl(var(--card))] border-[hsl(var(--border))]">
          <DialogHeader>
            <DialogTitle className="font-black tracking-tight">Паёми нав нашр кардан</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Input
              placeholder="Сарлавҳа..."
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="border-[hsl(var(--border))] bg-[hsl(var(--background))]"
            />
            <Textarea
              placeholder="Матни паём..."
              rows={5}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              className="border-[hsl(var(--border))] bg-[hsl(var(--background))]"
            />
          </div>
          <DialogFooter className="gap-2">
            <button
              onClick={() => setOpen(false)}
              className="px-4 py-2 rounded-xl text-[12px] font-bold transition-colors"
              style={{ background: "hsl(var(--nx-overlay))", color: "hsl(var(--nx-t2))", border: "1px solid hsl(var(--nx-line))" }}
            >
              Бекор
            </button>
            <button
              disabled={!form.title.trim() || !form.body.trim() || createPost.isPending}
              onClick={() => createPost.mutate()}
              className={cn(
                "px-5 py-2 rounded-xl text-[12px] font-bold text-white transition-all duration-200",
                (!form.title.trim() || !form.body.trim() || createPost.isPending) ? "opacity-50 cursor-not-allowed" : ""
              )}
              style={{ background: "var(--gradient-primary)" }}
            >
              {createPost.isPending ? "Нашр мешавад..." : "Нашр кардан"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
