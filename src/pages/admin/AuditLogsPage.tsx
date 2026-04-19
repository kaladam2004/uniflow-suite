import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface AuditLog {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

export default function AuditLogsPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from("audit_logs")
        .select("id, actor_email, action, entity_type, entity_id, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      setItems((data ?? []) as AuditLog[]);
      setLoading(false);
    })();
  }, []);

  const filtered = items.filter((x) =>
    [x.action, x.entity_type, x.actor_email ?? ""].some((s) =>
      s.toLowerCase().includes(search.toLowerCase()),
    ),
  );

  return (
    <div className="space-y-4 max-w-7xl">
      <Card>
        <CardHeader>
          <CardTitle>{t("nav.auditLogs")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative mb-4 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("common.search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Сана / Дата</TableHead>
                  <TableHead>Корбар / Пользователь</TableHead>
                  <TableHead>Амал / Действие</TableHead>
                  <TableHead>Сущность</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-sm py-8 text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center text-sm py-8 text-muted-foreground">—</TableCell></TableRow>
                ) : filtered.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-sm">{log.actor_email ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-mono text-[10px]">{log.action}</Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">{log.entity_type}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
