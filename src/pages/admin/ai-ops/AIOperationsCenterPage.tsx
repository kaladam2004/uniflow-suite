/**
 * SMART UMS — AI Operations Center
 * Маркази амалиёти AI
 *
 * Header + horizontal Tabs + Main Workspace — no second sidebar, consistent
 * with the Data Exchange Center layout built earlier this session.
 */
import { useState } from "react";
import {
  LayoutDashboard, Cpu, Bot, MessagesSquare, ShieldCheck,
  BookOpen, BarChart3, Activity, ShieldAlert, ClipboardList, Plug,
} from "lucide-react";
import { OverviewTab } from "./components/OverviewTab";
import { ProvidersTab } from "./components/ProvidersTab";
import { AgentsTab } from "./components/AgentsTab";
import { PromptsTab } from "./components/PromptsTab";
import { PermissionsTab } from "./components/PermissionsTab";
import { KnowledgeTab } from "./components/KnowledgeTab";
import { AnalyticsTab } from "./components/AnalyticsTab";
import { MonitoringTab } from "./components/MonitoringTab";
import { SafetyTab } from "./components/SafetyTab";
import { AuditTab } from "./components/AuditTab";
import { IntegrationsTab } from "./components/IntegrationsTab";

type TabKey = "overview" | "providers" | "agents" | "prompts" | "permissions" | "knowledge" | "analytics" | "monitoring" | "safety" | "audit" | "integrations";

const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: "overview",    label: "Обзор",                 icon: LayoutDashboard },
  { key: "providers",   label: "Провайдерҳо",           icon: Cpu },
  { key: "agents",      label: "Агентҳо",                icon: Bot },
  { key: "prompts",     label: "Prompt-ҳо",              icon: MessagesSquare },
  { key: "permissions", label: "Иҷозатҳо",               icon: ShieldCheck },
  { key: "knowledge",   label: "Дониш ва RAG",           icon: BookOpen },
  { key: "integrations", label: "Пайвастшавӣ",           icon: Plug },
  { key: "analytics",   label: "Аналитика",              icon: BarChart3 },
  { key: "monitoring",  label: "Мониторинг",             icon: Activity },
  { key: "safety",      label: "Бехатарӣ",               icon: ShieldAlert },
  { key: "audit",       label: "Аудит",                  icon: ClipboardList },
];

export default function AIOperationsCenterPage() {
  const [tab, setTab] = useState<TabKey>("overview");

  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col" style={{ height: "calc(100vh - 56px)", background: "hsl(var(--background))", overflow: "hidden" }}>
      <header className="flex-none px-6 py-4 border-b" style={{ borderColor: "hsl(var(--border))" }}>
        <h1 className="text-base font-semibold" style={{ color: "hsl(var(--foreground))" }}>Маркази амалиёти AI</h1>
        <p className="text-xs mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          Назорат, санҷиш ва идораи тамоми хидматҳои AI-и Smart UMS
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
        {tab === "overview" && <OverviewTab />}
        {tab === "providers" && <ProvidersTab />}
        {tab === "agents" && <AgentsTab />}
        {tab === "prompts" && <PromptsTab />}
        {tab === "permissions" && <PermissionsTab />}
        {tab === "knowledge" && <KnowledgeTab />}
        {tab === "integrations" && <IntegrationsTab />}
        {tab === "analytics" && <AnalyticsTab />}
        {tab === "monitoring" && <MonitoringTab />}
        {tab === "safety" && <SafetyTab />}
        {tab === "audit" && <AuditTab />}
      </main>
    </div>
  );
}
