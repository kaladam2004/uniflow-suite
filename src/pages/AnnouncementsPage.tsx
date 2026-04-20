import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Megaphone, Plus, Pin, Clock } from "lucide-react";
import { toast } from "sonner";

const AUDIENCE_LABELS: Record<string, string> = {
  all: "Ҳама", students: "Донишҷӯён", teachers: "Омӯзгорон",
  parents: "Волидайн", staff: "Кормандон",
};

const AUDIENCE_COLORS: Record<string, string> = {
  all: "bg-blue-100 text-blue-800", students: "bg-green-100 text-green-800",
  teachers: "bg-purple-100 text-purple-800", parents: "bg-orange-100 text-orange-800",
  staff: "bg-gray-100 text-gray-800",
};

export default function AnnouncementsPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canCreate = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "head_of_department", "registrar"]);
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", audience: "all", is_pinned: false, expires_at: "" });

  const { data: announcements = [], isLoading } = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => {
      const { data } = await supabase
        .from("announcements")
        .select("*, author:profiles!announcements_author_id_fkey(first_name, last_name)")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(100);
      return data ?? [];
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("announcements").insert({
        title: form.title,
        body: form.body,
        audience: form.audience as any,
        is_pinned: form.is_pinned,
        author_id: user!.id,
        expires_at: form.expires_at || null,
        is_published: true,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements"] });
      setDialog(false);
      setForm({ title: "", body: "", audience: "all", is_pinned: false, expires_at: "" });
      toast.success("Эъломия нашр шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("announcements").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["announcements"] }); toast.success("Ҳазф шуд"); },
    onError: () => toast.error("Хато"),
  });

  const pinned = announcements.filter((a: any) => a.is_pinned);
  const regular = announcements.filter((a: any) => !a.is_pinned);

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Megaphone className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Эъломияҳо</h1>
          <Badge variant="secondary">{announcements.length}</Badge>
        </div>
        {canCreate && (
          <Button onClick={() => setDialog(true)}>
            <Plus className="h-4 w-4 mr-1" />Эъломия илова кардан
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">Боркунӣ…</p>
      ) : (
        <div className="space-y-4">
          {pinned.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-1">
                <Pin className="h-3 w-3" />Сабтшуда
              </p>
              {pinned.map((a: any) => (
                <AnnouncementCard key={a.id} a={a} canCreate={canCreate} onDelete={() => remove.mutate(a.id)} pinned />
              ))}
            </div>
          )}
          {regular.length > 0 && (
            <div className="space-y-3">
              {pinned.length > 0 && <p className="text-xs font-semibold text-muted-foreground uppercase">Эъломияҳо</p>}
              {regular.map((a: any) => (
                <AnnouncementCard key={a.id} a={a} canCreate={canCreate} onDelete={() => remove.mutate(a.id)} />
              ))}
            </div>
          )}
          {announcements.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <Megaphone className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>Эъломия нест</p>
            </div>
          )}
        </div>
      )}

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Эъломияи нав</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Сарлавҳа *</Label><Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><Label>Матн *</Label><Textarea value={form.body} onChange={e => setForm(p => ({ ...p, body: e.target.value }))} rows={4} /></div>
            <div>
              <Label>Мухотаб</Label>
              <Select value={form.audience} onValueChange={v => setForm(p => ({ ...p, audience: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(AUDIENCE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Мӯҳлати амал</Label><Input type="date" value={form.expires_at} onChange={e => setForm(p => ({ ...p, expires_at: e.target.value }))} /></div>
              <div className="flex items-center gap-2 pt-6">
                <input type="checkbox" id="pinned" checked={form.is_pinned} onChange={e => setForm(p => ({ ...p, is_pinned: e.target.checked }))} />
                <Label htmlFor="pinned">Сабт кардан</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Бекор</Button>
            <Button onClick={() => { if (!form.title || !form.body) return; create.mutate(); }} disabled={create.isPending}>Нашр кардан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AnnouncementCard({ a, canCreate, onDelete, pinned }: { a: any; canCreate: boolean; onDelete: () => void; pinned?: boolean }) {
  const expired = a.expires_at && new Date(a.expires_at) < new Date();
  return (
    <Card className={`${pinned ? "border-primary/30 bg-primary/5" : ""} ${expired ? "opacity-60" : ""}`}>
      <CardContent className="pt-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {pinned && <Pin className="h-3.5 w-3.5 text-primary shrink-0" />}
            <h3 className="font-semibold text-sm">{a.title}</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${AUDIENCE_COLORS[a.audience] ?? ""}`}>
              {AUDIENCE_LABELS[a.audience] ?? a.audience}
            </span>
            {expired && <Badge variant="destructive" className="text-xs">Мӯҳлат гузашт</Badge>}
          </div>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{a.body}</p>
        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <span>{a.author?.last_name} {a.author?.first_name} • {new Date(a.created_at).toLocaleDateString("tg-TJ")}</span>
          {a.expires_at && (
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" />То {new Date(a.expires_at).toLocaleDateString("tg-TJ")}</span>
          )}
          {canCreate && (
            <button onClick={onDelete} className="text-red-500 hover:text-red-700 ml-2">Ҳазф</button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
