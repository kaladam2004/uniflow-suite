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
import { Building2, BedDouble, DoorOpen, Home } from "lucide-react";

export default function DormitoryBuildingsPage() {
  const { data: dormitories = [], isLoading: loadingDorms } = useQuery({
    queryKey: ["dormitories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dormitories")
        .select("id, name, address, total_rooms, is_active")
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
        .select("id, status");
      if (error) throw error;
      const beds = data ?? [];
      return {
        total: beds.length,
        occupied: beds.filter((b) => b.status === "occupied").length,
      };
    },
  });

  const totalRooms = dormitories.reduce(
    (sum: number, d: any) => sum + (d.total_rooms ?? 0),
    0
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Building2 className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Биноҳои хобгоҳ</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ҳамаи биноҳо
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              <span className="text-2xl font-bold">{dormitories.length}</span>
            </div>
          </CardContent>
        </Card>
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
              Ҳамаи ҷойҳо
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-primary" />
              <span className="text-2xl font-bold">{bedStats?.total ?? 0}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ишғолшуда
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Home className="h-4 w-4 text-destructive" />
              <span className="text-2xl font-bold">
                {bedStats?.occupied ?? 0}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        {loadingDorms ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Боргузорӣ...
          </div>
        ) : dormitories.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Маълумот нест
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ном</TableHead>
                <TableHead>Суроға</TableHead>
                <TableHead className="text-center">Ҳуҷраҳо</TableHead>
                <TableHead className="text-center">Ҳолат</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dormitories.map((d: any) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {d.address ?? "—"}
                  </TableCell>
                  <TableCell className="text-center">{d.total_rooms}</TableCell>
                  <TableCell className="text-center">
                    {d.is_active ? (
                      <span className="text-xs font-medium text-green-600">
                        Фаъол
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-muted-foreground">
                        Ғайрифаъол
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
