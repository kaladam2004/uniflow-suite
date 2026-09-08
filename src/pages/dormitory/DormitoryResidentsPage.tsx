import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { initials } from "@/lib/utils";
import {
  Users, UserMinus, Building2, Search, LogIn, ArrowRightLeft,
  BedDouble, ChevronLeft, ChevronRight, MapPin, CalendarDays, ArrowRight,
} from "lucide-react";
import { format } from "date-fns";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

export default function DormitoryResidentsPage() {
  const { hasAnyRole } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const canEvict = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const [search, setSearch] = useState("");
  const [dormFilter, setDormFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [transferRow, setTransferRow] = useState<any | null>(null);
  const [targetBed, setTargetBed] = useState("");
  const pageSize = 12;

  const { data: residents = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ["dorm-residents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, start_date, student_id, is_active, checked_in_at,
          student:students!dorm_allocations_student_id_fkey(
            student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name, avatar_url),
            group:groups(name)
          ),
          bed:dorm_beds!dorm_allocations_bed_id_fkey(
            id, bed_number,
            room:dorm_rooms!dorm_beds_room_id_fkey(
              room_number,
              dormitory:dormitories!dorm_rooms_dormitory_id_fkey(id, name)
            )
          )
        `)
        .eq("is_active", true)
        .order("start_date", { ascending: false });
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

  const { data: freeBeds = [] } = useQuery({
    queryKey: ["dorm-free-beds"],
    enabled: !!transferRow,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_beds")
        .select("id, bed_number, room:dorm_rooms!dorm_beds_room_id_fkey(room_number, gender, dormitory:dormitories!dorm_rooms_dormitory_id_fkey(name))")
        .eq("status", "free")
        .order("bed_number");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const checkIn = useMutation({
    mutationFn: async (allocationId: string) => {
      const { error } = await supabase.rpc("dorm_check_in" as any, { p_allocation_id: allocationId } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-residents"] });
      toast.success("Воридшавӣ қайд шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const transferResident = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("dorm_transfer_resident" as any, {
        p_allocation_id: transferRow.id,
        p_new_bed_id: targetBed,
        p_notes: "Интиқол ба кати нав",
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-residents"] });
      qc.invalidateQueries({ queryKey: ["dorm-free-beds"] });
      qc.invalidateQueries({ queryKey: ["dorm-bed-stats"] });
      setTransferRow(null); setTargetBed("");
      toast.success("Интиқол иҷро шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const evictResident = useMutation({
    mutationFn: async (allocationId: string) => {
      const { error } = await supabase.rpc("dorm_evict_resident" as any, { p_allocation_id: allocationId } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-residents"] });
      qc.invalidateQueries({ queryKey: ["dorm-rooms"] });
      qc.invalidateQueries({ queryKey: ["dorm-bed-stats"] });
      toast.success("Донишҷӯ кӯчонида шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const today = format(new Date(), "yyyy-MM-dd");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return residents
      .filter((r: any) => dormFilter === "all" || r.bed?.room?.dormitory?.id === dormFilter)
      .filter((r: any) =>
        !q ||
        `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
        String(r.student?.student_id_number ?? "").toLowerCase().includes(q) ||
        String(r.student?.group?.name ?? "").toLowerCase().includes(q)
      );
  }, [residents, search, dormFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const todayCount = residents.filter((r: any) => format(new Date(r.start_date), "yyyy-MM-dd") === today).length;

  const mainStats = [
    { label: "Ҳамаи сокинон", value: residents.length, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Имрӯз вуруд", value: todayCount, icon: CalendarDays, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Биноҳо", value: dormitories.length, icon: Building2, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Ҷойҳои ишғолшуда", value: residents.length, icon: BedDouble, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Сокинони хобгоҳ</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати ҷойгиршудагони фаъол</p>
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

      {/* Residents List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Users className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхати сокинон
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{residents.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input
                placeholder="Ном, ID, гурӯҳ..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-9 h-9 w-full sm:w-[220px] rounded-xl text-[13px]"
              />
            </div>
            <Select value={dormFilter} onValueChange={(v) => { setDormFilter(v); setPage(1); }}>
              <SelectTrigger className="h-9 w-full sm:w-[180px] rounded-xl text-[13px]">
                <SelectValue placeholder="Ҳамаи биноҳо" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳамаи биноҳо</SelectItem>
                {(dormitories as any[]).map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : isError ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(0 72% 44%)" }}>{(queryError as any)?.message ?? "Хато рух дод"}</div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Сокин ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {pagedRows.map((r: any) => (
              <div
                key={r.id}
                onClick={() => navigate(`/dormitory-manager/residents/${r.id}`)}
                className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors cursor-pointer flex-wrap"
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <Avatar className="h-9 w-9 flex-shrink-0">
                  <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                    {initials(r.student?.profile?.first_name, r.student?.profile?.last_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-[140px]">
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                  </p>
                  <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{r.student?.student_id_number ?? "—"}</p>
                </div>

                <div className="hidden sm:flex items-center px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                  <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.student?.group?.name || "—"}</span>
                </div>

                <div className="hidden md:flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <MapPin className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <span>{r.bed?.room?.dormitory?.name}</span>
                  <span>·</span>
                  <span>Ҳ.{r.bed?.room?.room_number} К.{r.bed?.bed_number}</span>
                </div>

                <div className="hidden lg:block text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {r.start_date ? format(new Date(r.start_date), "dd.MM.yyyy") : "—"}
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                    Фаъол
                  </Badge>
                  {canEvict && !r.checked_in_at && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl gap-1 font-bold text-[12px] h-8"
                      disabled={checkIn.isPending}
                      onClick={(e) => { e.stopPropagation(); checkIn.mutate(r.id); }}
                    >
                      <LogIn className="h-3 w-3" />
                      Воридшавӣ
                    </Button>
                  )}
                  {canEvict && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl gap-1 font-bold text-[12px] h-8"
                      onClick={(e) => { e.stopPropagation(); setTransferRow(r); setTargetBed(""); }}
                    >
                      <ArrowRightLeft className="h-3 w-3" />
                      Интиқол
                    </Button>
                  )}
                  {canEvict && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl gap-1 font-bold text-[12px] h-8"
                      style={{ color: "hsl(0 72% 44%)", borderColor: "hsl(0 78% 52% / 0.25)" }}
                      disabled={evictResident.isPending}
                      onClick={async (e) => {
                        e.stopPropagation();
                        const ok = await confirmDialog({
                          title: "Кӯчонидани сокин",
                          description: `${r.student?.profile?.last_name} ${r.student?.profile?.first_name} — ин амал баргашта намешавад.`,
                        });
                        if (ok) evictResident.mutate(r.id);
                      }}
                    >
                      <UserMinus className="h-3 w-3" />
                      Кӯчонидан
                    </Button>
                  )}
                  <div className="hidden xl:inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color: "hsl(var(--primary))" }}>
                    Дидан <ArrowRight className="h-3 w-3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} сокин · Саҳифа {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={!!transferRow} onOpenChange={(o) => { if (!o) { setTransferRow(null); setTargetBed(""); } }}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-bold">Интиқол ба кати дигар</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {transferRow?.student?.profile?.last_name} {transferRow?.student?.profile?.first_name} · ҳозира: {transferRow?.bed?.room?.dormitory?.name} Ҳ.{transferRow?.bed?.room?.room_number} К.{transferRow?.bed?.bed_number}
            </p>
            <Select value={targetBed} onValueChange={setTargetBed}>
              <SelectTrigger className="h-10 rounded-xl text-[13px]">
                <SelectValue placeholder="Кати нав..." />
              </SelectTrigger>
              <SelectContent>
                {freeBeds.map((b: any) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.room?.dormitory?.name} · Ҳ.{b.room?.room_number} · К.{b.bed_number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => { setTransferRow(null); setTargetBed(""); }}>Бекор</Button>
            <Button className="rounded-xl" disabled={!targetBed || transferResident.isPending} onClick={() => transferResident.mutate()}>Интиқол</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
