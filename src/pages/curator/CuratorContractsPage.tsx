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
import { FileCheck } from "lucide-react";

type StudentBase = {
  id: string;
  profile: { first_name: string; last_name: string } | null;
};

type ContractRecord = {
  id: string;
  student_id: string;
  contract_number: string | null;
  status: string;
  amount: number | null;
  paid_amount: number | null;
  balance_amount: number | null;
  currency: string | null;
};

type ContractRow = ContractRecord & {
  fullName: string;
};

export default function CuratorContractsPage() {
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

  const { data: contracts = [], isLoading } = useQuery({
    queryKey: ["curator-contracts", groupId, studentIds],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select("id, student_id, contract_number, status, amount, paid_amount, balance_amount, currency")
        .in("student_id", studentIds)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const raw = (data ?? []) as ContractRecord[];
      return raw.map((c): ContractRow => {
        const student = students.find((s) => s.id === c.student_id);
        return {
          ...c,
          fullName: student?.profile
            ? `${student.profile.last_name} ${student.profile.first_name}`
            : "—",
        };
      });
    },
  });

  const statusLabel = (s: string) => {
    if (s === "active") return "Фаъол";
    if (s === "overdue") return "Мӯҳлат гузашт";
    if (s === "signed") return "Имзошуда";
    if (s === "pending") return "Интизорӣ";
    if (s === "inactive") return "Ғайрифаъол";
    return s;
  };

  const statusVariant = (
    s: string
  ): "default" | "secondary" | "destructive" | "outline" => {
    if (s === "active") return "default";
    if (s === "overdue") return "destructive";
    if (s === "signed") return "secondary";
    return "outline";
  };

  const formatAmount = (amount: number | null, currency: string | null) => {
    if (amount === null) return "—";
    return `${amount.toLocaleString()} ${currency ?? ""}`.trim();
  };

  const totalDebt = contracts.reduce(
    (sum, c) => sum + (c.balance_amount ?? 0),
    0
  );
  const overdueCount = contracts.filter((c) => c.status === "overdue").length;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <FileCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Шартномаҳои донишҷӯён</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ҳамагӣ шартномаҳо</span>
          <span className="text-3xl font-bold">{contracts.length}</span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Мӯҳлат гузашт</span>
          <span className="text-3xl font-bold text-red-600">{overdueCount}</span>
        </Card>
        <Card className="p-4 flex flex-col gap-1">
          <span className="text-sm text-muted-foreground">Ҳамагӣ қарз</span>
          <span className="text-3xl font-bold text-orange-600">
            {totalDebt.toLocaleString()}
          </span>
        </Card>
      </div>

      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : contracts.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Маълумот нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Насаб ва ном</TableHead>
                <TableHead>Рақами шартнома</TableHead>
                <TableHead className="text-right">Маблағ</TableHead>
                <TableHead className="text-right">Пардохт</TableHead>
                <TableHead className="text-right">Боқимонда</TableHead>
                <TableHead>Ҳолат</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contracts.map((c, idx) => (
                <TableRow key={c.id}>
                  <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell>{c.fullName}</TableCell>
                  <TableCell className="font-mono text-sm">
                    {c.contract_number ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatAmount(c.amount, c.currency)}
                  </TableCell>
                  <TableCell className="text-right text-green-600">
                    {formatAmount(c.paid_amount, c.currency)}
                  </TableCell>
                  <TableCell className="text-right text-red-600 font-medium">
                    {formatAmount(c.balance_amount, c.currency)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(c.status)}>
                      {statusLabel(c.status)}
                    </Badge>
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
