import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Building2, BedDouble, DoorOpen, Home, Search } from "lucide-react";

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

  // Live bed occupancy stats (lightweight)
  const { data: bedStats } = useQuery({
    queryKey: ["dorm-bed-stats"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_beds")
        .select("dormitory_id:dorm_rooms(dormitory_id), status");
      if (error) throw error;
      const beds = (data ?? []) as any[];
      return {
        total:    beds.length,
        occupied: beds.filter((b) => b.status === "occupied").length,
      };
    },
  });

  const totalRooms  = dormitories.reduce((s: number, d: any) => s + (d.total_rooms ?? 0), 0);
  const total2Bed   = dormitories.reduce((s: number, d: any) => s + (d.rooms_2_bed  ?? 0), 0);
  const total4Bed   = dormitories.reduce((s: number, d: any) => s + (d.rooms_4_bed  ?? 0), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dormitories
      .filter((d: any) => (activeOnly ? d.is_active : true))
      .filter((d: any) =>
        !q ||
        String(d.name ?? "").toLowerCase().includes(q) ||
        String(d.address ?? "").toLowerCase().includes(q)
      )
      .sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  }, [dormitories, search, activeOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["dormitories"] });
    qc.invalidateQueries({ queryKey: ["dormitories-select"] });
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
      if (!Number.isFinite(r2) || r2 < 0) throw new Error("Шумораи ҳуҷраи 2-нафара нодуруст аст");
      if (!Number.isFinite(r4) || r4 < 0) throw new Error("Шумораи ҳуҷраи 4-нафара нодуруст аст");
      const { error } = await supabase
        .from("dormitories")
        .update({
          name: form.name.trim(),
          address: form.address.trim() || null,
          rooms_2_bed: r2,
          rooms_4_bed: r4,
          total_rooms: r2 + r4,
          is_active: form.is_active,
        } as any)
        .eq("id", editing.id);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); setDialogOpen(false); setEditing(null); toast.success("Бино навсозӣ шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteDormitory = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("dormitories")
        .update({ deleted_at: new Date().toISOString() } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success("Бино хориҷ шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Building2 className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Биноҳои хобгоҳ</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Биноҳо</CardTitle></CardHeader>
          <CardContent><div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-primary" /><span className="text-2xl font-bold">{dormitories.length}</span></div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Ҳуҷраҳо (ҷамъ)</CardTitle></CardHeader>
          <CardContent><div className="flex items-center gap-2"><DoorOpen className="h-4 w-4 text-primary" /><span className="text-2xl font-bold">{totalRooms}</span></div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Ҳуҷраи 2-нафара</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-2"><BedDouble className="h-4 w-4 text-blue-500" /><span className="text-2xl font-bold">{total2Bed}</span></div>
            <p className="text-xs text-muted-foreground mt-1">{total2Bed * 2} ҷой</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Ҳуҷраи 4-нафара</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-center gap-2"><BedDouble className="h-4 w-4 text-violet-500" /><span className="text-2xl font-bold">{total4Bed}</span></div>
            <p className="text-xs text-muted-foreground mt-1">{total4Bed * 4} ҷой</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Ҳамаи ҷойҳо</CardTitle></CardHeader>
          <CardContent><div className="flex items-center gap-2"><BedDouble className="h-4 w-4 text-primary" /><span className="text-2xl font-bold">{bedStats?.total ?? 0}</span></div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Ишғолшуда</CardTitle></CardHeader>
          <CardContent><div className="flex items-center gap-2"><Home className="h-4 w-4 text-destructive" /><span className="text-2xl font-bold">{bedStats?.occupied ?? 0}</span></div></CardContent>
        </Card>
      </div>

      <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
        <div className="relative max-w-sm w-full">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-9 pl-9"
            placeholder="Ҷустуҷӯи бино ё суроға..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm flex items-center gap-2 cursor-pointer">
            <Switch checked={activeOnly} onCheckedChange={(v) => { setActiveOnly(v); setPage(1); }} />
            Танҳо фаъол
          </label>
          {canManage && (
            <Button
              onClick={() => {
                setEditing(null);
                setForm({ name: "", address: "", rooms_2_bed: "0", rooms_4_bed: "0", is_active: true });
                setDialogOpen(true);
              }}
            >
              + Бинои нав
            </Button>
          )}
        </div>
      </div>

      <Card>
        {loadingDorms ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : dormitories.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Маълумот нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ном</TableHead>
                <TableHead>Суроға</TableHead>
                <TableHead className="text-center">Ҳуҷраҳо</TableHead>
                <TableHead className="text-center">2-нафара</TableHead>
                <TableHead className="text-center">4-нафара</TableHead>
                <TableHead className="text-center">Ҳолат</TableHead>
                {canManage && <TableHead className="text-right">Амал</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagedRows.map((d: any) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{d.address ?? "—"}</TableCell>
                    <TableCell className="text-center font-mono">{d.total_rooms ?? 0}</TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex flex-col items-center">
                        <span className="font-mono font-bold text-blue-600">{d.rooms_2_bed ?? 0}</span>
                        <span className="text-[10px] text-muted-foreground">{(d.rooms_2_bed ?? 0) * 2} ҷой</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex flex-col items-center">
                        <span className="font-mono font-bold text-violet-600">{d.rooms_4_bed ?? 0}</span>
                        <span className="text-[10px] text-muted-foreground">{(d.rooms_4_bed ?? 0) * 4} ҷой</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      {d.is_active ? (
                        <span className="text-xs font-medium text-green-600">Фаъол</span>
                      ) : (
                        <span className="text-xs font-medium text-muted-foreground">Ғайрифаъол</span>
                      )}
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditing(d);
                              setForm({
                                name: d.name ?? "",
                                address: d.address ?? "",
                                rooms_2_bed: String(d.rooms_2_bed ?? 0),
                                rooms_4_bed: String(d.rooms_4_bed ?? 0),
                                is_active: Boolean(d.is_active),
                              });
                              setDialogOpen(true);
                            }}
                          >
                            Таҳрир
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-destructive"
                            onClick={async () => {
                              const ok = await confirmDialog({
                                title: "Хориҷ кардани бино",
                                description: `«${d.name}» — ин амал баргашта намешавад.`,
                              });
                              if (ok) deleteDormitory.mutate(d.id);
                            }}
                            disabled={deleteDormitory.isPending}
                          >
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
        <div className="px-4 pb-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>Ҷамъ: {filtered.length} бино · Саҳифа {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Пеш</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Баъд</Button>
          </div>
        </div>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Таҳрири бино" : "Иловаи бино"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Ном *</Label>
              <Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="масалан Хобгоҳи №1" />
            </div>
            <div className="space-y-1">
              <Label>Суроға</Label>
              <Input value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} placeholder="Суроғаи дақиқ..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Ҳуҷраи 2-нафара</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.rooms_2_bed}
                  onChange={(e) => setForm((p) => ({ ...p, rooms_2_bed: e.target.value }))}
                  placeholder="0"
                />
                <p className="text-[10px] text-muted-foreground">
                  {Number(form.rooms_2_bed) * 2} ҷой
                </p>
              </div>
              <div className="space-y-1">
                <Label>Ҳуҷраи 4-нафара</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.rooms_4_bed}
                  onChange={(e) => setForm((p) => ({ ...p, rooms_4_bed: e.target.value }))}
                  placeholder="0"
                />
                <p className="text-[10px] text-muted-foreground">
                  {Number(form.rooms_4_bed) * 4} ҷой
                </p>
              </div>
            </div>
            <div className="rounded-md bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Ҷамъи ҳуҷраҳо: </span>
              <span className="font-semibold">{Number(form.rooms_2_bed) + Number(form.rooms_4_bed)}</span>
              <span className="text-muted-foreground ml-3">Ҷамъи ҷойҳо: </span>
              <span className="font-semibold">{Number(form.rooms_2_bed) * 2 + Number(form.rooms_4_bed) * 4}</span>
            </div>
            <label className="text-sm flex items-center gap-2 cursor-pointer">
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm((p) => ({ ...p, is_active: v }))} />
              Фаъол
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Бекор</Button>
            <Button
              onClick={() => editing ? updateDormitory.mutate() : createDormitory.mutate()}
              disabled={
                createDormitory.isPending || updateDormitory.isPending ||
                !form.name.trim() ||
                Number(form.rooms_2_bed) < 0 || Number(form.rooms_4_bed) < 0
              }
            >
              Сабт
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
