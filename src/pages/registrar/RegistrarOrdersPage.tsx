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
import { format } from "date-fns";

export default function RegistrarOrdersPage() {
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["registrar-orders"],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_orders")
        .select("id, title, body, category, status, created_at, student_id")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const statusLabel = (s: string) => {
    if (s === "active" || s === "approved") return "Тасдиқшуда";
    if (s === "pending") return "Дар коркард";
    if (s === "rejected") return "Рад шуда";
    if (s === "draft") return "Лоиҳа";
    return s;
  };

  const statusVariant = (s: string): "default" | "secondary" | "destructive" | "outline" => {
    if (s === "active" || s === "approved") return "default";
    if (s === "pending") return "secondary";
    if (s === "rejected") return "destructive";
    return "outline";
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">Дафтари сабт · Фармонҳо</p>
        <h1 className="text-2xl font-bold">Идораи фармонҳо</h1>
        <p className="text-muted-foreground">Ҳамаи фармонҳои таълимии донишҷӯён</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Фармонҳо ({(orders as any[]).length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Боргузорӣ...</p>
          ) : (orders as any[]).length === 0 ? (
            <p className="text-muted-foreground">Фармон мавҷуд нест.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Сарлавҳа</TableHead>
                  <TableHead>Навъ</TableHead>
                  <TableHead>ID-и донишҷӯ</TableHead>
                  <TableHead>Ҳолат</TableHead>
                  <TableHead>Сана</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(orders as any[]).map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.title ?? "—"}</TableCell>
                    <TableCell>{o.category ?? "—"}</TableCell>
                    <TableCell className="font-mono text-sm">{o.student_id ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(o.status)}>{statusLabel(o.status)}</Badge>
                    </TableCell>
                    <TableCell>{o.created_at ? format(new Date(o.created_at), "dd.MM.yyyy") : "—"}</TableCell>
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
