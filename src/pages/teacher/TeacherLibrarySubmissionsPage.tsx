import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { confirmDialog } from "@/lib/confirmDialog";
import { Library, Plus, Trash2, FileText, CheckCircle2, Clock, XCircle } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

type Sub = {
  id: string;
  title: string;
  author: string | null;
  description: string | null;
  file_url: string | null;
  category_id: string | null;
  status: "pending" | "approved" | "rejected";
  review_notes: string | null;
  created_at: string;
  reviewed_at: string | null;
  category?: { name_tg: string } | null;
};

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  pending:  { label: "Дар навбат", color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
  approved: { label: "Тасдиқшуда", color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  rejected: { label: "Радшуда",    color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
};
const DEFAULT_STATUS = { label: "—", color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" };

export default function TeacherLibrarySubmissionsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    author: "",
    description: "",
    file_url: "",
    category_id: "",
  });

  const { data: subs = [], isLoading } = useQuery({
    queryKey: ["teacher-book-subs", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("teacher_book_submissions")
        .select("*, category:book_categories(name_tg)")
        .eq("teacher_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Sub[];
    },
  });

  const { data: cats = [] } = useQuery({
    queryKey: ["book-categories-active"],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("book_categories")
        .select("id, name_tg")
        .order("name_tg");
      return (data ?? []) as { id: string; name_tg: string }[];
    },
  });

  const createMut = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) throw new Error("Унвон ҳатмист");
      const { error } = await (supabase as any)
        .from("teacher_book_submissions")
        .insert({
          teacher_id: user!.id,
          title: form.title.trim(),
          author: form.author.trim() || null,
          description: form.description.trim() || null,
          file_url: form.file_url.trim() || null,
          category_id: form.category_id || null,
          status: "pending",
        });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Дархост фиристода шуд");
      setOpen(false);
      setForm({ title: "", author: "", description: "", file_url: "", category_id: "" });
      qc.invalidateQueries({ queryKey: ["teacher-book-subs"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Хатогӣ"),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any)
        .from("teacher_book_submissions")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Нест карда шуд");
      qc.invalidateQueries({ queryKey: ["teacher-book-subs"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Хатогӣ"),
  });

  const stats = useMemo(() => ({
    total: subs.length,
    pending: subs.filter((s) => s.status === "pending").length,
    approved: subs.filter((s) => s.status === "approved").length,
    rejected: subs.filter((s) => s.status === "rejected").length,
  }), [subs]);

  return (
    <div className="space-y-5 w-full">

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            Ирсоли китоб ба китобхона
          </h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            Дархостҳои китобҳои пешниҳодшудаи шумо барои китобхонаи донишгоҳ
          </p>
        </div>
        <Button onClick={() => setOpen(true)} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
          <Plus className="h-3.5 w-3.5" /> Дархости нав
        </Button>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: FileText,     label: "Ҳамагӣ",      value: stats.total,    color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Clock,        label: "Дар навбат",   value: stats.pending,  color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
          { icon: CheckCircle2, label: "Тасдиқ",       value: stats.approved, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: XCircle,      label: "Радшуда",      value: stats.rejected, color: "hsl(346 72% 42%)", bg: "hsl(346 78% 52% / 0.12)" },
        ].map((s) => (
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

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        {isLoading ? (
          <div className="py-10 text-center text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боркунӣ...</div>
        ) : subs.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 px-4 text-center">
            <div className="h-12 w-12 flex items-center justify-center rounded-2xl" style={{ background: "hsl(var(--muted))" }}>
              <Library className="h-5 w-5" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <div>
              <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ҳанӯз дархост нест</p>
              <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                Аввалин китобатонро барои китобхона пешниҳод кунед
              </p>
            </div>
            <Button onClick={() => setOpen(true)} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl mt-1">
              <Plus className="h-3.5 w-3.5" /> Дархости нав
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              {/* Header row */}
              <div className="grid items-center gap-3 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide"
                style={{ gridTemplateColumns: "minmax(0,1fr) 160px 160px 110px 96px 56px", borderBottom: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
                <div>Унвон</div>
                <div>Муаллиф</div>
                <div>Категория</div>
                <div>Ҳолат</div>
                <div>Сана</div>
                <div className="text-right">Амал</div>
              </div>

              {/* Rows */}
              <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                {subs.map((s) => {
                  const st = STATUS_MAP[s.status] ?? DEFAULT_STATUS;
                  return (
                    <div key={s.id}
                      className="grid items-center gap-3 px-4 py-3 text-[13px] transition-colors"
                      style={{
                        gridTemplateColumns: "minmax(0,1fr) 160px 160px 110px 96px 56px",
                        background: hoveredRow === s.id ? "hsl(var(--accent)/0.4)" : "transparent",
                      }}
                      onMouseEnter={() => setHoveredRow(s.id)}
                      onMouseLeave={() => setHoveredRow(null)}
                    >
                      <div className="min-w-0">
                        <div className="font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>{s.title}</div>
                        {s.review_notes && (
                          <div className="text-[11px] truncate mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                            Эзоҳ: {s.review_notes}
                          </div>
                        )}
                      </div>
                      <div className="truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.author || "—"}</div>
                      <div className="truncate text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.category?.name_tg || "—"}</div>
                      <div>
                        <span className="inline-flex items-center text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                          style={{ background: st.bg, color: st.color }}>
                          {st.label}
                        </span>
                      </div>
                      <div className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {format(new Date(s.created_at), "dd.MM.yyyy")}
                      </div>
                      <div className="flex items-center justify-end">
                        {s.status === "pending" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 rounded-lg"
                            style={{ color: "hsl(346 72% 42%)" }}
                            onClick={async () => {
                              const ok = await confirmDialog({
                                title: "Нест кардан?",
                                description: "Дархост нест карда мешавад. Ин амал бекор нест.",
                              });
                              if (ok) deleteMut.mutate(s.id);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[520px] rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl"
                style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                <Library className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">Дархости нав</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="t-title" className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Унвон <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
              </Label>
              <Input
                id="t-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Унвони китоб"
                className="h-10 rounded-xl text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-author" className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Муаллиф
              </Label>
              <Input
                id="t-author"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                className="h-10 rounded-xl text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-cat" className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Категория
              </Label>
              <Select
                value={form.category_id}
                onValueChange={(v) => setForm({ ...form, category_id: v })}
              >
                <SelectTrigger id="t-cat" className="h-10 rounded-xl text-[13px]">
                  <SelectValue placeholder="Интихоб кунед" />
                </SelectTrigger>
                <SelectContent>
                  {cats.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name_tg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-url" className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Истинод (URL)
              </Label>
              <Input
                id="t-url"
                value={form.file_url}
                onChange={(e) => setForm({ ...form, file_url: e.target.value })}
                placeholder="https://..."
                className="h-10 rounded-xl text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="t-desc" className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Тавсиф
              </Label>
              <Textarea
                id="t-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
                className="rounded-xl text-[13px]"
              />
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setOpen(false)} className="rounded-xl text-[13px]">
              Бекор
            </Button>
            <Button
              onClick={() => createMut.mutate()}
              disabled={createMut.isPending || !form.title.trim()}
              className="flex-1 rounded-xl text-[13px] gap-1.5"
            >
              <Plus className="h-4 w-4" /> Фиристодан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
