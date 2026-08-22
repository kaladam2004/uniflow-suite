/**
 * DecisionActionBar — панели қабули қарор (Ислоҳ / Рад / ТАСДИҚ), забони
 * ягонаи амали Enterprise Document Viewer. Rector ва Super Admin ҳарду
 * ин компонентро истифода мебаранд — фарқ танҳо дар он аст, ки барои
 * кадом намуди ҳуҷҷат canDecide=true мешавад (яъне дар permission, на UI).
 */
import { Textarea } from "@/components/ui/textarea";
import { CircleCheck, CircleX, Loader2, Undo2 } from "lucide-react";

export interface DecisionActionBarProps {
  comment: string;
  onCommentChange: (v: string) => void;
  onReturn: () => void;
  onReject: () => void;
  onApprove: () => void;
  acting: string | null;
  returnLabel?: string;
  rejectLabel?: string;
  approveLabel?: string;
  placeholder?: string;
}

export function DecisionActionBar({
  comment, onCommentChange, onReturn, onReject, onApprove, acting,
  returnLabel = "Ислоҳ", rejectLabel = "Рад", approveLabel = "ТАСДИҚ",
  placeholder = "Шарҳ (ихтиёрӣ) — ҳангоми рад ё баргардонидан тавсия дода мешавад",
}: DecisionActionBarProps) {
  return (
    <div className="no-print mt-4 rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <p className="text-[11.5px] font-bold mb-2.5" style={{ color: "hsl(var(--foreground))" }}>Қабули қарор</p>
      <Textarea
        value={comment}
        onChange={e => onCommentChange(e.target.value)}
        placeholder={placeholder}
        className="text-[12.5px] rounded-xl resize-none mb-3"
        rows={2}
      />
      <div className="flex gap-2">
        <button onClick={onReturn} disabled={!!acting}
          className="flex items-center gap-1.5 h-10 px-3 rounded-xl text-[12px] font-semibold disabled:opacity-40" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 92% 40%)", border: "1px solid hsl(38 92% 50% / 0.3)" }}>
          {acting === "returned" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Undo2 className="h-3.5 w-3.5" />}{returnLabel}
        </button>
        <button onClick={onReject} disabled={!!acting}
          className="flex items-center gap-1.5 h-10 px-4 rounded-xl text-[12px] font-semibold disabled:opacity-40" style={{ background: "hsl(0 84% 60% / 0.12)", color: "hsl(0 84% 48%)", border: "1px solid hsl(0 84% 60% / 0.3)" }}>
          {acting === "rejected" || acting === "archived" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CircleX className="h-3.5 w-3.5" />}{rejectLabel}
        </button>
        <button onClick={onApprove} disabled={!!acting}
          className="flex-1 flex items-center justify-center gap-2 h-10 rounded-xl text-[13px] font-black text-white disabled:opacity-40" style={{ background: "hsl(160 84% 39%)" }}>
          {acting === "approved" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CircleCheck className="h-4 w-4" />}{approveLabel}
        </button>
      </div>
    </div>
  );
}
