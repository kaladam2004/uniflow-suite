import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { FileCheck, DollarSign, TrendingDown, CheckCircle2, AlertCircle, Hash } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  active:   { label: "Фаъол",          color: "emerald" },
  paid:     { label: "Пардохтшуда",    color: "blue"    },
  overdue:  { label: "Мӯҳлат гузашта", color: "rose"    },
  inactive: { label: "Ғайрифаъол",     color: "slate"   },
  submitted:{ label: "Пешниҳодшуда",   color: "amber"   },
};

export default function ParentContractsPage() {
  const { user } = useAuth();

  const { data: links = [] } = useQuery({
    queryKey: ["parent-students", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("parent_students")
        .select("student_id")
        .eq("parent_id", user!.id);
      return data ?? [];
    },
  });

  const studentIds = (links as any[]).map((l) => l.student_id);

  const { data: students = [] } = useQuery({
    queryKey: ["parent-children-profiles", studentIds.join(",")],
    enabled: studentIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("id, profile:profiles(first_name, last_name)")
        .in("id", studentIds);
      return data ?? [];
    },
  });

  const { data: contracts = [], isLoading } = useQuery({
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

  const studentName = (sid: string) => {
    const s = (students as any[]).find((st: any) => st.id === sid);
    return s ? `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim() : "—";
  };

  const totalAmount = (contracts as any[]).reduce((acc: number, c: any) => acc + (Number(c.amount) || 0), 0);
  const totalPaid   = (contracts as any[]).reduce((acc: number, c: any) => acc + (Number(c.paid_amount) || 0), 0);
  const totalDebt   = (contracts as any[]).reduce((acc: number, c: any) => acc + (Number(c.balance_amount) || 0), 0);

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1200px] mx-auto space-y-8 px-6 pb-16">

        {/* Header */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-200 p-8 shadow-sm flex items-center gap-6">
          <div className="absolute top-0 right-0 w-64 h-64 bg-amber-50 rounded-full blur-3xl pointer-events-none transform translate-x-1/2 -translate-y-1/2" />
          <div className="w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center bg-amber-600">
            <FileCheck className="h-7 w-7 text-white" />
          </div>
          <div className="relative z-10">
            <div className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-100 text-[10px] font-black text-amber-700 uppercase tracking-widest inline-flex mb-1">
              Волидайн
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Шартномаи таълим</h1>
            <p className="text-sm text-slate-500 mt-0.5">Ҳолати пардохт ва шартномаи таҳсили фарзанд</p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 rounded-[2rem]" />
            <Skeleton className="h-64 rounded-[2rem]" />
          </div>
        ) : (contracts as any[]).length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-slate-200 bg-white rounded-[2rem]">
            <div className="w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center mb-6">
              <FileCheck className="h-8 w-8 text-amber-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Шартнома мавҷуд нест</h3>
            <p className="text-sm text-slate-500 max-w-sm">Фарзандонгона шартномаи пардохт ёфт нашуд.</p>
          </div>
        ) : (
          <>
            {/* Summary stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { icon: DollarSign,   label: "Маблағи умумӣ",  value: totalAmount, color: "slate",   suffix: " TJS" },
                { icon: CheckCircle2, label: "Пардохтшуда",    value: totalPaid,   color: "emerald", suffix: " TJS" },
                { icon: AlertCircle,  label: "Қарзи боқимонда",value: totalDebt,   color: "rose",    suffix: " TJS" },
              ].map(({ icon: Icon, label, value, color, suffix }) => (
                <PremiumCard key={label} className={cn(
                  "p-5 border flex items-center gap-4",
                  color === "emerald" ? "border-emerald-100" :
                  color === "rose"    ? "border-rose-100" :
                  "border-slate-100"
                )}>
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0",
                    color === "emerald" ? "bg-emerald-100" :
                    color === "rose"    ? "bg-rose-100" :
                    "bg-slate-100"
                  )}>
                    <Icon className={cn(
                      "h-6 w-6",
                      color === "emerald" ? "text-emerald-600" :
                      color === "rose"    ? "text-rose-600" :
                      "text-slate-600"
                    )} />
                  </div>
                  <div>
                    <p className={cn(
                      "text-2xl font-black",
                      color === "emerald" ? "text-emerald-700" :
                      color === "rose"    ? "text-rose-700" :
                      "text-slate-800"
                    )}>
                      {value.toLocaleString()}<span className="text-sm font-bold text-slate-400">{suffix}</span>
                    </p>
                    <p className="text-xs text-slate-500 font-semibold">{label}</p>
                  </div>
                </PremiumCard>
              ))}
            </div>

            {/* Contracts list */}
            <PremiumCard className="border border-slate-100">
              <div className="px-6 pt-6 pb-4 border-b border-slate-100">
                <h2 className="text-lg font-black text-slate-900">Шартномаҳо</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {(contracts as any[]).map((c: any, i: number) => {
                  const cfg = STATUS_CONFIG[c.status] ?? { label: c.status, color: "slate" };
                  const debtAmt = Number(c.balance_amount) || 0;
                  return (
                    <motion.div
                      key={c.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="px-6 py-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Hash className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                            <span className="font-mono text-sm font-bold text-slate-700">{c.contract_number ?? "—"}</span>
                            <Badge className={cn(
                              "font-bold text-[10px] border-none",
                              cfg.color === "emerald" ? "bg-emerald-50 text-emerald-700" :
                              cfg.color === "blue"    ? "bg-blue-50 text-blue-700" :
                              cfg.color === "rose"    ? "bg-rose-50 text-rose-700" :
                              cfg.color === "amber"   ? "bg-amber-50 text-amber-700" :
                              "bg-slate-100 text-slate-600"
                            )}>
                              {cfg.label}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500">{studentName(c.student_id)} · {c.created_at ? format(new Date(c.created_at), "dd.MM.yyyy") : "—"}</p>
                        </div>
                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Умумӣ</p>
                            <p className="font-black text-slate-700">{Number(c.amount || 0).toLocaleString()} {c.currency ?? "TJS"}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Пардохт</p>
                            <p className="font-black text-emerald-600">{Number(c.paid_amount || 0).toLocaleString()}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Қарз</p>
                            <p className={cn("font-black", debtAmt > 0 ? "text-rose-600" : "text-slate-400")}>
                              {debtAmt.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </PremiumCard>
          </>
        )}
      </div>
    </div>
  );
}
