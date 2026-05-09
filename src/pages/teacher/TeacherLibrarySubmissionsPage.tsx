import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard, SmartBadge } from "@/components/smart";
import { SmartEmptyState } from "@/components/smart/SmartEmptyState";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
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

const STATUS: Record<string, { label: string; variant: "info" | "success" | "warn" | "danger" | "neutral" }> = {
  pending:  { label: "Дар навбат", variant: "warn" },
  approved: { label: "Тасдиқшуда",  variant: "success" },
  rejected: { label: "Радшуда",     variant: "danger" },
};

export default function TeacherLibrarySubmissionsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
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
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Ирсоли китоб ба китобхона</h1>
          <p className="text-sm text-muted-foreground">
            Дархостҳои китобҳои пешниҳодшудаи шумо барои китобхонаи донишгоҳ
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" /> Дархости нав
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SmartStatCard label="Ҳамагӣ" value={stats.total} icon={FileText} tone="indigo" />
        <SmartStatCard label="Дар навбат" value={stats.pending} icon={Clock} tone="amber" />
        <SmartStatCard label="Тасдиқ" value={stats.approved} icon={CheckCircle2} tone="emerald" />
        <SmartStatCard label="Радшуда" value={stats.rejected} icon={XCircle} tone="amber" />
      </div>

      <SmartCard title="Дархостҳо" icon={Library} tone="indigo" flush>
        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : subs.length === 0 ? (
          <SmartEmptyState
            icon={Library}
            title="Ҳанӯз дархост нест"
            description="Аввалин китобатонро барои китобхона пешниҳод кунед"
            action={
              <Button onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4 mr-2" /> Дархости нав
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Унвон</TableHead>
                <TableHead className="hidden md:table-cell">Муаллиф</TableHead>
                <TableHead className="hidden lg:table-cell">Категория</TableHead>
                <TableHead className="hidden md:table-cell">Сана</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead className="text-right w-16"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subs.map((s) => (
                <TableRow key={s.id} className="hover:bg-muted/50">
                  <TableCell>
                    <div className="font-medium text-sm">{s.title}</div>
                    {s.review_notes && (
                      <div className="text-[10px] text-muted-foreground mt-0.5 line-clamp-1">
                        Эзоҳ: {s.review_notes}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                    {s.author || "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                    {s.category?.name_tg || "—"}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                    {format(new Date(s.created_at), "dd.MM.yyyy")}
                  </TableCell>
                  <TableCell>
                    <SmartBadge variant={STATUS[s.status]?.variant ?? "neutral"}>
                      {STATUS[s.status]?.label ?? s.status}
                    </SmartBadge>
                  </TableCell>
                  <TableCell className="text-right">
                    {s.status === "pending" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive"
                        onClick={async () => {
                          const ok = await confirmDialog({
                            title: "Нест кардан?",
                            description: "Дархост нест карда мешавад. Ин амал бекор нест.",
                            destructive: true,
                          });
                          if (ok) deleteMut.mutate(s.id);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SmartCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>Дархости нав</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="t-title">Унвон *</Label>
              <Input
                id="t-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Унвони китоб"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-author">Муаллиф</Label>
              <Input
                id="t-author"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-cat">Категория</Label>
              <Select
                value={form.category_id}
                onValueChange={(v) => setForm({ ...form, category_id: v })}
              >
                <SelectTrigger id="t-cat">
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
            <div className="space-y-2">
              <Label htmlFor="t-url">Истинод (URL)</Label>
              <Input
                id="t-url"
                value={form.file_url}
                onChange={(e) => setForm({ ...form, file_url: e.target.value })}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-desc">Тавсиф</Label>
              <Textarea
                id="t-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Бекор
            </Button>
            <Button
              onClick={() => createMut.mutate()}
              disabled={createMut.isPending || !form.title.trim()}
            >
              Фиристодан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
