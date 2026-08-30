/**
 * ContractsPage — Financial Control Center
 * Student  → Finance Portal  (contract status, payment progress, check upload)
 * Manager  → ERP-grade Financial Control Center
 */
import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import * as XLSX from "xlsx";
import {
  CreditCard, CheckCircle2, XCircle, Clock, AlertTriangle, Search,
  Printer, Upload, Eye, History, Banknote, ReceiptText, ShieldCheck,
  Building2, Users, Download, ArrowUpRight, Zap, Target, Activity,
  Bell, RefreshCw, AlertCircle, TrendingDown, Wallet, CircleDollarSign,
  Layers, Info, ChevronRight, BarChart2, TrendingUp, Filter, X, Plus, Loader2
} from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";
import { PaymentDialog } from "@/components/finance/PaymentDialog";
import { CheckUploadDialog } from "@/components/finance/CheckUploadDialog";
import { CheckApprovalDialog } from "@/components/finance/CheckApprovalDialog";
import { cn } from "@/lib/utils";

/* ─── Config ─────────────────────────────────────────────────────────── */
const STATUS_CFG: Record<string, { color: string; bg: string; border: string; label: string; icon: React.ElementType }> = {
  not_submitted: { color: "hsl(38 92% 32%)",  bg: "hsl(38 92% 44% / 0.10)", border: "hsl(38 92% 44% / 0.25)", label: "Пешниҳод нашудааст", icon: Clock },
  submitted:     { color: "hsl(221 83% 53%)",  bg: "hsl(221 83% 53% / 0.10)", border: "hsl(221 83% 53% / 0.25)", label: "Пешниҳод шудааст",    icon: Clock },
  verified:      { color: "hsl(142 71% 34%)",  bg: "hsl(142 71% 45% / 0.10)", border: "hsl(142 71% 45% / 0.25)", label: "Тасдиқ шудааст",     icon: CheckCircle2 },
  rejected:      { color: "hsl(0 84% 42%)",    bg: "hsl(0 84% 52% / 0.10)",   border: "hsl(0 84% 52% / 0.25)",  label: "Рад шудааст",         icon: XCircle },
};
const CHECK_CFG: Record<string, { color: string; bg: string; label: string }> = {
  submitted:    { color: "hsl(221 83% 53%)", bg: "hsl(221 83% 53% / 0.10)", label: "Фиристода шудааст" },
  under_review: { color: "hsl(38 92% 32%)",  bg: "hsl(38 92% 44% / 0.10)",  label: "Дар баррасӣ" },
  approved:     { color: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.10)", label: "Тасдиқ шудааст" },
  rejected:     { color: "hsl(0 84% 42%)",   bg: "hsl(0 84% 52% / 0.10)",   label: "Рад шудааст" },
};

/* ─── Helpers ─────────────────────────────────────────────────────────── */
const scfg  = (s: string) => STATUS_CFG[s] ?? STATUS_CFG.not_submitted;
const fmtN  = (n?: number | null) => (n ?? 0).toLocaleString("ru-RU");
const payPct = (paid?: number | null, total?: number | null) =>
  !total || total <= 0 ? 0 : Math.min(100, ((paid ?? 0) / total) * 100);

function riskOf(c: any): { label: string; color: string; bg: string } {
  const p = payPct(c.paid_amount, c.amount);
  if (p >= 90 || (c.balance_amount ?? 0) <= 0)
    return { label: "Паст",   color: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.10)" };
  if (p >= 50)
    return { label: "Миёна",  color: "hsl(38 92% 32%)",  bg: "hsl(38 92% 44% / 0.10)"  };
  return   { label: "Баланд", color: "hsl(0 84% 42%)",   bg: "hsl(0 84% 52% / 0.10)"   };
}
function initials(ln?: string | null, fn?: string | null) {
  return `${(ln?.[0] ?? "").toUpperCase()}${(fn?.[0] ?? "").toUpperCase()}`;
}
function daysSince(iso?: string | null) {
  if (!iso) return 0;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

/* ── Tiny SVG donut ── */
function Donut({ pct: p, size = 72, stroke = 7 }: { pct: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const off  = circ * (1 - p / 100);
  const col  = p >= 90 ? "hsl(142 71% 40%)" : p >= 50 ? "hsl(221 83% 53%)" : "hsl(0 84% 50%)";
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="hsl(var(--border))" strokeWidth={stroke} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={col} strokeWidth={stroke}
        strokeDasharray={circ} strokeDashoffset={off} strokeLinecap="round"
        style={{ transition: "stroke-dashoffset 0.7s ease" }} />
    </svg>
  );
}

/**
 * useContractsData — манбаи ягонаи маълумот барои ҳарду системаи шартнома:
 * Financial Control Center-и Super Admin (пурра, бо ҳуқуқи навишт) ва
 * Executive Read-Only Contract Center-и Ректор (танҳо мушоҳида). Ҳарду
 * ин як query-ро истифода мебаранд — на нусхаи алоҳида.
 */
export function useContractsData(enabled: boolean = true) {
  const { data: currentYear } = useQuery({
    queryKey: ["current-year"],
    queryFn: async () => {
      const { data, error } = await supabase.from("academic_years").select("*").eq("is_current", true).maybeSingle();
      if (error) toast.error("Хатогӣ ҳангоми боргирии соли таҳсил: " + error.message);
      return data;
    },
  });

  const { data: contracts = [], isLoading, refetch } = useQuery({
    queryKey: ["contracts", currentYear?.id],
    enabled: enabled && !!currentYear,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select(`*, student:students(id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name), faculty:faculties(name_tg))`)
        .is("deleted_at", null)
        .eq("academic_year_id", currentYear!.id)
        .order("updated_at", { ascending: false });
      if (error) toast.error("Хатогӣ ҳангоми боргирии шартномаҳо: " + error.message);
      return data ?? [];
    },
  });

  return { currentYear, contracts, isLoading, refetch };
}

