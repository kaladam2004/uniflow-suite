import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DoorOpen, BedDouble } from "lucide-react";

export default function DormitoryRoomsPage() {
  const { data: rooms = [], isLoading } = useQuery({
    queryKey: ["dorm-rooms"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_rooms")
        .select(
          "id, room_number, floor, capacity, notes, dormitory_id, dormitories(name), dorm_beds(id, status)"
        )
        .order("room_number");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const totalRooms = rooms.length;
  const totalFreeBeds = rooms.reduce((sum: number, r: any) => {
    const beds: any[] = r.dorm_beds ?? [];
    return sum + beds.filter((b) => b.status === "free").length;
  }, 0);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <DoorOpen className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Ҳуҷраҳо ва ҷойҳои хоб</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ҳамаи ҳуҷраҳо
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <DoorOpen className="h-4 w-4 text-primary" />
              <span className="text-2xl font-bold">{totalRooms}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ҷойҳои холӣ
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-green-500" />
              <span className="text-2xl font-bold">{totalFreeBeds}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Боргузорӣ...
          </div>
        ) : rooms.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Маълумот нест
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Хобгоҳ</TableHead>
                <TableHead>Ҳуҷра №</TableHead>
                <TableHead className="text-center">Қават</TableHead>
                <TableHead className="text-center">Иқтидор</TableHead>
                <TableHead className="text-center">Ишғолшуда / Ҳамааш</TableHead>
                <TableHead>Изоҳ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.map((r: any) => {
                const beds: any[] = r.dorm_beds ?? [];
                const occupiedCount = beds.filter(
                  (b) => b.status === "occupied"
                ).length;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.dormitories?.name ?? "—"}
                    </TableCell>
                    <TableCell>{r.room_number}</TableCell>
                    <TableCell className="text-center">
                      {r.floor ?? "—"}
                    </TableCell>
                    <TableCell className="text-center">{r.capacity}</TableCell>
                    <TableCell className="text-center">
                      <span
                        className={
                          occupiedCount >= beds.length
                            ? "text-destructive font-medium"
                            : "text-green-600 font-medium"
                        }
                      >
                        {occupiedCount} / {beds.length}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {r.notes ?? "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
