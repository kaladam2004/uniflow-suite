import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function ExamEligibilityPage() {
  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ["exam-eligibility-students"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, student_id_number, course, profile:profiles(first_name, last_name), group:groups(name)")
        .is("deleted_at", null)
        .order("student_id_number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: contracts = [], isLoading: contractsLoading } = useQuery({
    queryKey: ["exam-eligibility-contracts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select("student_id, status, balance_amount");
      if (error) throw error;
      return data ?? [];
    },
  });

  const isLoading = studentsLoading || contractsLoading;

  const rows = useMemo(() => {
    const contractMap = new Map<string, any>();
    for (const c of contracts as any[]) {
      if (!contractMap.has(c.student_id)) contractMap.set(c.student_id, c);
    }
    return (students as any[]).map((s) => {
      const contract = contractMap.get(s.id);
      const eligible =
        contract &&
        contract.status === "active" &&
        (contract.balance_amount ?? 0) <= 0;
      return { ...s, contract, eligible: eligible ?? false };
    });
  }, [students, contracts]);

  const eligibleCount = rows.filter((r) => r.eligible).length;
  const notEligibleCount = rows.length - eligibleCount;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <ClipboardCheck className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Санҷиши иҷозати имтиҳон</h1>
          <p className="text-sm text-muted-foreground">Донишҷӯёне, ки ба имтиҳон роҳ дода мешаванд</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-2xl font-bold text-green-600">{isLoading ? "—" : eligibleCount}</p>
          <p className="text-xs text-muted-foreground">Иҷозатдор</p>
        </Card>
        <Card className="p-4">
          <p className="text-2xl font-bold text-red-600">{isLoading ? "—" : notEligibleCount}</p>
          <p className="text-xs text-muted-foreground">Манъшуда</p>
        </Card>
      </div>

      <Card>
        <div className="p-4 border-b">
          <h2 className="font-semibold">Рӯйхати донишҷӯён</h2>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Донишҷӯ нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Ном</TableHead>
                <TableHead>Гурӯҳ</TableHead>
                <TableHead>Шартнома</TableHead>
                <TableHead>Иҷозат</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.student_id_number}</TableCell>
                  <TableCell className="font-medium">
                    {(row.profile as any)
                      ? `${(row.profile as any).first_name ?? ""} ${(row.profile as any).last_name ?? ""}`.trim()
                      : "—"}
                  </TableCell>
                  <TableCell>{(row.group as any)?.name ?? "—"}</TableCell>
                  <TableCell>
                    {row.contract ? (
                      <Badge variant={row.contract.status === "active" ? "default" : "destructive"}>
                        {row.contract.status === "active" ? "Фаъол" : "Манъ"}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Нест</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.eligible ? "default" : "destructive"}>
                      {row.eligible ? "✓ Иҷозат" : "✗ Манъ"}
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
