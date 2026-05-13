import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { motion } from "framer-motion";
import { cn, initials } from "@/lib/utils";
import {
  Users, UserMinus, Building2, Search,
  BedDouble, ChevronLeft, ChevronRight, MapPin, CalendarDays, ArrowUpRight,
} from "lucide-react";
import { format } from "date-fns";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

export default function DormitoryResidentsPage() {
  const { hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const canEvict = hasAnyRole(["super_admin", "rector", "dormitory_manager"]);
  const [search, setSearch] = useState("");
  const [dormFilter, setDormFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const { data: residents = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ["dorm-residents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, start_date, student_id, is_active,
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
    { label: "ҲАМАИ СОКИНОН", value: residents.length, icon: Users, color: "blue", sub: "Фаъол" },
    { label: "ИМРӮЗ ВУРУД", value: todayCount, icon: CalendarDays, color: "emerald", sub: "Санаи имрӯз" },
    { label: "БИНОҲО", value: dormitories.length, icon: Building2, color: "violet", sub: "Фаъол" },
    { label: "ҶОЙҲО", value: residents.length, icon: BedDouble, color: "rose", sub: "Ишғолшуда" },
  ];

  return (
    <div className="space-y-10 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="h-1 w-10 bg-primary rounded-full" />
          <span className="text-[10px] font-black text-primary uppercase tracking-[0.4em]">Идораи хобгоҳ</span>
        </div>
        <h1 className="text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-none">
          Сокинони хобгоҳ
        </h1>
        <p className="text-slate-400 font-bold text-lg">Рӯйхати ҷойгиршудагони фаъол</p>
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

      {/* Main Table Card */}
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl">
        <div className="p-6 border-b bg-white/50 backdrop-blur-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
            <Users className="h-5 w-5 text-primary" />
            Рӯйхати сокинон
            <Badge className="bg-primary text-white rounded-lg font-black">{residents.length}</Badge>
          </h3>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                className="pl-9 h-10 w-[220px] rounded-xl border-slate-200"
                placeholder="Ном, ID, гурӯҳ..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <Select value={dormFilter} onValueChange={(v) => { setDormFilter(v); setPage(1); }}>
              <SelectTrigger className="h-10 w-[180px] rounded-xl border-slate-200">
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
          <div className="p-16 text-center text-slate-400 font-bold">Боргузорӣ...</div>
        ) : isError ? (
          <div className="p-16 text-center text-destructive font-bold">{(queryError as any)?.message ?? "Хато рух дод"}</div>
        ) : pagedRows.length === 0 ? (
          <div className="p-16 text-center">
            <Users className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">Сокин ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pagedRows.map((r: any) => (
              <div key={r.id} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50/50 transition-colors group">
                <div className="flex items-center gap-4">
                  <Avatar className="h-10 w-10 border-2 border-white shadow-sm">
                    <AvatarFallback className="bg-primary/10 text-primary font-black text-xs">
                      {initials(r.student?.profile?.first_name, r.student?.profile?.last_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-bold text-slate-900 text-sm">
                      {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                    </p>
                    <p className="text-[11px] font-black text-slate-400 font-mono">{r.student?.student_id_number}</p>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-1 px-3 py-1 bg-slate-100 rounded-lg">
                  <span className="text-xs font-bold text-slate-600">{r.student?.group?.name || "—"}</span>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{r.bed?.room?.dormitory?.name}</span>
                  <span className="text-slate-300">·</span>
                  <span>Ҳ.{r.bed?.room?.room_number} К.{r.bed?.bed_number}</span>
                </div>

                <div className="hidden md:block text-xs text-slate-400 font-bold">
                  {r.start_date ? format(new Date(r.start_date), "dd.MM.yyyy") : "—"}
                </div>

                <div className="flex items-center gap-3">
                  <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold rounded-lg text-[10px]">
                    Фаъол
                  </Badge>
                  {canEvict && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl gap-1 font-bold text-destructive hover:text-destructive border-destructive/20 hover:bg-destructive/5"
                      disabled={evictResident.isPending}
                      onClick={async () => {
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
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">{filtered.length} сокин · Саҳифа {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0 font-bold" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0 font-bold" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </PremiumCard>
    </div>
  );
}
