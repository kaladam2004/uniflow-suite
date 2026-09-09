import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Search, Layers, Calendar, FileText, Hash, FileArchive, Plus, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { confirmDialog } from "@/lib/confirmDialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SmartBadge } from "@/components/smart";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const ARCHIVE_TYPE_LABELS: Record<string, string> = {
  graduated: "Хатмкарда",
  expelled: "Ихроҷшуда",
  transferred: "Интиқолшуда",
  documents: "Ҳуҷҷатҳо",
  other: "Дигар",
};

const ARCHIVE_TYPE_COLORS: Record<string, { bg: string; color: string }> = {
  graduated: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  expelled: { bg: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" },
  transferred: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  documents: { bg: "hsl(38 92% 50% / 0.14)", color: "hsl(32 90% 40%)" },
  other: { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" },
};

const getTypeColor = (type: string) => ARCHIVE_TYPE_COLORS[type] || ARCHIVE_TYPE_COLORS.other;

const getTypeBadgeVariant = (type: string) =>
  type === "graduated" ? "success" : type === "expelled" ? "danger" : "neutral";

const emptyForm = { student_id: "", archive_type: "graduated", notes: "" };

export default function RegistrarArchivesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["registrar-archives"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("archive_records")
        .select(`
          *,
          student:students(
            id, user_id, student_id_number, course,
            profile:profiles(first_name, last_name, avatar_url)
          )
        `)
        .order("archived_at", { ascending: false });

      if (error) {
        console.error("Archive error:", error);
        throw error;
      }
      return data ?? [];
    },
  });

  const { data: students = [] } = useQuery({
    queryKey: ["reg-all-students-for-archives"],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, student_id_number, course, profile:profiles(first_name, last_name)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (record: any) => {
    setEditingId(record.id);
    setForm({
      student_id: record.student_id,
      archive_type: record.archive_type,
      notes: record.notes || "",
    });
    setSelectedRecord(null);
    setFormOpen(true);
  };

  const submit = async () => {
    if (!form.student_id || !form.archive_type) {
      toast.error("Майдонҳои ҳатмиро пур кунед");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        const { error } = await supabase
          .from("archive_records")
          .update({
            archive_type: form.archive_type,
            notes: form.notes || null,
          })
          .eq("id", editingId);
        if (error) throw error;
        toast.success("Парванда навсозӣ шуд");
      } else {
        const { error } = await supabase.from("archive_records").insert({
          student_id: form.student_id,
          archive_type: form.archive_type,
          notes: form.notes || null,
          archived_by: user?.id,
          archived_at: new Date().toISOString(),
        } as any);
        if (error) throw error;
        toast.success("Парванда ба бойгонӣ илова шуд");
      }
      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      qc.invalidateQueries({ queryKey: ["registrar-archives"] });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: any) => {
    if (!(await confirmDialog("Ин парвандаро аз бойгонӣ нест мекунед?"))) return;
    try {
      const { error } = await supabase.from("archive_records").delete().eq("id", record.id);
      if (error) throw error;
      toast.success("Парванда нест карда шуд");
      setSelectedRecord(null);
      qc.invalidateQueries({ queryKey: ["registrar-archives"] });
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const filtered = useMemo(() => {
    return records.filter((r) => {
      const s = r.student?.profile;
      const q = search.trim().toLowerCase();
      const matchesSearch = !q ||
        r.notes?.toLowerCase().includes(q) ||
        r.student?.student_id_number?.toLowerCase().includes(q) ||
        s?.first_name?.toLowerCase().includes(q) ||
        s?.last_name?.toLowerCase().includes(q);

      const matchesType = filterType === "all" || r.archive_type === filterType;
      return matchesSearch && matchesType;
    });
  }, [records, search, filterType]);

  const stats = {
    total: records.length,
    graduated: records.filter(r => r.archive_type === "graduated").length,
    expelled: records.filter(r => r.archive_type === "expelled").length,
  };

  const mainStats = [
    { label: "Ҳамагӣ парвандаҳо", value: stats.total, icon: Layers, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Хатмкардаҳо", value: stats.graduated, icon: FileText, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Ихроҷшудаҳо", value: stats.expelled, icon: Archive, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Бойгонии рақамӣ</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷҷатҳо ва парвандаҳои бойгонишуда</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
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

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <Input
            placeholder="Ҷустуҷӯ аз рӯи ном ё ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 w-full rounded-xl text-[13px]"
          />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="h-9 w-full sm:w-[200px] rounded-xl text-[13px]">
            <SelectValue placeholder="Намуд" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи намудҳо</SelectItem>
            {Object.entries(ARCHIVE_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button onClick={openCreate} className="h-9 rounded-xl gap-1.5 text-[13px] flex-shrink-0">
          <Plus className="h-4 w-4" /> Нав
        </Button>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 rounded-2xl animate-pulse" style={{ background: "hsl(var(--muted))" }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 flex flex-col items-center gap-3 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <FileArchive className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дар бойгонӣ парванда ёфт нашуд</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(r => (
            <div
              key={r.id}
              onClick={() => {
                if (r.student?.id) {
                  navigate(`/registrar/students/${r.student.id}`);
                } else {
                  toast.error("Профили ин донишҷӯ ёфт нашуд");
                }
              }}
              className="group flex flex-col p-5 rounded-2xl cursor-pointer transition-shadow hover:shadow-md"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9 flex-shrink-0">
                    <AvatarImage src={r.student?.profile?.avatar_url || ""} />
                    <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                      {initials(r.student?.profile?.last_name, r.student?.profile?.first_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.student?.profile?.last_name} {r.student?.profile?.first_name}</p>
                    <p className="text-[10.5px] font-semibold tracking-wide flex items-center gap-1 mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Hash className="h-2.5 w-2.5" /> {r.student?.student_id_number || "---"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 mb-3">
                <p className="text-[12px] leading-relaxed line-clamp-2" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {r.notes || "Тавсиф ворид нашудааст."}
                </p>
              </div>

              <div className="pt-3 flex items-center justify-between mt-auto" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                <SmartBadge variant={getTypeBadgeVariant(r.archive_type)} className="text-[10px]">
                  {ARCHIVE_TYPE_LABELS[r.archive_type] || r.archive_type}
                </SmartBadge>
                <div className="flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <Calendar className="h-3 w-3" />
                  <span className="text-[11px] font-semibold">{r.archived_at ? format(new Date(r.archived_at), "dd.MM.yyyy") : "—"}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!selectedRecord} onOpenChange={(o) => !o && setSelectedRecord(null)}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl">
          {selectedRecord && (
            <>
              <div
                className="p-6 flex flex-col items-center text-center gap-3"
                style={{ background: getTypeColor(selectedRecord.archive_type).bg, borderBottom: "1px solid hsl(var(--border))" }}
              >
                <Avatar className="h-16 w-16 border-2" style={{ borderColor: "hsl(var(--card))" }}>
                  <AvatarImage src={selectedRecord.student?.profile?.avatar_url || ""} />
                  <AvatarFallback className="text-[15px] font-bold" style={{ background: getTypeColor(selectedRecord.archive_type).color, color: "hsl(var(--card))" }}>
                    {initials(selectedRecord.student?.profile?.last_name, selectedRecord.student?.profile?.first_name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <DialogTitle className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                    {selectedRecord.student?.profile?.last_name} {selectedRecord.student?.profile?.first_name}
                  </DialogTitle>
                  <p className="text-[11px] font-semibold tracking-wide flex items-center justify-center gap-1 mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <Hash className="h-3 w-3" /> {selectedRecord.student?.student_id_number}
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl flex flex-col items-center justify-center text-center gap-1" style={{ background: "hsl(var(--muted))" }}>
                    <span className="text-[10.5px] font-semibold flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Layers className="h-3 w-3" /> Намуд
                    </span>
                    <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                      {ARCHIVE_TYPE_LABELS[selectedRecord.archive_type] || selectedRecord.archive_type}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl flex flex-col items-center justify-center text-center gap-1" style={{ background: "hsl(var(--muted))" }}>
                    <span className="text-[10.5px] font-semibold flex items-center gap-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Calendar className="h-3 w-3" /> Сана
                    </span>
                    <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                      {selectedRecord.archived_at ? format(new Date(selectedRecord.archived_at), "dd.MM.yyyy") : "—"}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-[11px] font-semibold flex items-center gap-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <FileText className="h-3.5 w-3.5" /> Тафсилот
                  </h4>
                  <p className="text-[13px] leading-relaxed p-3 rounded-xl" style={{ color: "hsl(var(--foreground))", background: "hsl(var(--muted))" }}>
                    {selectedRecord.notes || "Ягон тафсилот ё сабаб ворид нашудааст."}
                  </p>
                </div>
              </div>

              <div className="px-6 pb-6 flex items-center justify-center gap-2 flex-wrap">
                <Button variant="outline" onClick={() => setSelectedRecord(null)} className="h-9 px-6 rounded-xl text-[12px] font-semibold">
                  Пӯшидан
                </Button>
                <Button
                  variant="outline"
                  onClick={() => openEdit(selectedRecord)}
                  className="h-9 px-4 rounded-xl text-[12px] font-semibold gap-1.5"
                >
                  <Pencil className="h-3.5 w-3.5" /> Ислоҳ
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleDelete(selectedRecord)}
                  className="h-9 px-4 rounded-xl text-[12px] font-semibold gap-1.5"
                  style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.25)" }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Нест кардан
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-2xl max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
              {editingId ? "Таҳрири парванда" : "Илова ба бойгонӣ"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ *</Label>
              <Select
                value={form.student_id}
                onValueChange={(v) => setForm({ ...form, student_id: v })}
                disabled={!!editingId}
              >
                <SelectTrigger className="rounded-xl h-9">
                  <SelectValue placeholder="Интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {students.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.profile?.last_name} {s.profile?.first_name} ({s.student_id_number}) - Курси {s.course}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Намуди бойгонӣ *</Label>
              <Select value={form.archive_type} onValueChange={(v) => setForm({ ...form, archive_type: v })}>
                <SelectTrigger className="rounded-xl h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ARCHIVE_TYPE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тафсилот / Сабаб</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={3}
                className="rounded-xl resize-none text-[13px]"
                placeholder="Масалан: Диплом бо аъло..."
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setFormOpen(false)}>Бекор</Button>
            <Button className="rounded-xl" onClick={submit} disabled={saving}>
              {saving ? "Дар ҳоли сабт..." : editingId ? "Захира кардан" : "Илова кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
