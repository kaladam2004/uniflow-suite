import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { FileCheck, Clock, CheckCircle, X } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

type AppStatus = "submitted" | "under_review" | "approved" | "rejected" | "waitlisted" | "allocated";

const statusLabel: Record<AppStatus, string> = {
  submitted: "Юборишуда", under_review: "Баррасӣ", approved: "Тасдиқ",
  rejected: "Рад", waitlisted: "Навбат", allocated: "Тақсим",
};

function statusVariant(s: AppStatus): "secondary" | "default" | "destructive" | "outline" {
  if (s === "approved" || s === "allocated") return "default";
  if (s === "rejected") return "destructive";
  if (s === "waitlisted") return "outline";
  return "secondary";
}

export default function DormitoryApplicationsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>("all");

  const { data: applications = [], isLoading } = useQuery({
    queryKey: ["dorm-applications", filter],
    queryFn: async () => {
      let q = supabase
        .from("dorm_applications")
        .select("id, reason, status, created_at, students(student_id_number, user_id)")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (filter !== "all") q = q.eq("status", filter as any);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const userIds: string[] = applications.map((a: any) => a.students?.user_id).filter(Boolean);

  const { data: profiles = [] } = useQuery({
    queryKey: ["dorm-apps-profiles", userIds.join(",")],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, first_name, last_name").in("id", userIds);
      return (data ?? []) as any[];
    },
  });

  const profileMap = Object.fromEntries(profiles.map((p: any) => [p.id, p]));

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AppStatus }) => {
      const { error } = await supabase.from("dorm_applications").update({ status } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["dorm-applications"] }); toast.success("Ҳолат навсозӣ шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const pending = applications.filter((a: any) => ["submitted", "under_review"].includes(a.status)).length;
  const approved = applications.filter((a: any) => ["approved", "allocated"].includes(a.status)).length;
  const rejected = applications.filter((a: any) => a.status === "rejected").length;

  const FILTERS = [
    { value: "all", label: "Ҳама" }, { value: "submitted", label: "Интизорӣ" },
    { value: "approved", label: "Тасдиқ" }, { value: "rejected", label: "Рад" },
    { value: "waitlisted", label: "Навбат" }, { value: "allocated", label: "Тақсим" },
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <FileCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Дархостҳои иқомат</h1>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { icon: Clock, label: "Интизорӣ", value: pending, cls: "text-yellow-500" },
          { icon: CheckCircle, label: "Тасдиқшуда", value: approved, cls: "text-green-500" },
          { icon: X, label: "Радшуда", value: rejected, cls: "text-red-500" },
        ].map((s) => (
          <Card key={s.label} className="p-4 flex items-center gap-3">
            <s.icon className={`h-5 w-5 ${s.cls}`} />
            <div>
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex gap-2 flex-wrap">
        {FILTERS.map((f) => (
          <button key={f.value} onClick={() => setFilter(f.value)}
            className={`px-3 py-1 rounded-full text-sm border transition-colors ${filter === f.value ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}>
            {f.label}
          </button>
        ))}
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : applications.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Дархост нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ном ва насаб</TableHead>
                <TableHead>Шумораи донишҷӯ</TableHead>
                <TableHead>Сабаб</TableHead>
                <TableHead className="text-center">Ҳолат</TableHead>
                <TableHead>Сана</TableHead>
                <TableHead>Амал</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.map((a: any) => {
                const userId = a.students?.user_id;
                const profile = userId ? profileMap[userId] : null;
                const fullName = profile ? `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim() : "—";
                const status = a.status as AppStatus;
                const isPending = ["submitted", "under_review"].includes(status);
                const isWaiting = status === "waitlisted";
                return (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{fullName}</TableCell>
                    <TableCell className="text-muted-foreground">{a.students?.student_id_number ?? "—"}</TableCell>
                    <TableCell className="max-w-[160px] truncate text-sm text-muted-foreground">{a.reason ?? "—"}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={statusVariant(status)}>{statusLabel[status] ?? status}</Badge>
                    </TableCell>
                    <TableCell>{a.created_at ? format(new Date(a.created_at), "dd.MM.yyyy") : "—"}</TableCell>
                    <TableCell>
                      {(isPending || isWaiting) && (
                        <div className="flex gap-1">
                          <Button size="sm" variant="default" className="h-7 text-xs"
                            disabled={updateStatus.isPending}
                            onClick={() => updateStatus.mutate({ id: a.id, status: "approved" })}>
                            Тасдиқ
                          </Button>
                          {isPending && (
                            <Button size="sm" variant="outline" className="h-7 text-xs"
                              disabled={updateStatus.isPending}
                              onClick={() => updateStatus.mutate({ id: a.id, status: "waitlisted" })}>
                              Навбат
                            </Button>
                          )}
                          <Button size="sm" variant="destructive" className="h-7 text-xs"
                            disabled={updateStatus.isPending}
                            onClick={() => updateStatus.mutate({ id: a.id, status: "rejected" })}>
                            Рад
                          </Button>
                        </div>
                      )}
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
