import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileCheck, CheckCircle, XCircle, Clock, AlertTriangle, Search, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { PaymentDialog } from "@/components/finance/PaymentDialog";

const CONTRACT_STATUS_META: Record<string, { variant: "default"|"secondary"|"destructive"|"outline"; icon: React.ElementType }> = {
  not_submitted: { variant: "secondary",    icon: Clock },
  submitted:     { variant: "outline",      icon: Clock },
  verified:      { variant: "default",      icon: CheckCircle },
  rejected:      { variant: "destructive",  icon: XCircle },
};

export default function ContractsPage() {
  const { t } = useTranslation();
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();

  const statusLabel = (status: string) => t(`contractStatus.${status}`, status);
  const statusMeta = (status: string) => CONTRACT_STATUS_META[status] ?? { variant: "secondary" as const, icon: Clock };

  const canManage = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "registrar"]);
  const isStudent = hasAnyRole(["student"]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reviewDialog, setReviewDialog] = useState<any>(null);
  const [paymentDialogContract, setPaymentDialogContract] = useState<any>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [newStatus, setNewStatus] = useState("verified");

  // ── current academic year ──────────────────────────────────
  const { data: currentYear } = useQuery({
    queryKey: ["current-year"],
    queryFn: async () => {
      const { data } = await supabase.from("academic_years").select("*").eq("is_current", true).maybeSingle();
      return data;
    },
  });

  // ── contracts list (manager view) ─────────────────────────
  const { data: contracts = [], isLoading } = useQuery({
    queryKey: ["contracts", statusFilter, currentYear?.id],
    queryFn: async () => {
      let q = supabase
        .from("student_contracts")
        .select(`
          *,
          student:students(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name),
            group:groups(name),
            faculty:faculties(name_tg)
          )
        `)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false });

      if (statusFilter !== "all") q = q.eq("status", statusFilter as any);
      if (currentYear?.id) q = q.eq("academic_year_id", currentYear.id);

      const { data } = await q;
      return data ?? [];
    },
    enabled: canManage && !!currentYear,
  });

  // ── student own contract ───────────────────────────────────
  const { data: myStudent } = useQuery({
    queryKey: ["my-student", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      return data;
    },
    enabled: isStudent && !!user,
  });

  const { data: myContract } = useQuery({
    queryKey: ["my-contract", myStudent?.id, currentYear?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("student_contracts")
        .select("*, history:contract_status_history(*, changer:profiles!contract_status_history_changed_by_fkey(first_name,last_name))")
        .eq("student_id", myStudent!.id)
        .eq("academic_year_id", currentYear!.id)
        .maybeSingle();
      return data;
    },
    enabled: isStudent && !!myStudent && !!currentYear,
  });

  // ── stats ──────────────────────────────────────────────────
  const stats = {
    total:        contracts.length,
    verified:     contracts.filter(c => c.status === "verified").length,
    submitted:    contracts.filter(c => c.status === "submitted").length,
    not_submitted:contracts.filter(c => c.status === "not_submitted").length,
    rejected:     contracts.filter(c => c.status === "rejected").length,
  };

  // ── update contract status ─────────────────────────────────
  const updateStatus = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes: string }) => {
      const { error } = await supabase
        .from("student_contracts")
        .update({ status: status as any, notes: notes || null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contracts"] });
      toast.success(t("common.success"));
      setReviewDialog(null);
      setReviewNote("");
    },
    onError: () => toast.error(t("common.error")),
  });

  const filtered = contracts.filter(c => {
    const p = (c.student as any)?.profile;
    const name = `${p?.last_name ?? ""} ${p?.first_name ?? ""} ${(c.student as any)?.student_id_number ?? ""}`.toLowerCase();
    return name.includes(search.toLowerCase());
  });

  // ─────────────────────────────────────────────────────────
  // STUDENT VIEW (Truncated for brevity, normally goes here)
  if (isStudent) {
    const s = statusMeta(myContract?.status ?? "not_submitted");
    const Icon = s?.icon ?? Clock;
    return (
      <div className="max-w-2xl mx-auto p-6 space-y-6">
        <div className="flex items-center gap-3">
          <FileCheck className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Шартномаи таҳсил</h1>
        </div>
        <Card>
          <CardContent className="pt-6 space-y-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ҳолат</span>
              <Badge variant={s?.variant}>{statusLabel(myContract?.status ?? "not_submitted")}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Маблағи умумӣ</span>
              <span className="font-semibold">{myContract?.amount} {myContract?.currency}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Пардохт шудааст</span>
              <span className="font-semibold text-success">{myContract?.paid_amount} {myContract?.currency}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Қарзи боқимонда</span>
              <span className="font-semibold text-destructive">{myContract?.balance_amount} {myContract?.currency}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────
  // MANAGER VIEW
  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div className="flex items-center gap-3">
        <FileCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Шартномаҳои таҳсил</h1>
        <Badge variant="outline">{currentYear?.name}</Badge>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t("common.all"),                          value: stats.total,         color: "bg-muted/40" },
          { label: t("contractStatus.verified"),             value: stats.verified,      color: "bg-green-50 dark:bg-green-950" },
          { label: t("contractStatus.submitted"),            value: stats.submitted,     color: "bg-blue-50 dark:bg-blue-950" },
          { label: t("contractStatus.not_submitted"),        value: stats.not_submitted, color: "bg-yellow-50 dark:bg-yellow-950" },
        ].map(s => (
          <div key={s.label} className={`rounded-lg p-4 ${s.color}`}>
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="text-2xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Ҷустуҷӯи донишҷӯ…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48"><SelectValue placeholder={t("common.status")} /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.all")}</SelectItem>
            {Object.keys(CONTRACT_STATUS_META).map((k) => (
              <SelectItem key={k} value={k}>{statusLabel(k)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("students.fullName")}</TableHead>
              <TableHead>{t("students.group")}</TableHead>
              <TableHead>Шартнома</TableHead>
              <TableHead>Пардохт/Қарз</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              <TableHead>{t("common.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">{t("common.noData")}</TableCell></TableRow>
            ) : filtered.map(c => {
              const s = statusMeta(c.status);
              const Icon = s?.icon ?? Clock;
              return (
                <TableRow key={c.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{(c.student as any)?.profile?.last_name} {(c.student as any)?.profile?.first_name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{(c.student as any)?.student_id_number}</p>
                    </div>
                  </TableCell>
                  <TableCell>{c.student?.group?.name ?? "—"}</TableCell>
                  <TableCell>
                    <p className="text-xs font-mono">{c.contract_number ?? "—"}</p>
                    <p className="text-[10px] text-muted-foreground">{c.amount} {c.currency}</p>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px]">
                        <span>Пардохт:</span>
                        <span className="font-medium text-success">{c.paid_amount} {c.currency}</span>
                      </div>
                      <div className="flex justify-between text-[10px]">
                        <span>Қарз:</span>
                        <span className="font-medium text-destructive">{c.balance_amount} {c.currency}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={s?.variant ?? "secondary"} className="text-xs">
                      <Icon className="h-3 w-3 mr-1" />
                      {statusLabel(c.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => { setReviewDialog(c); setNewStatus(c.status === "submitted" ? "verified" : c.status); }}>
                        {t("common.edit")}
                      </Button>
                      {canManage && (
                        <Button size="sm" className="bg-primary/10 text-primary hover:bg-primary/20 border-0" onClick={() => setPaymentDialogContract(c)}>
                          <CreditCard className="h-3.5 w-3.5 mr-1" />
                          Пардохт
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={!!reviewDialog} onOpenChange={() => setReviewDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Баррасии шартнома</DialogTitle></DialogHeader>
          {reviewDialog && (
            <div className="space-y-4">
              <div className="p-3 rounded-md bg-muted/40 text-sm">
                <p className="font-medium">{reviewDialog.student?.profile?.last_name} {reviewDialog.student?.profile?.first_name}</p>
              </div>
              <div>
                <Label>{t("common.status")}</Label>
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="verified">{t("contractStatus.verified")}</SelectItem>
                    <SelectItem value="rejected">{t("contractStatus.rejected")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialog(null)}>{t("common.cancel")}</Button>
            <Button onClick={() => updateStatus.mutate({ id: reviewDialog.id, status: newStatus, notes: reviewNote })}>{t("common.confirm")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PaymentDialog 
        contract={paymentDialogContract} 
        open={!!paymentDialogContract} 
        onOpenChange={(open) => !open && setPaymentDialogContract(null)} 
      />
    </div>
  );
}
