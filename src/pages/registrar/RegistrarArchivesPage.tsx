import { useQuery } from "@tanstack/react-query";
import { Archive } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function RegistrarArchivesPage() {
  const { data: records = [], isLoading } = useQuery({
    queryKey: ["registrar-archives"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("archive_records")
        .select("id, title, description, document_type, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const docTypes = new Set((records as any[]).map((r) => r.document_type)).size;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Archive className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Бойгонии электронӣ</h1>
          <p className="text-sm text-muted-foreground">Ҳамаи ҳуҷҷатҳои бойгонӣшуда</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-2xl font-bold">{isLoading ? "—" : records.length}</p>
          <p className="text-xs text-muted-foreground">Ҷамъи ҳуҷҷатҳо</p>
        </Card>
        <Card className="p-4">
          <p className="text-2xl font-bold">{isLoading ? "—" : docTypes}</p>
          <p className="text-xs text-muted-foreground">Навъҳои ҳуҷҷат</p>
        </Card>
      </div>

      <Card>
        <div className="p-4 border-b">
          <h2 className="font-semibold">Рӯйхати ҳуҷҷатҳо</h2>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Ҳуҷҷат нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Сарлавҳа</TableHead>
                <TableHead>Тавсиф</TableHead>
                <TableHead>Навъ</TableHead>
                <TableHead>Сана</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(records as any[]).map((rec) => (
                <TableRow key={rec.id}>
                  <TableCell className="font-medium">{rec.title ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground max-w-[200px] truncate">
                    {rec.description ?? "—"}
                  </TableCell>
                  <TableCell>
                    {rec.document_type ? (
                      <Badge variant="outline" className="text-xs">{rec.document_type}</Badge>
                    ) : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {rec.created_at ? format(new Date(rec.created_at), "dd.MM.yyyy") : "—"}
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
