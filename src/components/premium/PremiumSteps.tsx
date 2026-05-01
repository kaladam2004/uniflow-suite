// Premium step indicator for wizards.
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PremiumStep {
  id: string;
  label: string;
}

interface PremiumStepsProps {
  steps: PremiumStep[];
  current: string;
  className?: string;
}

export function PremiumSteps({ steps, current, className }: PremiumStepsProps) {
  const currentIdx = steps.findIndex((s) => s.id === current);
  return (
    <div className={cn("premium-steps", className)}>
      {steps.map((s, i) => {
        const state = i < currentIdx ? "done" : i === currentIdx ? "active" : "todo";
        return (
          <div key={s.id} data-state={state} className="premium-step">
            <span className="premium-step-num">
              {state === "done" ? <Check className="h-3 w-3" /> : i + 1}
            </span>
            <span className="hidden sm:inline">{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}
