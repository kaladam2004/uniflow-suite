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
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Building2, BedDouble, DoorOpen, Home, Search, Plus, ArrowUpRight,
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
  const [form, setForm] = useState({ name: "", address: "", rooms_2_bed: "0", rooms_4_bed: "0", is_active: true });
  const pageSize = 10;

  const { data: dormitories = [], isLoading: loadingDorms } = useQuery({
    queryKey: ["dormitories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dormitories")
        .select("id, name, address, total_rooms, rooms_2_bed, rooms_4_bed, is_active")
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
        String(d.address ?? "").toLowerCase().includes(q)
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
        .update({ name: form.name.trim(), address: form.address.trim() || null, rooms_2_bed: r2, rooms_4_bed: r4, total_rooms: r2 + r4, is_active: form.is_active } as any)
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
    { label: "БИНОҲО", value: dormitories.length, icon: Building2, color: "blue", sub: "Ҳамагӣ" },
    { label: "ҲУҶРАҲО", value: totalRooms, icon: DoorOpen, color: "violet", sub: "Умумӣ" },
    { label: "ҶОЙҲО", value: bedStats?.total ?? 0, icon: BedDouble, color: "emerald", sub: "Ҷами ҷойҳо" },
    { label: "ИШҒОЛШУДА", value: bedStats?.occupied ?? 0, icon: Home, color: "rose", sub: "Фаъол" },
  ];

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
            Биноҳои хобгоҳ
          </h1>
          <p className="text-slate-400 font-bold text-lg">Идоракунии биноҳо ва иқтидори ҷойҳо</p>
        </div>
        {canManage && (
          <Button
            className="h-12 px-8 rounded-2xl premium-shadow font-black gap-2 text-sm"
            onClick={() => {
              setEditing(null);
              setForm({ name: "", address: "", rooms_2_bed: "0", rooms_4_bed: "0", is_active: true });
              setDialogOpen(true);
            }}
          >
            <Plus className="h-5 w-5" />
            БИНОИ НАВ
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {mainStats.map((s, i) => (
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

      {/* Table */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <Building2 className="h-5 w-5 text-primary" />
            Рӯйхати биноҳо
          </h3>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                className="h-10 pl-9 w-[220px] rounded-xl border-slate-200"
                placeholder="Ҷустуҷӯи бино..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <label className="text-sm flex items-center gap-2 cursor-pointer font-bold text-slate-600">
              <Switch checked={activeOnly} onCheckedChange={(v) => { setActiveOnly(v); setPage(1); }} />
              Фаъол
            </label>
          </div>
        </div>

        {loadingDorms ? (
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : dormitories.length === 0 ? (
          <div className="p-16 text-center">
            <Building2 className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Биное ёфт нашуд</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/50">
                <TableHead className="font-black text-slate-600">Ном</TableHead>
                <TableHead className="font-black text-slate-600">Суроға</TableHead>
                <TableHead className="text-center font-black text-slate-600">Ҳуҷраҳо</TableHead>
                <TableHead className="text-center font-black text-slate-600">2-нафара</TableHead>
                <TableHead className="text-center font-black text-slate-600">4-нафара</TableHead>
                <TableHead className="text-center font-black text-slate-600">Ҳолат</TableHead>
                {canManage && <TableHead className="text-right font-black text-slate-600">Амал</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedRows.map((d: any) => (
                <TableRow key={d.id} className="hover:bg-slate-50/50 transition-colors">
                  <TableCell className="font-bold text-slate-900">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-primary/60" />
                      {d.name}
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-500 text-sm">
                    {d.address ? (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        {d.address}
                      </div>
                    ) : "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="font-black text-slate-900">{d.total_rooms ?? 0}</span>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center">
                      <span className="font-black text-blue-600">{d.rooms_2_bed ?? 0}</span>
                      <span className="text-[10px] text-slate-400">{(d.rooms_2_bed ?? 0) * 2} ҷой</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center">
                      <span className="font-black text-violet-600">{d.rooms_4_bed ?? 0}</span>
                      <span className="text-[10px] text-slate-400">{(d.rooms_4_bed ?? 0) * 4} ҷой</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {d.is_active ? (
                      <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold rounded-lg">Фаъол</Badge>
                    ) : (
                      <Badge variant="secondary" className="font-bold rounded-lg">Ғайрифаъол</Badge>
                    )}
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl gap-1 font-bold"
                          onClick={() => {
                            setEditing(d);
                            setForm({ name: d.name ?? "", address: d.address ?? "", rooms_2_bed: String(d.rooms_2_bed ?? 0), rooms_4_bed: String(d.rooms_4_bed ?? 0), is_active: Boolean(d.is_active) });
                            setDialogOpen(true);
                          }}
                        >
                          <Pencil className="h-3 w-3" />
                          Таҳрир
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl gap-1 font-bold text-destructive hover:text-destructive"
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

        <div className="px-6 py-4 flex items-center justify-between border-t border-slate-100">
          <span className="text-xs font-bold text-slate-400">Ҷамъ: {filtered.length} бино · Саҳифа {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="rounded-xl font-bold" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Пеш</Button>
            <Button size="sm" variant="outline" className="rounded-xl font-bold" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Баъд</Button>
          </div>
        </div>
      </PremiumCard>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-black">{editing ? "Таҳрири бино" : "Иловаи бино"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="font-bold">Ном *</Label>
              <Input className="rounded-xl" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="масалан Хобгоҳи №1" />
            </div>
            <div className="space-y-1.5">
              <Label className="font-bold">Суроға</Label>
              <Input className="rounded-xl" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} placeholder="Суроғаи дақиқ..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="font-bold">Ҳуҷраи 2-нафара</Label>
                <Input type="number" min={0} className="rounded-xl" value={form.rooms_2_bed} onChange={(e) => setForm((p) => ({ ...p, rooms_2_bed: e.target.value }))} />
                <p className="text-[10px] text-slate-400 font-bold">{Number(form.rooms_2_bed) * 2} ҷой</p>
              </div>
              <div className="space-y-1.5">
                <Label className="font-bold">Ҳуҷраи 4-нафара</Label>
                <Input type="number" min={0} className="rounded-xl" value={form.rooms_4_bed} onChange={(e) => setForm((p) => ({ ...p, rooms_4_bed: e.target.value }))} />
                <p className="text-[10px] text-slate-400 font-bold">{Number(form.rooms_4_bed) * 4} ҷой</p>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm font-bold text-slate-600">
              Ҷамъи ҳуҷраҳо: <span className="text-slate-900">{Number(form.rooms_2_bed) + Number(form.rooms_4_bed)}</span>
              <span className="mx-3 text-slate-300">·</span>
              Ҷамъи ҷойҳо: <span className="text-slate-900">{Number(form.rooms_2_bed) * 2 + Number(form.rooms_4_bed) * 4}</span>
            </div>
            <label className="text-sm flex items-center gap-2 cursor-pointer font-bold text-slate-700">
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm((p) => ({ ...p, is_active: v }))} />
              Фаъол
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl font-bold" onClick={() => setDialogOpen(false)}>Бекор</Button>
            <Button
              className="rounded-xl font-bold"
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