/* ══════════════════════════════════════════════════════════════════════ */
export default function ContractsPage() {
  const { user, hasAnyRole } = useAuth();
  const qc    = useQueryClient();
  const db    = supabase as any;
  const canManage = hasAnyRole(["super_admin", "rector", "dean", "vice_dean", "registrar"]);
  const isStudent  = hasAnyRole(["student"]);

  const { currentYear, contracts, isLoading, refetch } = useContractsData(canManage);

  /* ── Manager: pending checks ── */
  const { data: checkSubmissions = [] } = useQuery({
    queryKey: ["check-submissions"],
    enabled: hasAnyRole(["vice_dean", "super_admin", "dean", "registrar"]) && !!user,
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("faculty_id").eq("user_id", user!.id).in("role", ["vice_dean", "super_admin", "dean", "registrar"]).is("revoked_at", null);
      const facultyIds = (roles ?? []).map((r: any) => r.faculty_id).filter(Boolean);
      let q = db.from("check_submissions").select(`*, student:students(id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), faculty:faculties(name_tg)), contract:student_contracts(id, contract_number)`).in("status", ["submitted", "under_review"]).order("created_at", { ascending: false });
      if (facultyIds.length) q = q.in("student.faculty_id", facultyIds);
      const { data, error } = await q;
      if (error) toast.error("Хатогӣ ҳангоми боргирии чекҳо: " + error.message);
      return data ?? [];
    },
  });

  /* ── Student ── */
  const { data: myStudent } = useQuery({
    queryKey: ["my-student", user?.id], enabled: isStudent && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle();
      if (error) toast.error("Хатогӣ ҳангоми боргирии маълумоти донишҷӯ: " + error.message);
      return data;
    },
  });
  const { data: myContract } = useQuery({
    queryKey: ["my-contract", myStudent?.id, currentYear?.id], enabled: isStudent && !!myStudent && !!currentYear,
    queryFn: async () => {
      const { data, error } = await supabase.from("student_contracts").select("*, history:contract_status_history(*, changer:profiles!contract_status_history_changed_by_fkey(first_name,last_name))").eq("student_id", myStudent!.id).eq("academic_year_id", currentYear!.id).maybeSingle();
      if (error) toast.error("Хатогӣ ҳангоми боргирии шартнома: " + error.message);
      return data;
    },
  });
  const { data: myCheckSubmissions = [] } = useQuery({
    queryKey: ["my-check-submissions", myStudent?.id], enabled: isStudent && !!myStudent,
    queryFn: async () => {
      const { data, error } = await db.from("check_submissions").select(`*, contract:student_contracts(id, contract_number)`).eq("student_id", myStudent!.id).order("created_at", { ascending: false });
      if (error) toast.error("Хатогӣ ҳангоми боргирии чекҳо: " + error.message);
      return data ?? [];
    },
  });

  /* ── Status mutation ── */
  const [reviewDialog, setReviewDialog]   = useState<any>(null);
  const [newStatus, setNewStatus]         = useState("verified");
  const [reviewNote, setReviewNote]       = useState("");
  const updateStatus = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes: string }) => {
      const { error } = await supabase.from("student_contracts").update({ status: status as any, notes: notes || null }).eq("id", id);
      if (error) throw error;
      await logAudit({ action: "contract.status_updated", resource_type: "student_contracts", resource_id: id, details: { status, notes }, user_id: user?.id });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contracts"] }); toast.success("Ҳолат навсозӣ шуд"); setReviewDialog(null); setReviewNote(""); },
    onError: () => toast.error("Хатогӣ ҳангоми навсозӣ"),
  });

  const [paymentDialogContract,  setPaymentDialogContract]  = useState<any>(null);
  const [checkUploadDialogContract, setCheckUploadDialogContract] = useState<any>(null);
  const [checkApprovalDialog,    setCheckApprovalDialog]    = useState<any>(null);

  if (isStudent) return (
    <StudentPortal myContract={myContract} myCheckSubmissions={myCheckSubmissions as any[]}
      onUploadCheck={() => setCheckUploadDialogContract(myContract)}
      checkUploadDialogContract={checkUploadDialogContract}
      setCheckUploadDialogContract={setCheckUploadDialogContract} />
  );

  return (
    <ManagerCenter
      contracts={contracts as any[]} checkSubmissions={checkSubmissions as any[]}
      isLoading={isLoading} currentYear={currentYear} canManage={canManage}
      onReview={(c: any) => { setReviewDialog(c); setNewStatus(c.status === "submitted" ? "verified" : c.status); }}
      onPayment={(c: any) => setPaymentDialogContract(c)}
      onCheckApproval={(c: any) => setCheckApprovalDialog(c)}
      reviewDialog={reviewDialog} setReviewDialog={setReviewDialog}
      newStatus={newStatus} setNewStatus={setNewStatus}
      reviewNote={reviewNote} setReviewNote={setReviewNote}
      updateStatus={updateStatus}
      paymentDialogContract={paymentDialogContract} setPaymentDialogContract={setPaymentDialogContract}
      checkApprovalDialog={checkApprovalDialog} setCheckApprovalDialog={setCheckApprovalDialog}
      qc={qc} onRefresh={refetch}
    />
  );
}

/* ══════════════════════════════════════════════════════════════════════
   STUDENT — Finance Portal (unchanged)
   ══════════════════════════════════════════════════════════════════════ */
