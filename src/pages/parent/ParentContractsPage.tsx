import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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
import { format } from "date-fns";

export default function ParentContractsPage() {
  const { user } = useAuth();

  const { data: links = [] } = useQuery({
    queryKey: ["parent-students", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("parent_students")
        .select("student_id")
        .eq("parent_id", user!.id);
      return data ?? [];
    },
  });

  const studentIds = (links as any[]).map((l) => l.student_id);

  const { data: students = [] } = useQuery({
    queryKey: ["parent-children-profiles", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, profile:profiles(first_name, last_name)")
        .in("id", studentIds);
      return data ?? [];
    },
  });

  const { data: contracts = [], isLoading } = useQuery({
    queryKey: ["parent-contracts", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("student_contracts")
        .select("id, student_id, status, amount, paid_amount, balance_amount, currency, contract_number, created_at")
        .in("student_id", studentIds)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const studentName = (sid: string) => {
    const s = (students as any[]).find((st) => st.id === sid);
    if (!s) return "—";
    return `${s.profile?.first_name ?? ""} ${s.profile?.last_name ?? ""}`.trim() || "—";
  };

  const statusLabel = (s: string) => {
    if (s === "active") return "Фаъол";
    if (s === "inactive") return "Ғайрифаъол";
    if (s === "paid") return "Пардохтшуда";
    if (s === "overdue") return "Мӯҳлат гузашта";
    return s;
  };

  const statusVariant = (s: string): "default" | "secondary" | "destructive" | "outline" => {
    if (s === "active" || s === "paid") return "default";
    if (s === "overdue") return "destructive";
    return "outline";
  };

  const totalAmount = (contracts as any[]).reduce((acc, c) => acc + (c.amount ?? 0), 0);
  const totalPaid = (contracts as any[]).reduce((acc, c) => acc + (c.paid_amount ?? 0), 0);

  return (
    <div className="p-6 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Волидайн · Шартнома</p>
        <h1 className="text-2xl font-bold">Шартномаи таълимии фарзанд</h1>
        <p className="text-muted-foreground">Ҳолати пардохт ва шартномаи таҳсил</p>
      </div>

      {(contracts as any[]).length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Маблағи умумӣ</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{totalAmount.toLocaleString()}</p>
              <p className="text-sm text-muted-foreground">сомонӣ</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Пардохтшуда</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-green-600">{totalPaid.toLocaleString()}</p>
              <p className="text-sm text-muted-foreground">сомонӣ</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Шартномаҳо</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Боргузорӣ...</p>
          ) : (contracts as any[]).length === 0 ? (
            <p className="text-muted-foreground">Шартнома мавҷуд нест.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ному насаб</TableHead>
                  <TableHead>Рақами шартнома</TableHead>
                  <TableHead className="text-right">Маблағ</TableHead>
                  <TableHead className="text-right">Пардохтшуда</TableHead>
                  <TableHead className="text-right">Боқимонда</TableHead>
                  <TableHead>Асъор</TableHead>
                  <TableHead>Ҳолат</TableHead>
                  <TableHead>Сана</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(contracts as any[]).map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{studentName(c.student_id)}</TableCell>
                    <TableCell className="font-mono">{c.contract_number ?? "—"}</TableCell>
                    <TableCell className="text-right">{(c.amount ?? 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right text-green-600">{(c.paid_amount ?? 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right text-red-600">{(c.balance_amount ?? 0).toLocaleString()}</TableCell>
                    <TableCell>{c.currency ?? "TJS"}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(c.status)}>{statusLabel(c.status)}</Badge>
                    </TableCell>
                    <TableCell>{c.created_at ? format(new Date(c.created_at), "dd.MM.yyyy") : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
