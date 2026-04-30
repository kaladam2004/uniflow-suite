import { confirmDialog } from "@/lib/confirmDialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Users, UserMinus, Building, MapPin } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function DormitoryResidentsPage() {
  const qc = useQueryClient();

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
            room:dorm_rooms!inner(room_number, dormitories(name))
          )
        `)
        .eq("is_active", true)
        .order("start_date", { ascending: false });
      
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const evictResident = useMutation({
    mutationFn: async ({ allocationId, bedId }: { allocationId: string, bedId: string }) => {
      // 1. Deactivate allocation
      const { error: err1 } = await supabase
        .from("dorm_allocations")
        .update({ is_active: false, end_date: new Date().toISOString() })
        .eq("id", allocationId);
      if (err1) throw err1;

      // 2. Free up the bed
      const { error: err2 } = await supabase
        .from("dorm_beds")
        .update({ status: "free" })
        .eq("id", bedId);
      if (err2) throw err2;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dorm-residents"] });
      qc.invalidateQueries({ queryKey: ["dorm-rooms"] });
      toast.success("Донишҷӯ кӯчонида шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Сокинони ҳозира</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамаи сокинон" value={residents.length} icon={Users} tone="blue" />
        <SmartStatCard label="Имрӯз омаданд" value={residents.filter(r => format(new Date(r.start_date), "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")).length} icon={Building} tone="green" />
      </div>

      <SmartCard title="Рӯйхати сокинон" number="01">
        <SmartTable
          rows={residents}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Ягон сокин ёфт нашуд"}
          columns={[
            { 
              key: "student", 
              header: "Донишҷӯ", 
              render: (r) => (
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-400">
                    {r.student?.profile?.last_name?.[0]}{r.student?.profile?.first_name?.[0]}
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{r.student?.profile?.last_name} {r.student?.profile?.first_name}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{r.student?.student_id_number}</div>
                  </div>
                </div>
              ) 
            },
            { key: "group", header: "Гурӯҳ", render: (r) => r.student?.group?.name || "—", width: "100px" },
            { 
              key: "location", 
              header: "Ҷойгиршавӣ", 
              render: (r) => (
                <div className="text-xs">
                  <div className="font-bold">{r.bed?.room?.dormitories?.name}</div>
                  <div className="text-muted-foreground italic">Ҳуҷраи {r.bed?.room?.room_number}, ҷои {r.bed?.bed_number}</div>
                </div>
              ) 
            },
            { 
              key: "date", 
              header: "Санаи вуруд", 
              width: "120px",
              render: (r) => <span className="text-xs font-medium">{format(new Date(r.start_date), "dd.MM.yyyy")}</span> 
            },
            {
              key: "actions",
              header: "Амал",
              width: "140px",
              render: (r) => (
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="h-7 px-3 text-[10px] uppercase font-bold text-red-500 hover:text-red-600 border-red-50"
                  onClick={async () => {
                    if (await confirmDialog("Оё шумо мутмаинед, ки мехоҳед ин донишҷӯро кӯчонед?")) {
                      evictResident.mutate({ allocationId: r.id, bedId: r.bed.id });
                    }
                  }}
                  disabled={evictResident.isPending}
                >
                  <UserMinus className="h-3 w-3 mr-1" /> Кӯчонидан
                </Button>
              ),
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
