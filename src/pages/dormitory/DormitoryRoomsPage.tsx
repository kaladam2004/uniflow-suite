import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  DoorOpen, BedDouble, Building2, UserCheck, Zap, Plus,
  Search, Pencil, Trash2, ChevronLeft, ChevronRight, Loader2,
  X, Check, ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { motion } from "framer-motion";

/* ── Bed status config ──────────────────────────────────────── */
const BED_STATUS: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  free:        { label: "Холӣ",   bg: "bg-emerald-50",  text: "text-emerald-700", dot: "bg-emerald-400" },
  occupied:    { label: "Банд",   bg: "bg-rose-50",     text: "text-rose-700",    dot: "bg-rose-400"    },
  reserved:    { label: "Захира", bg: "bg-amber-50",    text: "text-amber-700",   dot: "bg-amber-400"   },
  maintenance: { label: "Таъмир", bg: "bg-gray-100",    text: "text-gray-600",    dot: "bg-gray-400"    },
};

function BedDot({ status }: { status: string }) {
  const cfg = BED_STATUS[status] ?? BED_STATUS.free;
  return (
    <span title={cfg.label} className={cn("inline-block w-5 h-5 rounded-md border-2 border-white shadow-sm", cfg.dot)} />
  );
}

function StatusPill({ status }: { status: string }) {
  const cfg = BED_STATUS[status] ?? BED_STATUS.free;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold", cfg.bg, cfg.text)}>
      <span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} />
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
  const [roomForm,       setRoomForm]       = useState({ dormitory_id: "", room_number: "", floor: "", capacity: "2", notes: "" });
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
        .select(`id, room_number, floor, capacity, notes, dormitory_id, dormitories(name), dorm_beds(id, status)`)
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
      const { data: newRoom, error } = await supabase.from("dorm_rooms").insert({ dormitory_id: roomForm.dormitory_id, room_number: roomForm.room_number.trim(), floor, capacity, notes: roomForm.notes.trim() || null } as any).select("id").single();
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
      const { error } = await supabase.from("dorm_rooms").update({ dormitory_id: roomForm.dormitory_id, room_number: roomForm.room_number.trim(), floor, capacity, notes: roomForm.notes.trim() || null } as any).eq("id", roomEditing.id);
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
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-1 w-10 bg-primary rounded-full" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Идораи хобгоҳ</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
            Ҳуҷраҳои хобгоҳ
          </h1>
          <p className="text-slate-400 font-bold text-lg">Идоракунии ҳуҷраҳо ва ҷойҳо</p>
        </div>
        {canManage && (
          <div className="flex gap-3 flex-wrap">
            {hasIncomplete && (
              <Button variant="outline" className="h-12 px-6 rounded-2xl gap-2 font-bold text-amber-600 border-amber-200 hover:bg-amber-50" onClick={() => autoFillAllBeds.mutate()} disabled={autoFillAllBeds.isPending}>
                {autoFillAllBeds.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
                Катҳоро пур кун
              </Button>
            )}
            <Button className="h-12 px-8 rounded-2xl premium-shadow font-black gap-2" onClick={() => { setRoomEditing(null); setRoomForm({ dormitory_id: "", room_number: "", floor: "", capacity: "2", notes: "" }); setRoomDialogOpen(true); }}>
              <Plus className="h-5 w-5" /> ҲУҶРАИ НАВ
            </Button>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: "ҲУҶРАҲО", value: stats.totalRooms, icon: DoorOpen, color: "blue", sub: "Ҳамагӣ" },
          { label: "ҶОЙҲО", value: stats.totalBeds, icon: BedDouble, color: "violet", sub: "Умумӣ" },
          { label: "ХОЛӢ", value: stats.freeBeds, icon: BedDouble, color: "emerald", sub: "Озод" },
          { label: "ИШҒОЛШУДА", value: stats.occupiedBeds, icon: UserCheck, color: "rose", sub: "Банд" },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <PremiumCard className="p-6 h-44 flex flex-col justify-between group hover:shadow-2xl transition-all border-none">
              <div className="flex justify-between items-start">
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 duration-500",
                  s.color === "blue" ? "bg-blue-50 text-blue-600 shadow-blue-100" :
                  s.color === "violet" ? "bg-violet-50 text-violet-600 shadow-violet-100" :
                  s.color === "emerald" ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" :
                  "bg-rose-50 text-rose-600 shadow-rose-100"
                )}>
                  <s.icon className="h-6 w-6" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-200 group-hover:text-slate-400 transition-colors" />
              </div>
              <div>
                <h3 className="text-4xl font-black text-slate-900 leading-none">{s.value}</h3>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{s.label}</span>
                  <span className="text-[9px] font-bold text-slate-300 uppercase tracking-tighter">{s.sub}</span>
                </div>
              </div>
            </PremiumCard>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            className="pl-9 h-10 rounded-xl border-slate-200"
            placeholder="Ҷустуҷӯи ҳуҷра..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <Select value={dormFilter} onValueChange={(v) => { setDormFilter(v); setPage(1); }}>
          <SelectTrigger className="h-10 w-full sm:w-56 rounded-xl border-slate-200">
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
            <div key={i} className="bg-white rounded-2xl border border-slate-100 p-5 animate-pulse shadow-sm">
              <div className="h-4 bg-slate-100 rounded w-1/2 mb-3" />
              <div className="h-3 bg-slate-100 rounded w-3/4 mb-4" />
              <div className="flex gap-2 mb-4">{Array.from({ length: 2 }).map((_, j) => <div key={j} className="w-6 h-6 bg-slate-100 rounded-md" />)}</div>
              <div className="h-2 bg-slate-100 rounded w-full" />
            </div>
          ))}
        </div>
      ) : pagedRows.length === 0 ? (
        <PremiumCard className="p-16 text-center border-none shadow-xl">
          <DoorOpen className="h-12 w-12 text-slate-200 mx-auto mb-4" />
          <p className="font-bold text-slate-400">Ҳуҷра ёфт нашуд</p>
          {canManage && (
            <Button className="mt-6 rounded-2xl font-bold gap-2" onClick={() => { setRoomEditing(null); setRoomForm({ dormitory_id: "", room_number: "", floor: "", capacity: "2", notes: "" }); setRoomDialogOpen(true); }}>
              <Plus className="h-4 w-4" /> Ҳуҷраи нав илова кун
            </Button>
          )}
        </PremiumCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {pagedRows.map((r: any) => {
            const beds     = r.dorm_beds ?? [];
            const total    = beds.length;
            const free     = beds.filter((b: any) => b.status === "free").length;
            const occupied = beds.filter((b: any) => b.status === "occupied").length;
            const pct      = total > 0 ? Math.round((occupied / total) * 100) : 0;
            const isFullyOccupied = total > 0 && free === 0;

            return (
              <div key={r.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-xl transition-all group flex flex-col">
                <div className="px-5 pt-5 pb-3 border-b border-slate-50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0", isFullyOccupied ? "bg-rose-500" : "bg-primary")}>
                        {r.room_number}
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400 font-bold">{r.dormitories?.name ?? "—"}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {r.floor != null && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-bold">{r.floor}-қ.</span>
                          )}
                          <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-bold", r.capacity === 2 ? "bg-blue-50 text-blue-600" : "bg-violet-50 text-violet-600")}>
                            {r.capacity}-нафара
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className={cn("text-[11px] font-black px-2 py-0.5 rounded-full flex-shrink-0", isFullyOccupied ? "bg-rose-50 text-rose-600" : free > 0 ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500")}>
                      {occupied}/{total}
                    </span>
                  </div>
                </div>

                <div className="px-5 py-4 flex-1">
                  {total === 0 ? (
                    <div className="flex items-center gap-2 py-2">
                      <div className="flex-1 h-px bg-slate-100" />
                      <span className="text-[10px] text-slate-300 font-bold">Кат илова нашудааст</span>
                      <div className="flex-1 h-px bg-slate-100" />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-1.5 flex-wrap">
                        {beds.map((b: any) => <BedDot key={b.id} status={b.status} />)}
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className={cn("h-full rounded-full transition-all", pct === 100 ? "bg-rose-400" : pct > 60 ? "bg-amber-400" : "bg-emerald-400")} style={{ width: `${pct}%` }} />
                      </div>
                      <p className="text-[10px] text-slate-400 font-bold">{free} холӣ · {occupied} банд · {pct}% ишғол</p>
                    </div>
                  )}
                  {r.notes && <p className="mt-2 text-[10px] text-slate-400 italic line-clamp-1">{r.notes}</p>}
                </div>

                {canManage && (
                  <div className="px-5 pb-4 flex gap-2 border-t border-slate-50 pt-3">
                    <Button size="sm" variant="outline" className="flex-1 h-8 text-xs rounded-xl font-bold" onClick={() => { setBedRoom(r); setBedDialogOpen(true); setEditingBed(null); setBedNumber(""); setBedStatus("free"); }}>
                      <BedDouble className="h-3.5 w-3.5 mr-1" /> Катҳо
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 w-8 p-0 rounded-xl" onClick={() => { setRoomEditing(r); setRoomForm({ dormitory_id: r.dormitory_id, room_number: String(r.room_number ?? ""), floor: r.floor == null ? "" : String(r.floor), capacity: String(r.capacity ?? 2), notes: r.notes ?? "" }); setRoomDialogOpen(true); }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 w-8 p-0 rounded-xl text-destructive hover:text-destructive hover:bg-destructive/5 hover:border-destructive/20" disabled={deleteRoom.isPending}
                      onClick={async () => {
                        const occupiedBed = r.dorm_beds?.some((b: any) => b.status === "occupied");
                        if (occupiedBed) { toast.error("Ҳуҷрае, ки сокин дорад, нест карда намешавад"); return; }
                        if (await confirmDialog("Ин ҳуҷра нест карда шавад?")) deleteRoom.mutate(r.id);
                      }}>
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
          <p className="text-xs font-bold text-slate-400">{filtered.length} та ҳуҷра · Саҳифа {page} / {totalPages}</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="rounded-xl font-bold w-8 h-8 p-0" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl font-bold w-8 h-8 p-0" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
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
              <Label className="text-xs text-slate-500 font-bold">Хобгоҳ *</Label>
              <Select value={roomForm.dormitory_id} onValueChange={(v) => setRoomForm((p) => ({ ...p, dormitory_id: v }))}>
                <SelectTrigger className="mt-1 rounded-lg"><SelectValue placeholder="Хобгоҳро интихоб кунед" /></SelectTrigger>
                <SelectContent>
                  {dormitories.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-slate-500 font-bold">Рақам *</Label>
                <Input className="mt-1 h-9 rounded-lg" value={roomForm.room_number} onChange={(e) => setRoomForm((p) => ({ ...p, room_number: e.target.value }))} placeholder="101" />
              </div>
              <div>
                <Label className="text-xs text-slate-500 font-bold">Қават</Label>
                <Input className="mt-1 h-9 rounded-lg" type="number" min={1} value={roomForm.floor} onChange={(e) => setRoomForm((p) => ({ ...p, floor: e.target.value }))} placeholder="1" />
              </div>
              <div>
                <Label className="text-xs text-slate-500 font-bold">Иқтидор *</Label>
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
              <Label className="text-xs text-slate-500 font-bold">Изоҳ</Label>
              <Input className="mt-1 h-9 rounded-lg" value={roomForm.notes} onChange={(e) => setRoomForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Иловагӣ..." />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-lg" onClick={() => setRoomDialogOpen(false)}>Бекор</Button>
            <Button className="rounded-lg bg-primary hover:bg-primary/90" onClick={() => roomEditing ? updateRoom.mutate() : createRoom.mutate()} disabled={createRoom.isPending || updateRoom.isPending}>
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
                <BedDouble className="h-5 w-5 text-[#1e3a8a]" />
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
                  <div key={b.id} className={cn("flex items-center justify-between p-3 rounded-xl border-2 transition-all", isEditing ? "border-[#1e3a8a] bg-blue-50" : "border-gray-100 bg-gray-50 hover:border-gray-200")}>
                    <div className="flex items-center gap-2">
                      <span className={cn("w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold", cfg.dot)}>
                        {b.bed_number}
                      </span>
                      <StatusPill status={b.status} />
                    </div>
                    {canManage && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => { setEditingBed(b); setBedNumber(b.bed_number); setBedStatus(b.status); }}
                          className="w-6 h-6 rounded-md hover:bg-white flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          disabled={deleteBed.isPending}
                          onClick={async () => {
                            if (b.status === "occupied") { toast.error("Кати банд буданро нест кардан мумкин нест"); return; }
                            if (await confirmDialog("Ин кат нест карда шавад?")) deleteBed.mutate(b);
                          }}
                          className="w-6 h-6 rounded-md hover:bg-rose-50 flex items-center justify-center text-gray-300 hover:text-rose-500 transition-colors"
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
              <BedDouble className="h-10 w-10 text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-gray-400">Кате илова нашудааст</p>
            </div>
          )}

          {/* Add/edit form */}
          {canManage && (
            <div className="flex gap-2 pt-2 border-t border-gray-100">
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
              <Button className="h-9 px-3 rounded-lg bg-primary hover:bg-primary/90" onClick={() => saveBed.mutate()} disabled={saveBed.isPending || !bedNumber.trim()}>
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
