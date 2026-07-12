/**
 * SMART UMS — System Control Center
 * Маркази идораи система
 *
 * Header + horizontal Tabs + Main Workspace — no second sidebar, consistent
 * with the Data Exchange Center and AI Operations Center built earlier.
 */
import { useState } from "react";
import {
  LayoutDashboard, Building2, ShieldAlert, CreditCard, Megaphone,
  Sparkles, Database, KeyRound, Activity, History,
} from "lucide-react";
import { OverviewTab } from "./components/OverviewTab";
import { InstitutionTab } from "./components/InstitutionTab";
import { SecurityTab } from "./components/SecurityTab";
import { FinanceTab } from "./components/FinanceTab";
import { NotificationsTab } from "./components/NotificationsTab";
import { AITab } from "./components/AITab";
import { DataExchangeTab } from "./components/DataExchangeTab";
import { PermissionsTab } from "./components/PermissionsTab";
import { HealthTab } from "./components/HealthTab";
import { AuditTab } from "./components/AuditTab";

type TabKey = "overview" | "institution" | "security" | "finance" | "notifications" | "ai" | "data" | "permissions" | "health" | "audit";

const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: "overview",      label: "Обзор",                              icon: LayoutDashboard },
  { key: "institution",   label: "Муассиса ва таълим",                 icon: Building2 },
  { key: "security",      label: "Амният",                             icon: ShieldAlert },
  { key: "finance",       label: "Молия",                              icon: CreditCard },
  { key: "notifications", label: "Огоҳиномаҳо",                        icon: Megaphone },
  { key: "ai",            label: "AI",                                 icon: Sparkles },
  { key: "data",          label: "Маълумот ва нусхаи эҳтиётӣ",         icon: Database },
  { key: "permissions",   label: "Иҷозатҳо",                           icon: KeyRound },
  { key: "health",        label: "Саломатии система",                  icon: Activity },
  { key: "audit",         label: "Таърихи тағйирот",                   icon: History },
];

export default function SystemControlCenterPage() {
  const [tab, setTab] = useState<TabKey>("overview");

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ height: "calc(100vh - 56px)", background: "hsl(var(--background))", overflow: "hidden" }}>
      <header className="flex-none px-6 py-4 border-b" style={{ borderColor: "hsl(var(--border))" }}>
        <h1 className="text-base font-semibold" style={{ color: "hsl(var(--foreground))" }}>Маркази идораи система</h1>
        <p className="text-xs mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          Идораи муассиса, таълим, амният, молия ва саломатии Smart UMS аз як ҷой
        </p>
      </header>

      <div className="flex-none px-6 border-b flex items-center gap-0.5 overflow-x-auto" style={{ borderColor: "hsl(var(--border))" }}>
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors"
            style={{
              color: tab === t.key ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
              borderBottom: tab === t.key ? "2px solid hsl(var(--primary))" : "2px solid transparent",
            }}>
            <t.icon size={13} />{t.label}
          </button>
        ))}
      </div>

      <main className="flex-1 min-h-0 overflow-y-auto">
        {tab === "overview" && <OverviewTab onNavigate={setTab} />}
        {tab === "institution" && <InstitutionTab />}
        {tab === "security" && <SecurityTab />}
        {tab === "finance" && <FinanceTab />}
        {tab === "notifications" && <NotificationsTab />}
        {tab === "ai" && <AITab />}
        {tab === "data" && <DataExchangeTab />}
        {tab === "permissions" && <PermissionsTab />}
        {tab === "health" && <HealthTab />}
        {tab === "audit" && <AuditTab />}
      </main>
    </div>
  );
}
