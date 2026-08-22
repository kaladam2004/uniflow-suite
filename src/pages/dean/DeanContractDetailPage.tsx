import { useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { useDocumentAuditTrail } from "@/components/documents/useDocumentRecord";
import {
  ArrowLeft, Hash, ExternalLink, Wallet, FileCheck, AlertCircle,
  Calendar, History, Paperclip, Download, Receipt, Check, X,
} from "lucide-react";

interface ContractDetail {
  id: string; amount: number; paid_amount: number; balance_amount: number;
  status: string; contract_number: string | null; file_url: string | null;
  currency: string; contract_date: string | null; created_at: string; updated_at: string;
  student: { id: string; user_id: string; student_id_number: string; profile: { first_name: string | null; last_name: string | null } | null; group: { name: string } | null } | null;
}

const STATUS_STYLE: Record<string, { label: string; bg: string; color: string }> = {
  verified:      { label: "Тасдиқшуда",  bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  paid:          { label: "Пардохтшуда", bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  submitted:     { label: "Дар интизорӣ", bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 84% 38%)"  },
  rejected:      { label: "Радшуда",      bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)"   },
  pending:       { label: "Баррасӣ",      bg: "hsl(217 91% 60% / 0.1)",  color: "hsl(217 80% 48%)" },
  not_submitted: { label: "Лоиҳа",        bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};

export default function DeanContractDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const qc = useQueryClient();

  const { data: contract, isLoading } = useQuery({
    queryKey: ["dean-contract-detail", id],
    enabled: !!id,
    queryFn: async (): Promise<ContractDetail | null> => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select("id, amount, paid_amount, balance_amount, status, contract_number, file_url, currency, contract_date, created_at, updated_at, student:students(id, user_id, student_id_number, profile:profiles!students_profile_fkey(first_name, last_name), group:groups(name))")
        .eq("id", id!).maybeSingle();
      if (error) throw error;
      return data as unknown as ContractDetail | null;
    },
  });

  const { auditRows, actorName } = useDocumentAuditTrail("student_contracts", id);

  const updateStatus = useMutation({
    mutationFn: async (status: "verified" | "rejected") => {
      const { error } = await supabase.from("student_contracts").update({ status }).eq("id", id!);
      if (error) throw error;
    },
    onSuccess: (_, status) => {
      qc.invalidateQueries({ queryKey: ["dean-contract-detail", id] });
      qc.invalidateQueries({ queryKey: ["dean-contracts-all"] });
      toast.success(status === "verified" ? "Шартнома тасдиқ шуд" : "Шартнома рад шуд");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isLoading) {
    return (
      <div className="space-y-5 w-full max-w-3xl mx-auto">
        <Skeleton className="h-9 w-48 rounded-xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid grid-cols-3 gap-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="max-w-lg mx-auto py-20 text-center space-y-3">
        <AlertCircle className="h-10 w-10 mx-auto" style={{ color: "hsl(var(--muted-foreground))" }} />
        <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Шартнома ёфт нашуд</p>
        <button onClick={() => navigate(`/${base}/contracts`)} className="text-[12.5px] font-semibold" style={{ color: "hsl(258 76% 50%)" }}>← Бозгашт ба рӯйхат</button>
      </div>
    );
  }

  const st = STATUS_STYLE[contract.status] ?? { label: contract.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
  const name = `${contract.student?.profile?.last_name ?? ""} ${contract.student?.profile?.first_name ?? ""}`.trim() || "Донишҷӯ";
  const isPending = contract.status === "submitted" || contract.status === "pending";

  return (
    <div className="space-y-5 w-full max-w-3xl mx-auto">

      <div className="flex items-center gap-2 flex-wrap text-[12.5px]">
        <button type="button" onClick={() => navigate(`/${base}/contracts`)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-[hsl(var(--accent))] transition-colors" style={{ color: "hsl(var(--muted-foreground))" }}>
          <ArrowLeft className="h-4 w-4" />Шартномаҳо
        </button>
      </div>

      <div className="flex items-start justify-between gap-5 p-6 rounded-2xl flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-start gap-4">
          <Avatar className="h-14 w-14 rounded-2xl flex-shrink-0">
            <AvatarFallback className="rounded-2xl text-[15px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
              {initials(contract.student?.profile?.last_name ?? null, contract.student?.profile?.first_name ?? null)}
            </AvatarFallback>
          </Avatar>
          <div>
            <button onClick={() => contract.student && navigate(`/${base}/students/${contract.student.user_id}`)} className="flex items-center gap-1.5 group">
              <h1 className="text-[19px] font-bold group-hover:opacity-70 transition-opacity" style={{ color: "hsl(var(--foreground))" }}>{name}</h1>
              <ExternalLink className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            </button>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳи {contract.student?.group?.name ?? "—"} · {contract.student?.student_id_number ?? "—"}</p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                <Hash className="h-2.5 w-2.5" />{contract.contract_number ?? "рақам таъин нашудааст"}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: st.bg, color: st.color }}>{st.label}</span>
            </div>
          </div>
        </div>
        {isPending && (
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button size="sm" className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl" onClick={() => updateStatus.mutate("verified")} disabled={updateStatus.isPending}>
              <Check className="h-3.5 w-3.5" />Тасдиқ
            </Button>
            <Button size="sm" variant="outline" className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl" style={{ color: "hsl(0 72% 44%)" }} onClick={() => updateStatus.mutate("rejected")} disabled={updateStatus.isPending}>
              <X className="h-3.5 w-3.5" />Рад
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: "hsl(258 83% 58% / 0.12)" }}><Wallet className="h-4 w-4" style={{ color: "hsl(258 76% 50%)" }} /></div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{Number(contract.amount).toLocaleString()}</p>
            <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Маблағи умумӣ ({contract.currency})</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: "hsl(160 70% 36% / 0.12)" }}><FileCheck className="h-4 w-4" style={{ color: "hsl(160 68% 30%)" }} /></div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(160 68% 30%)" }}>{Number(contract.paid_amount).toLocaleString()}</p>
            <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Пардохтшуда</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: "hsl(0 78% 52% / 0.1)" }}><AlertCircle className="h-4 w-4" style={{ color: "hsl(0 72% 44%)" }} /></div>
          <div>
            <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: Number(contract.balance_amount) > 0 ? "hsl(0 72% 44%)" : "hsl(var(--foreground))" }}>{Number(contract.balance_amount).toLocaleString()}</p>
            <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Бақияи пардохт</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <Calendar className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Санаҳо</h3>
          </div>
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи шартнома</span>
              <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{contract.contract_date ? new Date(contract.contract_date).toLocaleDateString("tg-TJ") : "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи сабт</span>
              <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{new Date(contract.created_at).toLocaleDateString("tg-TJ")}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи навсозӣ</span>
              <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{new Date(contract.updated_at).toLocaleDateString("tg-TJ")}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <Paperclip className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Замима</h3>
          </div>
          <div className="p-3">
            {contract.file_url ? (
              <a href={contract.file_url} target="_blank" rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-colors hover:bg-[hsl(var(--accent)/0.5)]" style={{ background: "hsl(var(--muted)/0.5)" }}>
                <span className="text-[12px] font-medium flex items-center gap-1.5" style={{ color: "hsl(var(--foreground))" }}><Receipt className="h-3.5 w-3.5" />Ҳуҷҷати шартнома</span>
                <Download className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(258 76% 50%)" }} />
              </a>
            ) : (
              <p className="text-[11.5px] italic px-2 py-2" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷҷати замимашуда бор карда нашудааст</p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <History className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <h3 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърих / Audit Trail</h3>
        </div>
        <div className="p-4">
          {!auditRows || auditRows.length === 0 ? (
            <p className="text-[11.5px] italic px-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ягон амали сабтшуда нест</p>
          ) : (
            <div className="space-y-2.5">
              {auditRows.map((r) => (
                <div key={r.id} className="text-[11.5px]">
                  <p className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{r.action}</p>
                  <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{actorName(r.actor_id)} · {new Date(r.created_at).toLocaleDateString("tg-TJ")}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