function StudentPortal({ myContract, myCheckSubmissions, onUploadCheck, checkUploadDialogContract, setCheckUploadDialogContract }: any) {
  const cfg = scfg(myContract?.status ?? "not_submitted");
  const StatusIcon = cfg.icon;
  const p = payPct(myContract?.paid_amount, myContract?.amount);

  const printContract = () => {
    const el = document.getElementById("contract-print-area");
    if (!el) return;
    const win = window.open("", "_blank", "width=800,height=600");
    if (!win) return;
    win.document.write(`<html><head><title>Шартномаи таҳсил</title><style>body{font-family:Arial,sans-serif;padding:40px;color:#111}.header{text-align:center;border-bottom:2px solid #4f46e5;padding-bottom:20px;margin-bottom:30px}.header h1{font-size:22px;font-weight:bold;color:#4f46e5;margin:0}.row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #f0f0f0;font-size:14px}.label{color:#666}.value{font-weight:bold}.stamp{margin:30px auto;width:120px;height:120px;border:3px dashed #4f46e5;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#4f46e5;font-weight:bold;font-size:11px;text-align:center}.footer{margin-top:40px;text-align:center;font-size:11px;color:#999}</style></head><body>${el.innerHTML}</body></html>`);
    win.document.close(); win.focus(); setTimeout(() => { win.print(); win.close(); }, 500);
  };

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ minHeight: "calc(100vh - 56px)" }}>
      <div id="contract-print-area" style={{ display: "none" }}>
        <div className="header"><h1>ШАРТНОМАИ ТАҲСИЛ</h1><p>Донишгоҳи давлатӣ • Шӯъбаи молия</p>{myContract?.contract_number && <p>Рақам: <strong>{myContract.contract_number}</strong></p>}</div>
        <div className="row"><span className="label">Ҳолат:</span><span className="value">{cfg.label}</span></div>
        <div className="row"><span className="label">Маблағи умумӣ:</span><span className="value">{fmtN(myContract?.amount)} {myContract?.currency}</span></div>
        <div className="row"><span className="label">Пардохт шудааст:</span><span className="value">{fmtN(myContract?.paid_amount)} {myContract?.currency}</span></div>
        <div className="row"><span className="label">Бақия:</span><span className="value">{fmtN(myContract?.balance_amount)} {myContract?.currency}</span></div>
        <div className="stamp">ТАСДИҚ<br/>ЗАМДЕКАН</div>
        <div className="footer">Санаи чоп: {new Date().toLocaleDateString("tg-TJ")} • Smart UMS</div>
      </div>

      {/* Student header */}
      <div className="flex-shrink-0 px-4 md:px-7 pt-5 pb-4 flex items-start justify-between gap-4 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Шартномаи таҳсил</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Молия ва шартнома</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold" style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>
            <StatusIcon style={{ width: 12, height: 12 }} /> {cfg.label}
          </div>
          {myContract && (
            <button onClick={printContract} className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[11px] font-bold" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }}>
              <Printer style={{ width: 12, height: 12 }} /> Чоп
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 px-4 md:px-7 py-5 space-y-5 overflow-y-auto">
        {!myContract ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div style={{ width: 64, height: 64, borderRadius: 20, background: "hsl(221 83% 53% / 0.08)", border: "1px solid hsl(221 83% 53% / 0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <CreditCard style={{ width: 28, height: 28, color: "hsl(221 83% 53%)" }} />
            </div>
            <p className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Шартнома ҳанӯз пайдо нашудааст</p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Лутфан бо раёсат тамос гиред</p>
          </div>
        ) : (
          <>
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              <div className="px-6 py-5" style={{ background: "linear-gradient(135deg, hsl(221 83% 53%) 0%, hsl(262 83% 46%) 100%)" }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.7)", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: 4 }}>Маблағи умумии шартнома</p>
                <p style={{ fontSize: 30, fontWeight: 900, color: "white", lineHeight: 1 }}>{fmtN(myContract.amount)}<span style={{ fontSize: 14, fontWeight: 500, opacity: 0.8, marginLeft: 6 }}>{myContract.currency}</span></p>
                {myContract.contract_number && <p style={{ fontSize: 11, color: "rgba(255,255,255,0.65)", marginTop: 6, fontFamily: "monospace" }}>Рақам: {myContract.contract_number}</p>}
              </div>
              <div className="px-6 py-5" style={{ background: "hsl(var(--card))" }}>
                <div className="flex items-center justify-between mb-2">
                  <span style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.1em" }}>Пардохти умумӣ</span>
                  <span style={{ fontSize: 13, fontWeight: 900, color: "hsl(142 71% 34%)" }}>{p.toFixed(0)}%</span>
                </div>
                <div style={{ height: 8, borderRadius: 4, background: "hsl(var(--muted))", overflow: "hidden", marginBottom: 16 }}>
                  <div style={{ height: "100%", width: `${p}%`, borderRadius: 4, background: p >= 100 ? "hsl(142 71% 45%)" : p >= 50 ? "hsl(221 83% 53%)" : "hsl(38 92% 44%)", transition: "width 0.6s ease" }} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FStat label="Пардохт шудааст" value={`${fmtN(myContract.paid_amount)} ${myContract.currency}`} color="hsl(142 71% 34%)" icon={CheckCircle2} />
                  <FStat label="Бақияи пардохт" value={`${fmtN(myContract.balance_amount)} ${myContract.currency}`} color={myContract.balance_amount > 0 ? "hsl(0 84% 42%)" : "hsl(142 71% 34%)"} icon={myContract.balance_amount > 0 ? AlertTriangle : CheckCircle2} />
                </div>
              </div>
            </div>
            <div className="rounded-2xl px-5 py-4 flex items-center justify-between gap-4" style={{ background: "hsl(221 83% 53% / 0.06)", border: "1px solid hsl(221 83% 53% / 0.2)" }}>
              <div className="flex items-center gap-3">
                <div style={{ width: 36, height: 36, borderRadius: 12, background: "hsl(221 83% 53%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Upload style={{ width: 16, height: 16, color: "white" }} />
                </div>
                <div>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "hsl(var(--foreground))" }}>Фиристодани чеки пардохт</p>
                  <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))" }}>Чеки бонкиро барои тасдиқи муовин-декан фиристед</p>
                </div>
              </div>
              <button onClick={onUploadCheck} disabled={!myContract || (myContract.balance_amount ?? 0) <= 0} className="flex-shrink-0 flex items-center gap-1.5 h-8 px-4 rounded-xl text-[12px] font-bold disabled:opacity-40" style={{ background: "hsl(221 83% 53%)", color: "white" }}>Чек фиристед</button>
            </div>
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              <div className="px-5 py-3.5 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                <History style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърихи ҳолат</p>
              </div>
              {!myContract.history?.length ? (
                <p className="px-5 py-6 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Таърих мавҷуд нест</p>
              ) : (
                <div style={{ background: "hsl(var(--background))" }}>
                  {myContract.history.map((h: any, idx: number) => {
                    const hc = scfg(h.new_status); const HI = hc.icon;
                    return (
                      <div key={h.id} className="px-5 py-3 flex items-center gap-3" style={{ borderBottom: idx < myContract.history.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none" }}>
                        <div style={{ width: 30, height: 30, borderRadius: 10, background: hc.bg, border: `1px solid ${hc.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <HI style={{ width: 13, height: 13, color: hc.color }} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: 12, fontWeight: 700, color: hc.color }}>{hc.label}</p>
                          {h.notes && <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", marginTop: 1 }}>{h.notes}</p>}
                        </div>
                        <p style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>{new Date(h.changed_at).toLocaleDateString("ru-RU")}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              <div className="px-5 py-3.5 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                <ReceiptText style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърихи чеки пардохтҳо · {myCheckSubmissions.length}</p>
              </div>
              {myCheckSubmissions.length === 0 ? (
                <p className="px-5 py-6 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Чек ҳанӯз фиристода нашудааст</p>
              ) : (
                <div style={{ background: "hsl(var(--background))" }}>
                  {myCheckSubmissions.map((ch: any, idx: number) => {
                    const cc = CHECK_CFG[ch.status] ?? CHECK_CFG.submitted;
                    return (
                      <div key={ch.id} className="px-5 py-3 flex items-center gap-3" style={{ borderBottom: idx < myCheckSubmissions.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none" }}>
                        <div style={{ width: 30, height: 30, borderRadius: 10, background: cc.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <ReceiptText style={{ width: 13, height: 13, color: cc.color }} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>Чек #{ch.check_number} · {fmtN(ch.amount)} {ch.currency}</p>
                          {ch.bank_name && <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{ch.bank_name}</p>}
                          {ch.rejection_reason && <p style={{ fontSize: 11, color: "hsl(0 84% 42%)", marginTop: 2 }}>Сабаб: {ch.rejection_reason}</p>}
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 7, background: cc.bg, color: cc.color }}>{cc.label}</span>
                          <p style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))", marginTop: 3 }}>{new Date(ch.created_at).toLocaleDateString("ru-RU")}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <CheckUploadDialog contract={checkUploadDialogContract} open={!!checkUploadDialogContract} onOpenChange={(o: boolean) => !o && setCheckUploadDialogContract(null)} />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════
   MANAGER — Financial Control Center  (ERP-grade)
   ══════════════════════════════════════════════════════════════════════ */
type Tab = "dashboard" | "contracts" | "checks";

export function ManagerCenter({ contracts, checkSubmissions = [], isLoading, currentYear, canManage,
  onReview, onPayment, onCheckApproval, reviewDialog, setReviewDialog, newStatus, setNewStatus,
  reviewNote, setReviewNote, updateStatus, paymentDialogContract, setPaymentDialogContract,
  checkApprovalDialog, setCheckApprovalDialog, qc, onRefresh,
  readOnly = false, title = "Маркази идоракунии молия", subtitle,
  showChecksTab = true, showAI = true, viewActionLabel = "Баррасӣ" }: any) {

  const [tab, setTab]               = useState<Tab>("dashboard");
  const [search, setSearch]         = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");
  const [selected, setSelected]     = useState<Set<string>>(new Set());

  /* ── Computed analytics ── */
  const kpi = useMemo(() => {
    const totalAmount = contracts.reduce((s: number, c: any) => s + (c.amount ?? 0), 0);
    const paidAmount  = contracts.reduce((s: number, c: any) => s + (c.paid_amount ?? 0), 0);
    const balance     = contracts.reduce((s: number, c: any) => s + (c.balance_amount ?? 0), 0);
    const verified    = contracts.filter((c: any) => c.status === "verified").length;
    const submitted   = contracts.filter((c: any) => c.status === "submitted").length;
    const collRate    = totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;
    const cur         = contracts[0]?.currency ?? "TJS";
    return { totalAmount, paidAmount, balance, verified, submitted, collRate, total: contracts.length, cur };
  }, [contracts]);

  const facultyRanking = useMemo(() => {
    const map: Record<string, { name: string; amount: number; paid: number; count: number }> = {};
    contracts.forEach((c: any) => {
      const nm = c.student?.faculty?.name_tg ?? "Номаълум";
      if (!map[nm]) map[nm] = { name: nm, amount: 0, paid: 0, count: 0 };
      map[nm].amount += c.amount ?? 0;
      map[nm].paid   += c.paid_amount ?? 0;
      map[nm].count  += 1;
    });
    return Object.values(map).sort((a, b) => b.paid - a.paid);
  }, [contracts]);

  const topDebtors = useMemo(() =>
    [...contracts].filter((c: any) => (c.balance_amount ?? 0) > 0)
      .sort((a: any, b: any) => (b.balance_amount ?? 0) - (a.balance_amount ?? 0))
      .slice(0, 6),
  [contracts]);

  const aiInsights = useMemo(() => {
    const cr    = kpi.collRate;
    const high  = contracts.filter((c: any) => riskOf(c).label === "Баланд").length;
    const top   = facultyRanking[0];
    const worst = [...facultyRanking].sort((a, b) => (a.paid / (a.amount || 1)) - (b.paid / (b.amount || 1)))[0];
    return [
      `Нархи ҷамъоварӣ ${cr.toFixed(1)}% — ${cr >= 75 ? "натиҷаи қавӣ" : cr >= 50 ? "ниёз ба баррасӣ" : "хатари молиявӣ"}`,
      high > 0 ? `${high} шартнома бо хатари баланд — фавран диққат лозим` : "Шартномаҳои хатарнок мушоҳида нашуданд ✓",
      top ? `Пешсаф: ${top.name} — ${fmtN(top.paid)} ${kpi.cur} ҷамъ шудааст` : null,
      worst && worst.amount > 0 && (worst.paid / worst.amount) < 0.5 ? `Пасттарин: ${worst.name} — танҳо ${((worst.paid/worst.amount)*100).toFixed(0)}% ҷамъоварӣ` : null,
      checkSubmissions.length > 0 ? `${checkSubmissions.length} чек интизори тасдиқ аст — вақт кофист` : "Ҳама чекҳо баррасӣ шудаанд ✓",
    ].filter(Boolean) as string[];
  }, [contracts, kpi, facultyRanking, checkSubmissions]);

  /* ── Filtered contracts ── */
  const filtered = useMemo(() => {
    let r = contracts;
    if (statusFilter !== "all") r = r.filter((c: any) => c.status === statusFilter);
    if (riskFilter !== "all")   r = r.filter((c: any) => riskOf(c).label === riskFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      r = r.filter((c: any) => {
        const p = c.student?.profile;
        return `${p?.last_name ?? ""} ${p?.first_name ?? ""} ${c.student?.student_id_number ?? ""} ${c.contract_number ?? ""}`.toLowerCase().includes(q);
      });
    }
    return r;
  }, [contracts, search, statusFilter, riskFilter]);

  /* ── Export ── */
  const exportExcel = (rows: any[]) => {
    const ws = XLSX.utils.json_to_sheet(rows.map((c: any) => ({
      "Шартномa №":     c.contract_number ?? "",
      "Насаб":          c.student?.profile?.last_name ?? "",
      "Ном":            c.student?.profile?.first_name ?? "",
      "ID":             c.student?.student_id_number ?? "",
      "Гурӯҳ":          c.student?.group?.name ?? "",
      "Факултет":       c.student?.faculty?.name_tg ?? "",
      "Маблағ":         c.amount ?? 0,
      "Пардохтшуда":    c.paid_amount ?? 0,
      "Бақия":          c.balance_amount ?? 0,
      "Ҳолат":          scfg(c.status).label,
      "Хатар":          riskOf(c).label,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Шартномаҳо");
    XLSX.writeFile(wb, `шартномаҳо_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const TABS: { id: Tab; label: string; badge?: number }[] = [
    { id: "dashboard", label: "Панели иҷроия" },
    { id: "contracts", label: "Шартномаҳо", badge: kpi.total },
    ...(showChecksTab ? [{ id: "checks" as Tab, label: "Чекҳо", badge: checkSubmissions.length || undefined }] : []),
  ];

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ minHeight: "calc(100vh - 56px)", backgroundColor: "hsl(var(--background))" }}>

      {/* ── Header ── */}
      <div className="flex-shrink-0 px-4 md:px-8 pt-5 pb-0 flex items-start justify-between gap-4 flex-wrap" style={{ borderBottom: "1px solid hsl(var(--border))", backgroundColor: "hsl(var(--card))" }}>
        <div className="pb-4">
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{title}</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{subtitle ?? `${currentYear?.name ?? "Соли таҳсил"} · Идоракунии молия`}</p>
        </div>
        <div className="flex items-center gap-2 pb-4">
          <button onClick={() => onRefresh()} className="h-8 w-8 flex items-center justify-center rounded-xl hover:bg-muted transition-colors" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
            <RefreshCw style={{ width: 13, height: 13 }} />
          </button>
          <button onClick={() => exportExcel(filtered)} className="flex items-center gap-1.5 h-8 px-3 rounded-xl text-[11px] font-bold" style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }}>
            <Download style={{ width: 12, height: 12 }} /> Экспорт Excel
          </button>
        </div>
        {/* Tabs */}
        <div className="flex w-full gap-1 -mb-px">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} className="relative flex items-center gap-2 h-10 px-5 text-[11.5px] font-black transition-all"
              style={{
                color: tab === t.id ? "hsl(221 83% 53%)" : "hsl(var(--muted-foreground))",
                borderBottom: tab === t.id ? "2px solid hsl(221 83% 53%)" : "2px solid transparent",
              }}>
              {t.label}
              {t.badge != null && t.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black text-white" style={{ backgroundColor: t.id === "checks" ? "hsl(0 84% 52%)" : "hsl(221 83% 53%)" }}>{t.badge}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── Executive KPI strip (always shown) ── */}
      <div className="flex-shrink-0 px-4 md:px-8 py-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3" style={{ borderBottom: "1px solid hsl(var(--border))", backgroundColor: "hsl(var(--card) / 0.6)" }}>
        {[
          { icon: CircleDollarSign, label: "Умумии маблағ",   value: `${fmtN(kpi.totalAmount)} ${kpi.cur}`, color: "hsl(221 83% 53%)",  bg: "hsl(221 83% 53% / 0.1)" },
          { icon: Banknote,         label: "Ҷамъ шудааст",    value: `${fmtN(kpi.paidAmount)} ${kpi.cur}`,  color: "hsl(142 71% 34%)",  bg: "hsl(142 71% 45% / 0.1)" },
          { icon: AlertTriangle,    label: "Бақияи умумӣ",    value: `${fmtN(kpi.balance)} ${kpi.cur}`,     color: kpi.balance > 0 ? "hsl(0 84% 42%)" : "hsl(142 71% 34%)", bg: kpi.balance > 0 ? "hsl(0 84% 52% / 0.1)" : "hsl(142 71% 45% / 0.1)" },
          { icon: Target,           label: "Нархи ҷамъоварӣ", value: `${kpi.collRate.toFixed(1)}%`,          color: kpi.collRate >= 75 ? "hsl(142 71% 34%)" : "hsl(38 92% 32%)", bg: "hsl(262 83% 58% / 0.1)" },
          { icon: ShieldCheck,      label: "Тасдиқ шудааст",  value: `${kpi.verified} / ${kpi.total}`,      color: "hsl(262 83% 46%)",  bg: "hsl(262 83% 58% / 0.1)" },
        ].map((k, i) => (
          <div key={i} className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div style={{ width: 30, height: 30, borderRadius: 9, background: k.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <k.icon style={{ width: 13, height: 13, color: k.color }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: 13, fontWeight: 900, color: k.color, lineHeight: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{k.value}</p>
              <p style={{ fontSize: 9, fontWeight: 600, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>{k.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Body ── */}
      <div className="flex-1 overflow-y-auto">

        {/* ════ DASHBOARD TAB ════ */}
        {tab === "dashboard" && (
          <div className="px-4 md:px-8 py-6 space-y-6">

            {/* AI Insights */}
            {showAI && (
              <div className="rounded-2xl p-5 relative overflow-hidden" style={{ background: "linear-gradient(135deg, hsl(221 83% 20%) 0%, hsl(262 83% 25%) 100%)" }}>
                <div className="absolute inset-0 opacity-5" style={{ backgroundImage: "radial-gradient(circle at 80% 50%, white 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
                <div className="relative flex items-start gap-4">
                  <div style={{ width: 40, height: 40, borderRadius: 14, background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Zap style={{ width: 18, height: 18, color: "white" }} />
                  </div>
                  <div>
                    <p style={{ fontSize: 10, fontWeight: 800, color: "rgba(255,255,255,0.6)", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: 6 }}>AI Таҳлили молиявӣ</p>
                    <div className="space-y-2">
                      {aiInsights.map((ins, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <div style={{ width: 5, height: 5, borderRadius: "50%", background: i === 0 ? "hsl(142 71% 60%)" : "rgba(255,255,255,0.4)", marginTop: 5, flexShrink: 0 }} />
                          <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.9)", fontWeight: 600 }}>{ins}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Quick actions */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { icon: Download,   label: "Экспорт ҳама",       action: () => exportExcel(contracts), color: "hsl(221 83% 53%)" },
                ...(showChecksTab ? [{ icon: ReceiptText, label: `Чекҳо (${checkSubmissions.length})`, action: () => setTab("checks"), color: "hsl(0 84% 42%)" }] : []),
                { icon: Filter,     label: "Хатари баланд",      action: () => { setTab("contracts"); setRiskFilter("Баланд"); }, color: "hsl(38 92% 32%)" },
                { icon: RefreshCw,  label: "Навсозии маълумот",  action: () => onRefresh(), color: "hsl(262 83% 46%)" },
              ].map((a, i) => (
                <button key={i} onClick={a.action} className="flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-all hover:scale-[1.02] active:scale-95" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div style={{ width: 32, height: 32, borderRadius: 10, background: `${a.color}18`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <a.icon style={{ width: 14, height: 14, color: a.color }} />
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: "hsl(var(--foreground))" }}>{a.label}</span>
                </button>
              ))}
            </div>

            {/* Collection rate + Faculty ranking */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Collection rate donut */}
              <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>Нархи ҷамъоварӣ</p>
                <div className="flex items-center gap-6">
                  <div className="relative flex-shrink-0" style={{ width: 88, height: 88 }}>
                    <Donut pct={kpi.collRate} size={88} stroke={8} />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span style={{ fontSize: 15, fontWeight: 900, color: "hsl(var(--foreground))" }}>{kpi.collRate.toFixed(0)}%</span>
                    </div>
                  </div>
                  <div className="space-y-3 flex-1">
                    {[
                      { label: "Ҷамъ шудааст",  value: fmtN(kpi.paidAmount),  color: "hsl(142 71% 34%)" },
                      { label: "Бақия",          value: fmtN(kpi.balance),     color: "hsl(0 84% 42%)" },
                      { label: "Умумии маблағ",  value: fmtN(kpi.totalAmount), color: "hsl(221 83% 53%)" },
                    ].map((row, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div style={{ width: 7, height: 7, borderRadius: "50%", backgroundColor: row.color }} />
                          <span style={{ fontSize: 11, color: "hsl(var(--muted-foreground))", fontWeight: 600 }}>{row.label}</span>
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 800, color: row.color }}>{row.value} {kpi.cur}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {/* Collection bar per status */}
                <div className="mt-4 space-y-2">
                  {Object.entries(STATUS_CFG).map(([k, v]) => {
                    const cnt = contracts.filter((c: any) => c.status === k).length;
                    const pctVal = kpi.total > 0 ? (cnt / kpi.total) * 100 : 0;
                    const Icon = v.icon;
                    return (
                      <div key={k} className="flex items-center gap-2">
                        <Icon style={{ width: 11, height: 11, color: v.color, flexShrink: 0 }} />
                        <div style={{ flex: 1, height: 5, borderRadius: 3, background: "hsl(var(--muted))", overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${pctVal}%`, backgroundColor: v.color, borderRadius: 3 }} />
                        </div>
                        <span style={{ fontSize: 10, fontWeight: 700, color: v.color, minWidth: 20, textAlign: "right" }}>{cnt}</span>
                        <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", minWidth: 100 }}>{v.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Faculty ranking */}
              <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Рейтинги факултет</p>
                  <Building2 style={{ width: 14, height: 14, color: "hsl(var(--muted-foreground))" }} />
                </div>
                {facultyRanking.length === 0 ? (
                  <p style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>Маълумот мавҷуд нест</p>
                ) : (
                  <div className="space-y-3">
                    {facultyRanking.map((f, i) => {
                      const fRate = f.amount > 0 ? (f.paid / f.amount) * 100 : 0;
                      const maxPaid = facultyRanking[0]?.paid || 1;
                      return (
                        <div key={i} className="flex items-center gap-3">
                          <div style={{ width: 22, height: 22, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 900, flexShrink: 0, backgroundColor: i === 0 ? "hsl(38 92% 50%)" : "hsl(var(--muted))", color: i === 0 ? "white" : "hsl(var(--muted-foreground))" }}>{i + 1}</div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="flex items-center justify-between mb-0.5">
                              <span style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                              <span style={{ fontSize: 10, fontWeight: 800, color: "hsl(142 71% 34%)", flexShrink: 0, marginLeft: 4 }}>{fRate.toFixed(0)}%</span>
                            </div>
                            <div style={{ height: 4, borderRadius: 2, background: "hsl(var(--muted))", overflow: "hidden" }}>
                              <div style={{ height: "100%", width: `${(f.paid / maxPaid) * 100}%`, borderRadius: 2, background: i === 0 ? "hsl(142 71% 40%)" : "hsl(221 83% 53%)" }} />
                            </div>
                            <div className="flex items-center justify-between mt-0.5">
                              <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{f.count} шартнома</span>
                              <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{fmtN(f.paid)} / {fmtN(f.amount)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Top debtors + Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Top debtors */}
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                <div className="px-5 py-3.5 flex items-center justify-between" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-2">
                    <TrendingDown style={{ width: 13, height: 13, color: "hsl(0 84% 42%)" }} />
                    <p style={{ fontSize: 12, fontWeight: 800, color: "hsl(var(--foreground))" }}>Донишҷӯёни бо бақияи баланд</p>
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20, background: "hsl(0 84% 52% / 0.1)", color: "hsl(0 84% 42%)" }}>{topDebtors.length} нафар</span>
                </div>
                {topDebtors.length === 0 ? (
                  <div className="py-10 text-center">
                    <CheckCircle2 style={{ width: 24, height: 24, color: "hsl(142 71% 40%)", margin: "0 auto 6px" }} />
                    <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(142 71% 34%)" }}>Ҳамаи шартномаҳо пардохт шудаанд</p>
                  </div>
                ) : topDebtors.map((c: any, idx: number) => {
                  const p = c.student?.profile;
                  const cfg = scfg(c.status);
                  const rsk = riskOf(c);
                  const days = daysSince(c.created_at);
                  return (
                    <div key={c.id} className="px-5 py-3 flex items-center gap-3" style={{ borderBottom: idx < topDebtors.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none", background: idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.5)" }}>
                      <Avatar style={{ width: 32, height: 32, borderRadius: 10, flexShrink: 0 }}>
                        <AvatarFallback style={{ fontSize: 10, fontWeight: 800, borderRadius: 10, background: cfg.bg, color: cfg.color }}>{initials(p?.last_name, p?.first_name)}</AvatarFallback>
                      </Avatar>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p?.last_name} {p?.first_name}</p>
                        <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}>{c.student?.student_id_number} · {days}р. пеш</p>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <p style={{ fontSize: 12, fontWeight: 900, color: "hsl(0 84% 42%)" }}>{fmtN(c.balance_amount)}</p>
                        <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: 6, background: rsk.bg, color: rsk.color }}>{rsk.label}</span>
                      </div>
                      <button onClick={() => { onReview(c); }} className="flex-shrink-0 h-7 w-7 flex items-center justify-center rounded-lg hover:bg-muted transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
                        <ChevronRight style={{ width: 12, height: 12 }} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Alerts */}
              <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                <div className="px-5 py-3.5 flex items-center gap-2" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                  <Bell style={{ width: 13, height: 13, color: "hsl(38 92% 44%)" }} />
                  <p style={{ fontSize: 12, fontWeight: 800, color: "hsl(var(--foreground))" }}>Огоҳиномаҳо ва ҳушдорҳо</p>
                </div>
                <div className="divide-y" style={{ background: "hsl(var(--background))", borderColor: "hsl(var(--border) / 0.4)" }}>
                  {[
                    kpi.balance > 0 && { icon: AlertCircle, color: "hsl(0 84% 42%)", bg: "hsl(0 84% 52% / 0.1)", text: `Умумии бақия: ${fmtN(kpi.balance)} ${kpi.cur}`, sub: "Ниёз ба ҷамъоварӣ" },
                    kpi.submitted > 0 && { icon: Clock, color: "hsl(221 83% 53%)", bg: "hsl(221 83% 53% / 0.1)", text: `${kpi.submitted} шартнома дар баррасӣ`, sub: "Тасдиқ интизорист" },
                    checkSubmissions.length > 0 && { icon: ReceiptText, color: "hsl(38 92% 32%)", bg: "hsl(38 92% 44% / 0.1)", text: `${checkSubmissions.length} чек интизори тасдиқ`, sub: "Чекҳои пардохтӣ" },
                    contracts.filter((c: any) => c.status === "rejected").length > 0 && { icon: XCircle, color: "hsl(0 84% 42%)", bg: "hsl(0 84% 52% / 0.1)", text: `${contracts.filter((c: any) => c.status === "rejected").length} шартнома рад шудааст`, sub: "Ниёз ба мурочиат" },
                  ].filter(Boolean).map((a: any, i: number) => (
                    <div key={i} className="px-5 py-3 flex items-center gap-3">
                      <div style={{ width: 32, height: 32, borderRadius: 10, background: a.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <a.icon style={{ width: 14, height: 14, color: a.color }} />
                      </div>
                      <div>
                        <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>{a.text}</p>
                        <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{a.sub}</p>
                      </div>
                    </div>
                  ))}
                  {kpi.balance === 0 && kpi.submitted === 0 && checkSubmissions.length === 0 && (
                    <div className="px-5 py-8 text-center">
                      <ShieldCheck style={{ width: 24, height: 24, color: "hsl(142 71% 40%)", margin: "0 auto 6px" }} />
                      <p style={{ fontSize: 12, fontWeight: 700, color: "hsl(142 71% 34%)" }}>Ҳама чиз мувофиқ аст</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ════ CONTRACTS TAB ════ */}
        {tab === "contracts" && (
          <div className="px-4 md:px-8 py-5 space-y-4">

            {/* Filter bar */}
            <div className="flex flex-wrap items-center gap-3">
              <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
                <Search style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
                <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Ном, ID ё рақами шартнома…"
                  style={{ width: "100%", height: 36, paddingLeft: 34, paddingRight: 12, borderRadius: 12, fontSize: 12, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))", outline: "none" }} />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[170px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">Ҳама ҳолатҳо</SelectItem>
                  {Object.entries(STATUS_CFG).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={riskFilter} onValueChange={setRiskFilter}>
                <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[140px]" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">Ҳама хатарҳо</SelectItem>
                  {["Паст", "Миёна", "Баланд"].map(r => <SelectItem key={r} value={r} className="text-xs">{r}</SelectItem>)}
                </SelectContent>
              </Select>
              {(search || statusFilter !== "all" || riskFilter !== "all") && (
                <button onClick={() => { setSearch(""); setStatusFilter("all"); setRiskFilter("all"); }} className="h-9 px-3 rounded-xl text-[11px] font-bold flex items-center gap-1.5" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))", background: "hsl(var(--card))" }}>
                  <X style={{ width: 12, height: 12 }} /> Тоза
                </button>
              )}
              <span style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--muted-foreground))", marginLeft: "auto" }}>{filtered.length} шартнома</span>
              <button onClick={() => exportExcel(filtered)} className="h-9 px-3 rounded-xl text-[11px] font-bold flex items-center gap-1.5" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))", background: "hsl(var(--card))" }}>
                <Download style={{ width: 12, height: 12 }} /> Excel
              </button>
            </div>

            {/* Contract rows */}
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              {isLoading ? (
                <div className="py-16 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <div className="inline-block w-5 h-5 border-2 rounded-full animate-spin mb-3" style={{ borderColor: "hsl(var(--border))", borderTopColor: "hsl(221 83% 53%)" }} />
                  <p className="text-[12px]">Боргузорӣ…</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-16 text-center">
                  <p style={{ fontSize: 13, fontWeight: 600, color: "hsl(var(--muted-foreground))" }}>Шартнома ёфт нашуд</p>
                </div>
              ) : (
                <>
                  {/* Table header */}
                  <div className="grid items-center gap-x-4 px-4 py-2 text-[9.5px] font-black uppercase tracking-widest"
                    style={{
                      gridTemplateColumns: "minmax(150px,1.2fr) 110px minmax(160px,1.8fr) 64px 90px 88px",
                      background: "hsl(var(--muted)/0.6)",
                      borderBottom: "1px solid hsl(var(--border))",
                      color: "hsl(var(--muted-foreground))"
                    }}>
                    <span>Донишҷӯ</span>
                    <span>Шартнома</span>
                    <span>Пардохт</span>
                    <span>Хатар</span>
                    <span>Ҳолат</span>
                    <span className="text-right">Амалҳо</span>
                  </div>
                  {filtered.map((c: any, idx: number) => {
                    const p   = c.student?.profile;
                    const cfg = scfg(c.status);
                    const Icon = cfg.icon;
                    const rsk = riskOf(c);
                    const pp  = payPct(c.paid_amount, c.amount);
                    const barColor = pp >= 100 ? "hsl(142 71% 45%)" : pp >= 75 ? "hsl(142 71% 50%)" : pp >= 50 ? "hsl(221 83% 53%)" : pp >= 25 ? "hsl(38 92% 44%)" : "hsl(0 84% 50%)";
                    const days = daysSince(c.created_at);
                    return (
                      <div key={c.id}
                        className="grid items-center gap-x-4 px-4 py-2.5 transition-colors hover:bg-[hsl(var(--accent)/0.4)]"
                        style={{
                          gridTemplateColumns: "minmax(150px,1.2fr) 110px minmax(160px,1.8fr) 64px 90px 88px",
                          borderBottom: idx < filtered.length - 1 ? "1px solid hsl(var(--border)/0.5)" : "none",
                          background: idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.4)",
                        }}>

                        {/* Донишҷӯ */}
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0 }}>
                            <AvatarFallback style={{ fontSize: 9, fontWeight: 800, borderRadius: 8, background: cfg.bg, color: cfg.color }}>
                              {initials(p?.last_name, p?.first_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div style={{ minWidth: 0 }}>
                            <p style={{ fontSize: 11.5, fontWeight: 700, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", lineHeight: 1.3 }}>
                              {p?.last_name} {p?.first_name}
                            </p>
                            <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", fontFamily: "monospace", lineHeight: 1.2 }}>
                              {c.student?.student_id_number}
                            </p>
                          </div>
                        </div>

                        {/* Шартнома */}
                        <div>
                          <p style={{ fontSize: 10.5, fontFamily: "monospace", fontWeight: 800, color: "hsl(var(--foreground))", lineHeight: 1.3 }}>
                            {c.contract_number ?? "—"}
                          </p>
                          <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", lineHeight: 1.2 }}>
                            {c.student?.group?.name} · {days}р.
                          </p>
                        </div>

                        {/* Пардохт */}
                        <div>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 3 }}>
                            <span style={{ fontSize: 10, fontWeight: 700, color: "hsl(142 71% 34%)", lineHeight: 1 }}>
                              {fmtN(c.paid_amount)} {c.currency}
                            </span>
                            <span style={{ fontSize: 10, fontWeight: 800, color: barColor, lineHeight: 1 }}>{pp.toFixed(0)}%</span>
                          </div>
                          <div style={{ position: "relative", height: 5, borderRadius: 3, background: "hsl(var(--border))", overflow: "visible" }}>
                            <div style={{ height: "100%", width: `${pp}%`, borderRadius: 3, background: barColor, transition: "width 0.6s ease" }} />
                            {[25, 50, 75].map(m => (
                              <div key={m} style={{ position: "absolute", top: "50%", left: `${m}%`, transform: "translate(-50%,-50%)", width: 4, height: 4, borderRadius: "50%", background: pp >= m ? barColor : "hsl(var(--border))", border: "1px solid hsl(var(--card))", zIndex: 1 }} />
                            ))}
                          </div>
                          {c.balance_amount > 0 && (
                            <p style={{ fontSize: 9, color: "hsl(0 84% 42%)", marginTop: 2, lineHeight: 1 }}>
                              −{fmtN(c.balance_amount)} {c.currency}
                            </p>
                          )}
                        </div>

                        {/* Хатар */}
                        <div>
                          <span style={{
                            display: "inline-block", fontSize: 9, fontWeight: 800,
                            padding: "2px 6px", borderRadius: 5,
                            background: rsk.bg, color: rsk.color,
                            whiteSpace: "nowrap", letterSpacing: "0.02em",
                          }}>{rsk.label}</span>
                        </div>

                        {/* Ҳолат */}
                        <div>
                          <span style={{
                            display: "inline-flex", alignItems: "center", gap: 3,
                            fontSize: 9, fontWeight: 800, padding: "2px 6px", borderRadius: 5,
                            background: cfg.bg, color: cfg.color,
                            border: `1px solid ${cfg.border}`, whiteSpace: "nowrap",
                          }}>
                            <Icon style={{ width: 8, height: 8 }} />
                            {cfg.label.split(" ")[0]}
                          </span>
                        </div>

                        {/* Амалҳо — ERP style */}
                        <div style={{ display: "flex", alignItems: "center", gap: 4, justifyContent: "flex-end" }}>
                          {/* Баррасӣ: icon-only compact */}
                          <button
                            onClick={() => onReview(c)}
                            title={viewActionLabel}
                            style={{
                              display: "inline-flex", alignItems: "center", justifyContent: "center",
                              height: 26, width: 26, borderRadius: 6, flexShrink: 0,
                              border: "1px solid hsl(var(--border))",
                              background: "hsl(var(--background))",
                              color: "hsl(var(--muted-foreground))",
                              cursor: "pointer", transition: "all 0.15s",
                            }}
                            onMouseEnter={e => {
                              e.currentTarget.style.background = "hsl(var(--accent))";
                              e.currentTarget.style.color = "hsl(var(--foreground))";
                              e.currentTarget.style.borderColor = "hsl(var(--border))";
                            }}
                            onMouseLeave={e => {
                              e.currentTarget.style.background = "hsl(var(--background))";
                              e.currentTarget.style.color = "hsl(var(--muted-foreground))";
                              e.currentTarget.style.borderColor = "hsl(var(--border))";
                            }}
                          >
                            <Eye style={{ width: 11, height: 11 }} />
                          </button>
                          {/* Пардохт: solid primary */}
                          {canManage && !readOnly && (
                            <button
                              onClick={() => onPayment(c)}
                              title="Пардохт"
                              style={{
                                display: "inline-flex", alignItems: "center", gap: 4,
                                height: 26, paddingLeft: 10, paddingRight: 10,
                                borderRadius: 6, flexShrink: 0, border: "none",
                                background: "hsl(221 83% 53%)",
                                color: "#fff",
                                fontSize: 10, fontWeight: 700,
                                cursor: "pointer", transition: "all 0.15s",
                                whiteSpace: "nowrap",
                              }}
                              onMouseEnter={e => { e.currentTarget.style.background = "hsl(221 83% 47%)"; }}
                              onMouseLeave={e => { e.currentTarget.style.background = "hsl(221 83% 53%)"; }}
                            >
                              <CreditCard style={{ width: 10, height: 10 }} />
                              Пардохт
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        )}

        {/* ════ CHECKS TAB ════ */}
        {tab === "checks" && (
          <div className="px-4 md:px-8 py-5">
            <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
              <div className="px-5 py-3.5 flex items-center justify-between" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-2">
                  <ReceiptText style={{ width: 13, height: 13, color: "hsl(var(--muted-foreground))" }} />
                  <p style={{ fontSize: 12, fontWeight: 800, color: "hsl(var(--foreground))" }}>Чеки пардохтҳо барои тасдиқ</p>
                </div>
                {checkSubmissions.length > 0 && <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 20, background: "hsl(0 84% 52% / 0.1)", color: "hsl(0 84% 42%)" }}>{checkSubmissions.length} интизорӣ</span>}
              </div>
              {checkSubmissions.length === 0 ? (
                <div className="py-16 flex flex-col items-center gap-3">
                  <CheckCircle2 style={{ width: 28, height: 28, color: "hsl(142 71% 45%)" }} />
                  <p style={{ fontSize: 13, fontWeight: 700, color: "hsl(142 71% 34%)" }}>Ҳама чекҳо баррасӣ шудаанд</p>
                </div>
              ) : checkSubmissions.map((ch: any, idx: number) => {
                const cc = CHECK_CFG[ch.status] ?? CHECK_CFG.submitted;
                return (
                  <div key={ch.id} className="px-5 py-3.5 flex items-center gap-4" style={{ borderBottom: idx < checkSubmissions.length - 1 ? "1px solid hsl(var(--border)/0.4)" : "none", background: idx % 2 === 0 ? "hsl(var(--background))" : "hsl(var(--card)/0.5)" }}>
                    <Avatar style={{ width: 34, height: 34, borderRadius: 10, flexShrink: 0 }}>
                      <AvatarFallback style={{ fontSize: 10, fontWeight: 800, borderRadius: 10, background: cc.bg, color: cc.color }}>{initials(ch.student?.profile?.last_name, ch.student?.profile?.first_name)}</AvatarFallback>
                    </Avatar>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 12.5, fontWeight: 700, color: "hsl(var(--foreground))" }}>{ch.student?.profile?.last_name} {ch.student?.profile?.first_name}</p>
                      <p style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))" }}>{ch.student?.student_id_number} · {ch.student?.faculty?.name_tg}</p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p style={{ fontSize: 12, fontWeight: 800, color: "hsl(var(--foreground))" }}>#{ch.check_number}</p>
                      <p style={{ fontSize: 11, fontWeight: 700, color: cc.color }}>{fmtN(ch.amount)} {ch.currency}</p>
                    </div>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: "3px 8px", borderRadius: 8, background: cc.bg, color: cc.color, whiteSpace: "nowrap", flexShrink: 0 }}>{cc.label}</span>
                    <p style={{ fontSize: 10, fontFamily: "monospace", color: "hsl(var(--muted-foreground))", flexShrink: 0 }}>{new Date(ch.created_at).toLocaleDateString("ru-RU")}</p>
                    <button onClick={() => onCheckApproval(ch)} className="flex items-center gap-1 h-7 px-3 rounded-lg text-[11px] font-bold flex-shrink-0"
                      style={{ border: "1px solid hsl(221 83% 53% / 0.3)", background: "hsl(221 83% 53% / 0.08)", color: "hsl(221 83% 53%)" }}>
                      <Eye style={{ width: 11, height: 11 }} /> Кушодан
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Дар Read-Only Contract Center ин диалогҳои навишт ҳеҷ гоҳ рендер намешаванд */}
      {!readOnly && <>
      {/* Review dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={() => setReviewDialog(null)}>
        <DialogContent className="[&>button]:hidden p-0 overflow-hidden" style={{ maxWidth: 420, borderRadius: 16, border: "1px solid hsl(var(--border))" }}>
          <DialogHeader style={{ backgroundColor: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))", padding: "18px 22px" }}>
            <DialogTitle className="flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))", fontSize: 15, fontWeight: 700 }}>
              <div style={{ padding: "5px 6px", borderRadius: 8, background: "hsl(221 83% 53% / 0.1)" }}>
                <Eye style={{ width: 14, height: 14, color: "hsl(221 83% 53%)" }} />
              </div>
              Баррасии шартнома
            </DialogTitle>
          </DialogHeader>

          {reviewDialog && (
            <div className="p-5 space-y-4" style={{ background: "hsl(var(--card))" }}>
              {/* Иттилооти донишҷӯ */}
              <div style={{ padding: "12px 14px", borderRadius: 10, background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
                  <div>
                    <p style={{ fontSize: 14, fontWeight: 800, color: "hsl(var(--foreground))", lineHeight: 1.3 }}>
                      {reviewDialog.student?.profile?.last_name} {reviewDialog.student?.profile?.first_name}
                    </p>
                    <p style={{ fontSize: 10.5, color: "hsl(var(--muted-foreground))", fontFamily: "monospace", marginTop: 2 }}>
                      {reviewDialog.contract_number} · {reviewDialog.student?.group?.name}
                    </p>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <span style={{ fontSize: 9, fontWeight: 800, padding: "2px 7px", borderRadius: 5, background: (scfg(reviewDialog.status)).bg, color: (scfg(reviewDialog.status)).color }}>
                      {(scfg(reviewDialog.status)).label}
                    </span>
                  </div>
                </div>
                {/* Прогресс молиявӣ */}
                <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div style={{ padding: "8px 10px", borderRadius: 7, background: "hsl(142 71% 45% / 0.1)", border: "1px solid hsl(142 71% 45% / 0.2)" }}>
                    <p style={{ fontSize: 9.5, fontWeight: 600, color: "hsl(142 71% 34%)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 2 }}>Пардохт шудааст</p>
                    <p style={{ fontSize: 13, fontWeight: 800, color: "hsl(142 71% 34%)", fontFamily: "monospace" }}>{fmtN(reviewDialog.paid_amount)} {reviewDialog.currency}</p>
                  </div>
                  <div style={{ padding: "8px 10px", borderRadius: 7, background: "hsl(0 84% 52% / 0.08)", border: "1px solid hsl(0 84% 52% / 0.2)" }}>
                    <p style={{ fontSize: 9.5, fontWeight: 600, color: "hsl(0 84% 42%)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 2 }}>Бақия</p>
                    <p style={{ fontSize: 13, fontWeight: 800, color: "hsl(0 84% 42%)", fontFamily: "monospace" }}>{fmtN(reviewDialog.balance_amount)} {reviewDialog.currency}</p>
                  </div>
                </div>
                {/* Progress bar */}
                {(() => {
                  const pp = payPct(reviewDialog.paid_amount, reviewDialog.amount);
                  const bc = pp >= 90 ? "hsl(142 71% 45%)" : pp >= 50 ? "hsl(221 83% 53%)" : "hsl(0 84% 50%)";
                  return (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))" }}>Умумӣ: {fmtN(reviewDialog.amount)} {reviewDialog.currency}</span>
                        <span style={{ fontSize: 9.5, fontWeight: 800, color: bc }}>{pp.toFixed(0)}%</span>
                      </div>
                      <div style={{ height: 5, borderRadius: 3, background: "hsl(var(--border))" }}>
                        <div style={{ height: "100%", width: `${pp}%`, borderRadius: 3, background: bc, transition: "width 0.5s" }} />
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Ҳолати нав — visual status chips */}
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Ҳолати нав</p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {(["verified", "submitted", "not_submitted", "rejected"] as const).map(s => {
                    const cfg = STATUS_CFG[s];
                    const active = newStatus === s;
                    const SIcon = cfg.icon;
                    return (
                      <button key={s} type="button" onClick={() => setNewStatus(s)}
                        style={{
                          display: "flex", alignItems: "center", gap: 7,
                          padding: "8px 11px", borderRadius: 8, cursor: "pointer",
                          border: `1.5px solid ${active ? cfg.border : "hsl(var(--border))"}`,
                          background: active ? cfg.bg : "hsl(var(--background))",
                          transition: "all 0.15s",
                        }}>
                        <SIcon style={{ width: 12, height: 12, color: active ? cfg.color : "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                        <span style={{ fontSize: 11, fontWeight: 700, color: active ? cfg.color : "hsl(var(--foreground))", whiteSpace: "nowrap" }}>
                          {cfg.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Buttons */}
              <div style={{ display: "flex", gap: 8, paddingTop: 2 }}>
                <button onClick={() => setReviewDialog(null)}
                  style={{
                    flex: 1, height: 40, borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer",
                    border: "1px solid hsl(var(--border))", background: "hsl(var(--background))", color: "hsl(var(--foreground))",
                  }}>
                  Бекор
                </button>
                <button
                  onClick={() => updateStatus.mutate({ id: reviewDialog.id, status: newStatus, notes: reviewNote })}
                  disabled={updateStatus.isPending}
                  style={{
                    flex: 2, height: 40, borderRadius: 10, fontSize: 13, fontWeight: 800, cursor: "pointer",
                    border: "none", background: "hsl(221 83% 53%)", color: "#fff",
                    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
                    opacity: updateStatus.isPending ? 0.7 : 1, transition: "opacity 0.15s",
                  }}>
                  {updateStatus.isPending
                    ? <><Loader2 style={{ width: 13, height: 13 }} className="animate-spin" /> Сабт шуда...</>
                    : <><CheckCircle2 style={{ width: 13, height: 13 }} /> Тасдиқ кун</>}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <PaymentDialog contract={paymentDialogContract} open={!!paymentDialogContract} onOpenChange={(o: boolean) => !o && setPaymentDialogContract(null)} />
      <CheckApprovalDialog submission={checkApprovalDialog} open={!!checkApprovalDialog} onOpenChange={(o: boolean) => !o && setCheckApprovalDialog(null)} onStatusChange={() => qc.invalidateQueries({ queryKey: ["check-submissions"] })} />
      </>}
    </div>
  );
}

/* ── Tiny shared stat ── */
function FStat({ label, value, color, icon: Icon }: { label: string; value: string; color: string; icon: React.ElementType }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ width: 32, height: 32, borderRadius: 10, background: `${color}18`, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon style={{ width: 14, height: 14, color }} />
      </div>
      <div>
        <p style={{ fontSize: 14, fontWeight: 900, color, lineHeight: 1 }}>{value}</p>
        <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>{label}</p>
      </div>
    </div>
  );
}
