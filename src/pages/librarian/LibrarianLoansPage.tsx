import { useQuery } from "@tanstack/react-query";
import { BookOpen, Users } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function LibrarianLoansPage() {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["librarian-loans"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("book_download_logs")
        .select("id, downloaded_at, book:books(title, author), profile:profiles(first_name, last_name)")
        .order("downloaded_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  const uniqueBooks = new Set((logs as any[]).map((l) => (l.book as any)?.title)).size;
  const uniqueReaders = new Set((logs as any[]).map((l) => (l.profile as any)?.first_name + " " + (l.profile as any)?.last_name)).size;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <BookOpen className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Қарзҳои китобхона</h1>
          <p className="text-sm text-muted-foreground">Таърихи боргирии PDF-китобҳо</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {[
          { icon: BookOpen, label: "Ҷамъи боргириҳо", value: logs.length },
          { icon: BookOpen, label: "Китобҳои беназир", value: uniqueBooks },
          { icon: Users, label: "Хонандагони беназир", value: uniqueReaders },
        ].map((s) => (
          <Card key={s.label} className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <s.icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{isLoading ? "—" : s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <div className="p-4 border-b">
          <h2 className="font-semibold">Рӯйхати боргириҳо</h2>
        </div>
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргузорӣ...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Боргирӣ нест</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Китоб</TableHead>
                <TableHead>Муаллиф</TableHead>
                <TableHead>Хонанда</TableHead>
                <TableHead>Сана</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(logs as any[]).map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="font-medium">{(log.book as any)?.title ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{(log.book as any)?.author ?? "—"}</TableCell>
                  <TableCell>
                    {(log.profile as any)
                      ? `${(log.profile as any).first_name ?? ""} ${(log.profile as any).last_name ?? ""}`.trim()
                      : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {log.downloaded_at ? format(new Date(log.downloaded_at), "dd.MM.yyyy HH:mm") : "—"}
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
