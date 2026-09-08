import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, CheckCircle2, XCircle, Clock, AlertTriangle, Printer, Upload, History, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { CheckUploadDialog } from "@/components/finance/CheckUploadDialog";
import { cn } from "@/lib/utils";

const STATUS_CFG: Record<string, { badge: string; label: string; icon: React.ElementType }> = {
  not_submitted: { badge: "nx-badge-amber", label: "Пешниҳод нашудааст", icon: Clock },
  submitted: { badge: "nx-badge-indigo", label: "Пешниҳод шудааст", icon: Clock },
  pending: { badge: "nx-badge-amber", label: "Дар интизор", icon: Clock },
  verified: { badge: "nx-badge-emerald", label: "Тасдиқ шудааст", icon: CheckCircle2 },
  paid: { badge: "nx-badge-emerald", label: "Пардохта шудааст", icon: CheckCircle2 },
  rejected: { badge: "nx-badge-rose", label: "Рад шудааст", icon: XCircle },
};
const CHECK_CFG: Record<string, { badge: string; label: string }> = {
  submitted: { badge: "nx-badge-indigo", label: "Фиристода шудааст" },
  under_review: { badge: "nx-badge-amber", label: "Дар баррасӣ" },
  approved: { badge: "nx-badge-emerald", label: "Тасдиқ шудааст" },
  rejected: { badge: "nx-badge-rose", label: "Рад шудааст" },
};
const scfg = (s: string) => STATUS_CFG[s] ?? STATUS_CFG.not_submitted;
const fmtN = (n?: number | null) => (n ?? 0).toLocaleString("ru-RU");
const payPct = (paid?: number | null, total?: number | null) => (!total || total <= 0 ? 0 : Math.min(100, ((paid ?? 0) / total) * 100));

