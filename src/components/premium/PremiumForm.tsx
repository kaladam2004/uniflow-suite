// Premium form primitives — designed to wrap react-hook-form fields with
// realtime validation, clear labels, helper text, and inline errors.
//
// Usage:
//   <PremiumForm onSubmit={handleSubmit(onSubmit)}>
//     <PremiumFormSection title="..." description="...">
//       <PremiumFormField label="Email" required error={errors.email?.message} hint="...">
//         <Input {...register("email")} />
//       </PremiumFormField>
//     </PremiumFormSection>
//     <PremiumFormActions>
//       <Button type="submit">...</Button>
//     </PremiumFormActions>
//   </PremiumForm>

import { ReactNode, FormHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { AlertCircle, CheckCircle2 } from "lucide-react";

interface PremiumFormProps extends FormHTMLAttributes<HTMLFormElement> {
  children: ReactNode;
}

export function PremiumForm({ className, children, ...props }: PremiumFormProps) {
  return (
    <form className={cn("space-y-8", className)} {...props}>
      {children}
    </form>
  );
}

interface PremiumFormSectionProps {
  title?: string;
  description?: string;
  step?: number;
  children: ReactNode;
  className?: string;
}

export function PremiumFormSection({ title, description, step, children, className }: PremiumFormSectionProps) {
  return (
    <section className={cn("premium-card", "p-6 md:p-8 space-y-6", className)}>
      {(title || description) && (
        <header className="flex items-start gap-4">
          {step !== undefined && (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold flex-shrink-0">
              {step}
            </span>
          )}
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold text-foreground tracking-tight">{title}</h2>}
            {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
          </div>
        </header>
      )}
      <div className="space-y-5">{children}</div>
    </section>
  );
}

interface PremiumFormFieldProps {
  label?: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  success?: string;
  children: ReactNode;
  className?: string;
}

export function PremiumFormField({ label, htmlFor, required, error, hint, success, children, className }: PremiumFormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-sm font-medium text-foreground inline-flex items-center gap-1">
          {label}
          {required && <span className="text-destructive" aria-hidden>*</span>}
        </label>
      )}
      <div>{children}</div>
      {error ? (
        <p className="text-xs text-destructive flex items-center gap-1.5 mt-1.5" role="alert">
          <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
          <span>{error}</span>
        </p>
      ) : success ? (
        <p className="text-xs text-emerald-600 flex items-center gap-1.5 mt-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
          <span>{success}</span>
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground mt-1.5">{hint}</p>
      ) : null}
    </div>
  );
}

interface PremiumFormGridProps {
  cols?: 1 | 2 | 3;
  children: ReactNode;
  className?: string;
}

export function PremiumFormGrid({ cols = 2, children, className }: PremiumFormGridProps) {
  const colsMap = {
    1: "grid-cols-1",
    2: "grid-cols-1 md:grid-cols-2",
    3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
  } as const;
  return <div className={cn("grid gap-5", colsMap[cols], className)}>{children}</div>;
}

interface PremiumFormActionsProps {
  align?: "left" | "right" | "between";
  children: ReactNode;
  className?: string;
}

export function PremiumFormActions({ align = "right", children, className }: PremiumFormActionsProps) {
  const alignMap = {
    left: "justify-start",
    right: "justify-end",
    between: "justify-between",
  } as const;
  return (
    <div className={cn("flex flex-wrap items-center gap-3 pt-2", alignMap[align], className)}>
      {children}
    </div>
  );
}
