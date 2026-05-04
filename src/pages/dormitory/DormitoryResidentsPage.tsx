import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, UserMinus, Building, MapPin } from "lucide-react";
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
  const pageSize = 10;

  const { data: residents = [], isLoading } = useQuery({
    queryKey: ["dorm-residents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, start_date, student_id, is_active,
          student:students!inner(
            student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name, avatar_url),
            group:groups(name)
          ),
          bed:dorm_beds!inner(
            id, bed_number,
            room:dorm_rooms!inner(room_number, dormitories(id, name))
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

  const evictResident = useMutation({
    mutationFn: async (allocationId: string) => {
      const { error } = await supabase.rpc("dorm_evict_resident" as any, {
        p_allocation_id: allocationId,
      } as any);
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
      .filter((r: any) =>
        dormFilter === "all" || r.bed?.room?.dormitories?.id === dormFilter
      )
      .filter((r: any) =>
        !q ||
        `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
        String(r.student?.student_id_number ?? "").toLowerCase().includes(q) ||
        String(r.student?.group?.name ?? "").toLowerCase().includes(q)
      );
  }, [residents, search, dormFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const stats = {
    total:   residents.length,
    today:   residents.filter((r) => format(new Date(r.start_date), "yyyy-MM-dd") === today).length,
    byDorm:  dormitories.map((d: any) => ({
      name: d.name,
      count: residents.filter((r: any) => r.bed?.room?.dormitories?.id === d.id).length,
    })),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Сокинони ҳозира</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамаи сокинон"    value={residents.length} icon={Users}   tone="blue" />
        <SmartStatCard label="Имрӯз ҷойгир шуд" value={stats.today}     icon={Building} tone="green" />
        {stats.byDorm.slice(0, 2).map((d) => (
          <SmartStatCard key={d.name} label={d.name} value={d.count} icon={MapPin} tone="neutral" />
        ))}
      </div>

      <SmartCard title="Рӯйхати сокинон" number="01">
        <div className="mb-3 flex flex-col sm:flex-row gap-2">
          <Input
            className="h-9 max-w-sm"
            placeholder="Ҷустуҷӯи сокин (ном, ID, гурӯҳ)..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          <Select value={dormFilter} onValueChange={(v) => { setDormFilter(v); setPage(1); }}>
            <SelectTrigger className="h-9 w-full sm:w-52">
              <SelectValue placeholder="Ҳамаи биноҳо" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳамаи биноҳо</SelectItem>
              {dormitories.map((d: any) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <SmartTable
          rows={pagedRows}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон сокин ёфт нашуд"}
          columns={[
            {
              key: "student",
              header: "Донишҷӯ",
              render: (r) => (
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 shrink-0">
                    {r.student?.profile?.last_name?.[0]}{r.student?.profile?.first_name?.[0]}
                  </div>
                  <div>
                    <div className="font-semibold text-sm">
                      {r.student?.profile?.last_name} {r.student?.profile?.first_name}
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono">{r.student?.student_id_number}</div>
                  </div>
                </div>
              ),
            },
            { key: "group", header: "Гурӯҳ", width: "100px", render: (r) => r.student?.group?.name || "—" },
            {
              key: "location",
              header: "Ҷойгиршавӣ",
              render: (r) => (
                <div className="text-xs">
                  <div className="font-bold">{r.bed?.room?.dormitories?.name}</div>
                  <div className="text-muted-foreground italic">
                    Ҳуҷраи {r.bed?.room?.room_number}, ҷои {r.bed?.bed_number}
                  </div>
                </div>
              ),
            },
            {
              key: "date",
              header: "Санаи вуруд",
              width: "120px",
              render: (r) => (
                <span className="text-xs font-medium">
                  {format(new Date(r.start_date), "dd.MM.yyyy")}
                </span>
              ),
            },
            {
              key: "status",
              header: "Ҳолат",
              width: "100px",
              render: () => <SmartBadge variant="success">Фаъол</SmartBadge>,
            },
            {
              key: "actions",
              header: "Амал",
              width: "140px",
              render: (r) =>
                canEvict ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-3 text-[10px] uppercase font-bold text-red-500 hover:text-red-600 border-red-100"
                    onClick={async () => {
                      const ok = await confirmDialog({
                        title: "Кӯчонидани сокин",
                        description: `${r.student?.profile?.last_name} ${r.student?.profile?.first_name} — ин амал баргашта намешавад.`,
                      });
                      if (ok) evictResident.mutate(r.id);
                    }}
                    disabled={evictResident.isPending}
                  >
                    <UserMinus className="h-3 w-3 mr-1" /> Кӯчонидан
                  </Button>
                ) : null,
            },
          ]}
        />
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>Ҷамъ: {filtered.length} сокин · Саҳифа {page} / {totalPages}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Пеш</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Баъд</Button>
          </div>
        </div>
      </SmartCard>
    </div>
  );
}
