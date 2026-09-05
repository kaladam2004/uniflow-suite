import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useConfirm } from "@/components/smart";
import {
  DoorOpen, Plus, Search, Users, Building2,
  Edit2, Trash2, Loader2, X,
  Presentation, FlaskConical, Monitor, BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";

/* ─── Навъи аудитория — ранг ва нишона ─── */
const TYPE_PAL: Record<string, { bg: string; color: string; border: string; label: string; Icon: React.ElementType }> = {
  lecture:  { bg: "hsl(221 83% 53% / 0.08)", color: "hsl(221 83% 46%)",  border: "hsl(221 83% 53% / 0.18)", label: "Лексиявӣ",   Icon: Presentation },
  lab:      { bg: "hsl(262 83% 58% / 0.08)", color: "hsl(262 83% 50%)",  border: "hsl(262 83% 58% / 0.18)", label: "Лабораторӣ", Icon: FlaskConical  },
  seminar:  { bg: "hsl(142 71% 45% / 0.08)", color: "hsl(142 71% 36%)",  border: "hsl(142 71% 45% / 0.18)", label: "Семинар",    Icon: BookOpen      },
  computer: { bg: "hsl(198 93% 60% / 0.08)", color: "hsl(198 93% 38%)",  border: "hsl(198 93% 60% / 0.18)", label: "Компютерӣ", Icon: Monitor       },
};
const DEFAULT_PAL = { bg: "hsl(var(--accent))", color: "hsl(var(--foreground))", border: "hsl(var(--border))", label: "Дигар", Icon: DoorOpen };
const getPal = (t: string) => TYPE_PAL[t] ?? DEFAULT_PAL;

const ROOM_TYPES = [
  { value: "lecture",  label: "Лексиявӣ"   },
  { value: "lab",      label: "Лабораторӣ" },
  { value: "seminar",  label: "Семинар"    },
  { value: "computer", label: "Компютерӣ" },
];

const CONDITION_OPTIONS = [
  { value: "good",           label: "Хуб"          },
  { value: "needs_repair",   label: "Таъмирталаб"  },
  { value: "under_repair",   label: "Дар таъмир"   },
  { value: "out_of_service", label: "Ғайрифаъол"   },
];

const BLANK = { number: "", building: "", capacity: 30, type: "lecture", is_active: true, condition: "good", has_projector: false, has_smart_board: false, floor: "" };

export default function ClassroomsPage() {
  const qc                               = useQueryClient();
  const { confirm, dialog }              = useConfirm();
  const { hasAnyRole }                   = useAuth();
  const canWrite                         = hasAnyRole(["super_admin", "rector", "dean", "vice_dean"]);

  const [search, setSearch]              = useState("");
  const [filterBuilding, setFilterB]     = useState("all");
  const [filterType, setFilterT]         = useState("all");

  const [dlgOpen, setDlgOpen]            = useState(false);
  const [editing, setEditing]            = useState<any | null>(null);
  const [form, setForm]                  = useState<typeof BLANK>({ ...BLANK });
  const [saving, setSaving]              = useState(false);
  const [addBuild, setAddBuild]          = useState(false);
  const [newBuild, setNewBuild]          = useState("");

  /* ─── Маълумот ─── */
  const { data: classrooms = [], isLoading } = useQuery({
    queryKey: ["classrooms"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("classrooms").select("*").is("deleted_at", null).order("number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const buildings = useMemo(() => {
    return [...new Set(classrooms.map((r: any) => r.building).filter(Boolean))].sort() as string[];
  }, [classrooms]);

  const filtered = useMemo(() => classrooms.filter((r: any) => {
    const q = search.toLowerCase();
    return (
      ((r.number ?? "").toLowerCase().includes(q) || (r.building ?? "").toLowerCase().includes(q))
      && (filterBuilding === "all" || r.building === filterBuilding)
      && (filterType     === "all" || r.type     === filterType)
    );
  }), [classrooms, search, filterBuilding, filterType]);

  const totalCap  = filtered.reduce((s, r) => s + (r.capacity ?? 0), 0);
  const activeNum = classrooms.filter((r: any) => r.is_active).length;

  /* ─── Амалиётҳо ─── */
  function openCreate() {
    setEditing(null);
    setForm({ ...BLANK });
    setAddBuild(false);
    setNewBuild("");
    setDlgOpen(true);
  }
  function openEdit(r: any) {
    setEditing(r);
    setForm({
      number: r.number, building: r.building, capacity: r.capacity, type: r.type, is_active: r.is_active,
      condition: r.condition ?? "good", has_projector: r.has_projector ?? false, has_smart_board: r.has_smart_board ?? false,
      floor: r.floor != null ? String(r.floor) : "",
    });
    setAddBuild(false);
    setNewBuild("");
    setDlgOpen(true);
  }

  async function save() {
    const building = addBuild ? newBuild.trim() : form.building;
    if (!form.number.trim()) return toast.error("Рақами аудиторияро дохил кунед");
    if (!building)           return toast.error("Биноро нишон диҳед");
    setSaving(true);
    try {
      const payload = { ...form, building, floor: form.floor.trim() ? Number(form.floor) : null, type: form.type as "computer" | "laboratory" | "lecture" | "other" | "seminar" | "sport" };
      if (editing) {
        await supabase.from("classrooms").update(payload).eq("id", editing.id);
        await logAudit({ action: "update", resource_type: "classrooms", resource_id: editing.id as string | undefined, details: { before: editing, after: payload } });
        toast.success("Навсозӣ шуд");
      } else {
        const { data } = await supabase.from("classrooms").insert([payload]).select("id").single();
        await logAudit({ action: "create", resource_type: "classrooms", resource_id: data?.id as string | undefined, details: { before: null, after: payload } });
        toast.success("Захира шуд");
      }
      setDlgOpen(false);
      qc.invalidateQueries({ queryKey: ["classrooms"] });
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  }

  async function remove(e: React.MouseEvent, r: any) {
    e.stopPropagation();
    const ok = await confirm({
      title: "Нест кардан",
      description: `Аудиторияи ${r.number} (Бино ${r.building}) нест карда мешавад. Идома диҳед?`,
    });
    if (!ok) return;
    await supabase.from("classrooms").update({ deleted_at: new Date().toISOString() }).eq("id", r.id);
    await logAudit({ action: "delete", resource_type: "classrooms", resource_id: r.id as string | undefined, details: { before: r, after: null } });
    qc.invalidateQueries({ queryKey: ["classrooms"] });
    toast.success("Нест карда шуд");
  }

  /* ─── JSX ─── */
  return (
    <div className="space-y-5 w-full">
      {dialog}

      {/* Сарлавҳа */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            Фонди таълимӣ
          </p>
          <h1 className="text-[22px] font-bold tracking-tight"
            style={{ color: "hsl(var(--foreground))" }}>
            Аудиторияҳо
          </h1>
        </div>
        {canWrite && (
          <Button onClick={openCreate} className="h-9 rounded-xl text-[12.5px] gap-1.5 font-semibold">
            <Plus className="h-4 w-4" /> Аудитория илова кун
          </Button>
        )}
      </div>

      {/* Оморҳо */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Ҷамъи аудиторияҳо", value: classrooms.length,  sub: "Дар система"       },
          { label: "Ёфтшуда",            value: filtered.length,    sub: "Мувофиқи филтр"    },
          { label: "Ғунҷоиши умумӣ",     value: totalCap,           sub: "Нафар (филтршуда)" },
          { label: "Фаъол",              value: activeNum,           sub: "Аудитория"         },
        ].map((s, i) => (
          <div key={i} className="p-4 rounded-2xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <p className="text-[11px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
              {s.label}
            </p>
            <p className="text-[26px] font-bold leading-none mt-1"
              style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              {s.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Филтрҳо */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Ҷустуҷӯ */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
            style={{ color: "hsl(var(--muted-foreground))" }} />
          <Input
            placeholder="Ҷустуҷӯи аудитория..."
            className="pl-9 h-9 w-52 rounded-xl text-[13px]"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Бино */}
        {buildings.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {["all", ...buildings].map((b) => {
              const active = filterBuilding === b;
              return (
                <button key={b} onClick={() => setFilterB(b)}
                  className="h-8 px-3 rounded-xl text-[12px] font-medium transition-colors"
                  style={active
                    ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                    : { background: "hsl(var(--accent))", color: "hsl(var(--muted-foreground))" }}>
                  {b === "all" ? "Ҳама биноҳо" : `Бино ${b}`}
                </button>
              );
            })}
          </div>
        )}

        {/* Навъ */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {[{ value: "all", label: "Ҳама навъ" }, ...ROOM_TYPES].map((t) => {
            const active = filterType === t.value;
            const pal    = t.value !== "all" ? getPal(t.value) : null;
            return (
              <button key={t.value} onClick={() => setFilterT(t.value)}
                className="h-8 px-3 rounded-xl text-[12px] font-medium transition-colors"
                style={active && pal
                  ? { background: pal.bg, color: pal.color, border: `1px solid ${pal.border}` }
                  : active
                  ? { background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }
                  : { background: "hsl(var(--accent))", color: "hsl(var(--muted-foreground))" }}>
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Решётка */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center rounded-2xl"
          style={{ border: "1.5px dashed hsl(var(--border))" }}>
          <DoorOpen className="h-10 w-10 mx-auto mb-3"
            style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Аудиторияҳо ёфт нашуданд
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filtered.map((r: any) => {
            const pal  = getPal(r.type);
            const Icon = pal.Icon;
            return (
              <div key={r.id}
                onClick={canWrite ? () => openEdit(r) : undefined}
                className={`group relative rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-1${canWrite ? " cursor-pointer" : ""}`}
                style={{
                  background : "hsl(var(--card))",
                  border     : `1px solid hsl(var(--border))`,
                  opacity    : r.is_active ? 1 : 0.55,
                }}>
                {/* Аксент чизиқ */}
                <div style={{ height: "3px", background: pal.color }} />

                <div className="p-4">
                  {/* Боло */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: pal.bg, color: pal.color }}>
                      <Icon className="h-5 w-5" />
                    </div>
                    {canWrite && (
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); openEdit(r); }}
                          title="Таҳрир"
                          className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors"
                          style={{ background: "hsl(var(--accent))", color: "hsl(var(--muted-foreground))" }}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={(e) => remove(e, r)}
                          title="Нест кун"
                          className="h-7 w-7 rounded-lg flex items-center justify-center transition-colors hover:!bg-red-50 hover:!text-red-500"
                          style={{ background: "hsl(var(--accent))", color: "hsl(var(--muted-foreground))" }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Рақами хона */}
                  <p className="text-[20px] font-bold leading-none mb-1"
                    style={{ color: "hsl(var(--foreground))" }}>
                    {r.number}
                  </p>

                  {/* Навъ badge */}
                  <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-lg mb-3"
                    style={{ background: pal.bg, color: pal.color }}>
                    {pal.label}
                  </span>

                  {/* Пой: бино + ғунҷоиш */}
                  <div className="flex items-center justify-between pt-2.5"
                    style={{ borderTop: "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-1"
                      style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Building2 className="h-3 w-3 flex-shrink-0" />
                      <span className="text-[11px] font-medium truncate max-w-[52px]">Бино {r.building}</span>
                    </div>
                    <div className="flex items-center gap-1"
                      style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Users className="h-3 w-3" />
                      <span className="text-[11px] font-medium">{r.capacity}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Плитка — илова кун */}
          {canWrite && (
            <button
              onClick={openCreate}
              className="h-44 rounded-2xl flex flex-col items-center justify-center gap-2 transition-colors hover:bg-[hsl(var(--accent))]"
              style={{ border: "1.5px dashed hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
              <Plus className="h-6 w-6" />
              <span className="text-[12px] font-medium">Илова кун</span>
            </button>
          )}
        </div>
      )}

      {/* ── Диалог — эҷод / таҳрир ── */}
      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-bold">
              {editing ? "Таҳрири аудитория" : "Аудиторияи нав"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            {/* Рақам */}
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold">Рақами аудитория</Label>
              <Input
                value={form.number}
                onChange={(e) => setForm({ ...form, number: e.target.value })}
                placeholder="Масалан: 305"
                className="rounded-xl text-[13px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Бино */}
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Бино</Label>
                {addBuild ? (
                  <div className="flex gap-1">
                    <Input
                      value={newBuild}
                      onChange={(e) => setNewBuild(e.target.value)}
                      placeholder="Масалан: А"
                      className="rounded-xl text-[13px] flex-1"
                      autoFocus
                    />
                    <button
                      onClick={() => setAddBuild(false)}
                      className="px-2 rounded-xl transition-colors"
                      style={{ background: "hsl(var(--accent))", color: "hsl(var(--muted-foreground))" }}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <Select
                    value={form.building}
                    onValueChange={(v) => {
                      if (v === "__new__") { setAddBuild(true); setNewBuild(""); }
                      else setForm({ ...form, building: v });
                    }}>
                    <SelectTrigger className="rounded-xl text-[13px]">
                      <SelectValue placeholder="Интихоб кун" />
                    </SelectTrigger>
                    <SelectContent>
                      {buildings.map((b) => (
                        <SelectItem key={b} value={b}>Бино {b}</SelectItem>
                      ))}
                      <SelectItem value="__new__" className="font-semibold" style={{ color: "hsl(var(--primary))" }}>
                        + Бинои нав
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Ғунҷоиш */}
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Ғунҷоиш</Label>
                <Input
                  type="number"
                  min={1}
                  max={999}
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                  className="rounded-xl text-[13px]"
                />
              </div>
            </div>

            {/* Навъ */}
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold">Навъи аудитория</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger className="rounded-xl text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROOM_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Ошёна */}
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Ошёна</Label>
                <Input
                  type="number"
                  value={form.floor}
                  onChange={(e) => setForm({ ...form, floor: e.target.value })}
                  placeholder="Масалан: 3"
                  className="rounded-xl text-[13px]"
                />
              </div>

              {/* Ҳолат */}
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold">Ҳолат</Label>
                <Select value={form.condition} onValueChange={(v) => setForm({ ...form, condition: v })}>
                  <SelectTrigger className="rounded-xl text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONDITION_OPTIONS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Таҷҳизот */}
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold">Таҷҳизот</Label>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-[13px] cursor-pointer select-none">
                  <input type="checkbox" checked={form.has_projector} onChange={(e) => setForm({ ...form, has_projector: e.target.checked })} className="h-4 w-4 rounded" />
                  Проектор
                </label>
                <label className="flex items-center gap-2 text-[13px] cursor-pointer select-none">
                  <input type="checkbox" checked={form.has_smart_board} onChange={(e) => setForm({ ...form, has_smart_board: e.target.checked })} className="h-4 w-4 rounded" />
                  Smart Board
                </label>
              </div>
            </div>

            {/* Фаъол toggle */}
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setForm({ ...form, is_active: !form.is_active })}
                className="h-5 w-9 rounded-full relative transition-colors"
                style={{ background: form.is_active ? "hsl(var(--primary))" : "hsl(var(--muted))" }}>
                <span
                  className="absolute top-0.5 h-4 w-4 rounded-full shadow transition-transform"
                  style={{ background: "#fff", transform: form.is_active ? "translateX(16px)" : "translateX(2px)" }}
                />
              </button>
              <Label
                className="text-[13px] font-medium cursor-pointer select-none"
                onClick={() => setForm({ ...form, is_active: !form.is_active })}>
                {form.is_active ? "Фаъол" : "Ғайрифаъол"}
              </Label>
            </div>
          </div>

          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setDlgOpen(false)} className="rounded-xl">
              Бекор
            </Button>
            <Button onClick={save} disabled={saving} className="rounded-xl min-w-[100px]">
              {saving
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : editing ? "Захира кун" : "Эҷод кун"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
