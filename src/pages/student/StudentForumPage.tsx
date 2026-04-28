import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { SmartCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { MessageSquare, Plus, Pin } from "lucide-react";
import { toast } from "sonner";

export default function StudentForumPage() {
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", body: "" });

  const groupId = roles.find((r) => r.role === "student")?.group_id;
  const facultyId = roles.find((r) => r.role === "student")?.faculty_id;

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

  const canPost = ["teacher", "curator", "vice_dean", "dean", "head_of_department"].some((r) =>
    roles.some((ur) => ur.role === r)
  ) || roles.some((r) => r.role === "student");

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <MessageSquare className="h-6 w-6 text-primary" />
          <div>
            <h2 className="text-xl font-bold">Форум / Эълонҳои гурӯҳ</h2>
            <p className="text-sm text-muted-foreground">Мубодилаи маълумот ва паёмҳо</p>
          </div>
        </div>
        {canPost && (
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Нашр кардан
          </Button>
        )}
      </div>

      <SmartCard title={`Паёмҳо (${posts.length})`} number="01">
        {isLoading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : posts.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Ҳанӯз паёме нест. Аввалин бошед!
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map((p: any) => (
              <div key={p.id} className="rounded-lg border p-4 hover:bg-muted/30 transition-colors">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold">{p.title}</h3>
                    {p.is_pinned && (
                      <Badge variant="secondary" className="text-xs">
                        <Pin className="h-2.5 w-2.5 mr-1" />
                        Сабтшуда
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(p.created_at).toLocaleDateString("tg-TJ")}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground whitespace-pre-line line-clamp-3">{p.body}</p>
                <div className="mt-2 text-xs text-muted-foreground">
                  ✍️ {p.author?.last_name} {p.author?.first_name}
                </div>
              </div>
            ))}
          </div>
        )}
      </SmartCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Паёми нав нашр кардан</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Input
              placeholder="Сарлавҳа..."
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
            <Textarea
              placeholder="Матни паём..."
              rows={5}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Бекор</Button>
            <Button
              disabled={!form.title.trim() || !form.body.trim() || createPost.isPending}
              onClick={() => createPost.mutate()}
            >
              Нашр кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
