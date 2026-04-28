import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FileCheck, Clock, CheckCircle } from "lucide-react";
import { format } from "date-fns";

type AppStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "waitlisted"
  | "allocated";

const statusLabel: Record<AppStatus, string> = {
  submitted: "Юборишуда",
  under_review: "Баррасӣ",
  approved: "Тасдиқшуда",
  rejected: "Радшуда",
  waitlisted: "Навбат",
  allocated: "Тақсимшуда",
};

function statusVariant(
  status: AppStatus
): "secondary" | "default" | "destructive" | "outline" {
  if (status === "approved" || status === "allocated") return "default";
  if (status === "rejected") return "destructive";
  if (status === "waitlisted") return "outline";
  return "secondary";
}

export default function DormitoryApplicationsPage() {
  const { data: applications = [], isLoading } = useQuery({
    queryKey: ["dorm-applications"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_applications")
        .select("id, reason, status, created_at, students(student_id_number, user_id)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const userIds: string[] = applications
    .map((a: any) => a.students?.user_id)
    .filter(Boolean);

  const { data: profiles = [] } = useQuery({
    queryKey: ["dorm-apps-profiles", userIds],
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

  const pendingCount = applications.filter(
    (a: any) => a.status === "submitted" || a.status === "under_review"
  ).length;
  const approvedCount = applications.filter(
    (a: any) => a.status === "approved" || a.status === "allocated"
  ).length;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <FileCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Дархостҳои иқомат</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ҳамаи дархостҳо
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <FileCheck className="h-4 w-4 text-primary" />
              <span className="text-2xl font-bold">{applications.length}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Интизорӣ
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-500" />
              <span className="text-2xl font-bold">{pendingCount}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Тасдиқшуда
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-2xl font-bold">{approvedCount}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Боргузорӣ...
          </div>
        ) : applications.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Маълумот нест
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ном ва насаб</TableHead>
                <TableHead>Шумораи донишҷӯ</TableHead>
                <TableHead>Сабаб</TableHead>
                <TableHead className="text-center">Ҳолат</TableHead>
                <TableHead>Санаи дархост</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.map((a: any) => {
                const userId = a.students?.user_id;
                const profile = userId ? profileMap[userId] : null;
                const fullName = profile
                  ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim()
                  : "—";
                const status = a.status as AppStatus;
                return (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{fullName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {a.students?.student_id_number ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                      {a.reason ?? "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={statusVariant(status)}>
                        {statusLabel[status] ?? status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {a.created_at
                        ? format(new Date(a.created_at), "dd.MM.yyyy")
                        : "—"}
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
