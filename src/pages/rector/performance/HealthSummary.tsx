import { useMemo } from "react";
import { GraduationCap, Users2, Wallet, ScrollText, ShieldAlert, BookOpenCheck } from "lucide-react";
import { PILLARS, PillarKey, STATUS } from "./types";
import type { PerformanceData } from "./usePerformanceData";
import { computeAcademicHealth } from "./AcademicPillar";
import { computeEnrollmentHealth } from "./EnrollmentPillar";
import { computeHrHealth } from "./HrPillar";
import { computeFinanceHealth } from "./FinancePillar";
import { computeGovernanceHealth } from "./GovernancePillar";
import { computeRiskHealth } from "./RiskPillar";

const PILLAR_ICON: Record<PillarKey, React.ElementType> = {
  academic: BookOpenCheck, enrollment: GraduationCap, hr: Users2, finance: Wallet, governance: ScrollText, risk: ShieldAlert,
};

export function HealthSummary({ data, active, onSelect }: { data: PerformanceData; active: PillarKey; onSelect: (k: PillarKey) => void }) {
  const healths = useMemo(() => ({
    academic: computeAcademicHealth(data),
    enrollment: computeEnrollmentHealth(data),
    hr: computeHrHealth(data),
    finance: computeFinanceHealth(data),
    governance: computeGovernanceHealth(data),
    risk: computeRiskHealth(data),
  }), [data]);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
      {PILLARS.map(p => {
        const h = healths[p.key];
        const s = STATUS[h.tone];
        const isActive = active === p.key;
        const Icon = PILLAR_ICON[p.key];
        return (
          <button key={p.key} onClick={() => onSelect(p.key)}
            className="flex flex-col gap-2 p-3.5 rounded-2xl text-left transition-all"
            style={{
              background: isActive ? "hsl(243 75% 59% / 0.08)" : "hsl(var(--card))",
              border: isActive ? "1.5px solid hsl(243 75% 59% / 0.5)" : "1px solid hsl(var(--border))",
            }}>
            <div className="flex items-center justify-between">
              <Icon className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: s.color }} />
            </div>
            <div>
              <p className="text-[16px] font-black leading-none tabular-nums" style={{ color: s.color }}>{h.headline}</p>
              <p className="text-[10.5px] font-semibold mt-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{p.short}</p>
              <p className="text-[9.5px] mt-0.5 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{h.sub}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
