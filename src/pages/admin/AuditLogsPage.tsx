import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, subDays, subHours } from "date-fns";
import * as XLSX from "xlsx";
import {
  ShieldAlert, Activity, AlertTriangle, Sparkles, RefreshCw, Download, X,
  Database, Key, Search, Monitor, Users, Shield, Eye, Lock, Server,
  Maximize2, Minimize2, UserX, LogOut, Clock, ArrowLeft, RotateCcw,
  ChevronRight, ArrowLeftRight, Zap, Hash, Globe,
  WifiOff, PlusCircle,
} from "lucide-react";

/* ═══════════════════════════════════════════════
   CONSTANTS
═══════════════════════════════════════════════ */
const a = (c: string, o: string) => c.replace(")", ` / ${o})`);
const BLUE    = "hsl(217 91% 60%)";
const AMBER   = "hsl(38 92% 50%)";
const EMERALD = "hsl(160 84% 39%)";
const VIOLET  = "hsl(258 90% 66%)";
const ROSE    = "hsl(347 89% 61%)";
const CYAN    = "hsl(187 85% 45%)";
const NAV_BG  = "hsl(222 47% 10%)";
const MOD_BG  = "hsl(220 40% 8%)";

/* ═══════════════════════════════════════════════
   SEVERITY HELPERS
═══════════════════════════════════════════════ */
type Sev = "critical" | "high" | "medium" | "low" | "info";
const SEV: Record<Sev, { col: string; label: string; bg: string }> = {
  critical: { col: ROSE,    label: "Критикӣ",  bg: a(ROSE,    "0.12") },
  high:     { col: AMBER,   label: "Баланд",   bg: a(AMBER,   "0.12") },
  medium:   { col: BLUE,    label: "Миёна",    bg: a(BLUE,    "0.12") },
  low:      { col: EMERALD, label: "Паст",     bg: a(EMERALD, "0.12") },
  info:     { col: CYAN,    label: "Маълумот", bg: a(CYAN,    "0.12") },
};
const sevOf = (action = ""): Sev => {
  const u = action.toUpperCase();
  if (["DELETE","DROP","BAN","SUSPEND","DISABLE","TRUNCATE","BLOCK"].some(k => u.includes(k))) return "critical";
  if (["GRANT","REVOKE","PERMISSION","FAIL","DENIED"].some(k => u.includes(k))) return "high";
  if (["UPDATE","EDIT","MODIFY"].some(k => u.includes(k))) return "medium";
  if (["INSERT","CREATE","LOGIN","AUTH","SELECT"].some(k => u.includes(k))) return "low";
  return "info";
};
const sevFromStr = (s: string): Sev => {
  if (s === "critical") return "critical";
  if (s === "high")     return "high";
  if (s === "medium")   return "medium";
  if (s === "low")      return "low";
  return "info";
};
const ago = (d: Date) => {
  const ms = Date.now() - d.getTime();
  if (ms < 60_000)     return `${Math.round(ms / 1_000)} сон`;
  if (ms < 3_600_000)  return `${Math.round(ms / 60_000)} дақ`;
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)} соат`;
  return format(d, "dd.MM");
};

/* ═══════════════════════════════════════════════
   TYPES
═══════════════════════════════════════════════ */
type Module = "incidents"|"live"|"users"|"sessions"|"devices"|"threats"|"permissions"|"ai"|"database"|"timeline";
type InvTab = "timeline"|"data"|"related"|"risk";

/* ═══════════════════════════════════════════════
   EMPTY STATE
═══════════════════════════════════════════════ */
function EmptyState({ icon: Icon, title, reason, onGenerate, generating }: {
  icon: React.ElementType; title: string; reason: string;
  onGenerate: () => void; generating: boolean;
}) {
  return (
    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 200 }}>
      <div style={{ textAlign: "center" as const, maxWidth: 380, padding: "0 20px" }}>
        <div style={{ width: 60, height: 60, borderRadius: 16, background: a(BLUE,"0.08"), border: `1px solid ${a(BLUE,"0.2")}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
          <Icon style={{ width: 26, height: 26, color: a(BLUE,"0.55") }} />
        </div>
        <p style={{ fontSize: 15, fontWeight: 700, color: "hsl(var(--foreground))", marginBottom: 8 }}>{title}</p>
        <p style={{ fontSize: 12, color: "hsl(var(--muted-foreground))", lineHeight: 1.6, marginBottom: 20 }}>{reason}</p>
        <button onClick={onGenerate} disabled={generating}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 18px", borderRadius: 10, border: `1px solid ${a(VIOLET,"0.4")}`, background: a(VIOLET,"0.1"), cursor: generating ? "not-allowed" : "pointer", fontSize: 12, fontWeight: 700, color: VIOLET, opacity: generating ? 0.6 : 1 }}>
          <PlusCircle style={{ width: 13, height: 13 }} />
          {generating ? "Сохта истодааст…" : "Маълумоти нишонӣ созед"}
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   CORRELATION GRAPH
═══════════════════════════════════════════════ */
function CorrelationGraph({ ev }: { ev: any }) {
  const meta = SEV[sevOf(ev.action || "")];
  const nodes = [
    { label: "Корбар",  value: (ev.actor_email || "система").split("@")[0].slice(0, 12), col: BLUE    },
    { label: "Дастгоҳ", value: ev.ip_address || "маҳаллӣ",                               col: CYAN    },
    { label: "Сессия",  value: ev.actor_id ? String(ev.actor_id).slice(0, 8) + "…" : "—", col: EMERALD },
    { label: "Амал",    value: (ev.action || "—").slice(0, 13),                            col: meta.col },
    { label: "Манбаъ",  value: (ev.entity_type || "система").slice(0, 13),                col: VIOLET  },
  ];
  return (
    <div style={{ padding: "12px 20px", background: "hsl(222 47% 7%)", borderBottom: "1px solid rgba(255,255,255,0.05)", flexShrink: 0, overflowX: "auto" }}>
      <p style={{ fontSize: 8, fontWeight: 700, letterSpacing: "0.14em", color: "rgba(255,255,255,0.2)", textTransform: "uppercase" as const, marginBottom: 10 }}>
        Граф занҷири рӯйдод · User → Device → Session → Action → Resource
      </p>
      <div style={{ display: "flex", alignItems: "center", minWidth: 560 }}>
        {nodes.map((n, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center" }}>
            <div style={{ padding: "8px 12px", borderRadius: 10, background: a(n.col,"0.1"), border: `1px solid ${a(n.col,"0.38")}`, textAlign: "center" as const, minWidth: 100 }}>
              <p style={{ fontSize: 7, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: a(n.col,"0.55"), marginBottom: 4 }}>{n.label}</p>
              <p style={{ fontSize: 10.5, fontWeight: 700, color: n.col, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.value}</p>
            </div>
            {i < 4 && (
              <div style={{ display: "flex", alignItems: "center", padding: "0 4px" }}>
                <div style={{ width: 22, height: 1, background: `linear-gradient(90deg,${a(n.col,"0.4")},${a(nodes[i+1].col,"0.4")})` }} />
                <div style={{ width: 0, height: 0, borderTop: "4px solid transparent", borderBottom: "4px solid transparent", borderLeft: `5px solid ${a(nodes[i+1].col,"0.7")}` }} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   EVENT ROW
═══════════════════════════════════════════════ */
function EventRow({ l, onSelect }: { l: any; onSelect: (l: any) => void }) {
  const meta = SEV[sevOf(l.action || "")];
  const isNew = new Date(l.created_at) >= new Date(Date.now() - 300_000);
  return (
    <div onClick={() => onSelect(l)}
      style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "9px 14px", borderBottom: "1px solid hsl(var(--border)/0.3)", borderLeft: "3px solid transparent", cursor: "pointer" }}
      onMouseEnter={e => { e.currentTarget.style.background = a(meta.col,"0.05"); e.currentTarget.style.borderLeftColor = a(meta.col,"0.5"); }}
      onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.borderLeftColor = "transparent"; }}>
      <div style={{ paddingTop: 5, flexShrink: 0 }}>
        <div style={{ width: 7, height: 7, borderRadius: "50%", background: meta.col, boxShadow: `0 0 6px ${a(meta.col,"0.6")}` }} />
      </div>
      <div style={{ width: 26, height: 26, borderRadius: 7, background: a(meta.col,"0.12"), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <span style={{ fontSize: 10, fontWeight: 800, color: meta.col }}>{(l.actor_email?.[0] || "S").toUpperCase()}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" as const }}>
          <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: meta.bg, color: meta.col }}>{l.action || "—"}</span>
          {isNew && <span style={{ fontSize: 7, fontWeight: 800, padding: "1px 4px", borderRadius: 3, background: a(EMERALD,"0.15"), color: EMERALD }}>ТОЗ</span>}
        </div>
        <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {l.actor_email || "Система"} · <span style={{ fontFamily: "monospace" }}>{l.ip_address || "—"}</span>
        </p>
        {l.entity_type && <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", marginTop: 1 }}>{l.entity_type}</p>}
      </div>
      <div style={{ flexShrink: 0, textAlign: "right" as const }}>
        <p style={{ fontSize: 10, color: "hsl(var(--muted-foreground))", fontWeight: 600 }}>{ago(new Date(l.created_at))}</p>
        <p style={{ fontSize: 8, color: "hsl(var(--muted-foreground))", marginTop: 1 }}>{format(new Date(l.created_at), "HH:mm")}</p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   STAT PILL
═══════════════════════════════════════════════ */
function Pill({ v, label, col }: { v: number | string; label: string; col: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 20, background: a(col,"0.08"), border: `1px solid ${a(col,"0.2")}` }}>
      <span style={{ fontSize: 13, fontWeight: 800, color: col, lineHeight: 1 }}>{v}</span>
      <span style={{ fontSize: 8, color: a(col,"0.7"), fontWeight: 600 }}>{label}</span>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════ */
export default function AuditLogsPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  const [module, setModule]           = useState<Module>("incidents");
  const [selectedEv, setSelectedEv]   = useState<any>(null);
  const [invTab, setInvTab]           = useState<InvTab>("timeline");
  const [timeWin, setTimeWin]         = useState<"1h"|"24h"|"7d"|"30d">("24h");
  const [isFS, setIsFS]               = useState(false);
  const [toast, setToast]             = useState<{ msg: string; col: string } | null>(null);
  const [search, setSearch]           = useState("");
  const [liveFilter, setLiveFilter]   = useState<"all"|"crit"|"auth"|"perms"|"ai"|"db"|"err">("all");
  const [generating, setGenerating]   = useState(false);
  const [focusUser, setFocusUser]     = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);

  /* ── QUERIES ─────────────────────────────────────────────────────────── */
  const auditQ = useQuery({
    queryKey: ["audit-logs-premium-v3"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id, action, created_at, entity_type, ip_address, new_values, old_values, actor_id, actor_email, user_agent")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    refetchInterval: 60_000,
  });

  const secEvQ = useQuery({
    queryKey: ["security-events"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("security_events")
        .select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    refetchInterval: 60_000,
  });

  const loginQ = useQuery({
    queryKey: ["login-history"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("login_history")
        .select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    refetchInterval: 60_000,
  });

  const roleQ = useQuery({
    queryKey: ["role-changes"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("role_changes")
        .select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    refetchInterval: 60_000,
  });

  const aiQ = useQuery({
    queryKey: ["ai-logs-security"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("ai_logs")
        .select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    refetchInterval: 60_000,
  });

  const devicesQ = useQuery({
    queryKey: ["active-devices-security"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("active_devices")
        .select("*").order("last_seen", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    refetchInterval: 60_000,
  });

  const sessQ = useQuery({
    queryKey: ["user-sessions-security"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("user_sessions")
        .select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as any[];
    },
    refetchInterval: 60_000,
  });

  const logs      = auditQ.data ?? [];
  const secEvData = secEvQ.data ?? [];
  const loginData = loginQ.data ?? [];
  const roleData  = roleQ.data  ?? [];
  const aiData    = aiQ.data    ?? [];
  const devData   = devicesQ.data ?? [];
  const sessData  = sessQ.data  ?? [];

  /* ── DEMO DATA GENERATOR ─────────────────────────────────────────────── */
  const generateDemo = useCallback(async () => {
    setGenerating(true);
    try {
      const { error } = await (supabase as any).rpc("generate_security_demo_data");
      if (error) throw error;
      await qc.invalidateQueries();
      notify("Маълумоти нишонӣ бо муваффақият сохта шуд!", EMERALD);
    } catch {
      notify("Хатогӣ ҳангоми сохтани маълумот. Миграцияро тафтиш кунед.", ROSE);
    } finally {
      setGenerating(false);
    }
  }, [qc]);

  /* ── TIME WINDOW ─────────────────────────────────────────────────────── */
  const winStart = useMemo(() => {
    const now = new Date();
    if (timeWin === "1h")  return subHours(now, 1);
    if (timeWin === "24h") return subHours(now, 24);
    if (timeWin === "7d")  return subDays(now, 7);
    return subDays(now, 30);
  }, [timeWin]);

  const winLogs    = useMemo(() => logs.filter((l: any) => new Date(l.created_at) >= winStart), [logs, winStart]);
  const last24hLog = useMemo(() => logs.filter((l: any) => new Date(l.created_at) >= subHours(new Date(), 24)), [logs]);

  /* ── RISK SCORE (real data) ──────────────────────────────────────────── */
  const critSecEvs  = secEvData.filter((e: any) => e.severity === "critical" && !e.resolved).length;
  const highSecEvs  = secEvData.filter((e: any) => e.severity === "high"     && !e.resolved).length;
  const failLogin1h = loginData.filter((l: any) => l.status === "failed" && new Date(l.created_at) >= subHours(new Date(), 1)).length;
  const dangerAudit = last24hLog.filter((l: any) => ["DELETE","DROP","BAN","REVOKE","DENY"].some(k => (l.action || "").toUpperCase().includes(k))).length;
  const riskScore   = Math.min(100, critSecEvs * 12 + highSecEvs * 5 + failLogin1h * 2 + Math.min(dangerAudit, 10));
  const riskCol     = riskScore < 26 ? EMERALD : riskScore < 51 ? BLUE : riskScore < 76 ? AMBER : ROSE;
  const riskLabel   = riskScore < 26 ? "Паст" : riskScore < 51 ? "Миёна" : riskScore < 76 ? "Баланд" : "БӮҲРОНӢ";

  /* ── DERIVED FROM audit_logs ─────────────────────────────────────────── */
  const uniqueUsers = useMemo(() => {
    const m: Record<string, { email: string; events: number; danger: number; last: string }> = {};
    winLogs.forEach((l: any) => {
      const k = l.actor_email || "система";
      if (!m[k]) m[k] = { email: k, events: 0, danger: 0, last: l.created_at };
      m[k].events++;
      if (["DELETE","DROP","BAN","REVOKE","FAIL","DENY"].some(x => (l.action || "").toUpperCase().includes(x))) m[k].danger++;
      if (l.created_at > m[k].last) m[k].last = l.created_at;
    });
    return Object.values(m).sort((x, y) => new Date(y.last).getTime() - new Date(x.last).getTime());
  }, [winLogs]);

  const dbEvents = useMemo(() =>
    winLogs.filter((l: any) => ["INSERT","UPDATE","DELETE","UPSERT","CREATE","DROP","TRUNCATE"].some(k => (l.action || "").toUpperCase().includes(k)))
  , [winLogs]);

  const filteredLive = useMemo(() => {
    let base = winLogs;
    if (liveFilter === "crit")  base = base.filter((l: any) => ["DELETE","DROP","BAN","REVOKE","FAIL","DENY"].some(k => (l.action||"").toUpperCase().includes(k)));
    if (liveFilter === "auth")  base = base.filter((l: any) => ["LOGIN","LOGOUT","AUTH","SESSION","SIGNIN","SIGNOUT"].some(k => (l.action||"").toUpperCase().includes(k)));
    if (liveFilter === "perms") base = base.filter((l: any) => ["ROLE","PERMISSION","GRANT","REVOKE","ACCESS"].some(k => (l.action||"").toUpperCase().includes(k) || (l.entity_type||"").toUpperCase().includes(k)));
    if (liveFilter === "ai")    base = base.filter((l: any) => ["AI","SCHEDULE","GENERATE","PREDICT","EMBED"].some(k => (l.action||"").toUpperCase().includes(k)));
    if (liveFilter === "db")    base = base.filter((l: any) => ["INSERT","UPDATE","DELETE","UPSERT","CREATE","DROP"].some(k => (l.action||"").toUpperCase().includes(k)));
    if (liveFilter === "err")   base = base.filter((l: any) => ["ERROR","FAIL","EXCEPTION","TIMEOUT","CRASH"].some(k => (l.action||"").toUpperCase().includes(k)));
    if (search.trim()) { const q = search.toLowerCase(); base = base.filter((l: any) => [l.action, l.actor_email, l.ip_address, l.entity_type].some(f => (f || "").toLowerCase().includes(q))); }
    return base.slice(0, 200);
  }, [winLogs, liveFilter, search]);

  /* ── MODULE DEFINITIONS ──────────────────────────────────────────────── */
  const MODS: { id: Module; label: string; icon: React.ElementType; count: number; alert?: boolean }[] = [
    { id: "incidents",   label: "Ҳодисаҳо", icon: AlertTriangle, count: secEvData.filter((e: any) => !e.resolved).length, alert: secEvData.some((e: any) => e.severity === "critical" && !e.resolved) },
    { id: "live",        label: "Зинда",    icon: Activity,       count: winLogs.length },
    { id: "users",       label: "Корбарон", icon: Users,          count: uniqueUsers.length },
    { id: "sessions",    label: "Сессияҳо", icon: Key,            count: sessData.filter((s: any) => s.is_active).length },
    { id: "devices",     label: "Дастгоҳ",  icon: Monitor,        count: devData.length },
    { id: "threats",     label: "Таҳдидҳо", icon: ShieldAlert,    count: secEvData.filter((e: any) => !e.resolved).length, alert: critSecEvs > 0 },
    { id: "permissions", label: "Иҷозатҳо", icon: Lock,           count: roleData.length },
    { id: "ai",          label: "AI",       icon: Sparkles,       count: aiData.length },
    { id: "database",    label: "База",     icon: Database,       count: dbEvents.length },
    { id: "timeline",    label: "Хронол.",  icon: Clock,          count: winLogs.length },
  ];

  /* ── FULLSCREEN ──────────────────────────────────────────────────────── */
  useEffect(() => {
    const h = () => setIsFS(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);
  const toggleFS = useCallback(() => {
    if (!document.fullscreenElement) containerRef.current?.requestFullscreen();
    else document.exitFullscreen();
  }, []);

  /* ── KEYBOARD ─────────────────────────────────────────────────────────── */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "Escape") { setSelectedEv(null); setFocusUser(null); }
      if (e.key === "f") toggleFS();
      if (e.key === "r") auditQ.refetch();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [toggleFS, auditQ]);

  /* ── TOAST ────────────────────────────────────────────────────────────── */
  const notify = (msg: string, col = AMBER) => {
    setToast({ msg, col });
    setTimeout(() => setToast(null), 4000);
  };

  /* ── ACTIONS ──────────────────────────────────────────────────────────── */
  const handleAction = (action: string, target?: any) => {
    const msgs: Record<string, string> = {
      lock:    `Аккаунт ${target?.actor_email || ""} қуфл шуд (симуляция)`,
      kill:    `Сессия ${target?.ip_address || ""} хотима ёфт (симуляция)`,
      logout:  `Корбар ${target?.actor_email || ""} хориҷ шуд (симуляция)`,
      disable: `Корбар ${target?.actor_email || ""} ғайрифаъол шуд (симуляция)`,
      rollback:"Иҷозат ба ҳолати қаблӣ баргардонда шуд (симуляция)",
      export:  "Ҳодиса ба Excel содир шуд",
    };
    notify(msgs[action] || "Амал иҷро шуд");
    if (action === "export" && target) {
      const ws = XLSX.utils.json_to_sheet([target]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Incident");
      XLSX.writeFile(wb, `incident_${(target.id || "ev").slice(0, 8)}.xlsx`);
    }
  };

  const handleExport = () => {
    if (!logs.length) return;
    const ws = XLSX.utils.json_to_sheet(logs.map((l: any) => ({
      "Сана": format(new Date(l.created_at), "dd.MM.yyyy HH:mm:ss"),
      "Корбар": l.actor_email || "система", "Амал": l.action ?? "",
      "Манбаъ": l.entity_type ?? "", "IP": l.ip_address ?? "",
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SecurityCenter");
    XLSX.writeFile(wb, `security_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const refetchAll = () => {
    auditQ.refetch(); secEvQ.refetch(); loginQ.refetch(); roleQ.refetch();
    aiQ.refetch(); devicesQ.refetch(); sessQ.refetch();
  };

  /* ══════════════════════════════════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════════════════════════════════ */
  const invMeta = selectedEv ? SEV[sevOf(selectedEv.action || "")] : SEV.info;

  return (
    <div ref={containerRef} className="-mx-4 md:-mx-7 -my-5 md:-my-7"
      style={{ background: "hsl(var(--background))", display: "flex", flexDirection: "column", height: isFS ? "100vh" : "calc(100vh - 56px)", overflow: "hidden" }}>

      {/* TOAST */}
      {toast && (
        <div style={{ position: "fixed", top: 68, right: 18, zIndex: 9999, padding: "9px 14px", borderRadius: 10, background: a(toast.col,"0.15"), border: `1px solid ${a(toast.col,"0.4")}`, backdropFilter: "blur(8px)", display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: toast.col }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: "hsl(var(--foreground))" }}>{toast.msg}</span>
          <button onClick={() => setToast(null)} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", marginLeft: 4 }}>
            <X style={{ width: 10, height: 10, color: "hsl(var(--muted-foreground))" }} />
          </button>
        </div>
      )}

      {/* ══ GLOBAL BAR ══ */}
      <div style={{ background: NAV_BG, padding: "0 16px", height: 48, display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid rgba(255,255,255,0.07)", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, flexShrink: 0 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: a(ROSE,"0.2"), display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ShieldAlert style={{ width: 13, height: 13, color: "hsl(347 91% 75%)" }} />
          </div>
          <div>
            <p style={{ fontSize: 11, fontWeight: 800, color: "#fff", lineHeight: 1 }}>SECURITY CENTER</p>
            <p style={{ fontSize: 7.5, color: "rgba(255,255,255,0.28)", marginTop: 1 }}>SMART UMS · Маркази Амнияти</p>
          </div>
        </div>
        <div style={{ width: 1, height: 20, background: "rgba(255,255,255,0.1)", flexShrink: 0 }} />
        {/* LIVE */}
        <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 20, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", flexShrink: 0 }}>
          <div style={{ width: 5, height: 5, borderRadius: "50%", background: EMERALD, boxShadow: `0 0 6px ${EMERALD}` }} />
          <span style={{ fontSize: 7.5, fontWeight: 800, color: "rgba(255,255,255,0.6)", letterSpacing: "0.12em" }}>LIVE</span>
        </div>
        {/* Risk score */}
        <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 20, background: a(riskCol,"0.15"), border: `1px solid ${a(riskCol,"0.35")}`, flexShrink: 0 }}>
          <Shield style={{ width: 9, height: 9, color: riskCol }} />
          <span style={{ fontSize: 11, fontWeight: 800, color: riskCol }}>{riskScore}</span>
          <span style={{ fontSize: 8, fontWeight: 700, color: riskCol }}>{riskLabel}</span>
        </div>
        {/* Real counters */}
        <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
          <Pill v={critSecEvs} label="критикӣ" col={ROSE} />
          <Pill v={failLogin1h} label="fail/1с" col={AMBER} />
          <Pill v={last24hLog.length} label="амал/24с" col={BLUE} />
          <Pill v={uniqueUsers.length} label="корбар" col={EMERALD} />
        </div>
        <div style={{ flex: 1 }} />
        {/* Time window */}
        {(["1h","24h","7d","30d"] as const).map((tw, i) => (
          <button key={tw} onClick={() => setTimeWin(tw)}
            style={{ padding: "2px 9px", borderRadius: 16, border: `1px solid ${timeWin === tw ? a(BLUE,"0.5") : "rgba(255,255,255,0.1)"}`, background: timeWin === tw ? a(BLUE,"0.15") : "transparent", cursor: "pointer", fontSize: 9.5, fontWeight: timeWin === tw ? 700 : 400, color: timeWin === tw ? BLUE : "rgba(255,255,255,0.4)", flexShrink: 0 }}>
            {["1С","24С","7Р","30Р"][i]}
          </button>
        ))}
        <button onClick={toggleFS} style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {isFS ? <Minimize2 style={{ width: 10, height: 10, color: "rgba(255,255,255,0.5)" }} /> : <Maximize2 style={{ width: 10, height: 10, color: "rgba(255,255,255,0.5)" }} />}
        </button>
        <button onClick={refetchAll} style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.05)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <RefreshCw style={{ width: 10, height: 10, color: "rgba(255,255,255,0.5)" }} />
        </button>
        <button onClick={handleExport} style={{ display: "flex", alignItems: "center", gap: 4, padding: "0 10px", height: 26, borderRadius: 7, background: a(ROSE,"0.15"), border: `1px solid ${a(ROSE,"0.25")}`, cursor: "pointer", fontSize: 9.5, fontWeight: 700, color: "hsl(347 91% 75%)" }}>
          <Download style={{ width: 9, height: 9 }} /> Экспорт
        </button>
      </div>

      {/* ══ MODULE TABS (OR INVESTIGATION HEADER) ══ */}
      {!selectedEv ? (
        <div style={{ background: MOD_BG, borderBottom: "1px solid rgba(255,255,255,0.07)", height: 38, display: "flex", alignItems: "stretch", flexShrink: 0, overflowX: "auto" }}>
          {MODS.map(m => {
            const active = module === m.id;
            return (
              <button key={m.id} onClick={() => setModule(m.id)}
                style={{ display: "flex", alignItems: "center", gap: 5, padding: "0 12px", height: 38, border: "none", borderBottom: active ? `2px solid ${BLUE}` : "2px solid transparent", background: "transparent", cursor: "pointer", flexShrink: 0, position: "relative" as const }}>
                <m.icon style={{ width: 11, height: 11, color: active ? BLUE : "rgba(255,255,255,0.35)" }} />
                <span style={{ fontSize: 10.5, fontWeight: active ? 700 : 500, color: active ? BLUE : "rgba(255,255,255,0.4)", whiteSpace: "nowrap" }}>{m.label}</span>
                {m.count > 0 && (
                  <span style={{ fontSize: 9, fontWeight: 800, padding: "0 5px", borderRadius: 10, background: m.alert ? a(ROSE,"0.2") : a(BLUE,"0.15"), color: m.alert ? ROSE : BLUE, border: `1px solid ${m.alert ? a(ROSE,"0.3") : a(BLUE,"0.2")}` }}>{m.count}</span>
                )}
                {m.alert && m.count > 0 && <div style={{ position: "absolute" as const, top: 6, right: 5, width: 5, height: 5, borderRadius: "50%", background: ROSE, boxShadow: `0 0 5px ${a(ROSE,"0.8")}` }} />}
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ background: "hsl(222 47% 9%)", padding: "9px 16px", flexShrink: 0, borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <button onClick={() => setSelectedEv(null)}
              style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 7, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.06)", cursor: "pointer", flexShrink: 0 }}>
              <ArrowLeft style={{ width: 11, height: 11, color: "rgba(255,255,255,0.7)" }} />
              <span style={{ fontSize: 10, fontWeight: 600, color: "rgba(255,255,255,0.7)" }}>Назад (Esc)</span>
            </button>
            <div style={{ width: 1, height: 22, background: "rgba(255,255,255,0.1)" }} />
            <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 6, background: invMeta.bg, color: invMeta.col }}>{selectedEv.action || "—"}</span>
            <div>
              <p style={{ fontSize: 11, fontWeight: 600, color: "#fff", lineHeight: 1 }}>{selectedEv.actor_email || "Система"}</p>
              <p style={{ fontSize: 9, color: "rgba(255,255,255,0.3)", marginTop: 2 }}>{format(new Date(selectedEv.created_at), "dd.MM.yyyy · HH:mm:ss")}</p>
            </div>
            <div style={{ flex: 1 }} />
            <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 20, background: a(riskCol,"0.15"), border: `1px solid ${a(riskCol,"0.3")}` }}>
              <Shield style={{ width: 9, height: 9, color: riskCol }} />
              <span style={{ fontSize: 10, fontWeight: 700, color: riskCol }}>Хавф: {riskScore}/100</span>
            </div>
            <button onClick={() => setCompareMode(v => !v)}
              style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 9px", borderRadius: 7, border: `1px solid ${compareMode ? a(BLUE,"0.5") : "rgba(255,255,255,0.1)"}`, background: compareMode ? a(BLUE,"0.12") : "transparent", cursor: "pointer", fontSize: 9.5, color: compareMode ? BLUE : "rgba(255,255,255,0.5)" }}>
              <ArrowLeftRight style={{ width: 9, height: 9 }} /> Пеш/Пас
            </button>
          </div>
          <div style={{ display: "flex", gap: 5, marginTop: 8, flexWrap: "wrap" as const }}>
            {([
              { id: "lock",    label: "Қуфл",       icon: Lock,      col: ROSE    },
              { id: "kill",    label: "Kill Session",icon: Zap,       col: AMBER   },
              { id: "logout",  label: "Force Logout",icon: LogOut,    col: AMBER   },
              { id: "disable", label: "Disable",     icon: UserX,     col: ROSE    },
              { id: "rollback",label: "Rollback",    icon: RotateCcw, col: VIOLET  },
              { id: "export",  label: "Export",      icon: Download,  col: EMERALD },
            ] as const).map(ac => (
              <button key={ac.id} onClick={() => handleAction(ac.id, selectedEv)}
                style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 7, border: `1px solid ${a(ac.col,"0.3")}`, background: a(ac.col,"0.1"), cursor: "pointer", fontSize: 10, fontWeight: 600, color: ac.col }}
                onMouseEnter={e => (e.currentTarget.style.background = a(ac.col,"0.2"))}
                onMouseLeave={e => (e.currentTarget.style.background = a(ac.col,"0.1"))}>
                <ac.icon style={{ width: 10, height: 10 }} /> {ac.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ══ WORKSPACE ══ */}
      <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>

        {/* ████ INVESTIGATION ████ */}
        {selectedEv && (() => {
          const l = selectedEv;
          const actorEvs = logs.filter((r: any) => r.id !== l.id && r.actor_email === l.actor_email).slice(0, 20);
          const ipEvs    = logs.filter((r: any) => r.id !== l.id && r.ip_address === l.ip_address && l.ip_address).slice(0, 10);

          const ITABS: { id: InvTab; label: string; icon: React.ElementType }[] = [
            { id: "timeline", label: "Хронология", icon: Clock       },
            { id: "data",     label: "Маълумот",   icon: Database    },
            { id: "related",  label: "Алоқа",      icon: Hash        },
            { id: "risk",     label: "Таҳлил",     icon: ShieldAlert },
          ];

          return (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <CorrelationGraph ev={l} />
              <div style={{ display: "flex", background: "hsl(var(--card)/0.5)", borderBottom: "1px solid hsl(var(--border))", flexShrink: 0 }}>
                {ITABS.map(t => (
                  <button key={t.id} onClick={() => setInvTab(t.id)}
                    style={{ display: "flex", alignItems: "center", gap: 6, padding: "9px 18px", border: "none", borderBottom: invTab === t.id ? `2px solid ${BLUE}` : "2px solid transparent", background: "transparent", cursor: "pointer" }}>
                    <t.icon style={{ width: 11, height: 11, color: invTab === t.id ? BLUE : "hsl(var(--muted-foreground))" }} />
                    <span style={{ fontSize: 11, fontWeight: invTab === t.id ? 700 : 500, color: invTab === t.id ? BLUE : "hsl(var(--muted-foreground))" }}>{t.label}</span>
                  </button>
                ))}
              </div>
              <div style={{ flex: 1, overflowY: "auto" }}>

                {invTab === "timeline" && (
                  <div style={{ padding: 18 }}>
                    <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 14 }}>
                      Хронологияи {l.actor_email || "Система"} · {actorEvs.length} рӯйдод аз audit_logs
                    </p>
                    {actorEvs.length === 0 ? (
                      <div style={{ padding: "40px", textAlign: "center" as const, color: "hsl(var(--muted-foreground))" }}>
                        Дигар рӯйдодҳои ин корбар дар базадан ёфт нашуд
                      </div>
                    ) : (
                      <div style={{ position: "relative" as const }}>
                        <div style={{ position: "absolute" as const, left: 20, top: 0, bottom: 0, width: 1, background: "hsl(var(--border))" }} />
                        {actorEvs.map((r: any) => {
                          const rm = SEV[sevOf(r.action || "")];
                          return (
                            <div key={r.id} style={{ display: "flex", gap: 14, marginBottom: 8, paddingLeft: 8 }}>
                              <div style={{ width: 24, height: 24, borderRadius: "50%", background: a(rm.col,"0.15"), border: `2px solid ${rm.col}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, zIndex: 1 }}>
                                <div style={{ width: 6, height: 6, borderRadius: "50%", background: rm.col }} />
                              </div>
                              <div onClick={() => setSelectedEv(r)}
                                style={{ flex: 1, padding: "7px 11px", borderRadius: 8, background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))", cursor: "pointer" }}
                                onMouseEnter={e => (e.currentTarget.style.background = a(rm.col,"0.06"))}
                                onMouseLeave={e => (e.currentTarget.style.background = "hsl(var(--muted)/0.3)")}>
                                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                                  <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: rm.bg, color: rm.col }}>{r.action}</span>
                                  <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}>{format(new Date(r.created_at), "HH:mm:ss")}</span>
                                </div>
                                <p style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))", marginTop: 3 }}>{r.entity_type || "—"} · {r.ip_address || "—"}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {invTab === "data" && (
                  <div style={{ padding: 18 }}>
                    {compareMode ? (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        <div>
                          <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 8 }}>Пеш (old_values)</p>
                          {l.old_values ? (
                            <pre style={{ fontSize: 9.5, fontFamily: "monospace", padding: 10, borderRadius: 8, border: `1px solid ${a(AMBER,"0.2")}`, background: a(AMBER,"0.04"), color: "hsl(var(--foreground))", overflowX: "auto", maxHeight: 320, overflowY: "auto", margin: 0 }}>
                              {JSON.stringify(l.old_values, null, 2)}
                            </pre>
                          ) : <div style={{ padding: 20, textAlign: "center" as const, color: "hsl(var(--muted-foreground))", borderRadius: 8, border: "1px solid hsl(var(--border))", fontSize: 11 }}>old_values нест</div>}
                        </div>
                        <div>
                          <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 8 }}>Пас (new_values)</p>
                          {l.new_values ? (
                            <pre style={{ fontSize: 9.5, fontFamily: "monospace", padding: 10, borderRadius: 8, border: `1px solid ${a(EMERALD,"0.2")}`, background: a(EMERALD,"0.04"), color: "hsl(var(--foreground))", overflowX: "auto", maxHeight: 320, overflowY: "auto", margin: 0 }}>
                              {JSON.stringify(l.new_values, null, 2)}
                            </pre>
                          ) : <div style={{ padding: 20, textAlign: "center" as const, color: "hsl(var(--muted-foreground))", borderRadius: 8, border: "1px solid hsl(var(--border))", fontSize: 11 }}>new_values нест</div>}
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        {[
                          { k: "ID", v: l.id || "—", mono: true },
                          { k: "Корбар", v: l.actor_email || "Система", mono: false },
                          { k: "Actor ID", v: l.actor_id || "—", mono: true },
                          { k: "IP-суроға", v: l.ip_address || "—", mono: true },
                          { k: "Амал", v: l.action || "—", mono: false },
                          { k: "Манбаъ", v: l.entity_type || "—", mono: false },
                          { k: "Сана", v: format(new Date(l.created_at), "dd.MM.yyyy"), mono: false },
                          { k: "Вақт", v: format(new Date(l.created_at), "HH:mm:ss"), mono: true },
                          { k: "User Agent", v: (l.user_agent || "—").slice(0, 50), mono: true },
                        ].map(row => (
                          <div key={row.k} style={{ padding: "7px 9px", borderRadius: 8, background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))" }}>
                            <p style={{ fontSize: 8, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.08em", color: "hsl(var(--muted-foreground))", marginBottom: 3 }}>{row.k}</p>
                            <p style={{ fontSize: 10, fontWeight: 700, color: "hsl(var(--foreground))", fontFamily: row.mono ? "monospace" : "inherit", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.v}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {invTab === "related" && (
                  <div style={{ padding: 18, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                    <div>
                      <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 10 }}>Ҳамон корбар ({actorEvs.length} рӯйдод)</p>
                      {actorEvs.slice(0, 8).map((r: any) => { const rm = SEV[sevOf(r.action||"")]; return (
                        <div key={r.id} onClick={() => setSelectedEv(r)}
                          style={{ display: "flex", alignItems: "center", gap: 7, padding: "6px 9px", borderRadius: 8, background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))", cursor: "pointer", marginBottom: 5 }}
                          onMouseEnter={e => (e.currentTarget.style.background = a(rm.col,"0.06"))}
                          onMouseLeave={e => (e.currentTarget.style.background = "hsl(var(--muted)/0.3)")}>
                          <div style={{ width: 5, height: 5, borderRadius: "50%", background: rm.col }} />
                          <span style={{ flex: 1, fontSize: 10, fontWeight: 600, color: rm.col, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.action}</span>
                          <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{ago(new Date(r.created_at))}</span>
                        </div>
                      ); })}
                    </div>
                    <div>
                      <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 10 }}>Ҳамон IP ({ipEvs.length} рӯйдод)</p>
                      {ipEvs.length === 0 ? <p style={{ fontSize: 11, color: "hsl(var(--muted-foreground))" }}>IP маҳаллӣ ё холӣ</p> :
                        ipEvs.slice(0, 8).map((r: any) => { const rm = SEV[sevOf(r.action||"")]; return (
                          <div key={r.id} onClick={() => setSelectedEv(r)}
                            style={{ display: "flex", alignItems: "center", gap: 7, padding: "6px 9px", borderRadius: 8, background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))", cursor: "pointer", marginBottom: 5 }}
                            onMouseEnter={e => (e.currentTarget.style.background = a(rm.col,"0.06"))}
                            onMouseLeave={e => (e.currentTarget.style.background = "hsl(var(--muted)/0.3)")}>
                            <div style={{ width: 5, height: 5, borderRadius: "50%", background: rm.col }} />
                            <span style={{ flex: 1, fontSize: 10, fontWeight: 600, color: rm.col, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.action}</span>
                            <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{ago(new Date(r.created_at))}</span>
                          </div>
                        ); })}
                    </div>
                  </div>
                )}

                {invTab === "risk" && (
                  <div style={{ padding: 18 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
                      <div style={{ padding: 14, borderRadius: 12, background: a(riskCol,"0.07"), border: `1px solid ${a(riskCol,"0.25")}` }}>
                        <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 8 }}>Индекси Хавфи Система</p>
                        <p style={{ fontSize: 38, fontWeight: 900, color: riskCol, lineHeight: 1 }}>{riskScore}<span style={{ fontSize: 16 }}>/100</span></p>
                        <p style={{ fontSize: 11, fontWeight: 700, color: riskCol, marginTop: 6 }}>
                          {critSecEvs} критикӣ + {highSecEvs} баланд + {failLogin1h} fail
                        </p>
                      </div>
                      <div style={{ padding: 14, borderRadius: 12, background: a(invMeta.col,"0.07"), border: `1px solid ${a(invMeta.col,"0.25")}` }}>
                        <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 8 }}>Сатҳи Рӯйдод</p>
                        <p style={{ fontSize: 26, fontWeight: 800, color: invMeta.col }}>{invMeta.label}</p>
                        <p style={{ fontSize: 11, color: "hsl(var(--foreground))", marginTop: 6, lineHeight: 1.5 }}>
                          {sevOf(l.action||"") === "critical" && "Аксуламали фаврӣ лозим аст."}
                          {sevOf(l.action||"") === "high" && "Дар мӯҳлати 4 соат тафтиш шавад."}
                          {sevOf(l.action||"") === "medium" && "Назорати давомнок талаб карда мешавад."}
                          {(sevOf(l.action||"") === "low" || sevOf(l.action||"") === "info") && "Рӯйдоди маъмулии система."}
                        </p>
                      </div>
                    </div>
                    <div style={{ padding: "12px 14px", borderRadius: 12, background: a(VIOLET,"0.06"), border: `1px solid ${a(VIOLET,"0.2")}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                        <Sparkles style={{ width: 12, height: 12, color: VIOLET }} />
                        <p style={{ fontSize: 11, fontWeight: 700, color: VIOLET }}>Тавсияҳои Амниятӣ</p>
                      </div>
                      {[
                        sevOf(l.action||"") === "critical" && "Рӯйдодро фавран тафтиш кунед ва корбарро маҳдуд созед",
                        sevOf(l.action||"") === "high" && "Сессияро хотима диҳед ва огоҳиномаи амниятӣ фиристед",
                        l.ip_address && "IP-суроғаро дар системаи мониторинг белгӣ кунед",
                        ["GRANT","REVOKE","PERMISSION"].some(k => (l.action||"").toUpperCase().includes(k)) && "Тағйироти иҷозатро тасдиқ кунед",
                      ].filter(Boolean).map((rec, i) => (
                        <div key={i} style={{ display: "flex", gap: 7, padding: "7px 9px", borderRadius: 8, background: a(VIOLET,"0.04"), border: `1px solid ${a(VIOLET,"0.12")}`, marginBottom: 6 }}>
                          <ChevronRight style={{ width: 10, height: 10, color: VIOLET, flexShrink: 0, marginTop: 2 }} />
                          <span style={{ fontSize: 10.5, color: "hsl(var(--foreground))", lineHeight: 1.5 }}>{rec as string}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>
          );
        })()}

        {/* ████ MODULE WORKSPACE ████ */}
        {!selectedEv && (
          <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>

            {/* ── INCIDENTS ── */}
            {module === "incidents" && (() => {
              const unresolved = secEvData.filter((e: any) => !e.resolved);
              if (!secEvQ.isLoading && secEvData.length === 0) {
                return <EmptyState icon={AlertTriangle} title="Ҳодисаҳои амниятӣ вуҷуд надорад" reason="Ҷадвали security_events холӣ аст. Маълумоти нишонӣ созед ё системаи ошкоркуниро пайваст кунед." onGenerate={generateDemo} generating={generating} />;
              }
              return (
                <div style={{ flex: 1, overflow: "hidden", display: "grid", gridTemplateColumns: "380px 1fr" }}>
                  <div style={{ borderRight: "1px solid hsl(var(--border))", overflowY: "auto", background: "hsl(var(--card)/0.3)" }}>
                    <div style={{ padding: "9px 14px", borderBottom: "1px solid hsl(var(--border))", display: "flex", alignItems: "center", gap: 7, background: "hsl(var(--card)/0.5)" }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: ROSE, boxShadow: `0 0 5px ${ROSE}` }} />
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: "hsl(var(--foreground))" }}>Навбати Ҳодисаҳо</span>
                      <span style={{ marginLeft: "auto", fontSize: 10, fontWeight: 800, color: ROSE, padding: "1px 7px", borderRadius: 4, background: a(ROSE,"0.1") }}>{unresolved.length} кушода</span>
                    </div>
                    {secEvQ.isLoading ? [1,2,3].map(i => <div key={i} style={{ height: 80, background: "hsl(var(--muted))", margin: "8px 12px", borderRadius: 10, opacity: 0.3 }} />) :
                      unresolved.map((e: any) => {
                        const m = SEV[sevFromStr(e.severity)];
                        return (
                          <div key={e.id} style={{ margin: "6px 10px", borderRadius: 10, background: "hsl(var(--card))", border: `1px solid ${a(m.col,"0.25")}`, overflow: "hidden" }}>
                            <div style={{ height: 3, background: m.col }} />
                            <div style={{ padding: "10px 12px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
                                <span style={{ fontSize: 9, fontWeight: 800, padding: "1px 7px", borderRadius: 4, background: m.bg, color: m.col }}>{m.label.toUpperCase()}</span>
                                <span style={{ fontSize: 10.5, fontWeight: 700, color: "hsl(var(--foreground))", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.type}</span>
                                <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{ago(new Date(e.created_at))}</span>
                              </div>
                              <p style={{ fontSize: 11, color: "hsl(var(--foreground))", lineHeight: 1.4, marginBottom: 6 }}>{e.description}</p>
                              <p style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}>
                                {e.actor_email || "—"} · {e.ip_address || "—"}
                              </p>
                              <button onClick={() => { const av = logs.find((l: any) => l.actor_email === e.actor_email) || logs[0]; if (av) { setSelectedEv(av); setInvTab("timeline"); } }}
                                style={{ marginTop: 8, width: "100%", padding: "5px", borderRadius: 7, border: `1px solid ${a(m.col,"0.35")}`, background: a(m.col,"0.08"), cursor: "pointer", fontSize: 10, fontWeight: 700, color: m.col, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                                <Eye style={{ width: 10, height: 10 }} /> Тафтиш кунед →
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                  <div style={{ overflowY: "auto" }}>
                    <div style={{ padding: "9px 14px", borderBottom: "1px solid hsl(var(--border))", display: "flex", alignItems: "center", gap: 7, background: "hsl(var(--card)/0.2)" }}>
                      <div style={{ width: 6, height: 6, borderRadius: "50%", background: EMERALD, boxShadow: `0 0 6px ${EMERALD}` }} />
                      <span style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--foreground))" }}>Фаъолияти audit_logs · зинда</span>
                      <span style={{ marginLeft: "auto", fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{winLogs.length} рӯйдод</span>
                    </div>
                    {auditQ.isLoading ? [1,2,3,4].map(i => <div key={i} style={{ height: 56, background: "hsl(var(--muted))", margin: "6px 12px", borderRadius: 8, opacity: 0.3 }} />) :
                      winLogs.length === 0 ? <EmptyState icon={Activity} title="audit_logs холӣ аст" reason="Дар мӯҳлати интихобшуда амал сабт нашудааст." onGenerate={generateDemo} generating={generating} /> :
                      winLogs.slice(0, 80).map((l: any) => <EventRow key={l.id} l={l} onSelect={ev => { setSelectedEv(ev); setInvTab("timeline"); }} />)}
                  </div>
                </div>
              );
            })()}

            {/* ── LIVE ── */}
            {module === "live" && (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <div style={{ padding: "0 14px", display: "flex", gap: 2, borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--card)/0.3)", flexShrink: 0, overflowX: "auto" }}>
                  {([
                    { id: "all",   label: "Ҳама"     },
                    { id: "crit",  label: "Хатарнок" },
                    { id: "auth",  label: "Вуруд"    },
                    { id: "perms", label: "Иҷозат"   },
                    { id: "ai",    label: "AI"        },
                    { id: "db",    label: "База"      },
                    { id: "err",   label: "Хатогиҳо" },
                  ] as const).map(t => (
                    <button key={t.id} onClick={() => setLiveFilter(t.id)}
                      style={{ padding: "0 11px", height: 38, border: "none", borderBottom: liveFilter === t.id ? `2px solid ${BLUE}` : "2px solid transparent", background: "transparent", cursor: "pointer", fontSize: 11, fontWeight: liveFilter === t.id ? 700 : 500, color: liveFilter === t.id ? BLUE : "hsl(var(--muted-foreground))", whiteSpace: "nowrap", flexShrink: 0 }}>
                      {t.label}
                    </button>
                  ))}
                  <div style={{ flex: 1 }} />
                  <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 8px" }}>
                    <Search style={{ width: 11, height: 11, color: "hsl(var(--muted-foreground))" }} />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯ…"
                      style={{ height: 24, padding: "0 8px", width: 180, borderRadius: 6, border: "1px solid hsl(var(--border))", background: "hsl(var(--background))", fontSize: 11, color: "hsl(var(--foreground))", outline: "none" }} />
                  </div>
                </div>
                <div style={{ flex: 1, overflowY: "auto" }}>
                  {auditQ.isLoading ? [1,2,3,4,5].map(i => <div key={i} style={{ height: 56, background: "hsl(var(--muted))", margin: "6px 12px", borderRadius: 8, opacity: 0.3 }} />) :
                    filteredLive.length === 0 ? <EmptyState icon={Activity} title="Рӯйдод ёфт нашуд" reason="audit_logs дар ин давра холӣ аст ё филтр мувофиқ нест." onGenerate={generateDemo} generating={generating} /> :
                    filteredLive.map((l: any) => <EventRow key={l.id} l={l} onSelect={ev => { setSelectedEv(ev); setInvTab("timeline"); }} />)}
                </div>
              </div>
            )}

            {/* ── USERS ── */}
            {module === "users" && (
              <div style={{ flex: 1, overflow: "hidden", display: "grid", gridTemplateColumns: "280px 1fr" }}>
                <div style={{ borderRight: "1px solid hsl(var(--border))", overflowY: "auto" }}>
                  {uniqueUsers.length === 0 ? <EmptyState icon={Users} title="Корбар ёфт нашуд" reason="audit_logs дар ин давра корбари фаъол надорад." onGenerate={generateDemo} generating={generating} /> :
                    uniqueUsers.map(u => {
                      const rc = u.danger > 3 ? ROSE : u.danger > 0 ? AMBER : EMERALD;
                      const active = focusUser === u.email;
                      return (
                        <div key={u.email} onClick={() => setFocusUser(active ? null : u.email)}
                          style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 14px", borderBottom: "1px solid hsl(var(--border)/0.3)", cursor: "pointer", background: active ? a(BLUE,"0.07") : "transparent", borderLeft: `3px solid ${active ? BLUE : "transparent"}` }}
                          onMouseEnter={e => { if (!active) e.currentTarget.style.background = "hsl(var(--muted)/0.3)"; }}
                          onMouseLeave={e => { if (!active) e.currentTarget.style.background = "transparent"; }}>
                          <div style={{ width: 30, height: 30, borderRadius: 8, background: a(BLUE,"0.12"), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <span style={{ fontSize: 13, fontWeight: 800, color: BLUE }}>{(u.email[0] || "?").toUpperCase()}</span>
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ fontSize: 10.5, fontWeight: 700, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email}</p>
                            <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>{u.events} рӯйдод · {ago(new Date(u.last))}</p>
                          </div>
                          {u.danger > 0 && <span style={{ fontSize: 9, fontWeight: 700, color: ROSE, padding: "1px 5px", borderRadius: 3, background: a(ROSE,"0.1") }}>{u.danger}!</span>}
                          <div style={{ width: 7, height: 7, borderRadius: "50%", background: rc }} />
                        </div>
                      );
                    })}
                </div>
                <div style={{ overflowY: "auto" }}>
                  {!focusUser ? (
                    <div style={{ padding: "60px 20px", textAlign: "center" as const }}>
                      <Server style={{ width: 26, height: 26, color: "hsl(var(--muted-foreground))", margin: "0 auto 10px" }} />
                      <p style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>Чапак бизнед — корбарро интихоб кунед</p>
                    </div>
                  ) : (
                    <>
                      <div style={{ padding: "10px 14px", borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--card)/0.3)", display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))", flex: 1 }}>{focusUser}</span>
                        <button onClick={() => { const ev = logs.find((l: any) => l.actor_email === focusUser); if (ev) { setSelectedEv(ev); setInvTab("timeline"); } }}
                          style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 7, border: `1px solid ${a(BLUE,"0.4")}`, background: a(BLUE,"0.1"), cursor: "pointer", fontSize: 10, fontWeight: 700, color: BLUE }}>
                          <Eye style={{ width: 10, height: 10 }} /> Тафтиш
                        </button>
                        <button onClick={() => handleAction("lock", { actor_email: focusUser })}
                          style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 7, border: `1px solid ${a(ROSE,"0.4")}`, background: a(ROSE,"0.1"), cursor: "pointer", fontSize: 10, fontWeight: 700, color: ROSE }}>
                          <Lock style={{ width: 10, height: 10 }} /> Қуфл
                        </button>
                      </div>
                      {logs.filter((l: any) => l.actor_email === focusUser).slice(0, 80).map((l: any) => <EventRow key={l.id} l={l} onSelect={ev => { setSelectedEv(ev); setInvTab("timeline"); }} />)}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ── SESSIONS ── */}
            {module === "sessions" && (() => {
              if (!sessQ.isLoading && sessData.length === 0) {
                return <EmptyState icon={Key} title="Сессияҳо ёфт нашуд" reason="Ҷадвали user_sessions холӣ аст. Маълумоти нишонӣ созед ё корбарон ворид шаванд." onGenerate={generateDemo} generating={generating} />;
              }
              return (
                <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginBottom: 12 }}>
                    {[
                      { v: sessData.filter((s: any) => s.is_active).length, label: "Фаъол ҳозир", col: EMERALD },
                      { v: sessData.length, label: "Умумӣ", col: BLUE },
                      { v: sessData.reduce((s: number, x: any) => s + (x.events_count || 0), 0), label: "Рӯйдодҳо", col: VIOLET },
                    ].map(st => (
                      <div key={st.label} style={{ padding: "10px 14px", borderRadius: 10, background: a(st.col,"0.08"), border: `1px solid ${a(st.col,"0.2")}` }}>
                        <p style={{ fontSize: 22, fontWeight: 800, color: st.col, lineHeight: 1 }}>{st.v}</p>
                        <p style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))", marginTop: 4 }}>{st.label}</p>
                      </div>
                    ))}
                  </div>
                  {sessQ.isLoading ? [1,2,3].map(i => <div key={i} style={{ height: 56, background: "hsl(var(--muted))", borderRadius: 10, marginBottom: 6, opacity: 0.3 }} />) :
                    sessData.map((s: any) => {
                      const rc = s.is_active ? EMERALD : "hsl(var(--muted-foreground))";
                      return (
                        <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", marginBottom: 5, borderRadius: 12, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                          <div style={{ width: 32, height: 32, borderRadius: 8, background: a(BLUE,"0.1"), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <span style={{ fontSize: 13, fontWeight: 800, color: BLUE }}>{(s.actor_email?.[0] || "?").toUpperCase()}</span>
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ fontSize: 11, fontWeight: 700, color: "hsl(var(--foreground))", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.actor_email || "—"}</p>
                            <div style={{ display: "flex", gap: 8, marginTop: 2 }}>
                              <span style={{ fontSize: 10, fontFamily: "monospace", color: CYAN }}>{s.ip_address || "—"}</span>
                              <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>· {s.events_count || 0} рӯйдод · {ago(new Date(s.created_at))}</span>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "2px 8px", borderRadius: 12, background: a(rc,"0.1") }}>
                            <div style={{ width: 5, height: 5, borderRadius: "50%", background: rc }} />
                            <span style={{ fontSize: 9, fontWeight: 700, color: rc }}>{s.is_active ? "Фаъол" : "Тамом"}</span>
                          </div>
                          <button onClick={() => handleAction("kill", { ip_address: s.ip_address, actor_email: s.actor_email })}
                            style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 9px", borderRadius: 7, border: `1px solid ${a(AMBER,"0.3")}`, background: a(AMBER,"0.08"), cursor: "pointer", fontSize: 10, fontWeight: 700, color: AMBER }}>
                            <Zap style={{ width: 9, height: 9 }} /> Kill
                          </button>
                        </div>
                      );
                    })}
                </div>
              );
            })()}

            {/* ── DEVICES ── */}
            {module === "devices" && (() => {
              if (!devicesQ.isLoading && devData.length === 0) {
                return <EmptyState icon={Monitor} title="Дастгоҳҳо сабт нашудаанд" reason="Ҷадвали active_devices холӣ аст. Маълумоти нишонӣ созед." onGenerate={generateDemo} generating={generating} />;
              }
              return (
                <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 6, marginBottom: 12 }}>
                    {[
                      { v: devData.filter((d: any) => d.is_active).length, label: "Фаъол", col: EMERALD },
                      { v: devData.filter((d: any) => d.device_type === "mobile").length, label: "Mobile", col: BLUE },
                      { v: devData.filter((d: any) => d.device_type === "desktop").length, label: "Desktop", col: CYAN },
                      { v: [...new Set(devData.map((d: any) => d.ip_address))].length, label: "IP нав", col: VIOLET },
                    ].map(st => (
                      <div key={st.label} style={{ padding: "9px 12px", borderRadius: 10, background: a(st.col,"0.08"), border: `1px solid ${a(st.col,"0.2")}` }}>
                        <p style={{ fontSize: 20, fontWeight: 800, color: st.col, lineHeight: 1 }}>{st.v}</p>
                        <p style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))", marginTop: 3 }}>{st.label}</p>
                      </div>
                    ))}
                  </div>
                  {devicesQ.isLoading ? [1,2,3].map(i => <div key={i} style={{ height: 56, background: "hsl(var(--muted))", borderRadius: 10, marginBottom: 6, opacity: 0.3 }} />) :
                    devData.map((d: any) => (
                      <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", marginBottom: 5, borderRadius: 12, background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                        <div style={{ width: 34, height: 34, borderRadius: 9, background: a(CYAN,"0.1"), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          {d.device_type === "mobile" ? <Globe style={{ width: 15, height: 15, color: CYAN }} /> : <Monitor style={{ width: 15, height: 15, color: CYAN }} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: 12, fontWeight: 800, color: CYAN, fontFamily: "monospace" }}>{d.ip_address || "—"}</p>
                          <p style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>
                            {d.actor_email || "?"} · {d.browser || "—"} / {d.os || "—"} · {d.device_type}
                          </p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "2px 8px", borderRadius: 12, background: a(d.is_active ? EMERALD : AMBER,"0.1") }}>
                          <div style={{ width: 5, height: 5, borderRadius: "50%", background: d.is_active ? EMERALD : AMBER }} />
                          <span style={{ fontSize: 9, color: d.is_active ? EMERALD : AMBER }}>{ago(new Date(d.last_seen))}</span>
                        </div>
                        <button onClick={() => handleAction("kill", { ip_address: d.ip_address })}
                          style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 9px", borderRadius: 7, border: `1px solid ${a(ROSE,"0.3")}`, background: a(ROSE,"0.08"), cursor: "pointer", fontSize: 10, fontWeight: 700, color: ROSE }}>
                          <WifiOff style={{ width: 9, height: 9 }} /> Блок
                        </button>
                      </div>
                    ))}
                </div>
              );
            })()}

            {/* ── THREATS ── */}
            {module === "threats" && (() => {
              if (!secEvQ.isLoading && secEvData.length === 0) {
                return <EmptyState icon={ShieldAlert} title="Таҳдид ошкор нашуд" reason="Ҷадвали security_events холӣ аст. Маълумоти нишонӣ созед." onGenerate={generateDemo} generating={generating} />;
              }
              return (
                <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px" }}>
                  {secEvQ.isLoading ? [1,2,3].map(i => <div key={i} style={{ height: 120, background: "hsl(var(--muted))", borderRadius: 12, marginBottom: 8, opacity: 0.3 }} />) :
                    secEvData.map((e: any) => {
                      const m = SEV[sevFromStr(e.severity)];
                      return (
                        <div key={e.id} style={{ borderRadius: 14, background: "hsl(var(--card))", border: `1px solid ${a(m.col, e.resolved ? "0.15" : "0.3")}`, overflow: "hidden", marginBottom: 10, opacity: e.resolved ? 0.55 : 1 }}>
                          <div style={{ height: 4, background: e.resolved ? "hsl(var(--muted-foreground))" : m.col }} />
                          <div style={{ padding: "12px 16px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7 }}>
                              <AlertTriangle style={{ width: 14, height: 14, color: m.col }} />
                              <span style={{ fontSize: 13, fontWeight: 800, color: "hsl(var(--foreground))", flex: 1 }}>{e.type}</span>
                              <span style={{ fontSize: 9, fontWeight: 800, padding: "1px 8px", borderRadius: 4, background: m.bg, color: m.col }}>{m.label.toUpperCase()}</span>
                              {e.resolved && <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 7px", borderRadius: 4, background: a(EMERALD,"0.1"), color: EMERALD }}>ҲАЛШУД</span>}
                            </div>
                            <p style={{ fontSize: 12, color: "hsl(var(--foreground))", lineHeight: 1.5, marginBottom: 8 }}>{e.description}</p>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" as const, marginBottom: 8 }}>
                              {e.actor_email && <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 4, background: a(BLUE,"0.1"), color: BLUE, border: `1px solid ${a(BLUE,"0.2")}` }}>{e.actor_email}</span>}
                              {e.ip_address  && <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 4, background: a(CYAN,"0.1"), color: CYAN, border: `1px solid ${a(CYAN,"0.2")}`, fontFamily: "monospace" }}>{e.ip_address}</span>}
                              <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{ago(new Date(e.created_at))}</span>
                            </div>
                            {!e.resolved && (
                              <button onClick={() => { const av = logs.find((l: any) => l.actor_email === e.actor_email) || logs[0]; if (av) { setSelectedEv(av); setInvTab("risk"); } }}
                                style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 13px", borderRadius: 8, border: `1px solid ${a(m.col,"0.4")}`, background: a(m.col,"0.1"), cursor: "pointer", fontSize: 11, fontWeight: 700, color: m.col }}>
                                <Eye style={{ width: 10, height: 10 }} /> Тафтиш кунед →
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              );
            })()}

            {/* ── PERMISSIONS ── */}
            {module === "permissions" && (() => {
              if (!roleQ.isLoading && roleData.length === 0) {
                return <EmptyState icon={Lock} title="Тағйири иҷозат сабт нашудааст" reason="Ҷадвали role_changes холӣ аст. Маълумоти нишонӣ созед." onGenerate={generateDemo} generating={generating} />;
              }
              return (
                <div style={{ flex: 1, overflowY: "auto" }}>
                  {roleQ.isLoading ? [1,2,3].map(i => <div key={i} style={{ height: 58, background: "hsl(var(--muted))", margin: "6px 14px", borderRadius: 8, opacity: 0.3 }} />) :
                    roleData.map((r: any) => {
                      const col = r.action === "GRANT" ? ROSE : AMBER;
                      return (
                        <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderBottom: "1px solid hsl(var(--border)/0.3)" }}>
                          <div style={{ width: 32, height: 32, borderRadius: 8, background: a(col,"0.1"), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <Key style={{ width: 13, height: 13, color: col }} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                              <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: a(col,"0.12"), color: col }}>{r.action}</span>
                              <span style={{ fontSize: 10.5, fontWeight: 700, color: "hsl(var(--foreground))" }}>{r.changed_user_email || "—"}</span>
                              {r.old_role && r.new_role && <span style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))" }}>{r.old_role} → {r.new_role}</span>}
                            </div>
                            <p style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))" }}>{r.performed_by_email || "—"} · {r.reason || "—"}</p>
                          </div>
                          <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{ago(new Date(r.created_at))}</span>
                          <button onClick={() => handleAction("rollback", { actor_email: r.changed_user_email })}
                            style={{ display: "flex", alignItems: "center", gap: 4, padding: "4px 9px", borderRadius: 6, border: `1px solid ${a(VIOLET,"0.3")}`, background: a(VIOLET,"0.08"), cursor: "pointer", fontSize: 9.5, fontWeight: 700, color: VIOLET }}>
                            <RotateCcw style={{ width: 9, height: 9 }} /> Rollback
                          </button>
                        </div>
                      );
                    })}
                </div>
              );
            })()}

            {/* ── AI ── */}
            {module === "ai" && (() => {
              if (!aiQ.isLoading && aiData.length === 0) {
                return <EmptyState icon={Sparkles} title="AI логҳо вуҷуд надорад" reason="Ҷадвали ai_logs холӣ аст. Маълумоти нишонӣ созед ё AI функцияҳоро истифода баред." onGenerate={generateDemo} generating={generating} />;
              }
              const success = aiData.filter((d: any) => d.status === "success").length;
              const failed  = aiData.filter((d: any) => d.status === "failed").length;
              const avgTok  = aiData.length ? Math.round(aiData.reduce((s: number, d: any) => s + (d.tokens_used || 0), 0) / aiData.length) : 0;
              return (
                <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                  <div style={{ padding: "10px 14px", display: "flex", gap: 8, borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--card)/0.3)", flexShrink: 0 }}>
                    {[
                      { v: aiData.length, label: "Умумӣ",  col: VIOLET  },
                      { v: success,       label: "Муваф.", col: EMERALD },
                      { v: failed,        label: "Ноком",  col: ROSE    },
                      { v: avgTok,        label: "Токен ø", col: BLUE   },
                    ].map(st => (
                      <div key={st.label} style={{ padding: "5px 12px", borderRadius: 8, background: a(st.col,"0.08"), border: `1px solid ${a(st.col,"0.2")}` }}>
                        <p style={{ fontSize: 18, fontWeight: 800, color: st.col, lineHeight: 1 }}>{st.v}</p>
                        <p style={{ fontSize: 9, color: "hsl(var(--muted-foreground))", marginTop: 3 }}>{st.label}</p>
                      </div>
                    ))}
                  </div>
                  <div style={{ flex: 1, overflowY: "auto" }}>
                    {aiQ.isLoading ? [1,2,3].map(i => <div key={i} style={{ height: 56, background: "hsl(var(--muted))", margin: "6px 14px", borderRadius: 8, opacity: 0.3 }} />) :
                      aiData.map((d: any) => {
                        const isOk = d.status === "success";
                        return (
                          <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 9, padding: "10px 16px", borderBottom: "1px solid hsl(var(--border)/0.3)" }}>
                            <div style={{ width: 30, height: 30, borderRadius: 8, background: a(isOk ? VIOLET : ROSE,"0.12"), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                              <Sparkles style={{ width: 13, height: 13, color: isOk ? VIOLET : ROSE }} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <span style={{ fontSize: 10.5, fontWeight: 700, color: "hsl(var(--foreground))" }}>{d.operation}</span>
                                <span style={{ fontSize: 9, padding: "1px 5px", borderRadius: 3, background: a(isOk ? EMERALD : ROSE,"0.1"), color: isOk ? EMERALD : ROSE }}>{d.status}</span>
                                {d.model && <span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>{d.model}</span>}
                              </div>
                              <p style={{ fontSize: 9.5, color: "hsl(var(--muted-foreground))", marginTop: 2 }}>
                                {d.actor_email || "—"} · {d.tokens_used ? `${d.tokens_used} токен` : "—"} · {d.duration_ms ? `${d.duration_ms}ms` : "—"}
                              </p>
                            </div>
                            <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>{ago(new Date(d.created_at))}</span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              );
            })()}

            {/* ── DATABASE ── */}
            {module === "database" && (() => {
              if (!auditQ.isLoading && dbEvents.length === 0) {
                return <EmptyState icon={Database} title="База тағйир нашудааст" reason="Дар мӯҳлати интихобшуда INSERT/UPDATE/DELETE дар audit_logs сабт нашудааст." onGenerate={generateDemo} generating={generating} />;
              }
              const inserts = dbEvents.filter((l: any) => (l.action||"").toUpperCase().includes("INSERT")).length;
              const updates = dbEvents.filter((l: any) => (l.action||"").toUpperCase().includes("UPDATE")).length;
              const deletes = dbEvents.filter((l: any) => (l.action||"").toUpperCase().includes("DELETE")).length;
              return (
                <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                  <div style={{ padding: "10px 14px", display: "flex", gap: 8, borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--card)/0.3)", flexShrink: 0 }}>
                    {[
                      { v: inserts, label: "INSERT", col: EMERALD },
                      { v: updates, label: "UPDATE", col: BLUE    },
                      { v: deletes, label: "DELETE", col: ROSE    },
                      { v: dbEvents.length - inserts - updates - deletes, label: "Дигар", col: AMBER },
                    ].map(st => (
                      <div key={st.label} style={{ padding: "5px 12px", borderRadius: 8, background: a(st.col,"0.08"), border: `1px solid ${a(st.col,"0.2")}` }}>
                        <p style={{ fontSize: 18, fontWeight: 800, color: st.col, lineHeight: 1 }}>{st.v}</p>
                        <p style={{ fontSize: 9, fontFamily: "monospace", color: "hsl(var(--muted-foreground))", marginTop: 3 }}>{st.label}</p>
                      </div>
                    ))}
                  </div>
                  <div style={{ flex: 1, overflowY: "auto" }}>
                    {dbEvents.map((l: any) => <EventRow key={l.id} l={l} onSelect={ev => { setSelectedEv(ev); setInvTab("data"); }} />)}
                  </div>
                </div>
              );
            })()}

            {/* ── TIMELINE ── */}
            {module === "timeline" && (
              <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                <div style={{ padding: "12px 16px", borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--card)/0.3)", flexShrink: 0 }}>
                  <p style={{ fontSize: 9, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.1em", color: "hsl(var(--muted-foreground))", marginBottom: 8 }}>
                    24 соати охирин · audit_logs + login_history
                  </p>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 52 }}>
                    {Array.from({ length: 24 }, (_, i) => {
                      const hStart = subHours(new Date(), 23 - i);
                      const hEnd   = subHours(new Date(), 22 - i);
                      const aCount = logs.filter((l: any) => { const t = new Date(l.created_at); return t >= hStart && t < hEnd; }).length;
                      const lCount = loginData.filter((l: any) => { const t = new Date(l.created_at); return t >= hStart && t < hEnd; }).length;
                      const fCount = loginData.filter((l: any) => { const t = new Date(l.created_at); return t >= hStart && t < hEnd && l.status === "failed"; }).length;
                      const total  = aCount + lCount;
                      const maxH   = Math.max(...Array.from({ length: 24 }, (_, j) => {
                        const s = subHours(new Date(), 23 - j); const e = subHours(new Date(), 22 - j);
                        return logs.filter((l: any) => new Date(l.created_at) >= s && new Date(l.created_at) < e).length +
                               loginData.filter((l: any) => new Date(l.created_at) >= s && new Date(l.created_at) < e).length;
                      }), 1);
                      const h = Math.max((total / maxH) * 46, total > 0 ? 3 : 0);
                      return (
                        <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column" as const, alignItems: "center", gap: 2 }}>
                          <div style={{ width: "100%", height: h, borderRadius: "2px 2px 0 0", background: fCount > 0 ? a(ROSE,"0.7") : total > 0 ? a(BLUE,"0.5") : a(BLUE,"0.1"), transition: "height 0.3s" }} />
                          {i % 4 === 0 && <span style={{ fontSize: 7, color: "hsl(var(--muted-foreground))" }}>{format(hStart, "HH")}</span>}
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={{ width: 8, height: 8, borderRadius: 2, background: a(BLUE,"0.5") }} /><span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>audit_logs</span></div>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}><div style={{ width: 8, height: 8, borderRadius: 2, background: a(ROSE,"0.7") }} /><span style={{ fontSize: 9, color: "hsl(var(--muted-foreground))" }}>login failed</span></div>
                  </div>
                </div>
                <div style={{ flex: 1, overflowY: "auto" }}>
                  {winLogs.length === 0 ? <EmptyState icon={Clock} title="Рӯйдод ёфт нашуд" reason="audit_logs дар ин давра холӣ аст." onGenerate={generateDemo} generating={generating} /> :
                    filteredLive.map((l: any) => <EventRow key={l.id} l={l} onSelect={ev => { setSelectedEv(ev); setInvTab("timeline"); }} />)}
                </div>
              </div>
            )}

          </div>
        )}

      </div>
    </div>
  );
}
