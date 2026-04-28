import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { toast } from "sonner";
import { CheckCircle, XCircle, FileText, Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function ApprovalInboxPage() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const qc = useQueryClient();

  const deanRole = roles.find(r => ["dean", "vice_dean"].includes(r.role));

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["approval-inbox", deanRole?.faculty_id],
    queryFn: async () => {
      if (!deanRole?.faculty_id) return [];
      
      const { data, error } = await supabase
        .from("student_orders")
        .select(`
          *,
          student:students!inner(
            student_id_number,
            faculty_id,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .eq("status", "draft" as any)
        .eq("student.faculty_id", deanRole.faculty_id);

      if (error) throw error;
      return data || [];
    },
    enabled: !!deanRole?.faculty_id,
  });

  const processOrder = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("student_orders")
        .update({ status: status as any })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["approval-inbox"] });
      toast.success(t("common.success"));
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-6 max-w-7xl">
      <PageHeader 
        title={t("nav.approvalInbox") || "Approval Inbox"} 
        description={t("dean.approvalDescription") || "Review and approve student orders for your faculty."}
      />

      <Card>
        <CardContent className="pt-6">
          <div className="rounded-md border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.number")}</TableHead>
                  <TableHead>{t("common.student")}</TableHead>
                  <TableHead>{t("common.type")}</TableHead>
                  <TableHead>{t("common.date")}</TableHead>
                  <TableHead>{t("common.reason")}</TableHead>
                  <TableHead className="text-right">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-10 text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
                ) : orders.length === 0 ? (
                  <TableRow><TableCell colSpan={6}><EmptyState message={t("common.noPendingApprovals") || "No pending orders to approve."} /></TableCell></TableRow>
                ) : (
                  orders.map((o: any) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono text-xs">{o.order_number || "—"}</TableCell>
                      <TableCell>
                        <div className="font-medium text-sm">{o.student?.profile?.last_name} {o.student?.profile?.first_name}</div>
                        <div className="text-xs text-muted-foreground">{o.student?.student_id_number}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">{(o.order_type || o.type || "").replace('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {o.order_date ? new Date(o.order_date).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex items-center gap-1 cursor-help">
                                <span className="text-xs">{o.reason || "—"}</span>
                                {o.reason && <Info className="h-3 w-3 text-muted-foreground" />}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent><p className="max-w-xs">{o.reason}</p></TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => processOrder.mutate({ id: o.id, status: "archived" })}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            {t("common.reject")}
                          </Button>
                          <Button 
                            size="sm" 
                            className="bg-success hover:bg-success/90 text-success-foreground"
                            onClick={() => processOrder.mutate({ id: o.id, status: "approved" })}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            {t("common.approve")}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
