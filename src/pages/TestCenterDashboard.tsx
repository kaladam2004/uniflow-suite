import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Microscope, Play, Square, FileSpreadsheet, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

export default function TestCenterDashboard() {
  const { t } = useTranslation();

  const { data: tests = [], refetch } = useQuery({
    queryKey: ["test-center-active-tests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tests")
        .select(`
          *,
          subject:subjects(name_tg),
          group:groups(name)
        `)
        .neq("status", "draft")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  const handleStatusChange = async (testId: string, newStatus: string) => {
    const { error } = await supabase
      .from("tests")
      .update({ status: newStatus as any })
      .eq("id", testId);

    if (error) {
      toast.error(t("common.error"));
    } else {
      toast.success(t("common.success"));
      refetch();
    }
  };

  const activeTests = tests.filter((tt: any) => tt.status === "active");
  const pendingTests = tests.filter((tt: any) => tt.status === "scheduled");

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Microscope className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t("nav.testCenter")}</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground uppercase">{t("testCenter.activeTests")}</p>
            <p className="text-3xl font-bold text-primary">{activeTests.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-900/50">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground uppercase">{t("testCenter.pendingApproval")}</p>
            <p className="text-3xl font-bold text-yellow-600">{pendingTests.length}</p>
          </CardContent>
        </Card>
        <Card className="bg-muted/40">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground uppercase">{t("testCenter.totalTests")}</p>
            <p className="text-3xl font-bold">{tests.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Play className="h-4 w-4" />
            {t("testCenter.testManagement")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.subject")}</TableHead>
                <TableHead>{t("nav.groups")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead>{t("testCenter.duration")}</TableHead>
                <TableHead>{t("common.date")}</TableHead>
                <TableHead className="text-right">{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-20" />
                    {t("common.noData")}
                  </TableCell>
                </TableRow>
              ) : (
                tests.map((test: any) => (
                  <TableRow key={test.id}>
                    <TableCell className="font-medium">{test.subject?.name_tg}</TableCell>
                    <TableCell>{test.group?.name}</TableCell>
                    <TableCell>
                      <Badge 
                        variant={test.status === "active" ? "default" : test.status === "completed" ? "secondary" : "outline"}
                        className={test.status === "scheduled" ? "bg-yellow-100 text-yellow-800 border-yellow-200" : ""}
                      >
                        {test.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{test.time_limit_min ?? "—"} мин</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {test.starts_at ? format(new Date(test.starts_at), "dd.MM.yyyy HH:mm") : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {test.status === "scheduled" && (
                          <Button size="sm" onClick={() => handleStatusChange(test.id, "active")}>
                            {t("testCenter.activate")}
                          </Button>
                        )}
                        {test.status === "active" && (
                          <Button size="sm" variant="destructive" onClick={() => handleStatusChange(test.id, "completed")}>
                            <Square className="h-3.5 w-3.5 mr-1" />
                            {t("testCenter.stop")}
                          </Button>
                        )}
                        <Button size="sm" variant="outline">
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
