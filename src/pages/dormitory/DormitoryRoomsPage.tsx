import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  DoorOpen, BedDouble, UserCheck, Zap, Plus,
  Search, Pencil, Trash2, ChevronLeft, ChevronRight, Loader2,
  X, Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

/* ── Bed status config ──────────────────────────────────────── */
const BED_STATUS: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  free:        { label: "Холӣ",   bg: "hsl(160 70% 36% / 0.12)", text: "hsl(160 68% 30%)", dot: "hsl(160 84% 39%)" },
  occupied:    { label: "Банд",   bg: "hsl(217 91% 60% / 0.12)", text: "hsl(217 80% 48%)", dot: "hsl(217 80% 48%)" },
  reserved:    { label: "Захира", bg: "hsl(258 83% 58% / 0.12)", text: "hsl(258 76% 50%)", dot: "hsl(258 76% 50%)" },
  maintenance: { label: "Таъмир", bg: "hsl(38 92% 50% / 0.12)",  text: "hsl(38 84% 38%)",  dot: "hsl(38 92% 50%)" },
};

function BedDot({ status }: { status: string }) {
  const cfg = BED_STATUS[status] ?? BED_STATUS.free;
  return (
    <span
      title={cfg.label}
      className="inline-block w-5 h-5 rounded-md"
      style={{ background: cfg.dot, border: "2px solid hsl(var(--card))", boxShadow: "0 1px 2px hsl(var(--foreground) / 0.1)" }}
    />
  );
}

function StatusPill({ status }: { status: string }) {
  const cfg = BED_STATUS[status] ?? BED_STATUS.free;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ background: cfg.bg, color: cfg.text }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: cfg.dot }} />
      {cfg.label}
    </span>
  );
}

