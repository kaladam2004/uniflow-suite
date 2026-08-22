/**
 * RectorSettingsPage — Rector Governance Center (/rector/settings).
 *
 * Муҳимтарин саҳифаи қисми Ректор: маркази ягонаи қабули қарорҳои
 * сатҳи роҳбарӣ барои тамоми донишгоҳ. Ин ҷо СОЗАМОН НЕСТ — ин ҷо
 * маркази фармондиҳист, ки 16 соҳаи идоракуниро дар 7 гурӯҳи мантиқӣ
 * муттаҳид мекунад:
 *
 *   Хулосаи иҷроия      → назорати умумӣ + феҳристи қарорҳо
 *   Сохтор ва ваколат    → Organizational Structure + HR + Delegation of Authority
 *   Сиёсати академӣ      → Academic Governance + Communication Policies + Digital Services
 *   Молия                → Financial Governance
 *   Тасдиқ ва стратегия  → Document & Approval Governance + Strategic Controls + KPI Governance + Monitoring
 *   Ҳолати фавқулода     → Emergency Actions (танҳо дар ихтиёри Ректор)
 *   Аудит                → Audit + Security Policies (мушоҳидаи маҳдуд)
 *
 * Марзи воқеӣ (RLS-и зинда, на тахмин): Ректор бевосита 4 калиди
 * сиёсати академӣ ва паёми фавқулодаро идора мекунад (ҳарду воқеан
 * enforced). Ҳар чизе ки берун аз ин аст (додан/гирифтани нақш,
 * танзимоти техникӣ) — тавассути governance_requests ба Супер Админ
 * дархост мешавад. Ҳар саҳифаи дигари Ректор (curriculum, contracts,
 * strategic-reports, performance, announcements, transcript, rating-
 * periods, documents) АЛЛАКАЙ вуҷуд дорад — ин ҷо онҳо танҳо бо
 * статуси воқеӣ ва пайванд муттаҳид мешаванд, на такрор.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  ShieldCheck, Building2, GraduationCap, Wallet, Home, BookOpen, Users2,
  ClipboardList, History, AlertTriangle, Send, X, Printer, Download,
  ScrollText, CheckCircle2, Loader2, ExternalLink, Lock, LayoutGrid,
  Megaphone, TrendingUp, FileWarning, Siren, Radio, ChevronRight, Fingerprint,
  UserCog, Info,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { confirmDialog } from "@/lib/confirmDialog";
import { useGovernanceData } from "./governance/useGovernanceData";
import { useAuthorityDelegations, SCOPE_TYPE_LABEL } from "./governance/useAuthorityDelegations";
import { ROLE_LABEL, type AppRole } from "./communications/useCommunicationCenterData";

const PRIMARY = "hsl(243 75% 59%)";
const GOOD = "hsl(160 84% 30%)", WARN = "hsl(38 92% 40%)", BAD = "hsl(0 84% 48%)";

type TabKey = "overview" | "structure" | "policy" | "finance" | "approvals" | "emergency" | "audit" | "delegations";
const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: "overview", label: "Хулосаи иҷроия", icon: LayoutGrid },
  { key: "structure", label: "Сохтор ва ваколат", icon: Users2 },
  { key: "policy", label: "Сиёсати академӣ", icon: Lock },
  { key: "finance", label: "Молия", icon: Wallet },
  { key: "approvals", label: "Тасдиқ ва стратегия", icon: ScrollText },
  { key: "delegations", label: "Ваколатгузорӣ", icon: UserCog },
  { key: "emergency", label: "Ҳолати фавқулода", icon: Siren },
  { key: "audit", label: "Аудит", icon: History },
];

function StatTile({ icon: Icon, label, value, hint, tone = "neutral", onClick }: {
  icon: React.ElementType; label: string; value: React.ReactNode; hint?: string; tone?: "good" | "warn" | "bad" | "neutral"; onClick?: () => void;
}) {
  const color = tone === "good" ? GOOD : tone === "warn" ? WARN : tone === "bad" ? BAD : "hsl(var(--foreground))";
  return (
    <div onClick={onClick} className={`rounded-xl p-3.5 ${onClick ? "cursor-pointer hover:-translate-y-0.5 transition-transform" : ""}`} style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-center gap-2 mb-1.5"><Icon className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} /><p className="text-[10px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p></div>
      <p className="text-[19px] font-black leading-none" style={{ color }}>{value}</p>
      {hint && <p className="text-[9.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{hint}</p>}
    </div>
  );
}
function Section({ title, subtitle, icon: Icon, children, actions }: { title: string; subtitle?: string; icon: React.ElementType; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      <div className="flex items-start justify-between gap-3 px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-2.5">
          <Icon className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
          <div><h2 className="text-[14.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{title}</h2>{subtitle && <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{subtitle}</p>}</div>
        </div>
        {actions}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
function LinkCard({ icon: Icon, label, hint, onClick }: { icon: React.ElementType; label: string; hint: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-3 px-4 py-3 rounded-xl text-left w-full transition-colors hover:bg-[hsl(var(--accent)/0.4)]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
      <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: PRIMARY + "18" }}><Icon className="h-4 w-4" style={{ color: PRIMARY }} /></div>
      <div className="flex-1 min-w-0"><p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{label}</p><p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{hint}</p></div>
      <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
    </button>
  );
}

const REQUEST_TYPE_LABEL: Record<string, string> = { role_grant: "Додани нақш", role_revoke: "Гирифтани нақш", policy_escalation: "Сиёсати иловагӣ", emergency_action: "Амали фаврӣ", other: "Дигар" };
const STATUS_LABEL: Record<string, { label: string; tone: "good" | "warn" | "bad" | "neutral" }> = {
  pending: { label: "Дар интизор", tone: "warn" }, approved: { label: "Тасдиқшуда", tone: "good" },
  rejected: { label: "Рад шуда", tone: "bad" }, executed: { label: "Иҷрошуда", tone: "good" },
};
const DECISION_ENTITY_LABEL: Record<string, string> = { system_settings: "Сиёсат", governance_requests: "Дархост", curriculum_plan: "Нақшаи таълимӣ", announcement: "Эълон", calendar_event: "Чорабинӣ", strategic_targets: "Ҳадафи стратегӣ" };

export default function RectorSettingsPage() {
  const navigate = useNavigate();
  const d = useGovernanceData();
  const ad = useAuthorityDelegations();
  const [tab, setTab] = useState<TabKey>("overview");
  const [reqOpen, setReqOpen] = useState(false);
  const [reqForm, setReqForm] = useState({ request_type: "role_grant", title: "", description: "" });
  const [reqBusy, setReqBusy] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [nbValue, setNbValue] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastForm, setBroadcastForm] = useState({ title: "", body: "" });
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [delegationOpen, setDelegationOpen] = useState(false);
  const [delegationForm, setDelegationForm] = useState({ delegate_user_id: "", scope_type: "contract_approval_limit", valid_until: "" });
  const [delegationBusy, setDelegationBusy] = useState(false);

  const regOpen = d.policySettings.registration_open?.value as { enabled?: boolean } | undefined;
  const examBlock = d.policySettings.exam_block_unverified_contract?.value as { enabled?: boolean } | undefined;
  const rectorApproval = d.policySettings.rector_approval_required?.value as { expulsion?: boolean } | undefined;
  const nbThreshold = (d.policySettings.nb_threshold_pct?.value as { value?: number } | undefined)?.value ?? 50;

  const dormRate = d.dormStats.capacity > 0 ? Math.round((d.dormStats.allocated / d.dormStats.capacity) * 100) : 0;
  const collectionRate = d.financeSnapshot && d.financeSnapshot.totalPaid + d.financeSnapshot.totalBalance > 0
    ? Math.round((d.financeSnapshot.totalPaid / (d.financeSnapshot.totalPaid + d.financeSnapshot.totalBalance)) * 100) : null;

  const filteredRoles = useMemo(() => roleFilter === "all" ? d.roleRegister : d.roleRegister.filter(r => r.role === roleFilter), [d.roleRegister, roleFilter]);
  const distinctRoles = useMemo(() => [...d.roleCounts.keys()].sort(), [d.roleCounts]);
  const pendingRequests = useMemo(() => d.governanceRequests.filter(r => r.status === "pending"), [d.governanceRequests]);
  const missingLeadershipTotal = d.missingDeans.length + d.missingHeads.length;

  const handleToggle = async (key: string, current: boolean, description: string, confirmText: string, danger: boolean) => {
    if (danger) {
      const ok = await confirmDialog({ title: confirmText, description: "Ин танзимот дар тамоми донишгоҳ фаврӣ татбиқ мешавад.", confirmText: "Тасдиқ", cancelText: "Бекор" });
      if (!ok) return;
    }
    setSavingKey(key);
    try { await d.savePolicySetting.mutateAsync({ key, value: { enabled: !current }, description }); toast.success("Танзимот татбиқ шуд"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Хатогӣ рух дод"); }
    finally { setSavingKey(null); }
  };
  const handleSaveNb = async () => {
    const v = Number(nbValue);
    if (!v || v < 1 || v > 100) { toast.error("Қиймати дуруст ворид кунед (1-100)"); return; }
    setSavingKey("nb_threshold_pct");
    try { await d.savePolicySetting.mutateAsync({ key: "nb_threshold_pct", value: { value: v }, description: "Ҳадди фоизи ғоибӣ барои НБ" }); toast.success("Танзимот татбиқ шуд"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Хатогӣ рух дод"); }
    finally { setSavingKey(null); }
  };
  const handleCreateRequest = async () => {
    if (!reqForm.title.trim()) { toast.error("Унвонро нависед"); return; }
    setReqBusy(true);
    try {
      await d.createRequest.mutateAsync({ request_type: reqForm.request_type, title: reqForm.title, description: reqForm.description || null });
      toast.success("Дархост фиристода шуд — дар интизори иҷрои Супер Админ");
      setReqOpen(false); setReqForm({ request_type: "role_grant", title: "", description: "" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хатогӣ рух дод"); }
    finally { setReqBusy(false); }
  };
  const handleCancelRequest = async (id: string) => {
    const ok = await confirmDialog({ title: "Бекор кардани дархост", description: "Ин дархост бекор карда мешавад.", confirmText: "Бекор кардан", cancelText: "Не" });
    if (!ok) return;
    d.cancelRequest.mutate(id, { onSuccess: () => toast.success("Дархост бекор шуд") });
  };
  const handleBroadcast = async () => {
    if (!broadcastForm.title.trim() || !broadcastForm.body.trim()) { toast.error("Унвон ва матн ҳатмианд"); return; }
    const ok = await confirmDialog({ title: "Паёми фавқулода ба тамоми донишгоҳ", description: "Ин паём ҳамчун огоҳии фаврӣ ба ҳамаи корбарон нашр мешавад.", confirmText: "Нашр кардан", cancelText: "Бекор" });
    if (!ok) return;
    setBroadcastBusy(true);
    try { await d.emergencyBroadcast.mutateAsync(broadcastForm); toast.success("Паёми фавқулода ба тамоми донишгоҳ нашр шуд"); setBroadcastOpen(false); setBroadcastForm({ title: "", body: "" }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Хатогӣ рух дод"); }
    finally { setBroadcastBusy(false); }
  };
  const handleCreateDelegation = async () => {
    if (!delegationForm.delegate_user_id) { toast.error("Шахсро интихоб кунед"); return; }
    const candidate = ad.candidates.find(c => c.user_id === delegationForm.delegate_user_id);
    if (!candidate) return;
    setDelegationBusy(true);
    try {
      await ad.createDelegation.mutateAsync({
        delegate_user_id: candidate.user_id, delegate_role: candidate.role,
        faculty_id: candidate.faculty_id, department_id: candidate.department_id,
        scope_type: delegationForm.scope_type, valid_until: delegationForm.valid_until || null,
      });
      toast.success("Ваколат вогузор шуд");
      setDelegationOpen(false); setDelegationForm({ delegate_user_id: "", scope_type: "contract_approval_limit", valid_until: "" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Хатогӣ рух дод"); }
    finally { setDelegationBusy(false); }
  };
  const handleExportRoles = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(d.roleRegister.map(r => ({
      "Корбар": r.userName, "Нақш": ROLE_LABEL[r.role as AppRole] ?? r.role, "Факултет": r.facultyName ?? "—", "Кафедра": r.departmentName ?? "—", "Санаи додашуда": r.granted_at,
    }))), "Феҳристи нақшҳо");
    XLSX.writeFile(wb, `governance-roles-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-5 animate-in fade-in duration-500 pb-16">
      {/* ── Сарлавҳа ── */}
      <div className="no-print flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Идоракунӣ</p>
          <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
            <ShieldCheck className="h-5 w-5" style={{ color: PRIMARY }} />Маркази идоракунии донишгоҳ
          </h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: "hsl(var(--muted-foreground))" }}>
            Маркази ягонаи қарорҳои сатҳи роҳбарӣ — сохтор, сиёсат, кадр, молия, тасдиқ ва ҳолати фавқулода. Танзимоти техникии платформа дар ихтиёри Супер Админ мемонад.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}><Printer className="h-3.5 w-3.5" />Чоп</button>
          <button onClick={() => setReqOpen(true)} className="flex items-center gap-1.5 h-9 px-4 rounded-xl text-[12px] font-bold" style={{ background: PRIMARY, color: "white" }}><Send className="h-3.5 w-3.5" />Дархости нав</button>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="no-print flex items-center gap-1 p-1 rounded-2xl overflow-x-auto" style={{ background: "hsl(var(--muted)/0.6)" }}>
        {TABS.map(t => {
          const badge = t.key === "structure" ? missingLeadershipTotal : t.key === "approvals" ? d.pendingCurricula : t.key === "audit" ? pendingRequests.length : 0;
          return (
            <button key={t.key} onClick={() => setTab(t.key)} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12px] font-semibold transition-all flex-shrink-0"
              style={tab === t.key ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 6px hsl(var(--foreground)/0.08)" } : { color: "hsl(var(--muted-foreground))" }}>
              <t.icon className="h-3.5 w-3.5" />{t.label}{badge > 0 && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: t.key === "structure" ? WARN + "20" : PRIMARY + "18", color: t.key === "structure" ? WARN : PRIMARY }}>{badge}</span>}
            </button>
          );
        })}
      </div>

      {d.isLoading ? (
        <div className="space-y-4"><div className="grid grid-cols-2 md:grid-cols-4 gap-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div><Skeleton className="h-72 rounded-2xl" /></div>
      ) : (
        <>
          {/* ═══════════ ХУЛОСАИ ИҶРОИЯ ═══════════ */}
          {tab === "overview" && (
            <>
              <Section title="Тахтаи фармондиҳии ниҳодӣ" subtitle="Вазъи воқеии тамоми соҳаҳои таҳти назорати Ректор" icon={Building2}>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <StatTile icon={Building2} label="Сохтор" value={`${d.faculties.length} / ${d.departments.length}`} hint="Факултет / кафедра" onClick={() => navigate("/rector/faculties")} />
                  <StatTile icon={Users2} label="Гурӯҳҳо" value={d.groupCount} hint="Дар тамоми факултетҳо" onClick={() => navigate("/rector/groups")} />
                  <StatTile icon={AlertTriangle} label="Раҳбарии мафқуд" value={missingLeadershipTotal} hint={`${d.missingDeans.length} декан, ${d.missingHeads.length} мудир`} tone={missingLeadershipTotal > 0 ? "warn" : "good"} onClick={() => setTab("structure")} />
                  <StatTile icon={ScrollText} label="Тасдиқи дар интизор" value={d.pendingCurricula} hint="Нақшаи таълимӣ" tone={d.pendingCurricula > 0 ? "warn" : "good"} onClick={() => setTab("approvals")} />
                  <StatTile icon={Wallet} label="Ҷамъоварии молиявӣ" value={collectionRate != null ? `${collectionRate}%` : "—"} hint={d.financeSnapshot ? `${d.financeSnapshot.contractCount} шартнома` : "—"} tone={collectionRate != null && collectionRate < 60 ? "bad" : "good"} onClick={() => setTab("finance")} />
                  <StatTile icon={Home} label="Хобгоҳ" value={`${dormRate}%`} hint={`${d.dormStats.allocated} ҷойгир · ${d.dormStats.pending} дар интизор`} tone={dormRate > 90 ? "warn" : "neutral"} onClick={() => navigate("/rector/dormitory")} />
                  <StatTile icon={Megaphone} label="Иртиботи фаъол" value={d.commStats.active} hint={`${d.commStats.urgent} фаврӣ`} tone={d.commStats.urgent > 0 ? "warn" : "neutral"} onClick={() => navigate("/rector/announcements")} />
                  <StatTile icon={Send} label="Дархостҳои дар интизор" value={pendingRequests.length} hint="Барои иҷрои Супер Админ" tone={pendingRequests.length > 0 ? "warn" : "good"} onClick={() => setTab("structure")} />
                </div>
              </Section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Section title="Пайвандҳои идоракунии амиқ" subtitle="Ҳар соҳа саҳифаи пурраи худро дорад" icon={ExternalLink}>
                  <div className="grid grid-cols-1 gap-2">
                    <LinkCard icon={ClipboardList} label="Нақшаҳои таълимӣ" hint="Тасдиқ ва идоракунии куррикулум" onClick={() => navigate("/rector/curriculum")} />
                    <LinkCard icon={TrendingUp} label="Гузоришҳои стратегӣ" hint="KPI, ҳадафҳо, тамоюли солона" onClick={() => navigate("/rector/strategic-reports")} />
                    <LinkCard icon={GraduationCap} label="Таҳлили натиҷабахшӣ" hint="Назорати амалиётии семестри ҷорӣ" onClick={() => navigate("/rector/performance")} />
                    <LinkCard icon={Wallet} label="Шартномаҳо" hint="Молия ва пардохти таҳсил" onClick={() => navigate("/rector/contracts")} />
                    <LinkCard icon={Megaphone} label="Маркази иртибот" hint="Эълон, ахбор, чорабинӣ" onClick={() => navigate("/rector/announcements")} />
                    <LinkCard icon={FileWarning} label="Ҳуҷҷат ва фармонҳо" hint="Феҳристи расмии ҳуҷҷатҳо" onClick={() => navigate("/rector/documents")} />
                  </div>
                </Section>

                <Section title="Феҳристи қарорҳои Ректор" subtitle="Таърихи воқеии амалҳо (audit_logs)" icon={History}>
                  {d.rectorDecisions.length === 0 ? <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз қарор сабт нашудааст</p> : (
                    <div className="space-y-1 max-h-96 overflow-y-auto">
                      {d.rectorDecisions.slice(0, 12).map(a => (
                        <div key={a.id} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: "hsl(var(--background))" }}>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md flex-shrink-0" style={{ background: PRIMARY + "18", color: PRIMARY }}>{DECISION_ENTITY_LABEL[a.entity_type] ?? a.entity_type}</span>
                          <span className="text-[11.5px] flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{a.action}</span>
                          <span className="text-[10px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(a.created_at).toLocaleDateString("tg-TJ")}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Section>
              </div>
            </>
          )}

          {/* ═══════════ СОХТОР ВА ВАКОЛАТ ═══════════ */}
          {tab === "structure" && (
            <>
              <Section title="Феҳристи нақшҳо ва раҳбарии сохторӣ" subtitle="Ҳамаи нақшҳои маъмурӣ дар донишгоҳ (донишҷӯён/волидайн истисно)" icon={Users2}
                actions={
                  <div className="no-print flex items-center gap-2">
                    <Select value={roleFilter} onValueChange={setRoleFilter}>
                      <SelectTrigger className="h-8 rounded-lg text-[11px] w-[170px]"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="all">Ҳама нақшҳо</SelectItem>{distinctRoles.map(r => <SelectItem key={r} value={r}>{ROLE_LABEL[r as AppRole] ?? r}</SelectItem>)}</SelectContent>
                    </Select>
                    <button onClick={handleExportRoles} className="flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-semibold" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}><Download className="h-3 w-3" />Excel</button>
                  </div>
                }>
                {(d.missingDeans.length > 0 || d.missingHeads.length > 0) && (
                  <div className="mb-4 space-y-1.5">
                    {d.missingDeans.map(f => (
                      <div key={f.id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg" style={{ background: "hsl(38 92% 50% / 0.08)" }}>
                        <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" style={{ color: WARN }} />
                        <span className="text-[12px] flex-1" style={{ color: "hsl(var(--foreground))" }}>«{f.name_tg}» декан надорад</span>
                        <button onClick={() => { setReqForm({ request_type: "role_grant", title: `Таъини декан барои ${f.name_tg}`, description: "" }); setReqOpen(true); }} className="text-[10.5px] font-bold" style={{ color: PRIMARY }}>Дархост</button>
                      </div>
                    ))}
                    {d.missingHeads.map(dep => (
                      <div key={dep.id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg" style={{ background: "hsl(38 92% 50% / 0.08)" }}>
                        <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" style={{ color: WARN }} />
                        <span className="text-[12px] flex-1" style={{ color: "hsl(var(--foreground))" }}>«{dep.name_tg}» мудир надорад</span>
                        <button onClick={() => { setReqForm({ request_type: "role_grant", title: `Таъини мудири кафедра барои ${dep.name_tg}`, description: "" }); setReqOpen(true); }} className="text-[10.5px] font-bold" style={{ color: PRIMARY }}>Дархост</button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
                  <div className="max-h-80 overflow-y-auto">
                    {filteredRoles.length === 0 ? <p className="text-center py-8 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумот нест</p> : filteredRoles.map((r, i) => (
                      <div key={r.id} className="flex items-center gap-3 px-4 py-2.5" style={{ borderTop: i > 0 ? "1px solid hsl(var(--border)/0.5)" : "none" }}>
                        <span className="text-[12px] font-semibold flex-1" style={{ color: "hsl(var(--foreground))" }}>{r.userName}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md flex-shrink-0" style={{ background: PRIMARY + "18", color: PRIMARY }}>{ROLE_LABEL[r.role as AppRole] ?? r.role}</span>
                        {(r.facultyName || r.departmentName) && <span className="text-[11px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{r.departmentName ?? r.facultyName}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              </Section>

              <Section title="Дархостҳои ваколатгузорӣ" subtitle="Додан/гирифтани нақш берун аз ваколати мустақими Ректор аст — ин дархостҳо ба Супер Админ фиристода мешаванд" icon={Send}>
                {d.governanceRequests.length === 0 ? (
                  <p className="text-center py-8 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз дархост нест</p>
                ) : (
                  <div className="space-y-1.5">
                    {d.governanceRequests.map(r => {
                      const s = STATUS_LABEL[r.status];
                      const tone = s.tone === "good" ? GOOD : s.tone === "bad" ? BAD : s.tone === "warn" ? WARN : "hsl(var(--muted-foreground))";
                      return (
                        <div key={r.id} className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl" style={{ background: "hsl(var(--background))" }}>
                          <div className="flex-1 min-w-0">
                            <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{r.title}</p>
                            <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{REQUEST_TYPE_LABEL[r.request_type] ?? r.request_type} · {new Date(r.created_at).toLocaleDateString("tg-TJ")}</p>
                          </div>
                          <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: tone + "18", color: tone }}>{s.label}</span>
                          {r.status === "pending" && <button onClick={() => handleCancelRequest(r.id)} className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-[hsl(0_84%_60%/0.1)] flex-shrink-0"><X className="h-3 w-3" style={{ color: BAD }} /></button>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Section>
            </>
          )}

          {/* ═══════════ СИЁСАТИ АКАДЕМӢ ═══════════ */}
          {tab === "policy" && (
            <>
              <Section title="Сиёсати академии таҳти назорати бевоситаи Ректор" subtitle="Ин 4 танзимот воқеан бо RLS ба Ректор кушода шудааст — на намоишӣ" icon={Lock}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <PolicyToggle label="Бақайдгирии донишҷӯён" desc="Хомӯш кардани қабули аризаҳои нав дар тамоми донишгоҳ" enabled={regOpen?.enabled ?? true}
                    busy={savingKey === "registration_open"} danger onToggle={() => handleToggle("registration_open", regOpen?.enabled ?? true, "Байрақи бақайдгирии донишҷӯён", "Бастани бақайдгирӣ", true)} />
                  <PolicyToggle label="Бастани дастрасии имтиҳон барои қарздорон" desc="Донишҷӯёни бе шартномаи тасдиқшуда ба имтиҳон роҳ дода намешаванд" enabled={examBlock?.enabled ?? true}
                    busy={savingKey === "exam_block_unverified_contract"} enforced onToggle={() => handleToggle("exam_block_unverified_contract", examBlock?.enabled ?? true, "Маҳдудияти имтиҳон барои шартномаи тасдиқнашуда", "Тағйири дастрасии имтиҳон", true)} />
                  <PolicyToggle label="Тасдиқи Ректор барои хориҷкунӣ" desc="Фармони хориҷкунӣ пеш аз иҷро тасдиқи ректорро талаб мекунад" enabled={rectorApproval?.expulsion ?? true}
                    busy={savingKey === "rector_approval_required"} onToggle={() => handleToggle("rector_approval_required", rectorApproval?.expulsion ?? true, "Тасдиқи ректор барои хориҷкунӣ", "Тағйири талаби тасдиқ", false)} />
                  <div className="rounded-xl p-4" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
                    <p className="text-[12.5px] font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>Ҳадди фоизи ғоибӣ барои НБ</p>
                    <p className="text-[10.5px] mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>Фоизи ғоибие, ки аз он боло донишҷӯ "НБ" эълон мешавад</p>
                    <div className="flex items-center gap-2">
                      <input type="number" min={1} max={100} defaultValue={nbThreshold} onChange={e => setNbValue(e.target.value)} placeholder={String(nbThreshold)}
                        className="h-9 px-3 w-24 rounded-lg text-[13px] font-bold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
                      <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>%</span>
                      <button onClick={handleSaveNb} disabled={savingKey === "nb_threshold_pct"} className="ml-auto h-9 px-3.5 rounded-lg text-[11.5px] font-bold disabled:opacity-50" style={{ background: PRIMARY, color: "white" }}>
                        {savingKey === "nb_threshold_pct" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Захира"}
                      </button>
                    </div>
                  </div>
                </div>
              </Section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Section title="Сиёсати иртибот" subtitle="Хизматрасонии ягонаи паём/эълон/чорабинии донишгоҳ" icon={Radio}>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <StatTile icon={Megaphone} label="Фаъол" value={d.commStats.active} />
                    <StatTile icon={AlertTriangle} label="Фаврӣ" value={d.commStats.urgent} tone={d.commStats.urgent > 0 ? "warn" : "good"} />
                  </div>
                  <LinkCard icon={Megaphone} label="Маркази иҷроияи иртибот" hint="Нашр, барномарезӣ, ҳадафгирии дақиқ" onClick={() => navigate("/rector/announcements")} />
                </Section>
                <Section title="Хизматрасониҳои рақамӣ" subtitle="Мушоҳидаи маҳдуд — идоракунии техникӣ дар ихтиёри Супер Админ аст" icon={Fingerprint}>
                  <p className="text-[12px] mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>Системаи AI, интегратсияҳо ва инфрасохтори рақамӣ аз они Супер Админ мемонанд. Ректор танҳо натиҷаи истифодаро мебинад.</p>
                  <LinkCard icon={ExternalLink} label="Дархости дастрасии иловагӣ" hint="Агар хизмати нав лозим бошад" onClick={() => setReqOpen(true)} />
                </Section>
              </div>
            </>
          )}

          {/* ═══════════ МОЛИЯ ═══════════ */}
          {tab === "finance" && (
            <Section title="Идоракунии молиявӣ" subtitle="Назорати умумидонишгоҳии шартномаҳо ва ҷамъоварӣ" icon={Wallet}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <StatTile icon={Wallet} label="Ҷамъоварӣ" value={collectionRate != null ? `${collectionRate}%` : "—"} tone={collectionRate != null && collectionRate < 60 ? "bad" : "good"} />
                <StatTile icon={ScrollText} label="Шартномаҳо" value={d.financeSnapshot?.contractCount ?? 0} />
                <StatTile icon={Wallet} label="Пардохтшуда" value={d.financeSnapshot ? `${(d.financeSnapshot.totalPaid / 1000).toFixed(0)}k` : "—"} hint="TJS" />
                <StatTile icon={AlertTriangle} label="Бақия" value={d.financeSnapshot ? `${(d.financeSnapshot.totalBalance / 1000).toFixed(0)}k` : "—"} hint="TJS" tone={d.financeSnapshot && d.financeSnapshot.totalBalance > 0 ? "warn" : "good"} />
              </div>
              <LinkCard icon={Wallet} label="Маркази шартномаҳо" hint="Феҳристи пурраи шартномаҳо, санҷиш, ҳисобот" onClick={() => navigate("/rector/contracts")} />
            </Section>
          )}

          {/* ═══════════ ТАСДИҚ ВА СТРАТЕГИЯ ═══════════ */}
          {tab === "approvals" && (
            <>
              <Section title="Тасдиқи дар интизор" subtitle="Ҳуҷҷатҳое, ки ба қарори Ректор ниёз доранд" icon={ScrollText}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <StatTile icon={ClipboardList} label="Нақшаи таълимӣ" value={d.pendingCurricula} tone={d.pendingCurricula > 0 ? "warn" : "good"} onClick={() => navigate("/rector/curriculum")} />
                  <StatTile icon={Home} label="Аризаи хобгоҳ" value={d.dormStats.pending} tone={d.dormStats.pending > 10 ? "warn" : "neutral"} />
                  <StatTile icon={BookOpen} label="Пешниҳоди китоб" value={d.libraryStats.pending} tone={d.libraryStats.pending > 5 ? "warn" : "neutral"} onClick={() => navigate("/rector/library")} />
                </div>
              </Section>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Section title="Идоракунии стратегӣ" subtitle="Ҳадафҳо, тамоюл ва иҷрои нақшаи стратегӣ" icon={TrendingUp}>
                  <LinkCard icon={TrendingUp} label="Гузоришҳои стратегӣ" hint="KPI, ҳадафҳо, рушди факултетҳо" onClick={() => navigate("/rector/strategic-reports")} />
                </Section>
                <Section title="Мониторинги амалиётӣ" subtitle="Назорати натиҷабахшии семестри ҷорӣ" icon={GraduationCap}>
                  <LinkCard icon={GraduationCap} label="Маркази таҳлили натиҷабахшӣ" hint="Академия, контингент, кадр, молия, хатар" onClick={() => navigate("/rector/performance")} />
                </Section>
              </div>
            </>
          )}

          {/* ═══════════ ВАКОЛАТГУЗОРӢ ═══════════ */}
          {tab === "delegations" && (
            <>
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl" style={{ background: PRIMARY + "0d", border: `1px solid ${PRIMARY}33` }}>
                <Info className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: PRIMARY }} />
                <p className="text-[11px]" style={{ color: "hsl(var(--foreground))" }}>Ин сабти расмии ваколатгузорист — татбиқи худкор (масалан маҳдудияти автоматии тасдиқи шартнома) ҳанӯз пайваст нашудааст. Ин рӯйхат ҳамчун далели расмии ваколат хизмат мекунад.</p>
              </div>
              <Section title="Ваколати вогузошта ба декан ва мудирон" subtitle="Ректор метавонад доираи муайяни ваколатро расман ба роҳбарони поёнӣ вогузор кунад" icon={UserCog}
                actions={<button onClick={() => setDelegationOpen(true)} className="no-print flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-bold" style={{ background: PRIMARY, color: "white" }}><Send className="h-3 w-3" />Ваколати нав</button>}>
                {ad.delegations.length === 0 ? (
                  <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз ваколате вогузор нашудааст</p>
                ) : (
                  <div className="space-y-1.5">
                    {ad.delegations.map(dl => {
                      const cand = ad.candidates.find(c => c.user_id === dl.delegate_user_id);
                      return (
                        <div key={dl.id} className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl" style={{ background: "hsl(var(--background))" }}>
                          <div className="flex-1 min-w-0">
                            <p className="text-[12.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{cand?.name ?? "—"} · {ROLE_LABEL[dl.delegate_role as AppRole] ?? dl.delegate_role}</p>
                            <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{SCOPE_TYPE_LABEL[dl.scope_type] ?? dl.scope_type} · {new Date(dl.created_at).toLocaleDateString("tg-TJ")}{dl.valid_until ? ` · то ${new Date(dl.valid_until).toLocaleDateString("tg-TJ")}` : ""}</p>
                          </div>
                          <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: dl.is_active ? GOOD + "18" : "hsl(var(--muted))", color: dl.is_active ? GOOD : "hsl(var(--muted-foreground))" }}>{dl.is_active ? "Фаъол" : "Бекоршуда"}</span>
                          {dl.is_active && (
                            <button onClick={async () => { if (await confirmDialog({ title: "Бекор кардани ваколат", description: "Ин ваколат бекор карда мешавад.", confirmText: "Бекор кардан", cancelText: "Не" })) ad.revokeDelegation.mutate(dl.id, { onSuccess: () => toast.success("Ваколат бекор шуд") }); }}
                              className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-[hsl(0_84%_60%/0.1)] flex-shrink-0"><X className="h-3 w-3" style={{ color: BAD }} /></button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Section>
            </>
          )}

          {/* ═══════════ ҲОЛАТИ ФАВҚУЛОДА ═══════════ */}
          {tab === "emergency" && (
            <Section title="Ҳолати фавқулода" subtitle="Амалҳое, ки танҳо дар ихтиёри Ректор ҳастанд — истифодаи эҳтиёткорона" icon={Siren}>
              <div className="mb-4 p-3.5 rounded-xl flex items-center gap-2.5" style={{ background: "hsl(0 84% 60% / 0.08)", border: "1px solid hsl(0 84% 60% / 0.2)" }}>
                <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: BAD }} />
                <p className="text-[11.5px]" style={{ color: BAD }}>Ин амалҳо фавран ва дар тамоми донишгоҳ татбиқ мешаванд. Ҳар амал дар феҳристи қарорҳо сабт мешавад.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <PolicyToggle label="Бастани бақайдгирии донишҷӯён" desc="Қабули аризаҳои нав дар тамоми донишгоҳ фавран қатъ мешавад" enabled={regOpen?.enabled ?? true}
                  busy={savingKey === "registration_open"} danger onToggle={() => handleToggle("registration_open", regOpen?.enabled ?? true, "Байрақи бақайдгирии донишҷӯён", "Бастани бақайдгирӣ", true)} />
                <PolicyToggle label="Маҳдудияти имтиҳон барои қарздорон" desc="Донишҷӯёни бе шартномаи тасдиқшуда фавран аз имтиҳон дур карда мешаванд" enabled={examBlock?.enabled ?? true}
                  busy={savingKey === "exam_block_unverified_contract"} enforced onToggle={() => handleToggle("exam_block_unverified_contract", examBlock?.enabled ?? true, "Маҳдудияти имтиҳон барои шартномаи тасдиқнашуда", "Тағйири дастрасии имтиҳон", true)} />
                <div className="rounded-xl p-4 md:col-span-2" style={{ background: "hsl(0 84% 60% / 0.05)", border: "1px solid hsl(0 84% 60% / 0.2)" }}>
                  <div className="flex items-center gap-2 mb-1"><Siren className="h-4 w-4" style={{ color: BAD }} /><p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Паёми фавқулода</p></div>
                  <p className="text-[10.5px] mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>Огоҳии фаврӣ ва сабтшуда ба ҳамаи корбарони донишгоҳ — тавассути Маркази иртибот</p>
                  <button onClick={() => setBroadcastOpen(true)} className="h-9 px-4 rounded-lg text-[12px] font-bold flex items-center gap-2" style={{ background: BAD, color: "white" }}><Siren className="h-3.5 w-3.5" />Фиристодани паёми фавқулода</button>
                </div>
              </div>
            </Section>
          )}

          {/* ═══════════ АУДИТ ═══════════ */}
          {tab === "audit" && (
            <>
              <Section title="Феҳристи пурраи қарорҳо" subtitle="Ҳамаи тағйироти сиёсат, дархостҳо ва тасдиқот" icon={History}
                actions={<button onClick={() => navigate("/super-admin/audit-logs")} className="no-print flex items-center gap-1 text-[11px] font-semibold" style={{ color: PRIMARY }}>Феҳристи пурраи система<ExternalLink className="h-3 w-3" /></button>}>
                {d.rectorDecisions.length === 0 ? <p className="text-center py-10 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳанӯз қарор сабт нашудааст</p> : (
                  <div className="space-y-1">
                    {d.rectorDecisions.map(a => (
                      <div key={a.id} className="flex items-center gap-3 px-3 py-2 rounded-lg" style={{ background: "hsl(var(--background))" }}>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md flex-shrink-0" style={{ background: PRIMARY + "18", color: PRIMARY }}>{DECISION_ENTITY_LABEL[a.entity_type] ?? a.entity_type}</span>
                        <span className="text-[12px] flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{a.action}{a.entity_id ? ` — ${a.entity_id}` : ""}</span>
                        <span className="text-[10.5px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{new Date(a.created_at).toLocaleString("tg-TJ")}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Section>
              <Section title="Сиёсати амният" subtitle="Мушоҳидаи маҳдуд — идоракунии амниятӣ (2FA, воридшавӣ, рӯйдодҳо) дар ихтиёри Супер Админ аст" icon={Fingerprint}>
                <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Ин марз аз рӯи RLS-и воқеӣ таъин шудааст — маълумоти амниятии сатҳи система (security_events, login_history) танҳо аз они Супер Админ аст, то тамомияти амниятии система ҳифз шавад.</p>
              </Section>
            </>
          )}
        </>
      )}

      {/* ════ Дархости нав ════ */}
      <Dialog open={reqOpen} onOpenChange={o => !o && setReqOpen(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Дархости идоракунӣ ба Супер Админ</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <Select value={reqForm.request_type} onValueChange={v => setReqForm(f => ({ ...f, request_type: v }))}>
              <SelectTrigger className="h-9 rounded-lg text-[12.5px]"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(REQUEST_TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
            <input value={reqForm.title} onChange={e => setReqForm(f => ({ ...f, title: e.target.value }))} placeholder="Унвон *" className="h-9 px-3 w-full rounded-lg text-[13px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            <textarea value={reqForm.description} onChange={e => setReqForm(f => ({ ...f, description: e.target.value }))} placeholder="Тавзеҳ" rows={3} className="px-3 py-2 w-full rounded-lg text-[12.5px] resize-vertical" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <DialogFooter>
            <button onClick={() => setReqOpen(false)} className="h-9 px-4 rounded-lg text-[12.5px] font-semibold" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
            <button onClick={handleCreateRequest} disabled={reqBusy} className="h-9 px-4 rounded-lg text-[12.5px] font-bold disabled:opacity-50" style={{ background: PRIMARY, color: "white" }}>{reqBusy ? "Фиристода истодааст..." : "Фиристодан"}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ════ Ваколати нав ════ */}
      <Dialog open={delegationOpen} onOpenChange={o => !o && setDelegationOpen(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Вогузории ваколат</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <Select value={delegationForm.delegate_user_id} onValueChange={v => setDelegationForm(f => ({ ...f, delegate_user_id: v }))}>
              <SelectTrigger className="h-9 rounded-lg text-[12.5px]"><SelectValue placeholder="Декан ё мудирро интихоб кунед" /></SelectTrigger>
              <SelectContent>{ad.candidates.map(c => <SelectItem key={c.user_id} value={c.user_id}>{c.name} · {ROLE_LABEL[c.role as AppRole] ?? c.role}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={delegationForm.scope_type} onValueChange={v => setDelegationForm(f => ({ ...f, scope_type: v }))}>
              <SelectTrigger className="h-9 rounded-lg text-[12.5px]"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(SCOPE_TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
            <div>
              <p className="text-[9.5px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Эътибор то (ихтиёрӣ)</p>
              <input type="date" value={delegationForm.valid_until} onChange={e => setDelegationForm(f => ({ ...f, valid_until: e.target.value }))} className="h-9 px-3 w-full rounded-lg text-[13px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            </div>
          </div>
          <DialogFooter>
            <button onClick={() => setDelegationOpen(false)} className="h-9 px-4 rounded-lg text-[12.5px] font-semibold" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
            <button onClick={handleCreateDelegation} disabled={delegationBusy} className="h-9 px-4 rounded-lg text-[12.5px] font-bold disabled:opacity-50" style={{ background: PRIMARY, color: "white" }}>{delegationBusy ? "Сабт..." : "Вогузор кардан"}</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ════ Паёми фавқулода ════ */}
      <Dialog open={broadcastOpen} onOpenChange={o => !o && setBroadcastOpen(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Siren className="h-4 w-4" style={{ color: BAD }} />Паёми фавқулода</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <input value={broadcastForm.title} onChange={e => setBroadcastForm(f => ({ ...f, title: e.target.value }))} placeholder="Унвон *" className="h-9 px-3 w-full rounded-lg text-[13px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
            <textarea value={broadcastForm.body} onChange={e => setBroadcastForm(f => ({ ...f, body: e.target.value }))} placeholder="Матн *" rows={4} className="px-3 py-2 w-full rounded-lg text-[12.5px] resize-vertical" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <DialogFooter>
            <button onClick={() => setBroadcastOpen(false)} className="h-9 px-4 rounded-lg text-[12.5px] font-semibold" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>Бекор</button>
            <button onClick={handleBroadcast} disabled={broadcastBusy} className="h-9 px-4 rounded-lg text-[12.5px] font-bold disabled:opacity-50 flex items-center gap-1.5" style={{ background: BAD, color: "white" }}>{broadcastBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Siren className="h-3.5 w-3.5" />}Нашр кардан</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PolicyToggle({ label, desc, enabled, busy, danger, enforced, onToggle }: { label: string; desc: string; enabled: boolean; busy: boolean; danger?: boolean; enforced?: boolean; onToggle: () => void }) {
  return (
    <div className="rounded-xl p-4 flex items-start justify-between gap-3" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }}>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <p className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{label}</p>
          {enforced && <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-0.5" style={{ background: GOOD + "18", color: GOOD }}><CheckCircle2 className="h-2.5 w-2.5" />ФАЪОЛ</span>}
          {danger && <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: BAD + "18", color: BAD }}>ХАТАРНОК</span>}
        </div>
        <p className="text-[10.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{desc}</p>
      </div>
      <button onClick={onToggle} disabled={busy} className="flex-shrink-0 h-6 w-11 rounded-full relative transition-colors disabled:opacity-50" style={{ background: enabled ? GOOD : "hsl(var(--border))" }}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin absolute top-1 left-1 text-white" /> : <span className="absolute top-1 h-4 w-4 rounded-full bg-white transition-all" style={{ left: enabled ? 22 : 4 }} />}
      </button>
    </div>
  );
}
