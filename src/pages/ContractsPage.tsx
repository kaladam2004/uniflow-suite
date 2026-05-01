import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileCheck, CheckCircle, XCircle, Clock, AlertTriangle, Search, CreditCard, History, Printer, Upload, Eye } from "lucide-react";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import { PaymentDialog } from "@/components/finance/PaymentDialog";
import { CheckUploadDialog } from "@/components/finance/CheckUploadDialog";
import { CheckApprovalDialog } from "@/components/finance/CheckApprovalDialog";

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
  const db = supabase as any;

  const statusLabel = (status: string) => t(`contractStatus.${status}`, status);
  const statusMeta = (status: string) => CONTRACT_STATUS_META[status] ?? { variant: "secondary" as const, icon: Clock };

  const canManage = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "registrar"]);
  const isStudent = hasAnyRole(["student"]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reviewDialog, setReviewDialog] = useState<any>(null);
  const [paymentDialogContract, setPaymentDialogContract] = useState<any>(null);
  const [checkUploadDialogContract, setCheckUploadDialogContract] = useState<any>(null);
  const [checkApprovalDialog, setCheckApprovalDialog] = useState<any>(null);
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

  // ── check submissions for vice deans ──────────────────────
  const { data: checkSubmissions = [] } = useQuery({
    queryKey: ["check-submissions"],
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("faculty_id").eq("user_id", user!.id).eq("role", "vice_dean").is("revoked_at", null);
      if (!roles?.length) return [];

      const facultyIds = roles.map(r => r.faculty_id).filter(Boolean);

      const { data } = await db
        .from("check_submissions")
        .select(`
          *,
          student:students(
            id, student_id_number,
            profile:profiles!students_profile_fkey(first_name, last_name),
            faculty:faculties(name_tg)
          ),
          contract:student_contracts(id, contract_number)
        `)
        .in("status", ["submitted", "under_review"])
        .in("student.faculty_id", facultyIds)
        .order("created_at", { ascending: false });

      return data ?? [];
    },
    enabled: hasAnyRole(["vice_dean"]) && !!user,
  });

  // ── student's own check submissions ───────────────────────
  const { data: myCheckSubmissions = [] } = useQuery({
    queryKey: ["my-check-submissions", myStudent?.id],
    queryFn: async () => {
      const { data } = await db
        .from("check_submissions")
        .select(`
          *,
          contract:student_contracts(id, contract_number)
        `)
        .eq("student_id", myStudent!.id)
        .order("created_at", { ascending: false });

      return data ?? [];
    },
    enabled: isStudent && !!myStudent,
  });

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

  const stats = {
    total: filtered.length,
    verified: filtered.filter((item) => item.status === "verified").length,
    submitted: filtered.filter((item) => item.status === "submitted").length,
    not_submitted: filtered.filter((item) => item.status === "not_submitted").length,
  };

  // ─────────────────────────────────────────────────────────
  // STUDENT VIEW (Truncated for brevity, normally goes here)
  const printContract = () => {
    const printContent = document.getElementById("contract-print-area");
    if (!printContent) return;
    const win = window.open("", "_blank", "width=800,height=600");
    if (!win) return;
    win.document.write(`
      <html><head><title>Шартномаи таҳсил</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; color: #111; }
        .header { text-align: center; border-bottom: 2px solid #4f46e5; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { font-size: 22px; font-weight: bold; color: #4f46e5; margin: 0; }
        .header p { font-size: 13px; color: #666; margin: 4px 0; }
        .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; background: #e0e7ff; color: #4f46e5; font-size: 12px; font-weight: bold; }
        .row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #f0f0f0; font-size: 14px; }
        .label { color: #666; }
        .value { font-weight: bold; }
        .footer { margin-top: 40px; text-align: center; font-size: 11px; color: #999; }
        .stamp { margin: 30px auto; width: 120px; height: 120px; border: 3px dashed #4f46e5; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #4f46e5; font-weight: bold; font-size: 11px; text-align: center; }
      </style></head><body>
      ${printContent.innerHTML}
      </body></html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 500);
  };

  if (isStudent) {
    const s = statusMeta(myContract?.status ?? "not_submitted");
    const Icon = s?.icon ?? Clock;

    return (
      <div className="max-w-4xl mx-auto p-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
              <CreditCard className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Шартномаи таҳсил</h1>
              <p className="text-sm text-muted-foreground">Назорати пардохтҳо ва ҳолати молиявӣ</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={s?.variant} className="h-8 px-4 text-sm font-bold shadow-sm">
              <Icon className="h-4 w-4 mr-2" />
              {statusLabel(myContract?.status ?? "not_submitted")}
            </Badge>
            {myContract && (
              <Button variant="outline" size="sm" onClick={printContract} className="gap-2 border-indigo-200 text-indigo-600 hover:bg-indigo-50">
                <Printer className="h-4 w-4" /> Барои замдекан
              </Button>
            )}
          </div>
        </div>

        {/* Hidden printable contract card */}
        <div id="contract-print-area" style={{ display: "none" }}>
          <div className="header">
            <h1>ШАРТНОМАИ ТАҲСИЛ</h1>
            <p>Донишгоҳи давлатӣ • Шӯъбаи молия</p>
            {myContract?.contract_number && <p>Рақами шартнома: <strong>{myContract.contract_number}</strong></p>}
          </div>
          <div className="row"><span className="label">Ҳолати шартнома:</span><span className="value">{statusLabel(myContract?.status ?? "not_submitted")}</span></div>
          <div className="row"><span className="label">Маблағи умумӣ:</span><span className="value">{myContract?.amount?.toLocaleString() || "0"} {myContract?.currency}</span></div>
          <div className="row"><span className="label">Пардохт шудааст:</span><span className="value">{myContract?.paid_amount?.toLocaleString() || "0"} {myContract?.currency}</span></div>
          <div className="row"><span className="label">Қарзи боқимонда:</span><span className="value">{myContract?.balance_amount?.toLocaleString() || "0"} {myContract?.currency}</span></div>
          <div className="stamp">ТАСДИҚ<br/>ЗАМДЕКАН</div>
          <div className="footer">Санаи чоп: {new Date().toLocaleDateString("tg-TJ")} • Smart UMS</div>
        </div>

        {/* Financial Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <PremiumCard className="bg-gradient-to-br from-indigo-600 to-blue-700 text-white p-6">
            <p className="text-indigo-100 text-[10px] font-bold uppercase tracking-wider mb-1">Маблағи умумӣ</p>
            <h3 className="text-3xl font-black">{myContract?.amount?.toLocaleString() || "0"} <span className="text-sm font-normal opacity-80">{myContract?.currency}</span></h3>
            <div className="mt-4 flex items-center gap-2 text-indigo-100 text-[10px] font-bold">
              <FileCheck className="h-3 w-3" /> Рақами: {myContract?.contract_number || "—"}
            </div>
          </PremiumCard>

          <PremiumCard className="p-6">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1 text-emerald-600">Пардохт шудааст</p>
            <h3 className="text-3xl font-black text-foreground">{myContract?.paid_amount?.toLocaleString() || "0"} <span className="text-sm font-normal text-muted-foreground">{myContract?.currency}</span></h3>
            <div className="mt-4">
              <Progress value={(myContract?.paid_amount / myContract?.amount) * 100 || 0} className="h-1.5 bg-emerald-50 [&>div]:bg-emerald-500" />
            </div>
          </PremiumCard>

          <PremiumCard className="p-6">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1 text-destructive">Қарзи боқимонда</p>
            <h3 className="text-3xl font-black text-foreground">{myContract?.balance_amount?.toLocaleString() || "0"} <span className="text-sm font-normal text-muted-foreground">{myContract?.currency}</span></h3>
            <div className="mt-4 flex items-center gap-1.5 text-destructive font-bold text-[10px] uppercase tracking-wider">
              <AlertTriangle className="h-3.5 w-3.5" /> Лутфан сари вақт пардохт кунед
            </div>
          </PremiumCard>
        </div>

        {/* Transaction History (Simplified for now) */}
        {/* Transaction History */}
        <PremiumCard className="p-0 overflow-hidden">
          <div className="bg-muted/30 border-b border-border px-6 py-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <History className="h-5 w-5 text-indigo-600" /> Таърихи ҳолат ва пардохтҳо
            </h3>
          </div>
          <div className="p-0">
            {(!myContract?.history || myContract.history.length === 0) ? (
              <div className="p-12 text-center text-muted-foreground text-sm font-medium">
                Таърихи пардохтҳо мавҷуд нест.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {myContract.history.map((h: any) => (
                  <div key={h.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center font-bold text-xs uppercase">
                        {h.new_status?.charAt(0)}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-foreground">Тағйири ҳолат ба "{statusLabel(h.new_status)}"</p>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">{new Date(h.changed_at).toLocaleString("tg-TJ")}</p>
                      </div>
                    </div>
                    {h.notes && (
                      <Badge variant="outline" className="max-w-[200px] truncate text-[10px]">
                        {h.notes}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </PremiumCard>
        
        <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Upload className="h-6 w-6" />
            </div>
            <div>
              <h4 className="font-bold text-indigo-900">Фиристодани чеки пардохт</h4>
              <p className="text-sm text-indigo-700/80">Шумо метавонед чеки пардохтро барои тасдиқи муовин-декано фиристед.</p>
            </div>
          </div>
          <Button
            className="bg-indigo-600 hover:bg-indigo-700 w-full md:w-auto shadow-lg shadow-indigo-200"
            onClick={() => setCheckUploadDialogContract(myContract)}
            disabled={!myContract || myContract.balance_amount <= 0}
          >
            Чек фиристед
          </Button>
        </div>

        {/* Check Submissions History */}
        <PremiumCard className="p-0 overflow-hidden">
          <div className="bg-muted/30 border-b border-border px-6 py-4">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <FileCheck className="h-5 w-5 text-primary" /> Таърихи чеки пардохтҳо
            </h3>
          </div>
          <div className="p-0">
            {myCheckSubmissions.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground text-sm font-medium">
                Чеки пардохт фиристода нашудааст.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {myCheckSubmissions.map((check: any) => (
                  <div key={check.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`h-10 w-10 rounded-xl flex items-center justify-center font-black text-xs ${
                        check.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                        check.status === 'rejected' ? 'bg-destructive/10 text-destructive' :
                        'bg-primary/10 text-primary'
                      }`}>
                        {check.status === 'approved' ? '✓' :
                         check.status === 'rejected' ? '✗' : '○'}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          Чек #{check.check_number} - {check.amount} {check.currency}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">
                          {new Date(check.created_at).toLocaleDateString('tg-TJ')}
                          {check.reviewed_at && ` • Баррасӣ шуд: ${new Date(check.reviewed_at).toLocaleDateString('tg-TJ')}`}
                        </p>
                        {check.rejection_reason && (
                          <p className="text-xs text-destructive mt-1 font-medium">
                            Сабаби рад: {check.rejection_reason}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant={
                      check.status === 'approved' ? 'default' :
                      check.status === 'rejected' ? 'destructive' :
                      'secondary'
                    } className="text-[10px] tracking-widest uppercase font-bold">
                      {check.status === 'approved' ? 'Тасдиқ шудааст' :
                       check.status === 'rejected' ? 'Рад шудааст' :
                       check.status === 'submitted' ? 'Фиристода шудааст' :
                       check.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </PremiumCard>
      </div>
    );
  }


  // ─────────────────────────────────────────────────────────
  // MANAGER VIEW
  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <FileCheck className="h-6 w-6 text-primary" />
        <h1 className="smart-page-h1">Идоракунии шартномаҳо ва пардохтҳо</h1>
        <Badge variant="outline">{currentYear?.name}</Badge>
      </div>

      <Tabs defaultValue="contracts" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="contracts">Шартномаҳо</TabsTrigger>
          <TabsTrigger value="checks" className="relative">
            Чеки пардохтҳо
            {checkSubmissions.length > 0 && (
              <Badge variant="destructive" className="ml-2 h-5 w-5 rounded-full p-0 text-xs">
                {checkSubmissions.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="contracts" className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: t("common.all"),                          value: stats.total,         color: "bg-muted/40" },
              { label: t("contractStatus.verified"),             value: stats.verified,      color: "bg-emerald-50 text-emerald-900" },
              { label: t("contractStatus.submitted"),            value: stats.submitted,     color: "bg-blue-50 text-blue-900" },
              { label: t("contractStatus.not_submitted"),        value: stats.not_submitted, color: "bg-amber-50 text-amber-900" },
            ].map(s => (
              <PremiumCard key={s.label} className={`p-4 ${s.color} border-none shadow-sm`}>
                <p className="text-[10px] uppercase font-bold tracking-widest opacity-80 mb-1">{s.label}</p>
                <p className="text-3xl font-black">{s.value}</p>
              </PremiumCard>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 p-4 bg-background border border-border rounded-xl shadow-sm">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Ҷустуҷӯи донишҷӯ…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10 bg-muted/30" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-48 h-10 bg-muted/30"><SelectValue placeholder={t("common.status")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")}</SelectItem>
                {Object.keys(CONTRACT_STATUS_META).map((k) => (
                  <SelectItem key={k} value={k}>{statusLabel(k)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <PremiumCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th>{t("students.fullName")}</th>
                    <th>{t("students.group")}</th>
                    <th>Шартнома</th>
                    <th>Пардохт/Қарз</th>
                    <th>{t("common.status")}</th>
                    <th className="text-right">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">{t("common.loading")}</td></tr>
                  ) : filtered.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">{t("common.noData")}</td></tr>
                  ) : filtered.map(c => {
                    const s = statusMeta(c.status);
                    const Icon = s?.icon ?? Clock;
                    return (
                      <tr key={c.id} className="hover:bg-muted/30 transition-colors">
                        <td>
                          <div className="font-bold text-foreground">{(c.student as any)?.profile?.last_name} {(c.student as any)?.profile?.first_name}</div>
                          <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{(c.student as any)?.student_id_number}</div>
                        </td>
                        <td className="font-medium text-muted-foreground">{c.student?.group?.name ?? "—"}</td>
                        <td>
                          <p className="text-xs font-bold font-mono">{c.contract_number ?? "—"}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{c.amount} {c.currency}</p>
                        </td>
                        <td>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-bold">
                              <span className="text-muted-foreground">Пардохт:</span>
                              <span className="text-emerald-600">{c.paid_amount} {c.currency}</span>
                            </div>
                            <div className="flex justify-between text-[10px] font-bold">
                              <span className="text-muted-foreground">Қарз:</span>
                              <span className="text-destructive">{c.balance_amount} {c.currency}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <Badge variant={s?.variant ?? "secondary"} className="text-[10px] uppercase tracking-widest font-bold">
                            <Icon className="h-3 w-3 mr-1" />
                            {statusLabel(c.status)}
                          </Badge>
                        </td>
                        <td className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="outline" className="h-8 text-xs font-bold" onClick={() => { setReviewDialog(c); setNewStatus(c.status === "submitted" ? "verified" : c.status); }}>
                              {t("common.edit")}
                            </Button>
                            {canManage && (
                              <Button size="sm" className="h-8 text-xs font-bold bg-primary/10 text-primary hover:bg-primary/20 border-0" onClick={() => setPaymentDialogContract(c)}>
                                <CreditCard className="h-3.5 w-3.5 mr-1" />
                                Пардохт
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </PremiumCard>
        </TabsContent>

        <TabsContent value="checks" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Чеки пардохтҳо барои тасдиқ</h2>
            <Badge variant="outline">{checkSubmissions.length} чек</Badge>
          </div>

          <PremiumCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="smart-table w-full">
                <thead>
                  <tr>
                    <th>Донишҷӯ</th>
                    <th>Чек</th>
                    <th>Маблағ</th>
                    <th>Сана</th>
                    <th>Ҳолат</th>
                    <th className="text-right">Амал</th>
                  </tr>
                </thead>
                <tbody>
                  {checkSubmissions.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-muted-foreground text-sm font-medium">Чеки пардохт барои тасдиқ мавҷуд нест</td></tr>
                  ) : checkSubmissions.map((check: any) => (
                    <tr key={check.id} className="hover:bg-muted/30 transition-colors">
                      <td>
                        <div className="font-bold text-foreground">{check.student?.profile?.last_name} {check.student?.profile?.first_name}</div>
                        <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{check.student?.student_id_number}</div>
                      </td>
                      <td>
                        <p className="font-mono text-sm font-bold text-primary">#{check.check_number}</p>
                        {check.bank_name && <p className="text-[10px] font-bold tracking-widest uppercase text-muted-foreground mt-0.5">{check.bank_name}</p>}
                      </td>
                      <td className="font-black text-foreground">
                        {check.amount} {check.currency}
                      </td>
                      <td className="text-xs font-mono text-muted-foreground">
                        {new Date(check.created_at).toLocaleDateString('tg-TJ')}
                      </td>
                      <td>
                        <Badge variant={
                          check.status === 'submitted' ? 'secondary' :
                          check.status === 'under_review' ? 'outline' :
                          check.status === 'approved' ? 'default' :
                          'destructive'
                        } className="text-[10px] font-bold tracking-widest uppercase">
                          {check.status === 'submitted' ? 'Фиристода шудааст' :
                           check.status === 'under_review' ? 'Дар баррасӣ' :
                           check.status === 'approved' ? 'Тасдиқ шудааст' :
                           'Рад шудааст'}
                        </Badge>
                      </td>
                      <td className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs font-bold"
                          onClick={() => setCheckApprovalDialog(check)}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          Дидан
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PremiumCard>
        </TabsContent>
      </Tabs>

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

      <CheckUploadDialog
        contract={checkUploadDialogContract}
        open={!!checkUploadDialogContract}
        onOpenChange={(open) => !open && setCheckUploadDialogContract(null)}
      />

      <CheckApprovalDialog
        submission={checkApprovalDialog}
        open={!!checkApprovalDialog}
        onOpenChange={(open) => !open && setCheckApprovalDialog(null)}
        onStatusChange={() => qc.invalidateQueries({ queryKey: ["check-submissions"] })}
      />
    </div>
  );
}
