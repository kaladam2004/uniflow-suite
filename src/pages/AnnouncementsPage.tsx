import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Megaphone, Plus, Pin, Clock, Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/lib/confirmDialog";

const AUDIENCE_LABELS: Record<string, string> = {
  all: "Ҳама", students: "Донишҷӯён", teachers: "Омӯзгорон",
  parents: "Волидайн", staff: "Кормандон",
};
const AUDIENCE_STYLE: Record<string, string> = {
  all: "bg-blue-100 text-blue-700",
  students: "bg-green-100 text-green-700",
  teachers: "bg-purple-100 text-purple-700",
  parents: "bg-orange-100 text-orange-700",
  staff: "bg-gray-100 text-gray-600",
};

const EMPTY_FORM = { title: "", body: "", audience: "all", is_pinned: false, expires_at: "" };

export default function AnnouncementsPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canCreate = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "head_of_department", "registrar"]);
  const [dialog, setDialog] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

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

  const openCreate = () => { setEditTarget(null); setForm({ ...EMPTY_FORM }); setDialog(true); };
  const openEdit   = (a: any) => {
    setEditTarget(a);
    setForm({ title: a.title, body: a.body, audience: a.audience, is_pinned: a.is_pinned, expires_at: a.expires_at?.slice(0, 10) ?? "" });
    setDialog(true);
  };

  const create = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) throw new Error("Сарлавҳа зарур");
      if (!form.body.trim()) throw new Error("Матн зарур");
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
      toast.success("Эъломия нашр шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const update = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) throw new Error("Сарлавҳа зарур");
      if (!form.body.trim()) throw new Error("Матн зарур");
      const { error } = await supabase.from("announcements").update({
        title: form.title,
        body: form.body,
        audience: form.audience as any,
        is_pinned: form.is_pinned,
        expires_at: form.expires_at || null,
      } as any).eq("id", editTarget.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["announcements"] });
      setDialog(false);
      toast.success("Эъломия янгиланди");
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

  const handleDelete = async (id: string) => {
    if (await confirmDialog("Эъломияни ҳазф кунем?")) remove.mutate(id);
  };

  const pinned  = announcements.filter((a: any) => a.is_pinned);
  const regular = announcements.filter((a: any) => !a.is_pinned);
  const isPending = create.isPending || update.isPending;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-800">Ахборот ва эълонҳо</h1>
          <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-medium">{announcements.length}</span>
        </div>
        {canCreate && (
          <Button onClick={openCreate} className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white h-9 px-4 rounded-lg text-sm flex items-center gap-2">
            <Plus className="h-4 w-4" /> Эъломия илова кардан
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-10 text-center text-sm text-gray-400">Боркунӣ…</div>
      ) : announcements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm py-20 text-center">
          <Megaphone className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p className="text-sm text-gray-400">Эъломия нест</p>
        </div>
      ) : (
        <div className="space-y-4">
          {pinned.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Pin className="h-3.5 w-3.5 text-[#1e3a8a]" />
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Сабтшуда</span>
              </div>
              {pinned.map((a: any) => (
                <ACard key={a.id} a={a} canCreate={canCreate} onEdit={() => openEdit(a)} onDelete={() => handleDelete(a.id)} isPinned />
              ))}
            </div>
          )}
          {regular.length > 0 && (
            <div className="space-y-3">
              {pinned.length > 0 && <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide block">Ҳама эъломияҳо</span>}
              {regular.map((a: any) => (
                <ACard key={a.id} a={a} canCreate={canCreate} onEdit={() => openEdit(a)} onDelete={() => handleDelete(a.id)} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialog} onOpenChange={o => { if (!o) { setDialog(false); setEditTarget(null); } }}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-gray-800">
              {editTarget ? "Эъломияни таҳрир кардан" : "Эъломияи нав"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-gray-500 mb-1 block">Сарлавҳа *</Label>
              <Input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} className="rounded-lg border-gray-200" />
            </div>
            <div>
              <Label className="text-xs text-gray-500 mb-1 block">Матн *</Label>
              <Textarea value={form.body} onChange={e => setForm(p => ({ ...p, body: e.target.value }))} rows={4} className="rounded-lg border-gray-200 resize-none" />
            </div>
            <div>
              <Label className="text-xs text-gray-500 mb-1 block">Мухотаб</Label>
              <Select value={form.audience} onValueChange={v => setForm(p => ({ ...p, audience: v }))}>
                <SelectTrigger className="rounded-lg border-gray-200"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(AUDIENCE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-500 mb-1 block">Мӯҳлати амал</Label>
                <Input type="date" value={form.expires_at} onChange={e => setForm(p => ({ ...p, expires_at: e.target.value }))} className="rounded-lg border-gray-200" />
              </div>
              <div className="flex items-center gap-2 pt-5">
                <input type="checkbox" id="pinned" checked={form.is_pinned} onChange={e => setForm(p => ({ ...p, is_pinned: e.target.checked }))} className="w-4 h-4 rounded accent-[#1e3a8a]" />
                <Label htmlFor="pinned" className="text-sm cursor-pointer">Сабт кардан</Label>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialog(false)} className="rounded-lg">Бекор</Button>
            <Button
              onClick={() => editTarget ? update.mutate() : create.mutate()}
              disabled={isPending}
              className="bg-[#1e3a8a] hover:bg-[#1e40af] text-white rounded-lg"
            >
              {isPending ? "Сабт..." : editTarget ? "Сабт кардан" : "Нашр кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ACard({ a, canCreate, onEdit, onDelete, isPinned }: {
  a: any; canCreate: boolean; onEdit: () => void; onDelete: () => void; isPinned?: boolean;
}) {
  const expired = a.expires_at && new Date(a.expires_at) < new Date();
  const authorName = [a.author?.last_name, a.author?.first_name].filter(Boolean).join(" ") || "—";
  const dateStr = new Date(a.created_at).toLocaleDateString("ru-RU", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div className={`bg-white rounded-2xl border shadow-sm p-4 transition-all ${isPinned ? "border-[#1e3a8a]/30 bg-blue-50/30" : "border-gray-200"} ${expired ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          {isPinned && <Pin className="h-3.5 w-3.5 text-[#1e3a8a] mt-0.5 flex-shrink-0" />}
          <div className="min-w-0">
            <h3 className="font-semibold text-sm text-gray-800">{a.title}</h3>
            <p className="text-sm text-gray-500 mt-1.5 leading-relaxed whitespace-pre-wrap">{a.body}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${AUDIENCE_STYLE[a.audience] ?? "bg-gray-100 text-gray-600"}`}>
            {AUDIENCE_LABELS[a.audience] ?? a.audience}
          </span>
          {expired && <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">Мӯҳлат гузашт</span>}
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
        <div className="flex items-center gap-3 text-xs text-gray-400">
          <span className="font-medium text-gray-500">{authorName}</span>
          <span>{dateStr}</span>
          {a.expires_at && (
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> То {new Date(a.expires_at).toLocaleDateString("ru-RU")}</span>
          )}
        </div>
        {canCreate && (
          <div className="flex items-center gap-2">
            <button onClick={onEdit} className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-600 transition-colors">
              <Pencil className="h-3.5 w-3.5" /> Таҳрир
            </button>
            <button onClick={onDelete} className="flex items-center gap-1 text-xs text-red-400 hover:text-red-600 transition-colors">
              <Trash2 className="h-3.5 w-3.5" /> Ҳазф
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
