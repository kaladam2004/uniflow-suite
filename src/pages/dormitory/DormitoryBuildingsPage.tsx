import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Building2, BedDouble, DoorOpen, Home, Search, Plus,
  Pencil, Trash2, MapPin
} from "lucide-react";

export default function DormitoryBuildingsPage() {
  const { hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canManage = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ name: "", code: "", address: "", gender: "mixed", floors: "4", phone: "", rooms_2_bed: "0", rooms_4_bed: "0", is_active: true });
  const pageSize = 10;

  const { data: dormitories = [], isLoading: loadingDorms } = useQuery({
    queryKey: ["dormitories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dormitories")
        .select("id, name, code, address, gender, floors, phone, total_rooms, rooms_2_bed, rooms_4_bed, is_active")
        .is("deleted_at", null)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: bedStats } = useQuery({
    queryKey: ["dorm-bed-stats"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_beds")
        .select("dormitory_id:dorm_rooms(dormitory_id), status");
      if (error) throw error;
      const beds = (data ?? []) as any[];
      return {
        total: beds.length,
        occupied: beds.filter((b) => b.status === "occupied").length,
      };
    },
  });

  const totalRooms = dormitories.reduce((s: number, d: any) => s + (d.total_rooms ?? 0), 0);
  const total2Bed  = dormitories.reduce((s: number, d: any) => s + (d.rooms_2_bed  ?? 0), 0);
  const total4Bed  = dormitories.reduce((s: number, d: any) => s + (d.rooms_4_bed  ?? 0), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dormitories
      .filter((d: any) => (activeOnly ? d.is_active : true))
      .filter((d: any) =>
        !q ||
        String(d.name ?? "").toLowerCase().includes(q) ||
        String(d.address ?? "").toLowerCase().includes(q) ||
        String(d.code ?? "").toLowerCase().includes(q)
      );
  }, [dormitories, search, activeOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["dormitories"] });
    qc.invalidateQueries({ queryKey: ["dorm-bed-stats"] });
  };

  const createDormitory = useMutation({
    mutationFn: async () => {
      const r2 = Number(form.rooms_2_bed);
      const r4 = Number(form.rooms_4_bed);
      if (!form.name.trim()) throw new Error("Номи бино ҳатмист");
      if (!Number.isFinite(r2) || r2 < 0) throw new Error("Шумораи ҳуҷраи 2-нафара нодуруст аст");
      if (!Number.isFinite(r4) || r4 < 0) throw new Error("Шумораи ҳуҷраи 4-нафара нодуруст аст");
      const { error } = await supabase.from("dormitories").insert({
        name: form.name.trim(),
        code: form.code.trim() || null,
        gender: form.gender,
        floors: Math.max(1, Number(form.floors) || 1),
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        rooms_2_bed: r2,
        rooms_4_bed: r4,
        total_rooms: r2 + r4,
        is_active: form.is_active,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); setDialogOpen(false); toast.success("Бино илова шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateDormitory = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      const r2 = Number(form.rooms_2_bed);
      const r4 = Number(form.rooms_4_bed);
      if (!form.name.trim()) throw new Error("Номи бино ҳатмист");
      const { error } = await supabase
        .from("dormitories")
        .update({ name: form.name.trim(), code: form.code.trim() || null, gender: form.gender, floors: Math.max(1, Number(form.floors) || 1), phone: form.phone.trim() || null, address: form.address.trim() || null, rooms_2_bed: r2, rooms_4_bed: r4, total_rooms: r2 + r4, is_active: form.is_active } as any)
        .eq("id", editing.id);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); setDialogOpen(false); setEditing(null); toast.success("Бино навсозӣ шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteDormitory = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("dormitories").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success("Бино хориҷ шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const mainStats = [
    { label: "Биноҳо", value: dormitories.length, icon: Building2, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Ҳуҷраҳо", value: totalRooms, icon: DoorOpen, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Ҷойҳо", value: bedStats?.total ?? 0, icon: BedDouble, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Ишғолшуда", value: bedStats?.occupied ?? 0, icon: Home, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Биноҳои хобгоҳ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Идоракунии биноҳо ва иқтидори ҷойҳо</p>
        </div>
        {canManage && (
          <Button
            className="h-10 px-5 rounded-xl font-semibold gap-2 text-[13px]"
            onClick={() => {
              setEditing(null);
              setForm({ name: "", code: "", address: "", gender: "mixed", floors: "4", phone: "", rooms_2_bed: "0", rooms_4_bed: "0", is_active: true });
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Бинои нав
          </Button>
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

      {/* Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Building2 className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхати биноҳо
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input
                className="h-9 pl-9 w-[200px] rounded-xl text-[13px]"
                placeholder="Ҷустуҷӯи бино..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <label className="text-[12.5px] flex items-center gap-2 cursor-pointer font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              <Switch checked={activeOnly} onCheckedChange={(v) => { setActiveOnly(v); setPage(1); }} />
              Фаъол
            </label>
          </div>
        </div>

        {loadingDorms ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : dormitories.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Building2 className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Биное ёфт нашуд</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wide">Ном</TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wide">Суроға</TableHead>
                <TableHead className="text-center text-[11px] font-semibold uppercase tracking-wide">Ҷинс</TableHead>
                <TableHead className="text-center text-[11px] font-semibold uppercase tracking-wide">Ҳуҷраҳо</TableHead>
                <TableHead className="text-center text-[11px] font-semibold uppercase tracking-wide">2-нафара</TableHead>
                <TableHead className="text-center text-[11px] font-semibold uppercase tracking-wide">4-нафара</TableHead>
                <TableHead className="text-center text-[11px] font-semibold uppercase tracking-wide">Ҳолат</TableHead>
                {canManage && <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wide">Амал</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedRows.map((d: any) => (
                <TableRow key={d.id}>
                  <TableCell className="font-semibold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} />
                      <div>
                        <div>{d.name}</div>
                        {d.code && <div className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{d.code}</div>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {d.address ? (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {d.address}
                      </div>
                    ) : "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={
                      d.gender === "male"
                        ? { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }
                        : d.gender === "female"
                          ? { background: "hsl(330 80% 60% / 0.12)", color: "hsl(330 72% 45%)" }
                          : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }
                    }>
                      {d.gender === "male" ? "Писарона" : d.gender === "female" ? "Духтарона" : "Омехта"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="font-bold text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{d.total_rooms ?? 0}</span>
                    <div className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{d.floors ?? 0} ошёна</div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-[13px]" style={{ color: "hsl(217 80% 48%)" }}>{d.rooms_2_bed ?? 0}</span>
                      <span className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(d.rooms_2_bed ?? 0) * 2} ҷой</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-[13px]" style={{ color: "hsl(258 76% 50%)" }}>{d.rooms_4_bed ?? 0}</span>
                      <span className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(d.rooms_4_bed ?? 0) * 4} ҷой</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {d.is_active ? (
                      <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>Фаъол</Badge>
                    ) : (
                      <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>Ғайрифаъол</Badge>
                    )}
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl gap-1 font-semibold text-[12px] h-8"
                          onClick={() => {
                            setEditing(d);
                            setForm({ name: d.name ?? "", code: d.code ?? "", address: d.address ?? "", gender: d.gender ?? "mixed", floors: String(d.floors ?? 4), phone: d.phone ?? "", rooms_2_bed: String(d.rooms_2_bed ?? 0), rooms_4_bed: String(d.rooms_4_bed ?? 0), is_active: Boolean(d.is_active) });
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil className="h-3 w-3" />
                          Таҳрир
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl gap-1 font-semibold text-[12px] h-8 text-destructive hover:text-destructive"
                          onClick={async () => {
                            const ok = await confirmDialog({ title: "Хориҷ кардани бино", description: `«${d.name}» — ин амал баргашта намешавад.` });
                            if (ok) deleteDormitory.mutate(d.id);
                          }}
                          disabled={deleteDormitory.isPending}
                        >
                          <Trash2 className="h-3 w-3" />
                          Хориҷ
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
          <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷамъ: {filtered.length} бино · Саҳифа {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="rounded-xl font-semibold text-[12px] h-8" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Пеш</Button>
            <Button size="sm" variant="outline" className="rounded-xl font-semibold text-[12px] h-8" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Баъд</Button>
          </div>
        </div>
      </div>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <DialogTitle className="text-[15px] font-bold">{editing ? "Таҳрири бино" : "Иловаи бино"}</DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Ном <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
              </Label>
              <Input className="h-10 rounded-xl text-[13px]" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="масалан Хобгоҳи №1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код</Label>
                <Input className="h-10 rounded-xl text-[13px]" value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} placeholder="DORM-B1" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷинс</Label>
                <select
                  className="h-10 w-full rounded-xl text-[13px] px-3"
                  style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}
                  value={form.gender}
                  onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
                >
                  <option value="male">Писарона</option>
                  <option value="female">Духтарона</option>
                  <option value="mixed">Омехта</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ошёнаҳо</Label>
                <Input type="number" min={1} className="h-10 rounded-xl text-[13px]" value={form.floors} onChange={(e) => setForm((p) => ({ ...p, floors: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Телефон</Label>
                <Input className="h-10 rounded-xl text-[13px]" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} placeholder="+992 ..." />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Суроға</Label>
              <Input className="h-10 rounded-xl text-[13px]" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} placeholder="Суроғаи дақиқ..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷраи 2-нафара</Label>
                <Input type="number" min={0} className="h-10 rounded-xl text-[13px]" value={form.rooms_2_bed} onChange={(e) => setForm((p) => ({ ...p, rooms_2_bed: e.target.value }))} />
                <p className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{Number(form.rooms_2_bed) * 2} ҷой</p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷраи 4-нафара</Label>
                <Input type="number" min={0} className="h-10 rounded-xl text-[13px]" value={form.rooms_4_bed} onChange={(e) => setForm((p) => ({ ...p, rooms_4_bed: e.target.value }))} />
                <p className="text-[10.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{Number(form.rooms_4_bed) * 4} ҷой</p>
              </div>
            </div>
            <div className="rounded-xl px-4 py-3 text-[12.5px] font-semibold" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
              Ҷамъи ҳуҷраҳо: <span style={{ color: "hsl(var(--foreground))" }}>{Number(form.rooms_2_bed) + Number(form.rooms_4_bed)}</span>
              <span className="mx-3" style={{ color: "hsl(var(--border))" }}>·</span>
              Ҷамъи ҷойҳо: <span style={{ color: "hsl(var(--foreground))" }}>{Number(form.rooms_2_bed) * 2 + Number(form.rooms_4_bed) * 4}</span>
            </div>
            <label className="text-[12.5px] flex items-center gap-2 cursor-pointer font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm((p) => ({ ...p, is_active: v }))} />
              Фаъол
            </label>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="outline" className="rounded-xl font-semibold" onClick={() => setDialogOpen(false)}>Бекор</Button>
            <Button
              className="rounded-xl font-semibold"
              onClick={() => editing ? updateDormitory.mutate() : createDormitory.mutate()}
              disabled={createDormitory.isPending || updateDormitory.isPending || !form.name.trim()}
            >
              Сабт
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
