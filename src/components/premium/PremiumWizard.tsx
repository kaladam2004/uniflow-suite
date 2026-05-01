// Step-by-step wizard wrapper with progress, prev/next, validation guard.
import { ReactNode, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface WizardStep {
  id: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  /** Return false / string to block "Next". Return true to allow. */
  validate?: () => boolean | string | Promise<boolean | string>;
  content: ReactNode;
}

interface PremiumWizardProps {
  steps: WizardStep[];
  initialStep?: number;
  submitLabel?: string;
  onSubmit: () => void | Promise<void>;
  onCancel?: () => void;
  isSubmitting?: boolean;
  className?: string;
}

export function PremiumWizard({
  steps,
  initialStep = 0,
  submitLabel = "Тасдиқ",
  onSubmit,
  onCancel,
  isSubmitting,
  className,
}: PremiumWizardProps) {
  const [current, setCurrent] = useState(initialStep);
  const [error, setError] = useState<string | null>(null);
  const isFirst = current === 0;
  const isLast = current === steps.length - 1;
  const step = steps[current];

  const handleNext = useCallback(async () => {
    setError(null);
    if (step.validate) {
      const result = await step.validate();
      if (result === false) {
        setError("Лутфан тамоми майдонҳои зарурӣро пур кунед");
        return;
      }
      if (typeof result === "string") {
        setError(result);
        return;
      }
    }
    if (isLast) {
      await onSubmit();
    } else {
      setCurrent((c) => c + 1);
    }
  }, [step, isLast, onSubmit]);

  const handlePrev = () => {
    setError(null);
    setCurrent((c) => Math.max(0, c - 1));
  };

  const progressPct = ((current + 1) / steps.length) * 100;

  return (
    <div className={cn("space-y-6", className)}>
      {/* Progress bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>
            Қадами {current + 1} / {steps.length}
          </span>
          <span className="text-primary">{Math.round(progressPct)}%</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-primary to-primary-glow transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Step indicators */}
      <ol className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {steps.map((s, i) => {
          const state = i < current ? "done" : i === current ? "active" : "pending";
          return (
            <li key={s.id} className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => i < current && setCurrent(i)}
                disabled={i > current}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-full text-xs font-semibold transition-colors",
                  state === "active" && "bg-primary/10 text-primary border border-primary/30",
                  state === "done" && "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer hover:bg-emerald-100",
                  state === "pending" && "bg-muted text-muted-foreground border border-border cursor-not-allowed",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold",
                    state === "active" && "bg-primary text-primary-foreground",
                    state === "done" && "bg-emerald-600 text-white",
                    state === "pending" && "bg-muted-foreground/30 text-foreground",
                  )}
                >
                  {state === "done" ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                <span className="hidden sm:inline whitespace-nowrap">{s.title}</span>
              </button>
              {i < steps.length - 1 && <span className="text-muted-foreground/40">→</span>}
            </li>
          );
        })}
      </ol>

      {/* Current step content */}
      <div key={step.id} className="animate-in fade-in slide-in-from-right-2 duration-300">
        {(step.title || step.description) && (
          <header className="mb-5">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">{step.title}</h2>
            {step.description && <p className="text-sm text-muted-foreground mt-1.5">{step.description}</p>}
          </header>
        )}
        {step.content}
      </div>

      {error && (
        <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg p-3" role="alert">
          {error}
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between gap-3 pt-4 border-t border-border">
        <div>
          {!isFirst ? (
            <Button type="button" variant="outline" onClick={handlePrev} disabled={isSubmitting}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Қаблӣ
            </Button>
          ) : onCancel ? (
            <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
              Бекор кардан
            </Button>
          ) : (
            <span />
          )}
        </div>
        <Button type="button" onClick={handleNext} disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : isLast ? (
            <Check className="h-4 w-4 mr-2" />
          ) : null}
          {isLast ? submitLabel : "Минбаъд"}
          {!isLast && !isSubmitting && <ArrowRight className="h-4 w-4 ml-2" />}
        </Button>
      </div>
    </div>
  );
}
