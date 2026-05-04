import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { DoorOpen, BedDouble, Building2, UserCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

const BED_STATUS_LABEL: Record<string, string> = {
  free:        "Холӣ",
  occupied:    "Банд",
  reserved:    "Захира",
  maintenance: "Таъмир",
};

const BED_STATUS_VARIANT: Record<string, "success" | "danger" | "warn" | "neutral"> = {
  free:        "success",
  occupied:    "danger",
  reserved:    "warn",
  maintenance: "neutral",
};

export default function DormitoryRoomsPage() {
  const { hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canManage = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const [search, setSearch] = useState("");
  const [dormFilter, setDormFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [roomDialogOpen, setRoomDialogOpen] = useState(false);
  const [roomEditing, setRoomEditing] = useState<any | null>(null);
  const [roomForm, setRoomForm] = useState({ dormitory_id: "", room_number: "", floor: "", capacity: "2", notes: "" });
  const [bedDialogOpen, setBedDialogOpen] = useState(false);
  const [bedRoom, setBedRoom] = useState<any | null>(null);
  const [bedNumber, setBedNumber] = useState("");
  const [bedStatus, setBedStatus] = useState("free");
  const [editingBed, setEditingBed] = useState<any | null>(null);
  const pageSize = 10;

  const { data: rooms = [], isLoading } = useQuery({
    queryKey: ["dorm-rooms"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_rooms")
        .select(`
          id, room_number, floor, capacity, notes, dormitory_id,
          dormitories(name),
          dorm_beds(id, status)
        `)
        .order("room_number");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const { data: dormitories = [] } = useQuery({
    queryKey: ["dormitories-select"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dormitories")
        .select("id, name")
        .eq("is_active", true)
        .is("deleted_at", null)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  // Separate live query for beds in the open dialog — always fresh
  const { data: dialogBeds = [] } = useQuery({
    queryKey: ["dorm-beds-dialog", bedRoom?.id],
    enabled: !!bedRoom?.id && bedDialogOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_beds")
        .select("id, bed_number, status")
        .eq("room_id", bedRoom!.id)
        .order("bed_number");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const stats = {
    totalRooms:   rooms.length,
    totalBeds:    rooms.reduce((acc, r) => acc + (r.dorm_beds?.length || 0), 0),
    freeBeds:     rooms.reduce((acc, r) => acc + (r.dorm_beds?.filter((b: any) => b.status === "free").length || 0), 0),
    occupiedBeds: rooms.reduce((acc, r) => acc + (r.dorm_beds?.filter((b: any) => b.status === "occupied").length || 0), 0),
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms
      .filter((r: any) => dormFilter === "all" || r.dormitory_id === dormFilter)
      .filter((r: any) =>
        !q ||
        String(r.room_number ?? "").toLowerCase().includes(q) ||
        String(r.dormitories?.name ?? "").toLowerCase().includes(q)
      );
  }, [rooms, search, dormFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const invalidateRooms = () => {
    qc.invalidateQueries({ queryKey: ["dorm-rooms"] });
    qc.invalidateQueries({ queryKey: ["dorm-bed-stats"] });
  };

  const createRoom = useMutation({
    mutationFn: async () => {
      if (!roomForm.dormitory_id) throw new Error("Хобгоҳро интихоб кунед");
      if (!roomForm.room_number.trim()) throw new Error("Рақами ҳуҷра ҳатмист");
      const capacity = Number(roomForm.capacity);
      const floor = roomForm.floor ? Number(roomForm.floor) : null;
      if (!Number.isFinite(capacity) || capacity <= 0) throw new Error("Иқтидор нодуруст аст");

      const { data: newRoom, error } = await supabase
        .from("dorm_rooms")
        .insert({
          dormitory_id: roomForm.dormitory_id,
          room_number: roomForm.room_number.trim(),
          floor,
          capacity,
          notes: roomForm.notes.trim() || null,
        } as any)
        .select("id")
        .single();
      if (error) throw error;

      // Auto-create beds based on capacity
      const beds = Array.from({ length: capacity }, (_, i) => ({
        room_id: newRoom.id,
        bed_number: String(i + 1),
        status: "free" as const,
      }));
      const { error: bedError } = await supabase.from("dorm_beds").insert(beds as any);
      if (bedError) throw bedError;
    },
    onSuccess: () => {
      invalidateRooms();
      setRoomDialogOpen(false);
      toast.success(`Ҳуҷра ва катҳо илова шуданд`);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateRoom = useMutation({
    mutationFn: async () => {
      if (!roomEditing) return;
      const capacity = Number(roomForm.capacity);
      const floor = roomForm.floor ? Number(roomForm.floor) : null;
      if (!roomForm.room_number.trim()) throw new Error("Рақами ҳуҷра ҳатмист");
      if (!Number.isFinite(capacity) || capacity <= 0) throw new Error("Иқтидор нодуруст аст");
      const { error } = await supabase
        .from("dorm_rooms")
        .update({
          dormitory_id: roomForm.dormitory_id,
          room_number: roomForm.room_number.trim(),
          floor,
          capacity,
          notes: roomForm.notes.trim() || null,
        } as any)
        .eq("id", roomEditing.id);
      if (error) throw error;

      // If capacity changed and room has no beds yet, auto-create them
      const existingBeds = roomEditing.dorm_beds?.length ?? 0;
      if (existingBeds === 0) {
        const beds = Array.from({ length: capacity }, (_, i) => ({
          room_id: roomEditing.id,
          bed_number: String(i + 1),
          status: "free" as const,
        }));
        await supabase.from("dorm_beds").insert(beds as any);
      }
    },
    onSuccess: () => { invalidateRooms(); setRoomDialogOpen(false); setRoomEditing(null); toast.success("Ҳуҷра навсозӣ шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteRoom = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("dorm_rooms").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { invalidateRooms(); toast.success("Ҳуҷра ҳазф шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const saveBed = useMutation({
    mutationFn: async () => {
      if (!bedRoom?.id) throw new Error("Ҳуҷра интихоб нашудааст");
      if (!bedNumber.trim()) throw new Error("Рақами кат ҳатмист");
      if (editingBed) {
        const { error } = await supabase
          .from("dorm_beds")
          .update({ bed_number: bedNumber.trim(), status: bedStatus as any } as any)
          .eq("id", editingBed.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("dorm_beds").insert({
          room_id: bedRoom.id,
          bed_number: bedNumber.trim(),
          status: bedStatus as any,
        } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      invalidateRooms();
      qc.invalidateQueries({ queryKey: ["dorm-beds-dialog", bedRoom?.id] });
      setEditingBed(null);
      setBedNumber("");
      setBedStatus("free");
      toast.success("Кат сабт шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const autoFillAllBeds = useMutation({
    mutationFn: async () => {
      const roomsWithoutBeds = rooms.filter((r: any) => !r.dorm_beds || r.dorm_beds.length === 0);
      if (roomsWithoutBeds.length === 0) throw new Error("Тамоми ҳуҷраҳо аллакай катдор ҳастанд");
      const bedsToInsert: any[] = [];
      for (const r of roomsWithoutBeds) {
        const cap = Number(r.capacity) || 2;
        for (let i = 1; i <= cap; i++) {
          bedsToInsert.push({ room_id: r.id, bed_number: String(i), status: "free" });
        }
      }
      const { error } = await supabase.from("dorm_beds").insert(bedsToInsert as any);
      if (error) throw error;
      return roomsWithoutBeds.length;
    },
    onSuccess: (count) => {
      invalidateRooms();
      toast.success(`${count} та ҳуҷрага катҳо автоматик илова шуд`);
    },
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

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Building2 className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Идораи фонд ва заминаи моддӣ</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамаи ҳуҷраҳо"  value={stats.totalRooms}   icon={DoorOpen}  tone="blue" />
        <SmartStatCard label="Ҳамаи ҷойҳо"     value={stats.totalBeds}   icon={BedDouble} tone="neutral" />
        <SmartStatCard label="Ҷойҳои холӣ"     value={stats.freeBeds}   icon={BedDouble} tone="green" />
        <SmartStatCard label="Ишғолшуда"        value={stats.occupiedBeds} icon={UserCheck} tone="rose" />
      </div>

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            className="h-9 w-full sm:w-64"
            placeholder="Ҷустуҷӯи ҳуҷра..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          <Select value={dormFilter} onValueChange={(v) => { setDormFilter(v); setPage(1); }}>
            <SelectTrigger className="h-9 w-full sm:w-56">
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
        {canManage && (
          <div className="flex gap-2">
            {rooms.some((r: any) => !r.dorm_beds || r.dorm_beds.length === 0) && (
              <Button
                variant="outline"
                onClick={() => autoFillAllBeds.mutate()}
                disabled={autoFillAllBeds.isPending}
                title="Ҳуҷраҳое, ки кат надоранд, автоматик тўлдириш"
              >
                <Zap className="h-4 w-4 mr-1 text-amber-500" />
                Катҳоро автоматик илова кун
              </Button>
            )}
            <Button
              onClick={() => {
                setRoomEditing(null);
                setRoomForm({ dormitory_id: "", room_number: "", floor: "", capacity: "2", notes: "" });
                setRoomDialogOpen(true);
              }}
            >
              + Ҳуҷраи нав
            </Button>
          </div>
        )}
      </div>

      <SmartCard title="Фонди ҳуҷраҳо" number="01">
        <SmartTable
          rows={pagedRows}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Маълумот ёфт нашуд"}
          columns={[
            { key: "dorm",  header: "Хобгоҳ",   render: (r) => r.dormitories?.name || "—" },
            { key: "room",  header: "Ҳуҷра",     width: "100px", render: (r) => <span className="font-bold text-sm">№ {r.room_number}</span> },
            { key: "floor", header: "Қават",     width: "80px",  numeric: true, render: (r) => r.floor || "—" },
            {
              key: "cap",
              header: "Иқтидор",
              width: "110px",
              render: (r) => (
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${r.capacity === 2 ? "bg-blue-50 text-blue-700" : "bg-violet-50 text-violet-700"}`}>
                  {r.capacity}-нафара
                </span>
              ),
            },
            {
              key: "beds",
              header: "Ҳолати ҷойҳо",
              width: "150px",
              render: (r) => {
                const total = r.dorm_beds?.length || 0;
                const free  = r.dorm_beds?.filter((b: any) => b.status === "free").length || 0;
                return (
                  <SmartBadge variant={free > 0 ? "success" : "danger"}>
                    {total - free} / {total} банд
                  </SmartBadge>
                );
              },
            },
            { key: "notes", header: "Изоҳот", render: (r) => <span className="text-xs text-muted-foreground italic">{r.notes || "—"}</span> },
            {
              key: "actions",
              header: "Амал",
              width: "220px",
              render: (r) =>
                canManage ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRoomEditing(r);
                        setRoomForm({
                          dormitory_id: r.dormitory_id,
                          room_number: String(r.room_number ?? ""),
                          floor: r.floor == null ? "" : String(r.floor),
                          capacity: String(r.capacity ?? 1),
                          notes: r.notes ?? "",
                        });
                        setRoomDialogOpen(true);
                      }}
                    >
                      Таҳрир
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setBedRoom(r);
                        setBedDialogOpen(true);
                        setEditingBed(null);
                        setBedNumber("");
                        setBedStatus("free");
                      }}
                    >
                      Катҳо
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                      onClick={async () => {
                        const occupied = r.dorm_beds?.some((b: any) => b.status === "occupied");
                        if (occupied) { toast.error("Ҳуҷрае, ки сокин дорад, нест карда намешавад"); return; }
                        if (await confirmDialog("Ин ҳуҷра нест карда шавад?")) {
                          deleteRoom.mutate(r.id);
                        }
                      }}
                      disabled={deleteRoom.isPending}
                    >
                      Хориҷ
                    </Button>
                  </div>
                ) : null,
            },
          ]}
        />
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>Саҳифа {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Пеш</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Баъд</Button>
          </div>
        </div>
      </SmartCard>

      {/* ── Room dialog ───────────────────────────────────────── */}
      <Dialog open={roomDialogOpen} onOpenChange={setRoomDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{roomEditing ? "Таҳрири ҳуҷра" : "Иловаи ҳуҷра"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Хобгоҳ *</Label>
              <Select value={roomForm.dormitory_id} onValueChange={(v) => setRoomForm((p) => ({ ...p, dormitory_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Хобгоҳро интихоб кунед" /></SelectTrigger>
                <SelectContent>
                  {dormitories.map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Ҳуҷра *</Label>
                <Input value={roomForm.room_number} onChange={(e) => setRoomForm((p) => ({ ...p, room_number: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Қават</Label>
                <Input type="number" value={roomForm.floor} onChange={(e) => setRoomForm((p) => ({ ...p, floor: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Иқтидор *</Label>
                <Select value={roomForm.capacity} onValueChange={(v) => setRoomForm((p) => ({ ...p, capacity: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">2 нафара</SelectItem>
                    <SelectItem value="4">4 нафара</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Изоҳ</Label>
              <Input value={roomForm.notes} onChange={(e) => setRoomForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoomDialogOpen(false)}>Бекор</Button>
            <Button
              onClick={() => roomEditing ? updateRoom.mutate() : createRoom.mutate()}
              disabled={createRoom.isPending || updateRoom.isPending}
            >
              Сабт
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Beds dialog ───────────────────────────────────────── */}
      <Dialog open={bedDialogOpen} onOpenChange={(open) => { if (!open) { setBedDialogOpen(false); setEditingBed(null); setBedNumber(""); setBedStatus("free"); } }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Идораи катҳо — Ҳуҷраи {bedRoom?.room_number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {canManage && (
              <div className="grid grid-cols-3 gap-2 p-3 rounded-md bg-muted/30 border">
                <div className="space-y-1">
                  <Label>Рақами кат *</Label>
                  <Input value={bedNumber} onChange={(e) => setBedNumber(e.target.value)} placeholder="масалан A1" />
                </div>
                <div className="space-y-1">
                  <Label>Ҳолат</Label>
                  <Select value={bedStatus} onValueChange={setBedStatus}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="free">Холӣ</SelectItem>
                      <SelectItem value="occupied">Банд</SelectItem>
                      <SelectItem value="reserved">Захира</SelectItem>
                      <SelectItem value="maintenance">Таъмир</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button onClick={() => saveBed.mutate()} disabled={saveBed.isPending || !bedNumber.trim()} className="w-full">
                    {editingBed ? "Навсозӣ" : "Илова"}
                  </Button>
                </div>
              </div>
            )}

            <div className="rounded-md border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-2 font-medium">Кат</th>
                    <th className="text-left p-2 font-medium">Ҳолат</th>
                    {canManage && <th className="text-right p-2 font-medium">Амал</th>}
                  </tr>
                </thead>
                <tbody>
                  {dialogBeds.length === 0 ? (
                    <tr>
                      <td colSpan={canManage ? 3 : 2} className="p-4 text-center text-xs text-muted-foreground">
                        Кате илова нашудааст
                      </td>
                    </tr>
                  ) : (
                    dialogBeds.map((b: any) => (
                      <tr key={b.id} className="border-t">
                        <td className="p-2 font-mono font-bold">{b.bed_number}</td>
                        <td className="p-2">
                          <SmartBadge variant={BED_STATUS_VARIANT[b.status] ?? "neutral"}>
                            {BED_STATUS_LABEL[b.status] ?? b.status}
                          </SmartBadge>
                        </td>
                        {canManage && (
                          <td className="p-2 text-right">
                            <div className="inline-flex gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => { setEditingBed(b); setBedNumber(b.bed_number); setBedStatus(b.status); }}
                              >
                                Таҳрир
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-destructive"
                                disabled={deleteBed.isPending}
                                onClick={async () => {
                                  if (b.status === "occupied") { toast.error("Кати банд буданро нест кардан мумкин нест"); return; }
                                  if (await confirmDialog("Ин кат нест карда шавад?")) {
                                    deleteBed.mutate(b);
                                  }
                                }}
                              >
                                Нест
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBedDialogOpen(false)}>Пӯшидан</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