export default function DormitoryRoomsPage() {
  const { hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canManage = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);

  const [search,         setSearch]         = useState("");
  const [dormFilter,     setDormFilter]     = useState("all");
  const [page,           setPage]           = useState(1);
  const [roomDialogOpen, setRoomDialogOpen] = useState(false);
  const [roomEditing,    setRoomEditing]    = useState<any | null>(null);
  const [roomForm,       setRoomForm]       = useState({ dormitory_id: "", room_number: "", floor: "", capacity: "2", notes: "", gender: "any" });
  const [bedDialogOpen,  setBedDialogOpen]  = useState(false);
  const [bedRoom,        setBedRoom]        = useState<any | null>(null);
  const [bedNumber,      setBedNumber]      = useState("");
  const [bedStatus,      setBedStatus]      = useState("free");
  const [editingBed,     setEditingBed]     = useState<any | null>(null);
  const pageSize = 12;

  /* ── Queries ─────────────────────────────────────────────── */
  const { data: rooms = [], isLoading } = useQuery({
    queryKey: ["dorm-rooms"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_rooms")
        .select(`id, room_number, floor, capacity, notes, dormitory_id, gender, dormitories(name), dorm_beds(id, status)`)
        .order("room_number");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: dormitories = [] } = useQuery({
    queryKey: ["dormitories-select"],
    queryFn: async () => {
      const { data, error } = await supabase.from("dormitories").select("id, name").eq("is_active", true).is("deleted_at", null).order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: dialogBeds = [] } = useQuery({
    queryKey: ["dorm-beds-dialog", bedRoom?.id],
    enabled: !!bedRoom?.id && bedDialogOpen,
    queryFn: async () => {
      const { data, error } = await supabase.from("dorm_beds").select("id, bed_number, status").eq("room_id", bedRoom!.id).order("bed_number");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  /* ── Stats ───────────────────────────────────────────────── */
  const stats = {
    totalRooms:   rooms.length,
    totalBeds:    rooms.reduce((a, r) => a + (r.dorm_beds?.length || 0), 0),
    freeBeds:     rooms.reduce((a, r) => a + (r.dorm_beds?.filter((b: any) => b.status === "free").length || 0), 0),
    occupiedBeds: rooms.reduce((a, r) => a + (r.dorm_beds?.filter((b: any) => b.status === "occupied").length || 0), 0),
  };

  const mainStats = [
    { label: "Ҳуҷраҳо",   value: stats.totalRooms,   icon: DoorOpen,   color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Ҷойҳо",     value: stats.totalBeds,    icon: BedDouble,  color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Холӣ",      value: stats.freeBeds,     icon: BedDouble,  color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Ишғолшуда", value: stats.occupiedBeds, icon: UserCheck,  color: "hsl(0 72% 44%)",   bg: "hsl(0 78% 52% / 0.1)" },
  ];

  /* ── Filter ──────────────────────────────────────────────── */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms
      .filter((r: any) => dormFilter === "all" || r.dormitory_id === dormFilter)
      .filter((r: any) => !q || String(r.room_number ?? "").toLowerCase().includes(q) || String(r.dormitories?.name ?? "").toLowerCase().includes(q));
  }, [rooms, search, dormFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows  = filtered.slice((page - 1) * pageSize, page * pageSize);

  /* ── Invalidate ──────────────────────────────────────────── */
  const invalidateRooms = () => {
    qc.invalidateQueries({ queryKey: ["dorm-rooms"] });
    qc.invalidateQueries({ queryKey: ["dorm-bed-stats"] });
  };

  /* ── Mutations ───────────────────────────────────────────── */
  const createRoom = useMutation({
    mutationFn: async () => {
      if (!roomForm.dormitory_id) throw new Error("Хобгоҳро интихоб кунед");
      if (!roomForm.room_number.trim()) throw new Error("Рақами ҳуҷра ҳатмист");
      const capacity = Number(roomForm.capacity);
      const floor    = roomForm.floor ? Number(roomForm.floor) : null;
      const { data: newRoom, error } = await supabase.from("dorm_rooms").insert({ dormitory_id: roomForm.dormitory_id, room_number: roomForm.room_number.trim(), floor, capacity, notes: roomForm.notes.trim() || null, gender: roomForm.gender } as any).select("id").single();
      if (error) throw error;
      const beds = Array.from({ length: capacity }, (_, i) => ({ room_id: newRoom.id, bed_number: String(i + 1), status: "free" as const }));
      const { error: bedError } = await supabase.from("dorm_beds").insert(beds as any);
      if (bedError) throw bedError;
    },
    onSuccess: () => { invalidateRooms(); setRoomDialogOpen(false); toast.success("Ҳуҷра ва катҳо илова шуданд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateRoom = useMutation({
    mutationFn: async () => {
      if (!roomEditing) return;
      const capacity = Number(roomForm.capacity);
      const floor    = roomForm.floor ? Number(roomForm.floor) : null;
      if (!roomForm.room_number.trim()) throw new Error("Рақами ҳуҷра ҳатмист");
      const { error } = await supabase.from("dorm_rooms").update({ dormitory_id: roomForm.dormitory_id, room_number: roomForm.room_number.trim(), floor, capacity, notes: roomForm.notes.trim() || null, gender: roomForm.gender } as any).eq("id", roomEditing.id);
      if (error) throw error;
      const existingBeds = roomEditing.dorm_beds?.length ?? 0;
      if (existingBeds === 0) {
        const beds = Array.from({ length: capacity }, (_, i) => ({ room_id: roomEditing.id, bed_number: String(i + 1), status: "free" as const }));
        await supabase.from("dorm_beds").insert(beds as any);
      }
    },
    onSuccess: () => { invalidateRooms(); setRoomDialogOpen(false); setRoomEditing(null); toast.success("Ҳуҷра навсозӣ шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteRoom = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("dorm_rooms").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { invalidateRooms(); toast.success("Ҳуҷра ҳазф шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const saveBed = useMutation({
    mutationFn: async () => {
      if (!bedRoom?.id) throw new Error("Ҳуҷра интихоб нашудааст");
      if (!bedNumber.trim()) throw new Error("Рақами кат ҳатмист");
      if (editingBed) {
        const { error } = await supabase.from("dorm_beds").update({ bed_number: bedNumber.trim(), status: bedStatus as any } as any).eq("id", editingBed.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("dorm_beds").insert({ room_id: bedRoom.id, bed_number: bedNumber.trim(), status: bedStatus as any } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      invalidateRooms();
      qc.invalidateQueries({ queryKey: ["dorm-beds-dialog", bedRoom?.id] });
      setEditingBed(null); setBedNumber(""); setBedStatus("free");
      toast.success("Кат сабт шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const autoFillAllBeds = useMutation({
    mutationFn: async () => {
      const incomplete = rooms.filter((r: any) => (r.dorm_beds?.length ?? 0) < Number(r.capacity || 2));
      if (incomplete.length === 0) throw new Error("Тамоми ҳуҷраҳо аллакай катдор ҳастанд");
      const bedsToInsert: any[] = [];
      for (const r of incomplete) {
        const cap = Number(r.capacity) || 2;
        const existing = r.dorm_beds?.length ?? 0;
        for (let i = existing + 1; i <= cap; i++) bedsToInsert.push({ room_id: r.id, bed_number: String(i), status: "free" });
      }
      if (bedsToInsert.length === 0) throw new Error("Тамоми ҳуҷраҳо аллакай катдор ҳастанд");
      const { error } = await supabase.from("dorm_beds").insert(bedsToInsert as any);
      if (error) throw error;
      return incomplete.length;
    },
    onSuccess: (count) => { invalidateRooms(); toast.success(`Ба ${count} ҳуҷра катҳо автоматик илова шуданд`); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteBed = useMutation({
    mutationFn: async (bed: any) => {
      if (bed.status === "occupied") throw new Error("Кати банд буданро нест кардан мумкин нест");
      const { error } = await supabase.from("dorm_beds").delete().eq("id", bed.id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidateRooms();
      qc.invalidateQueries({ queryKey: ["dorm-beds-dialog", bedRoom?.id] });
      toast.success("Кат ҳазф шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const hasIncomplete = rooms.some((r: any) => (r.dorm_beds?.length ?? 0) < Number(r.capacity || 2));

  /* ── UI ──────────────────────────────────────────────────── */
  return (
    <div className="space-y-5 w-full pb-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 mb-1.5">
            <div className="h-1 w-6 rounded-full" style={{ background: "hsl(258 76% 50%)" }} />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: "hsl(258 76% 50%)" }}>Идораи хобгоҳ</span>
          </div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҳуҷраҳои хобгоҳ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Идоракунии ҳуҷраҳо ва ҷойҳо</p>
        </div>
        {canManage && (
          <div className="flex gap-2 flex-wrap">
            {hasIncomplete && (
              <Button
                variant="outline"
                className="h-9 px-4 rounded-xl gap-1.5 font-semibold text-[12.5px]"
                style={{ color: "hsl(38 84% 38%)", borderColor: "hsl(38 92% 50% / 0.3)" }}
                onClick={() => autoFillAllBeds.mutate()}
                disabled={autoFillAllBeds.isPending}
              >
                {autoFillAllBeds.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                Катҳоро пур кун
              </Button>
            )}
            <Button
              className="h-9 px-4 rounded-xl gap-1.5 font-semibold text-[12.5px] text-white"
              style={{ background: "hsl(258 76% 50%)" }}
              onClick={() => { setRoomEditing(null); setRoomForm({ dormitory_id: "", room_number: "", floor: "", capacity: "2", notes: "", gender: "any" }); setRoomDialogOpen(true); }}
            >
              <Plus className="h-4 w-4" /> Ҳуҷраи нав
            </Button>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <Input
            className="pl-9 h-9 rounded-xl text-[13px]"
            placeholder="Ҷустуҷӯи ҳуҷра..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <Select value={dormFilter} onValueChange={(v) => { setDormFilter(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-full sm:w-56 rounded-xl text-[13px]">
            <SelectValue placeholder="Ҳамаи хобгоҳҳо" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи хобгоҳҳо</SelectItem>
            {dormitories.map((d: any) => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Room grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-2xl p-5 animate-pulse" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-4 rounded w-1/2 mb-3" style={{ background: "hsl(var(--muted))" }} />
              <div className="h-3 rounded w-3/4 mb-4" style={{ background: "hsl(var(--muted))" }} />
              <div className="flex gap-2 mb-4">{Array.from({ length: 2 }).map((_, j) => <div key={j} className="w-6 h-6 rounded-md" style={{ background: "hsl(var(--muted))" }} />)}</div>
              <div className="h-2 rounded w-full" style={{ background: "hsl(var(--muted))" }} />
            </div>
          ))}
        </div>
      ) : pagedRows.length === 0 ? (
        <div className="rounded-2xl py-16 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <DoorOpen className="h-9 w-9 mx-auto mb-3" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷра ёфт нашуд</p>
          {canManage && (
            <Button
              className="mt-5 rounded-xl gap-1.5 font-semibold text-[12.5px] text-white"
              style={{ background: "hsl(258 76% 50%)" }}
              onClick={() => { setRoomEditing(null); setRoomForm({ dormitory_id: "", room_number: "", floor: "", capacity: "2", notes: "", gender: "any" }); setRoomDialogOpen(true); }}
            >
              <Plus className="h-4 w-4" /> Ҳуҷраи нав илова кун
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {pagedRows.map((r: any) => {
            const beds     = r.dorm_beds ?? [];
            const total    = beds.length;
            const free     = beds.filter((b: any) => b.status === "free").length;
            const occupied = beds.filter((b: any) => b.status === "occupied").length;
            const pct      = total > 0 ? Math.round((occupied / total) * 100) : 0;
            const isFullyOccupied = total > 0 && free === 0;
            const barColor = pct > 90 ? "hsl(0 84% 60%)" : pct > 70 ? "hsl(38 92% 50%)" : "hsl(160 84% 39%)";

            return (
              <div key={r.id} className="rounded-2xl flex flex-col transition-shadow hover:shadow-md" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="px-5 pt-5 pb-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                        style={{ background: isFullyOccupied ? "hsl(0 72% 44%)" : "hsl(258 76% 50%)" }}
                      >
                        {r.room_number}
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{r.dormitories?.name ?? "—"}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {r.floor != null && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{r.floor}-қ.</span>
                          )}
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                            style={r.capacity === 2
                              ? { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }
                              : { background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}
                          >
                            {r.capacity}-нафара
                          </span>
                          {r.gender && r.gender !== "any" && (
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                              style={r.gender === "male"
                                ? { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }
                                : { background: "hsl(346 74% 58% / 0.12)", color: "hsl(346 74% 48%)" }}
                            >
                              {r.gender === "male" ? "Мардона" : "Занона"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                      style={isFullyOccupied
                        ? { background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }
                        : free > 0
                          ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }
                          : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                    >
                      {occupied}/{total}
                    </span>
                  </div>
                </div>

                <div className="px-5 py-4 flex-1">
                  {total === 0 ? (
                    <div className="flex items-center gap-2 py-2">
                      <div className="flex-1 h-px" style={{ background: "hsl(var(--border))" }} />
                      <span className="text-[10px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Кат илова нашудааст</span>
                      <div className="flex-1 h-px" style={{ background: "hsl(var(--border))" }} />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-1.5 flex-wrap">
                        {beds.map((b: any) => <BedDot key={b.id} status={b.status} />)}
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
                      </div>
                      <p className="text-[10px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{free} холӣ · {occupied} банд · {pct}% ишғол</p>
                    </div>
                  )}
                  {r.notes && <p className="mt-2 text-[10px] italic line-clamp-1" style={{ color: "hsl(var(--muted-foreground))" }}>{r.notes}</p>}
                </div>

                {canManage && (
                  <div className="px-5 pb-4 flex gap-2 pt-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
                    <Button size="sm" variant="outline" className="flex-1 h-8 text-[11.5px] rounded-xl font-semibold" onClick={() => { setBedRoom(r); setBedDialogOpen(true); setEditingBed(null); setBedNumber(""); setBedStatus("free"); }}>
                      <BedDouble className="h-3.5 w-3.5 mr-1" /> Катҳо
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 w-8 p-0 rounded-xl" onClick={() => { setRoomEditing(r); setRoomForm({ dormitory_id: r.dormitory_id, room_number: String(r.room_number ?? ""), floor: r.floor == null ? "" : String(r.floor), capacity: String(r.capacity ?? 2), notes: r.notes ?? "", gender: r.gender ?? "any" }); setRoomDialogOpen(true); }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 w-8 p-0 rounded-xl"
                      style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.25)" }}
                      disabled={deleteRoom.isPending}
                      onClick={async () => {
                        const occupiedBed = r.dorm_beds?.some((b: any) => b.status === "occupied");
                        if (occupiedBed) { toast.error("Ҳуҷрае, ки сокин дорад, нест карда намешавад"); return; }
                        if (await confirmDialog("Ин ҳуҷра нест карда шавад?")) deleteRoom.mutate(r.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} та ҳуҷра · Саҳифа {page} / {totalPages}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ── Room dialog ── */}
      <Dialog open={roomDialogOpen} onOpenChange={setRoomDialogOpen}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle>{roomEditing ? "Таҳрири ҳуҷра" : "Ҳуҷраи нав"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Хобгоҳ *</Label>
              <Select value={roomForm.dormitory_id} onValueChange={(v) => setRoomForm((p) => ({ ...p, dormitory_id: v }))}>
                <SelectTrigger className="mt-1 rounded-lg"><SelectValue placeholder="Хобгоҳро интихоб кунед" /></SelectTrigger>
                <SelectContent>
                  {dormitories.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Рақам *</Label>
                <Input className="mt-1 h-9 rounded-lg" value={roomForm.room_number} onChange={(e) => setRoomForm((p) => ({ ...p, room_number: e.target.value }))} placeholder="101" />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Қават</Label>
                <Input className="mt-1 h-9 rounded-lg" type="number" min={1} value={roomForm.floor} onChange={(e) => setRoomForm((p) => ({ ...p, floor: e.target.value }))} placeholder="1" />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Иқтидор *</Label>
                <Select value={roomForm.capacity} onValueChange={(v) => setRoomForm((p) => ({ ...p, capacity: v }))}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">2 нафара</SelectItem>
                    <SelectItem value="4">4 нафара</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷинс</Label>
              <Select value={roomForm.gender} onValueChange={(v) => setRoomForm((p) => ({ ...p, gender: v }))}>
                <SelectTrigger className="mt-1 h-9 rounded-lg"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Аралаш</SelectItem>
                  <SelectItem value="male">Мардона</SelectItem>
                  <SelectItem value="female">Занона</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Изоҳ</Label>
              <Input className="mt-1 h-9 rounded-lg" value={roomForm.notes} onChange={(e) => setRoomForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Иловагӣ..." />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setRoomDialogOpen(false)}>Бекор</Button>
            <Button className="rounded-lg text-white" style={{ background: "hsl(258 76% 50%)" }} onClick={() => roomEditing ? updateRoom.mutate() : createRoom.mutate()} disabled={createRoom.isPending || updateRoom.isPending}>
              {(createRoom.isPending || updateRoom.isPending) ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
              Сабт
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Beds dialog ── */}
      <Dialog open={bedDialogOpen} onOpenChange={(open) => { if (!open) { setBedDialogOpen(false); setEditingBed(null); setBedNumber(""); setBedStatus("free"); } }}>
        <DialogContent className="rounded-2xl max-w-lg">
          <DialogHeader>
            <DialogTitle>
              <span className="flex items-center gap-2">
                <BedDouble className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
                Ҳуҷра №{bedRoom?.room_number} — катҳо
              </span>
            </DialogTitle>
          </DialogHeader>

          {/* Current beds grid */}
          {dialogBeds.length > 0 && (
            <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
              {dialogBeds.map((b: any) => {
                const cfg = BED_STATUS[b.status] ?? BED_STATUS.free;
                const isEditing = editingBed?.id === b.id;
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between p-3 rounded-xl transition-colors"
                    style={isEditing
                      ? { border: "2px solid hsl(258 76% 50%)", background: "hsl(258 83% 58% / 0.08)" }
                      : { border: "2px solid hsl(var(--border))", background: "hsl(var(--muted) / 0.5)" }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ background: cfg.dot }}>
                        {b.bed_number}
                      </span>
                      <StatusPill status={b.status} />
                    </div>
                    {canManage && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => { setEditingBed(b); setBedNumber(b.bed_number); setBedStatus(b.status); }}
                          className="w-6 h-6 rounded-md flex items-center justify-center transition-opacity hover:opacity-70"
                          style={{ color: "hsl(var(--muted-foreground))" }}
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          disabled={deleteBed.isPending}
                          onClick={async () => {
                            if (b.status === "occupied") { toast.error("Кати банд буданро нест кардан мумкин нест"); return; }
                            if (await confirmDialog("Ин кат нест карда шавад?")) deleteBed.mutate(b);
                          }}
                          className="w-6 h-6 rounded-md flex items-center justify-center transition-opacity hover:opacity-70"
                          style={{ color: "hsl(0 72% 44%)" }}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {dialogBeds.length === 0 && (
            <div className="py-8 text-center">
              <BedDouble className="h-9 w-9 mx-auto mb-2" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Кате илова нашудааст</p>
            </div>
          )}

          {/* Add/edit form */}
          {canManage && (
            <div className="flex gap-2 pt-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
              <div className="flex-1">
                <Input
                  className="h-9 rounded-lg text-sm"
                  placeholder={editingBed ? `Кат ${editingBed.bed_number} таҳрир...` : "Рақами кат..."}
                  value={bedNumber}
                  onChange={(e) => setBedNumber(e.target.value)}
                />
              </div>
              <Select value={bedStatus} onValueChange={setBedStatus}>
                <SelectTrigger className="h-9 w-32 rounded-lg text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Холӣ</SelectItem>
                  <SelectItem value="occupied">Банд</SelectItem>
                  <SelectItem value="reserved">Захира</SelectItem>
                  <SelectItem value="maintenance">Таъмир</SelectItem>
                </SelectContent>
              </Select>
              <Button className="h-9 px-3 rounded-lg text-white" style={{ background: "hsl(258 76% 50%)" }} onClick={() => saveBed.mutate()} disabled={saveBed.isPending || !bedNumber.trim()}>
                {saveBed.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : editingBed ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              </Button>
              {editingBed && (
                <Button variant="outline" size="sm" className="h-9 px-3 rounded-lg" onClick={() => { setEditingBed(null); setBedNumber(""); setBedStatus("free"); }}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" className="rounded-lg" onClick={() => setBedDialogOpen(false)}>Пӯшидан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