export default function StudentContractsPage() {
  const { user } = useAuth();
  const [checkUploadContract, setCheckUploadContract] = useState<any>(null);

  const { data: currentYear } = useQuery({
    queryKey: ["scp-current-year"],
    queryFn: async () => (await supabase.from("academic_years").select("*").eq("is_current", true).maybeSingle()).data,
  });

  const { data: myStudent } = useQuery({
    queryKey: ["scp-student", user?.id],
    enabled: !!user?.id,
    queryFn: async () => (await supabase.from("students").select("id").eq("user_id", user!.id).maybeSingle()).data,
  });

  const { data: myContract } = useQuery({
    queryKey: ["scp-contract", myStudent?.id, currentYear?.id],
    enabled: !!myStudent?.id && !!currentYear?.id,
    queryFn: async () => {
      // "changer:profiles!contract_status_history_changed_by_fkey" (the
      // original query on the shared ContractsPage.tsx) 400s live — that FK
      // exists in a migration file but PostgREST's schema cache doesn't
      // know it (confirmed: generated types.ts also only lists
      // contract_status_history_contract_id_fkey). The changer's name was
      // never actually rendered anywhere in this view, so it's dropped
      // rather than worked around.
      const { data, error } = await supabase
        .from("student_contracts")
        .select("*, history:contract_status_history(*)")
        .eq("student_id", myStudent!.id)
        .eq("academic_year_id", currentYear!.id)
        .maybeSingle();
      if (error) toast.error("Хатогӣ ҳангоми боргирии шартнома: " + error.message);
      return data;
    },
  });

  // Every other year's contract — the card above only ever shows the
  // current academic year's, so without this a student who's already paid
  // off a prior year has no way to see that history on this page at all.
  const { data: pastContracts = [] } = useQuery({
    queryKey: ["scp-past-contracts", myStudent?.id, currentYear?.id],
    enabled: !!myStudent?.id && !!currentYear?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select("*, academic_year:academic_years(name)")
        .eq("student_id", myStudent!.id)
        .neq("academic_year_id", currentYear!.id)
        .order("created_at", { ascending: false });
      if (error) toast.error("Хатогӣ ҳангоми боргирии шартномаҳои пешина: " + error.message);
      return data ?? [];
    },
  });

  const { data: myCheckSubmissions = [] } = useQuery({
    queryKey: ["scp-checks", myStudent?.id],
    enabled: !!myStudent?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("check_submissions")
        .select("*, contract:student_contracts(id, contract_number)")
        .eq("student_id", myStudent!.id)
        .order("created_at", { ascending: false });
      if (error) toast.error("Хатогӣ ҳангоми боргирии чекҳо: " + error.message);
      return data ?? [];
    },
  });

  const cfg = scfg(myContract?.status ?? "not_submitted");
  const StatusIcon = cfg.icon;
  const p = payPct(myContract?.paid_amount, myContract?.amount);

  const printContract = () => {
    const el = document.getElementById("contract-print-area");
    if (!el) return;
    const win = window.open("", "_blank", "width=800,height=600");
    if (!win) return;
    win.document.write(`<html><head><title>Шартномаи таҳсил</title><style>body{font-family:Arial,sans-serif;padding:40px;color:#111}.header{text-align:center;border-bottom:2px solid #4f46e5;padding-bottom:20px;margin-bottom:30px}.header h1{font-size:22px;font-weight:bold;color:#4f46e5;margin:0}.row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #f0f0f0;font-size:14px}.label{color:#666}.value{font-weight:bold}.stamp{margin:30px auto;width:120px;height:120px;border:3px dashed #4f46e5;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#4f46e5;font-weight:bold;font-size:11px;text-align:center}.footer{margin-top:40px;text-align:center;font-size:11px;color:#999}</style></head><body>${el.innerHTML}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 500);
  };

  return (
    <div className="space-y-5 max-w-6xl w-full mx-auto">
      <div id="contract-print-area" style={{ display: "none" }}>
        <div className="header"><h1>ШАРТНОМАИ ТАҲСИЛ</h1><p>Донишгоҳи давлатӣ • Шӯъбаи молия</p>{myContract?.contract_number && <p>Рақам: <strong>{myContract.contract_number}</strong></p>}</div>
        <div className="row"><span className="label">Ҳолат:</span><span className="value">{cfg.label}</span></div>
        <div className="row"><span className="label">Маблағи умумӣ:</span><span className="value">{fmtN(myContract?.amount)} {myContract?.currency}</span></div>
        <div className="row"><span className="label">Пардохт шудааст:</span><span className="value">{fmtN(myContract?.paid_amount)} {myContract?.currency}</span></div>
        <div className="row"><span className="label">Бақия:</span><span className="value">{fmtN(myContract?.balance_amount)} {myContract?.currency}</span></div>
        <div className="stamp">ТАСДИҚ<br />ЗАМДЕКАН</div>
        <div className="footer">Санаи чоп: {new Date().toLocaleDateString("tg-TJ")} • Smart UMS</div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap nx-fade-up">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl nx-accent-rose flex items-center justify-center">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Шартномаи таҳсил</p>
            <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Молия ва шартнома</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("nx-badge gap-1.5", cfg.badge)}>
            <StatusIcon className="h-3 w-3" /> {cfg.label}
          </span>
          {myContract && (
            <button
              onClick={printContract}
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl text-[11px] font-bold"
              style={{ border: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.6)", color: "hsl(var(--nx-t2))" }}
            >
              <Printer className="h-3 w-3" /> Чоп
            </button>
          )}
        </div>
      </div>

      {!myContract ? (
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 nx-fade-up">
          <CreditCard className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-semibold" style={{ color: "hsl(var(--nx-t2))" }}>Шартнома ҳанӯз пайдо нашудааст</p>
          <p className="text-[12px]" style={{ color: "hsl(var(--nx-t4))" }}>Лутфан бо раёсат тамос гиред</p>
        </div>
      ) : (
        <>
          <div className="nx-card overflow-hidden nx-fade-up">
            <div className="px-6 py-5" style={{ background: "var(--gradient-primary)" }}>
              <p className="text-[11px] font-bold uppercase tracking-wide mb-1 text-white/70">Маблағи умумии шартнома</p>
              <p className="text-white font-black text-[30px] leading-none">
                {fmtN(myContract.amount)}<span className="text-[14px] font-medium ml-1.5 text-white/80">{myContract.currency}</span>
              </p>
              {myContract.contract_number && <p className="text-[11px] font-mono mt-1.5 text-white/65">Рақам: {myContract.contract_number}</p>}
            </div>
            <div className="px-6 py-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-black uppercase tracking-wide" style={{ color: "hsl(var(--nx-t4))" }}>Пардохти умумӣ</span>
                <span className="text-[16px] font-black" style={{ color: p >= 100 ? "hsl(var(--nx-emerald))" : "hsl(var(--nx-t1))" }}>{p.toFixed(0)}%</span>
              </div>
              <div className="nx-progress-track mb-1.5">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${p}%`, background: p >= 100 ? "hsl(var(--nx-emerald))" : p >= 50 ? "hsl(var(--nx-indigo))" : "hsl(var(--nx-amber))" }} />
              </div>
              <p className="text-[11px] mb-4" style={{ color: "hsl(var(--nx-t4))" }}>
                {p >= 100
                  ? "Шумо тамоми маблағи шартномаро пардохтед"
                  : `То пардохти пурра ${fmtN(myContract.balance_amount)} ${myContract.currency} боқӣ мондааст`}
              </p>
              <div className="grid grid-cols-2 gap-4 pt-4" style={{ borderTop: "1px solid hsl(var(--nx-line))" }}>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wide mb-1 flex items-center gap-1" style={{ color: "hsl(var(--nx-t4))" }}>
                    <CheckCircle2 className="h-3 w-3" style={{ color: "hsl(var(--nx-emerald))" }} /> Пардохт шудааст
                  </p>
                  <p className="text-[15px] font-bold" style={{ color: "hsl(var(--nx-emerald))" }}>{fmtN(myContract.paid_amount)} {myContract.currency}</p>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wide mb-1 flex items-center gap-1" style={{ color: "hsl(var(--nx-t4))" }}>
                    <AlertTriangle className="h-3 w-3" style={{ color: myContract.balance_amount > 0 ? "hsl(var(--nx-rose))" : "hsl(var(--nx-emerald))" }} /> Бақияи пардохт
                  </p>
                  <p className="text-[15px] font-bold" style={{ color: myContract.balance_amount > 0 ? "hsl(var(--nx-rose))" : "hsl(var(--nx-emerald))" }}>
                    {fmtN(myContract.balance_amount)} {myContract.currency}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div
            className="rounded-2xl px-5 py-4 flex items-center justify-between gap-4 flex-wrap nx-fade-up"
            style={
              myContract.balance_amount > 0
                ? { background: "hsl(var(--nx-indigo) / 0.06)", border: "1px solid hsl(var(--nx-indigo) / 0.2)" }
                : { background: "hsl(var(--nx-emerald) / 0.06)", border: "1px solid hsl(var(--nx-emerald) / 0.2)" }
            }
          >
            <div className="flex items-center gap-3">
              <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", myContract.balance_amount > 0 ? "nx-accent-indigo" : "nx-accent-emerald")}>
                {myContract.balance_amount > 0 ? <Upload className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              </div>
              <div>
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>
                  {myContract.balance_amount > 0 ? "Фиристодани чеки пардохт" : "Тамоми маблағ пардохта шудааст"}
                </p>
                <p className="text-[11px]" style={{ color: "hsl(var(--nx-t3))" }}>
                  {myContract.balance_amount > 0 ? "Чеки бонкиро барои тасдиқи муовин-декан фиристед" : "Ба шумо ягон пардохти иловагӣ лозим нест"}
                </p>
              </div>
            </div>
            {myContract.balance_amount > 0 && (
              <button
                onClick={() => setCheckUploadContract(myContract)}
                className="flex-shrink-0 h-9 px-4 rounded-xl text-[12px] font-bold text-white transition-transform hover:scale-[1.02]"
                style={{ background: "var(--gradient-primary)" }}
              >
                Чек фиристед
              </button>
            )}
          </div>

          <div className="nx-card overflow-hidden nx-fade-up">
            <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}>
              <History className="h-3.5 w-3.5" style={{ color: "hsl(var(--nx-t3))" }} />
              <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>Таърихи ҳолат</p>
            </div>
            {!myContract.history?.length ? (
              <p className="px-5 py-6 text-[12px]" style={{ color: "hsl(var(--nx-t4))" }}>Таърих мавҷуд нест</p>
            ) : (
              <div className="px-5 py-4">
                {myContract.history.map((h: any, hi: number) => {
                  const hc = scfg(h.to_status);
                  const HI = hc.icon;
                  const isLast = hi === myContract.history.length - 1;
                  return (
                    <div key={h.id} className="relative flex gap-3 pb-5 last:pb-0">
                      {!isLast && (
                        <div className="absolute left-4 top-8 bottom-0 w-px" style={{ background: "hsl(var(--nx-line))" }} />
                      )}
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 z-10"
                        style={{ background: "hsl(var(--nx-overlay))", border: "1px solid hsl(var(--nx-line))" }}
                      >
                        <HI className="h-3.5 w-3.5" style={{ color: "hsl(var(--nx-t2))" }} />
                      </div>
                      <div className="flex-1 min-w-0 pt-0.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className={cn("nx-badge", hc.badge)}>{hc.label}</span>
                          <p className="text-[10px] font-mono" style={{ color: "hsl(var(--nx-t4))" }}>{new Date(h.created_at).toLocaleDateString("ru-RU")}</p>
                        </div>
                        {h.notes && <p className="text-[11px] mt-1.5" style={{ color: "hsl(var(--nx-t3))" }}>{h.notes}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="nx-card overflow-hidden nx-fade-up">
            <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}>
              <ReceiptText className="h-3.5 w-3.5" style={{ color: "hsl(var(--nx-t3))" }} />
              <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>Таърихи чеки пардохтҳо · {myCheckSubmissions.length}</p>
            </div>
            {myCheckSubmissions.length === 0 ? (
              <p className="px-5 py-6 text-[12px]" style={{ color: "hsl(var(--nx-t4))" }}>Чек ҳанӯз фиристода нашудааст</p>
            ) : (
              <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>
                {(myCheckSubmissions as any[]).map((ch) => {
                  const cc = CHECK_CFG[ch.status] ?? CHECK_CFG.submitted;
                  return (
                    <div key={ch.id} className="px-5 py-3 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--nx-overlay) / 0.6)" }}>
                        <ReceiptText className="h-3.5 w-3.5" style={{ color: "hsl(var(--nx-t2))" }} />
                      </div>
                      <div className="flex-1">
                        <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>Чек #{ch.check_number} · {fmtN(ch.amount)} {ch.currency}</p>
                        {ch.bank_name && <p className="text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>{ch.bank_name}</p>}
                        {ch.rejection_reason && <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--nx-rose))" }}>Сабаб: {ch.rejection_reason}</p>}
                      </div>
                      <div className="text-right">
                        <span className={cn("nx-badge", cc.badge)}>{cc.label}</span>
                        <p className="text-[10px] font-mono mt-1" style={{ color: "hsl(var(--nx-t4))" }}>{new Date(ch.created_at).toLocaleDateString("ru-RU")}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {pastContracts.length > 0 && (
        <div className="nx-card overflow-hidden nx-fade-up">
          <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--nx-line))", background: "hsl(var(--nx-overlay) / 0.4)" }}>
            <History className="h-3.5 w-3.5" style={{ color: "hsl(var(--nx-t3))" }} />
            <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>Шартномаҳои солҳои пешина</p>
          </div>
          <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>
            {(pastContracts as any[]).map((c) => {
              const pc = scfg(c.status);
              const PcIcon = pc.icon;
              const pct = payPct(c.paid_amount, c.amount);
              return (
                <div key={c.id} className="px-5 py-3.5 flex items-center gap-3 flex-wrap">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--nx-overlay) / 0.6)" }}>
                    <PcIcon className="h-4 w-4" style={{ color: "hsl(var(--nx-t2))" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold" style={{ color: "hsl(var(--nx-t1))" }}>
                      {c.academic_year?.name ?? "—"}
                      {c.contract_number && <span className="font-mono font-normal" style={{ color: "hsl(var(--nx-t4))" }}> · {c.contract_number}</span>}
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>
                      {fmtN(c.paid_amount)} / {fmtN(c.amount)} {c.currency} ({pct.toFixed(0)}%)
                    </p>
                  </div>
                  <span className={cn("nx-badge", pc.badge)}>{pc.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <CheckUploadDialog
        contract={checkUploadContract}
        open={!!checkUploadContract}
        onOpenChange={(o: boolean) => !o && setCheckUploadContract(null)}
      />
    </div>
  );
}
