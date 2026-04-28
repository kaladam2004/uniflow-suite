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
import { Receipt, Info } from "lucide-react";
import { format, differenceInDays } from "date-fns";

export default function DormitoryPaymentsPage() {
  const { data: allocations = [], isLoading } = useQuery({
    queryKey: ["dorm-payments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(
          `id, start_date, end_date,
           students(student_id_number, user_id),
           dorm_beds(bed_number, dorm_rooms(room_number))`
        )
        .eq("is_active", true)
        .order("start_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const userIds: string[] = allocations
    .map((a: any) => a.students?.user_id)
    .filter(Boolean);

  const { data: profiles = [] } = useQuery({
    queryKey: ["dorm-payments-profiles", userIds],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, first_name, last_name")
        .in("id", userIds);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const profileMap = Object.fromEntries(
    profiles.map((p: any) => [p.id, p])
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Receipt className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Пардохтҳои хобгоҳ</h1>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Пардохтҳои хобгоҳ тавассути шартнома пардохт мешаванд.
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Сокинони фаъол
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" />
              <span className="text-2xl font-bold">{allocations.length}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Боргузорӣ...
          </div>
        ) : allocations.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Маълумот нест
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ном ва насаб</TableHead>
                <TableHead>Шумораи донишҷӯ</TableHead>
                <TableHead className="text-center">Ҳуҷра</TableHead>
                <TableHead>Санаи воридшавӣ</TableHead>
                <TableHead>Санаи хуруҷ</TableHead>
                <TableHead className="text-center">Шабҳои иқомат</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allocations.map((a: any) => {
                const userId = a.students?.user_id;
                const profile = userId ? profileMap[userId] : null;
                const fullName = profile
                  ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim()
                  : "—";
                const start = a.start_date ? new Date(a.start_date) : null;
                const end = a.end_date ? new Date(a.end_date) : new Date();
                const days = start ? differenceInDays(end, start) : "—";
                return (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{fullName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {a.students?.student_id_number ?? "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      {a.dorm_beds?.dorm_rooms?.room_number ?? "—"}
                    </TableCell>
                    <TableCell>
                      {start ? format(start, "dd.MM.yyyy") : "—"}
                    </TableCell>
                    <TableCell>
                      {a.end_date
                        ? format(new Date(a.end_date), "dd.MM.yyyy")
                        : "Ҷорӣ"}
                    </TableCell>
                    <TableCell className="text-center">{days}</TableCell>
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
