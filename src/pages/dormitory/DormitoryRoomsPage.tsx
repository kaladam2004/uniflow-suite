import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { DoorOpen, BedDouble, Building2, UserCheck } from "lucide-react";

export default function DormitoryRoomsPage() {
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

  const stats = {
    totalRooms: rooms.length,
    totalBeds: rooms.reduce((acc, r) => acc + (r.dorm_beds?.length || 0), 0),
    freeBeds: rooms.reduce((acc, r) => acc + (r.dorm_beds?.filter((b: any) => b.status === "free").length || 0), 0),
    occupiedBeds: rooms.reduce((acc, r) => acc + (r.dorm_beds?.filter((b: any) => b.status === "occupied").length || 0), 0),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Building2 className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Идораи фонд ва заминаи моддӣ</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SmartStatCard label="Ҳамаи ҳуҷраҳо" value={stats.totalRooms} icon={DoorOpen} tone="blue" />
        <SmartStatCard label="Ҳамаи ҷойҳо" value={stats.totalBeds} icon={BedDouble} tone="neutral" />
        <SmartStatCard label="Ҷойҳои холӣ" value={stats.freeBeds} icon={BedDouble} tone="green" />
        <SmartStatCard label="Ишғолшуда" value={stats.occupiedBeds} icon={UserCheck} tone="rose" />
      </div>

      <SmartCard title="Фонди ҳуҷраҳо" number="01">
        <SmartTable
          rows={rooms}
          rowKey={(r) => r.id}
          emptyMessage={isLoading ? "Боргузорӣ…" : "Маълумот ёфт нашуд"}
          columns={[
            { key: "dorm", header: "Хобгоҳ", render: (r) => r.dormitories?.name || "—" },
            { 
              key: "room", 
              header: "Ҳуҷра", 
              width: "100px",
              render: (r) => <span className="font-bold text-sm">№ {r.room_number}</span> 
            },
            { key: "floor", header: "Қават", width: "80px", numeric: true, render: (r) => r.floor || "—" },
            { key: "cap", header: "Иқтидор", width: "100px", numeric: true, render: (r) => <span className="font-mono">{r.capacity} ҷой</span> },
            { 
              key: "beds", 
              header: "Ҳолати ҷойҳо", 
              width: "150px",
              render: (r) => {
                const total = r.dorm_beds?.length || 0;
                const free = r.dorm_beds?.filter((b: any) => b.status === "free").length || 0;
                return (
                  <div className="flex items-center gap-2">
                    <SmartBadge variant={free > 0 ? "success" : "danger"}>
                      {total - free} / {total}
                    </SmartBadge>
                  </div>
                );
              } 
            },
            { key: "notes", header: "Изоҳот", render: (r) => <span className="text-xs text-muted-foreground italic">{r.notes || "—"}</span> },
          ]}
        />
      </SmartCard>
    </div>
  );
}
