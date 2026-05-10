import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users, UserMinus, Building2, Search,
  BedDouble, ChevronLeft, ChevronRight, MapPin, CalendarDays,
} from "lucide-react";
import { format } from "date-fns";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
      <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0", color)}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-800 leading-none">{value}</p>
        <p className="text-xs text-gray-400 mt-1 font-medium">{label}</p>
      </div>
    </div>
  );
}

function Avatar({ firstName, lastName }: { firstName?: string; lastName?: string }) {
  const initials = `${lastName?.[0] ?? ""}${firstName?.[0] ?? ""}`.toUpperCase() || "?";
  return (
    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1e3a8a] to-[#3b82f6] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
      {initials}
    </div>
  );
}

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
  const pagedRows  = filtered.slice((page - 1) * pageSize, page * pageSize);
  const todayCount = residents.filter((r: any) => format(new Date(r.start_date), "yyyy-MM-dd") === today).length;

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6]" />
        <div className="px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#1e3a8a] flex items-center justify-center">
            <Users className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">Сокинони ҳозира</h1>
            <p className="text-xs text-gray-400 mt-0.5">Рӯйхати ҷойгиршудагони фаъол</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Ҳамаи сокинон"    value={residents.length} icon={Users}        color="bg-[#1e3a8a]" />
        <StatCard label="Имрӯз ҷойгир шуд" value={todayCount}       icon={CalendarDays} color="bg-emerald-500" />
        {dormitories.slice(0, 2).map((d: any) => (
          <StatCard key={d.id} label={d.name} icon={MapPin} color="bg-slate-500"
            value={residents.filter((r: any) => r.bed?.room?.dormitory?.id === d.id).length} />
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input className="pl-9 h-9 bg-white border-gray-200 rounded-xl" placeholder="Ном, ID, гурӯҳ..."
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Select value={dormFilter} onValueChange={(v) => { setDormFilter(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-full sm:w-52 rounded-xl bg-white border-gray-200">
            <SelectValue placeholder="Ҳамаи биноҳо" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Ҳамаи биноҳо</SelectItem>
            {dormitories.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-[#1e3a8a] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-gray-400 mt-3">Боргузорӣ...</p>
          </div>
        ) : isError ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-rose-500">Хато: {(queryError as any)?.message ?? "Маълумот гирифта нашуд"}</p>
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="p-16 text-center">
            <Users className="h-12 w-12 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400">Сокин ёфт нашуд</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Донишҷӯ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden sm:table-cell">Гурӯҳ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Ҷойгиршавӣ</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide hidden md:table-cell">Санаи вуруд</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Ҳолат</th>
                {canEvict && <th className="text-right px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">Амал</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pagedRows.map((r: any) => (
                <tr key={r.id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar firstName={r.student?.profile?.first_name} lastName={r.student?.profile?.last_name} />
                      <div>
                        <p className="text-sm font-semibold text-gray-800">
                          {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                        </p>
                        <p className="text-[11px] text-gray-400 font-mono">{r.student?.student_id_number}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 hidden sm:table-cell">
                    <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full">
                      {r.student?.group?.name || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-gray-300 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-gray-700">{r.bed?.room?.dormitory?.name}</p>
                        <p className="text-[11px] text-gray-400">Ҳ.{r.bed?.room?.room_number} · К.{r.bed?.bed_number}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 hidden md:table-cell">
                    <span className="text-xs text-gray-500">{r.start_date ? format(new Date(r.start_date), "dd.MM.yyyy") : "—"}</span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Фаъол
                    </span>
                  </td>
                  {canEvict && (
                    <td className="px-5 py-3.5 text-right">
                      <Button size="sm" variant="outline"
                        className="h-7 px-3 text-xs rounded-lg text-rose-500 border-rose-100 hover:bg-rose-50 hover:border-rose-200"
                        disabled={evictResident.isPending}
                        onClick={async () => {
                          const ok = await confirmDialog({
                            title: "Кӯчонидани сокин",
                            description: `${r.student?.profile?.last_name} ${r.student?.profile?.first_name} — ин амал баргашта намешавад.`,
                          });
                          if (ok) evictResident.mutate(r.id);
                        }}>
                        <UserMinus className="h-3 w-3 mr-1" /> Кӯчонидан
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-400">{filtered.length} сокин · Саҳифа {page} / {totalPages}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-lg h-8 w-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-lg h-8 w-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
