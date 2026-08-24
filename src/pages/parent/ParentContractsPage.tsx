import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { FileCheck, DollarSign, CheckCircle2, AlertCircle, Hash, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { useParentChildren, childName } from "./parentData";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  active:    { label: "Фаъол",          color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  paid:      { label: "Пардохтшуда",    color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  overdue:   { label: "Мӯҳлат гузашта", color: "hsl(0 72% 44%)",   bg: "hsl(0 78% 52% / 0.1)" },
  inactive:  { label: "Ғайрифаъол",     color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
  submitted: { label: "Пешниҳодшуда",   color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)" },
};

export default function ParentContractsPage() {
  const navigate = useNavigate();
  const { children, studentIds, loading: childrenLoading } = useParentChildren();

  const { data: contracts = [], isLoading: contractsLoading } = useQuery({
    queryKey: ["parent-contracts", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("student_contracts")
        .select("id, student_id, status, amount, paid_amount, balance_amount, currency, contract_number, created_at")
        .in("student_id", studentIds)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const isLoading = childrenLoading || (studentIds.length > 0 && contractsLoading);

  const studentName = (sid: string) => childName(children.find((c) => c.id === sid));

  const totalAmount = (contracts as any[]).reduce((acc: number, c: any) => acc + (Number(c.amount) || 0), 0);
  const totalPaid   = (contracts as any[]).reduce((acc: number, c: any) => acc + (Number(c.paid_amount) || 0), 0);
  const totalDebt   = (contracts as any[]).reduce((acc: number, c: any) => acc + (Number(c.balance_amount) || 0), 0);

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Шартномаи таълим</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолати пардохт ва шартномаи таҳсили фарзанд</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[68px] rounded-2xl" />)}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : (contracts as any[]).length === 0 ? (
        <div className="rounded-2xl py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <FileCheck className="h-9 w-9" style={{ color: "hsl(var(--muted-foreground))" }} />
          <div className="text-center space-y-1">
            <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Шартнома мавҷуд нест</p>
            <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Барои фарзандони шумо шартномаи пардохт ёфт нашуд</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: DollarSign,   label: "Маблағи умумӣ",   value: totalAmount, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
              { icon: CheckCircle2, label: "Пардохтшуда",     value: totalPaid,   color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
              { icon: AlertCircle,  label: "Қарзи боқимонда", value: totalDebt,   color: "hsl(0 72% 44%)",   bg: "hsl(0 78% 52% / 0.1)" },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
                  <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                    {s.value.toLocaleString()} <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>TJS</span>
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-4 py-3.5 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2.5">
                <FileCheck className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <h3 className="text-[13.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Шартномаҳо</h3>
              </div>
              <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{(contracts as any[]).length} шартнома</span>
            </div>

            <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {(contracts as any[]).map((c: any) => {
                const cfg = STATUS_CONFIG[c.status] ?? { label: c.status, color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" };
                const debtAmt = Number(c.balance_amount) || 0;
                return (
                  <div
                    key={c.id}
                    onClick={() => navigate(`/parent/contracts/${c.id}`)}
                    className="px-4 py-3.5 transition-colors cursor-pointer flex items-center gap-3"
                    onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                  >
                    <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Hash className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                          <span className="font-mono text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{c.contract_number ?? "—"}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg" style={{ background: cfg.bg, color: cfg.color }}>{cfg.label}</span>
                        </div>
                        <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                          {studentName(c.student_id)} · {c.created_at ? format(new Date(c.created_at), "dd.MM.yyyy") : "—"}
                        </p>
                      </div>
                      <div className="flex items-center gap-6 flex-wrap">
                        <div className="text-right">
                          <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Умумӣ</p>
                          <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{Number(c.amount || 0).toLocaleString()} {c.currency ?? "TJS"}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Пардохт</p>
                          <p className="text-[13px] font-bold" style={{ color: "hsl(160 68% 30%)" }}>{Number(c.paid_amount || 0).toLocaleString()}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Қарз</p>
                          <p className="text-[13px] font-bold" style={{ color: debtAmt > 0 ? "hsl(0 72% 44%)" : "hsl(var(--muted-foreground))" }}>{debtAmt.toLocaleString()}</p>
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
