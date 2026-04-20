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
import { FileCheck, CheckCircle, XCircle, Clock, AlertTriangle, Search } from "lucide-react";
import { toast } from "sonner";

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
  // STUDENT VIEW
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
          <CardContent className="pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Соли таҳсил</span>
              <span className="font-medium">{currentYear?.name ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Ҳолат</span>
              <Badge variant={s?.variant ?? "secondary"}>
                <Icon className="h-3 w-3 mr-1" />
                {statusLabel(myContract?.status ?? "not_submitted")}
              </Badge>
            </div>
            {myContract?.contract_number && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Рақами шартнома</span>
                <span className="font-mono font-medium">{myContract.contract_number}</span>
              </div>
            )}
            {myContract?.amount && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Маблағ</span>
                <span className="font-medium">{myContract.amount} {myContract.currency}</span>
              </div>
            )}
            {myContract?.notes && (
              <div className="p-3 rounded-md bg-muted/40 text-sm">
                <p className="text-muted-foreground text-xs mb-1">Тавсиф</p>
                {myContract.notes}
              </div>
            )}
          </CardContent>
        </Card>

        {myContract?.status === "not_submitted" || !myContract ? (
          <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950 dark:border-yellow-800">
            <CardContent className="pt-6 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-yellow-800 dark:text-yellow-200">Шартнома ирсол нашудааст</p>
                <p className="text-yellow-700 dark:text-yellow-300 mt-1">
                  Барои иштирок дар имтиҳон шартномаи таҳсилро ба деканат ирсол кунед.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* History */}
        {myContract?.history && myContract.history.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-sm">Таърихи тағйирот</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {myContract.history.map((h: any) => (
                <div key={h.id} className="flex items-center gap-2 text-sm">
                  <Badge variant="outline" className="text-xs">{h.from_status ? statusLabel(h.from_status) : "—"}</Badge>
                  <span className="text-muted-foreground">→</span>
                  <Badge className="text-xs">{statusLabel(h.to_status)}</Badge>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {new Date(h.created_at).toLocaleDateString("tg-TJ")}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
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

      {/* Stats */}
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

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Ҷустуҷӯи донишҷӯ…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder={t("common.status")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.all")}</SelectItem>
            {Object.keys(CONTRACT_STATUS_META).map((k) => (
              <SelectItem key={k} value={k}>{statusLabel(k)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("students.fullName")}</TableHead>
              <TableHead>{t("students.group")}</TableHead>
              <TableHead>{t("students.faculty")}</TableHead>
              <TableHead>{t("nav.contracts")} №</TableHead>
              <TableHead>{t("common.total")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              <TableHead>{t("common.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{t("common.loading")}</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{t("common.noData")}</TableCell></TableRow>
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
                  <TableCell className="text-sm">{c.student?.faculty?.name_tg ?? "—"}</TableCell>
                  <TableCell className="font-mono text-sm">{c.contract_number ?? "—"}</TableCell>
                  <TableCell className="text-sm">{c.amount ? `${c.amount} ${c.currency}` : "—"}</TableCell>
                  <TableCell>
                    <Badge variant={s?.variant ?? "secondary"} className="text-xs">
                      <Icon className="h-3 w-3 mr-1" />
                      {statusLabel(c.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {canManage && c.status === "submitted" && (
                      <Button size="sm" variant="outline" onClick={() => { setReviewDialog(c); setNewStatus("verified"); }}>
                        {t("common.view")}
                      </Button>
                    )}
                    {canManage && c.status !== "submitted" && c.status !== "not_submitted" && (
                      <Button size="sm" variant="ghost" onClick={() => { setReviewDialog(c); setNewStatus(c.status); }}>
                        {t("common.edit")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {/* Review Dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={() => setReviewDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("nav.contracts")} — {t("common.view")}</DialogTitle>
          </DialogHeader>
          {reviewDialog && (
            <div className="space-y-4">
              <div className="p-3 rounded-md bg-muted/40 text-sm">
                <p className="font-medium">{reviewDialog.student?.profile?.last_name} {reviewDialog.student?.profile?.first_name}</p>
                <p className="text-muted-foreground">{reviewDialog.student?.student_id_number} • {reviewDialog.student?.group?.name}</p>
              </div>
              <div>
                <Label>{t("common.status")}</Label>
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="verified">{t("contractStatus.verified")}</SelectItem>
                    <SelectItem value="rejected">{t("contractStatus.rejected")}</SelectItem>
                    <SelectItem value="submitted">{t("contractStatus.submitted")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("common.description")}</Label>
                <Textarea value={reviewNote} onChange={e => setReviewNote(e.target.value)} placeholder="…" rows={3} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialog(null)}>{t("common.cancel")}</Button>
            <Button onClick={() => updateStatus.mutate({ id: reviewDialog.id, status: newStatus, notes: reviewNote })}
              className={newStatus === "verified" ? "bg-green-600 hover:bg-green-700" : newStatus === "rejected" ? "bg-destructive hover:bg-destructive/90" : ""}>
              {t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
