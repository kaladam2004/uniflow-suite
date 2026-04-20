import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { CreditCard, Receipt, MinusCircle, PlusCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient, useMutation } from "@tanstack/react-query";

interface PaymentDialogProps {
  contract: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PaymentDialog({ contract, open, onOpenChange }: PaymentDialogProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    amount: "",
    type: "payment",
    reference_number: "",
    description: "",
  });

  const submitPayment = useMutation({
    mutationFn: async () => {
      if (!form.amount || Number(form.amount) <= 0) throw new Error("Маблағи нодуруст");
      
      const { error } = await supabase.from("ledger_entries").insert({
        contract_id: contract.id,
        amount: Number(form.amount),
        type: form.type as any,
        reference_number: form.reference_number,
        description: form.description,
        created_by: user!.id,
      });
      
      if (error) throw error;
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Сабти амалиёти молиявӣ
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="p-3 rounded-lg bg-muted/50 border text-sm flex justify-between items-center">
            <div>
              <p className="text-muted-foreground">Донишҷӯ</p>
              <p className="font-semibold">{contract?.student?.profile?.last_name} {contract?.student?.profile?.first_name}</p>
            </div>
            <div className="text-right">
              <p className="text-muted-foreground">Қарз</p>
              <p className="font-mono text-destructive">{contract?.balance_amount} {contract?.currency}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Намуди амалиёт</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="payment" className="text-success flex items-center gap-2">
                    <PlusCircle className="h-4 w-4 mr-2" /> Пур кардани ҳисоб
                  </SelectItem>
                  <SelectItem value="discount" className="text-blue-500">
                    <MinusCircle className="h-4 w-4 mr-2" /> Тахфиф (Discount)
                  </SelectItem>
                  <SelectItem value="fine" className="text-destructive">
                    <AlertTriangle className="h-4 w-4 mr-2" /> Ҷарима (Fine)
                  </SelectItem>
                  <SelectItem value="storno" className="text-muted-foreground">
                    <XCircle className="h-4 w-4 mr-2" /> Сторно (Бекоркунӣ)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Маблағ</Label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={form.amount} 
                onChange={(e) => setForm({ ...form, amount: e.target.value })} 
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Рақами квитансия / чек</Label>
            <div className="relative">
              <Receipt className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input 
                className="pl-9" 
                placeholder="REC-12345" 
                value={form.reference_number} 
                onChange={(e) => setForm({ ...form, reference_number: e.target.value })} 
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Изоҳ</Label>
            <Input 
              placeholder="..." 
              value={form.description} 
              onChange={(e) => setForm({ ...form, description: e.target.value })} 
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Бекор кардан</Button>
          <Button onClick={() => submitPayment.mutate()} disabled={submitPayment.isPending}>
            {submitPayment.isPending ? "Суръат..." : "Захира кардан"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { AlertTriangle, XCircle } from "lucide-react";
