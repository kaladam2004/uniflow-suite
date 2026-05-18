import { Construction, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

interface RolePlaceholderPageProps {
  title: string;
  hint?: string;
  backHref?: string;
}

export default function RolePlaceholderPage({ title, hint, backHref }: RolePlaceholderPageProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 py-20 text-center animate-in fade-in zoom-in duration-500">

      {/* Icon block */}
      <div className="relative mb-8">
        <div
          className="absolute inset-0 rounded-full blur-3xl scale-150 opacity-30 pointer-events-none"
          style={{ background: "var(--gradient-primary)" }}
        />
        <div
          className="relative flex items-center justify-center w-24 h-24 rounded-3xl shadow-2xl"
          style={{ background: "var(--gradient-primary)" }}
        >
          <Construction className="h-11 w-11 text-white" strokeWidth={1.5} />
        </div>
        {/* Pulse ring */}
        <div
          className="absolute inset-0 rounded-3xl animate-ping opacity-20"
          style={{ background: "var(--gradient-primary)" }}
        />
      </div>

      {/* Text */}
      <div className="space-y-3 max-w-sm">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/20 bg-primary/5 mb-2">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-primary/60">
            {t('common.inDevelopment')}
          </span>
        </div>

        <h2 className="text-2xl font-black tracking-tight text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {hint ?? t('common.inDevelopmentHint')}
        </p>
      </div>

      {/* Action */}
      {backHref && (
        <Button asChild variant="outline" className="mt-8 rounded-xl font-bold gap-2">
          <Link to={backHref}>
            {t('common.back')} <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      )}
    </div>
  );
}
