import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { CreditCard, Receipt, MinusCircle, PlusCircle, AlertTriangle, XCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { logAudit } from "@/lib/auditLog";

interface PaymentDialogProps {
  contract: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TYPES = [
  { value: "payment",  label: "Пур кардан",   icon: PlusCircle,   col: "hsl(142 71% 34%)", bg: "hsl(142 71% 45% / 0.1)", border: "hsl(142 71% 45% / 0.3)" },
  { value: "discount", label: "Тахфиф",        icon: MinusCircle,  col: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.1)", border: "hsl(217 91% 60% / 0.3)" },
  { value: "fine",     label: "Ҷарима",        icon: AlertTriangle, col: "hsl(0 84% 42%)",  bg: "hsl(0 84% 52% / 0.1)",  border: "hsl(0 84% 52% / 0.3)"  },
  { value: "storno",   label: "Бекоркунӣ",     icon: XCircle,      col: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted)/0.5)", border: "hsl(var(--border))" },
] as const;

const fmtN = (n?: number | null) => (n ?? 0).toLocaleString("ru-RU");

export function PaymentDialog({ contract, open, onOpenChange }: PaymentDialogProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const db = supabase as any;
  const [form, setForm] = useState({
    amount: "",
    type: "payment",
    reference_number: "",
    description: "",
  });

  const submitPayment = useMutation({
    mutationFn: async () => {
      if (!form.amount || Number(form.amount) <= 0) throw new Error("Маблағи нодуруст");
      const { error } = await db.from("ledger_entries").insert({
        contract_id: contract.id,
        amount: Number(form.amount),
        type: form.type,
        reference_number: form.reference_number,
        description: form.description,
        created_by: user!.id,
      });
      if (error) throw error;
      await logAudit({ action: "contract.ledger_entry_added", resource_type: "ledger_entries", resource_id: contract.id, details: { amount: Number(form.amount), type: form.type }, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contracts"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      toast.success("Амалиёт бомуваффақият иҷро шуд");
      onOpenChange(false);
      setForm({ amount: "", type: "payment", reference_number: "", description: "" });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const selectedType = TYPES.find(t => t.value === form.type) ?? TYPES[0];
  const balance = contract?.balance_amount ?? 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden [&>button]:hidden"
        style={{ border: "1px solid hsl(var(--border))", borderRadius: 16 }}>

        {/* Сарлавҳаи торик */}
        <DialogHeader style={{ backgroundColor: "hsl(222 47% 11%)", padding: "18px 22px" }}>
          <DialogTitle className="flex items-center gap-2.5" style={{ color: "#fff", fontSize: 15, fontWeight: 800 }}>
            <div style={{ padding: "5px 6px", borderRadius: 8, background: "hsl(221 83% 53% / 0.25)" }}>
              <CreditCard style={{ width: 15, height: 15, color: "hsl(221 83% 80%)" }} />
            </div>
            Сабти амалиёти молиявӣ
          </DialogTitle>
        </DialogHeader>

        <div className="p-5 space-y-4" style={{ background: "hsl(var(--card))" }}>

          {/* Иттилооти донишҷӯ */}
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "12px 14px", borderRadius: 10,
            background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))",
          }}>
            <div>
              <p style={{ fontSize: 10.5, color: "hsl(var(--muted-foreground))", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Донишҷӯ</p>
              <p style={{ fontSize: 13.5, fontWeight: 800, color: "hsl(var(--foreground))" }}>
                {contract?.student?.profile?.last_name} {contract?.student?.profile?.first_name}
              </p>
              <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", fontFamily: "monospace", marginTop: 1 }}>
                {contract?.contract_number}
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              <p style={{ fontSize: 10.5, color: "hsl(var(--muted-foreground))", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Бақия</p>
              <p style={{ fontSize: 16, fontWeight: 800, color: balance > 0 ? "hsl(0 84% 42%)" : "hsl(142 71% 34%)", fontFamily: "monospace" }}>
                {fmtN(balance)}
              </p>
              <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{contract?.currency}</p>
            </div>
          </div>

          {/* Намуди амалиёт — visual chips */}
          <div>
            <Label style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: 8 }}>
              Намуди амалиёт
            </Label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {TYPES.map(t => {
                const active = form.type === t.value;
                const TIcon = t.icon;
                return (
                  <button key={t.value} type="button" onClick={() => setForm({ ...form, type: t.value })}
                    style={{
                      display: "flex", alignItems: "center", gap: 8,
                      padding: "9px 12px", borderRadius: 8, cursor: "pointer",
                      border: `1.5px solid ${active ? t.border : "hsl(var(--border))"}`,
                      background: active ? t.bg : "hsl(var(--background))",
                      transition: "all 0.15s",
                    }}>
                    <TIcon style={{ width: 13, height: 13, color: active ? t.col : "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: active ? t.col : "hsl(var(--foreground))" }}>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Маблағ */}
          <div>
            <Label style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: 6 }}>
              Маблағ *
            </Label>
            <div style={{ position: "relative" }}>
              <Input
                type="number"
                placeholder="0.00"
                value={form.amount}
                onChange={e => setForm({ ...form, amount: e.target.value })}
                style={{ paddingRight: 48, fontWeight: 700, fontSize: 14, fontFamily: "monospace" }}
              />
              <span style={{
                position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                fontSize: 11, fontWeight: 800, color: "hsl(var(--muted-foreground))",
              }}>{contract?.currency ?? "TJS"}</span>
            </div>
          </div>

          {/* Рақами квитансия */}
          <div>
            <Label style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: 6 }}>
              Рақами чек / квитансия
            </Label>
            <div style={{ position: "relative" }}>
              <Receipt style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", width: 14, height: 14, color: "hsl(var(--muted-foreground))" }} />
              <Input
                className="pl-8"
                placeholder="REC-12345"
                value={form.reference_number}
                onChange={e => setForm({ ...form, reference_number: e.target.value })}
                style={{ fontSize: 12.5, fontFamily: "monospace" }}
              />
            </div>
          </div>

          {/* Изоҳ */}
          <div>
            <Label style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--muted-foreground))", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: 6 }}>
              Изоҳ
            </Label>
            <Input
              placeholder="Маълумоти иловагӣ..."
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              style={{ fontSize: 12.5 }}
            />
          </div>

          {/* Footer buttons */}
          <div style={{ display: "flex", gap: 8, paddingTop: 4 }}>
            <button
              onClick={() => onOpenChange(false)}
              style={{
                flex: 1, height: 40, borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer",
                border: "1px solid hsl(var(--border))", background: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
              }}>
              Бекор
            </button>
            <button
              onClick={() => submitPayment.mutate()}
              disabled={submitPayment.isPending || !form.amount}
              style={{
                flex: 2, height: 40, borderRadius: 10, fontSize: 13, fontWeight: 800, cursor: "pointer",
                border: "none", background: selectedType.col, color: "#fff",
                display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
                opacity: submitPayment.isPending || !form.amount ? 0.6 : 1,
                transition: "opacity 0.15s",
              }}>
              {submitPayment.isPending
                ? <><Loader2 style={{ width: 14, height: 14 }} className="animate-spin" /> Иҷро шуда...</>
                : <><selectedType.icon style={{ width: 14, height: 14 }} /> {selectedType.label} — Сабт</>}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
