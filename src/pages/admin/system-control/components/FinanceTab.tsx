import { useEffect, useState } from "react";
import { fetchFinanceSnapshot, type FinanceSnapshot } from "../lib/api";
import { findLink } from "../registry/links";
import { StatCard, SectionCard, Loading, QuickLinkCard } from "./shared";

function fmtMoney(n: number): string {
  return `${n.toLocaleString("tg-TJ", { maximumFractionDigits: 0 })} TJS`;
}

export function FinanceTab() {
  const [snap, setSnap] = useState<FinanceSnapshot | null>(null);
  useEffect(() => { fetchFinanceSnapshot().then(setSnap).catch(() => setSnap(null)); }, []);

  if (!snap) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
        Ин варақа маълумоти воқеии молиявиро танҳо хониш нишон медиҳад — идораи шартномаҳо дар саҳифаи Шартномаҳо анҷом мешавад.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <StatCard label="Шумораи шартномаҳо" value={String(snap.contractCount)} />
        <StatCard label="Маблағи пардохтшуда" value={fmtMoney(snap.totalPaid)} color="hsl(160 84% 39%)" />
        <StatCard label="Қарзи умумӣ" value={fmtMoney(snap.totalBalance)} color={snap.totalBalance > 0 ? "hsl(347 89% 61%)" : undefined} />
      </div>
      <SectionCard title="Идоракунии молия">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          <QuickLinkCard link={findLink("contracts")!} />
        </div>
      </SectionCard>
    </div>
  );
}
