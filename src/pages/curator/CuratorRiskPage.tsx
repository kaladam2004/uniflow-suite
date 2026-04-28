import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TrendingUp } from "lucide-react";

type StudentBase = {
  id: string;
  profile: { first_name: string; last_name: string } | null;
};

type RiskAlert = {
  id: string;
  student_id: string;
  alert_type: string;
  severity: string;
  resolved: boolean;
  created_at: string;
};

type RiskRow = RiskAlert & {
  fullName: string;
};

export default function CuratorRiskPage() {
  const { user } = useAuth();

  const { data: curatorRole } = useQuery({
    queryKey: ["curator-role", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("group_id")
        .eq("user_id", user!.id)
        .eq("role", "curator")
        .is("revoked_at", null)
        .maybeSingle();
      return data;
    },
  });
  const groupId = curatorRole?.group_id;

  const { data: students = [] } = useQuery({
    queryKey: ["curator-students-base", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, profile:profiles(first_name, last_name)")
        .eq("group_id", groupId!);
      if (error) throw error;
      return (data ?? []) as StudentBase[];
    },
  });

  const studentIds = students.map((s) => s.id);

  const { data: riskRows = [], isLoading } = useQuery({
    queryKey: ["curator-risks", groupId, studentIds],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("risk_alerts")
        .select("id, student_id, risk_level, reason, is_resolved, created_at")
        .in("student_id", studentIds)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const raw = (data ?? []).map((r: any) => ({
        id: r.id,
        student_id: r.student_id,
        alert_type: r.reason ?? "general",
        severity: r.risk_level ?? "medium",
        resolved: r.is_resolved ?? false,
        created_at: r.created_at,
      })) as unknown as RiskAlert[];
      return raw.map((r): RiskRow => {
        const student = students.find((s) => s.id === r.student_id);
        return {
          ...r,
          fullName: student?.profile
            ? `${student.profile.last_name} ${student.profile.first_name}`
            : "—",
        };
      });
    },
  });

  const severityLabel = (s: string) => {
    if (s === "high") return "Баланд";
    if (s === "medium") return "Миёна";
    if (s === "low") return "Паст";
    return s;
  };

  const severityVariant = (
    s: string
  ): "default" | "secondary" | "destructive" | "outline" => {
    if (s === "high") return "destructive";
    if (s === "medium") return "secondary";
    if (s === "low") return "default";
    return "outline";
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("ru-RU");
  };

  const unresolvedCount = riskRows.filter((r) => !r.resolved).length;
  const highCount = riskRows.filter((r) => r.severity === "high" && !r.resolved).length;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <TrendingUp className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Аналитикаи хатарҳои гурӯҳ</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ҳамагӣ огоҳиҳо</span>
          <span className="text-3xl font-bold">{riskRows.length}</span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ҳалношуда</span>
          <span className="text-3xl font-bold text-orange-600">{unresolvedCount}</span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Хатари баланд</span>
          <span className="text-3xl font-bold text-red-600">{highCount}</span>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : riskRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Маълумот нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Насаб ва ном</TableHead>
                <TableHead>Намуди огоҳӣ</TableHead>
                <TableHead>Дараҷа</TableHead>
                <TableHead className="text-center">Ҳалшуда</TableHead>
                <TableHead>Сана</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {riskRows.map((row, idx) => (
                <TableRow key={row.id}>
                  <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell>{row.fullName}</TableCell>
                  <TableCell className="text-sm">{row.alert_type}</TableCell>
                  <TableCell>
                    <Badge variant={severityVariant(row.severity)}>
                      {severityLabel(row.severity)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={row.resolved ? "default" : "outline"}>
                      {row.resolved ? "Ҳа" : "Не"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(row.created_at)}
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
