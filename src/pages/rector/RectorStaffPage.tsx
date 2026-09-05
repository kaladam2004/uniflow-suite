import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, UserCheck, Search, Filter, RefreshCw, X, Shield,
  Mail, Calendar, Clock, AlertTriangle, ChevronRight, LogIn,
  Ban, Building2, ExternalLink,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn, initials } from "@/lib/utils";
import type { Database } from "@/integrations/supabase/types";

/* ══════════════════════════════════════════════════════════════════════
   Кадрҳо (Rector) — клони пурраи read-only-и /super-admin/users:
   ҳамон data source (profiles + user_roles), ҳамон компонентҳо ва
   ҳамон UX/дизайн, вале бидуни ягон CRUD action. Танҳо нақшҳои воқеии
   кадрӣ (на донишҷӯ/волидайн) нишон дода мешаванд, зеро "Кадрҳо" маънои
   ҳайати кориро дорад, на ҳамаи ҳисобҳо.
   ══════════════════════════════════════════════════════════════════════ */

type AppRole    = Database["public"]["Enums"]["app_role"];
type UserStatus = Database["public"]["Enums"]["user_status"];

const ROLE_META: Record<AppRole, { label: string; bg: string; color: string }> = {
  super_admin:        { label: "Маъмури кул",   bg: "hsl(0 78% 52% / 0.1)",   color: "hsl(0 72% 44%)"   },
  rector:             { label: "Ректор",         bg: "hsl(263 80% 60% / 0.1)", color: "hsl(263 76% 52%)" },
  academic_council:   { label: "Шурои академӣ", bg: "hsl(239 84% 60% / 0.1)", color: "hsl(239 80% 54%)" },
  dean:               { label: "Декан",          bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)" },
  vice_dean:          { label: "Муовини декан",  bg: "hsl(200 84% 54% / 0.1)", color: "hsl(200 76% 44%)" },
  head_of_department: { label: "Мудири кафедра", bg: "hsl(187 70% 42% / 0.1)", color: "hsl(187 68% 32%)" },
  teacher:            { label: "Устод",           bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)" },
  curator:            { label: "Куратор",         bg: "hsl(142 64% 38% / 0.1)", color: "hsl(142 58% 30%)" },
  student:            { label: "Донишҷӯ",         bg: "hsl(38  92% 50% / 0.1)", color: "hsl(38  84% 38%)" },
  parent:             { label: "Волидайн",        bg: "hsl(22  90% 52% / 0.1)", color: "hsl(22  82% 40%)" },
  registrar:          { label: "Регистратор",     bg: "hsl(38  60% 45% / 0.1)", color: "hsl(38  56% 36%)" },
  librarian:          { label: "Китобдор",        bg: "hsl(160 56% 42% / 0.1)", color: "hsl(160 50% 32%)" },
  dormitory_manager:  { label: "Мудири хобгоҳ",  bg: "hsl(142 52% 44% / 0.1)", color: "hsl(142 48% 32%)" },
  exam_manager:       { label: "Мудири имтиҳон", bg: "hsl(263 64% 56% / 0.1)", color: "hsl(263 58% 46%)" },
  test_center_admin:  { label: "Маъмури тест",   bg: "hsl(346 78% 52% / 0.1)", color: "hsl(346 72% 42%)" },
};
/* "Кадрҳо" — ҳайати корӣ, на донишҷӯ/волидайн */
const STAFF_ROLES = (Object.keys(ROLE_META) as AppRole[]).filter(r => r !== "student" && r !== "parent");

interface RoleEntry { id: string; role: AppRole; faculty_id?: string | null; scope?: string }
interface UserRow {
  user_id: string; email: string | null;
  first_name: string | null; last_name: string | null;
  status: UserStatus; last_login_at: string | null; created_at?: string | null;
  roles: AppRole[]; role_ids: RoleEntry[];
}
interface FacultyRow { id: string; code: string; name_tg: string }
interface RawRoleRow {
  id: string; user_id: string; role: AppRole; faculty_id: string | null;
  faculties: { name_tg: string; code: string } | null;
  departments: { name_tg: string } | null;
  groups: { name: string } | null;
}

function relDate(iso: string | null | undefined): string {
  if (!iso) return "Ҳеҷ гоҳ";
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days === 0) return "Имрӯз";
  if (days === 1) return "Дирӯз";
  if (days < 30) return `${days} рӯз пеш`;
  if (days < 365) return `${Math.floor(days / 30)} моҳ пеш`;
  return `${Math.floor(days / 365)} сол пеш`;
}
function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("ru-RU", { day: "2-digit", month: "short", year: "numeric" });
}

function RolePill({ entry }: { entry: RoleEntry }) {
  const m = ROLE_META[entry.role];
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md" style={{ background: m.bg, color: m.color }}>
      {m.label}
      {entry.scope && (
        <span className="opacity-55 text-[9.5px] pl-1 border-l" style={{ borderColor: `${m.color}40` }}>{entry.scope}</span>
      )}
    </span>
  );
}
function StatusDot({ status }: { status: UserStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px]" style={{ color: status === "active" ? "hsl(160 68% 30%)" : "hsl(0 72% 44%)" }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: status === "active" ? "hsl(160 68% 30%)" : "hsl(0 72% 44%)" }} />
      {status === "active" ? "Фаъол" : "Маҳкам"}
    </span>
  );
}
function InsightCard({ icon: Icon, label, value, sub, accent, onClick, active }: {
  icon: React.ElementType; label: string; value: number | string; sub?: string;
  accent: { bg: string; color: string; border: string }; onClick?: () => void; active?: boolean;
}) {
  return (
    <button type="button" onClick={onClick}
      className={cn(
        "flex items-start gap-3 px-4 py-3.5 rounded-xl text-left w-full transition-all duration-150",
        onClick ? "cursor-pointer hover:scale-[1.01]" : "cursor-default", active ? "ring-2" : "",
      )}
      style={{ background: active ? accent.bg : "hsl(var(--card))", border: `1px solid ${active ? accent.border : "hsl(var(--border))"}`, ...(active ? { ringColor: accent.color } : {}) }}>
      <div className="h-8 w-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: accent.bg }}>
        <Icon style={{ width: 15, height: 15, color: accent.color }} strokeWidth={2} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] leading-none mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</p>
        <p className="text-[22px] font-bold leading-none tabular-nums" style={{ color: active ? accent.color : "hsl(var(--foreground))" }}>{value}</p>
        {sub && <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{sub}</p>}
      </div>
    </button>
  );
}

/* ── Панели тафсилот — танҳо мушоҳида, бе ягон амали идоракунӣ ── */
function StaffDetailPanel({ user, onClose, onOpenFullProfile }: {
  user: UserRow; onClose: () => void; onOpenFullProfile?: () => void;
}) {
  const name = `${user.last_name ?? ""} ${user.first_name ?? ""}`.trim() || user.email || "Корманд";
  const abbr = initials(user.last_name, user.first_name);
  const primaryRole = user.roles[0];
  const m = primaryRole ? ROLE_META[primaryRole] : null;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-start justify-between gap-3 px-6 py-5 flex-shrink-0" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-4">
          <Avatar className="h-12 w-12 rounded-2xl flex-shrink-0">
            <AvatarFallback className="rounded-2xl text-[14px] font-bold" style={{ background: m ? m.bg : "hsl(var(--muted))", color: m ? m.color : "hsl(var(--foreground))" }}>
              {abbr}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <SheetTitle className="text-[15px] font-bold leading-tight truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</SheetTitle>
            <p className="text-[12px] mt-0.5 flex items-center gap-1 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
              <Mail className="h-3 w-3 flex-shrink-0" />{user.email ?? "—"}
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[hsl(var(--accent))] transition-colors flex-shrink-0">
          <X className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5 space-y-6">
        {onOpenFullProfile && (
          <button type="button" onClick={onOpenFullProfile}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-left transition-colors hover:bg-[hsl(var(--accent)/0.5)]"
            style={{ background: "hsl(243 75% 59% / 0.08)", border: "1px solid hsl(243 75% 59% / 0.25)" }}>
            <span className="text-[12.5px] font-semibold" style={{ color: "hsl(243 70% 52%)" }}>Профили пурраи 360°</span>
            <ExternalLink className="h-4 w-4" style={{ color: "hsl(243 70% 52%)" }} />
          </button>
        )}

        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: Calendar, label: "Вуруди охирин", value: relDate(user.last_login_at) },
            { icon: Clock,    label: "Сабт шуд",      value: fmtDate(user.created_at) },
          ].map(item => (
            <div key={item.label} className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
              <item.icon className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <div>
                <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{item.label}</p>
                <p className="text-[12.5px] font-semibold mt-0.5" style={{ color: "hsl(var(--foreground))" }}>{item.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
            Нақшҳо ({user.role_ids.length})
          </p>
          {user.role_ids.length === 0 ? (
            <div className="flex items-center gap-2.5 px-3 py-3 rounded-xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
              <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(38 84% 38%)" }} />
              <p className="text-[12px]" style={{ color: "hsl(38 70% 30%)" }}>Нақш таъин нашудааст</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {user.role_ids.map(r => {
                const rm = ROLE_META[r.role];
                return (
                  <div key={r.id} className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: rm.bg, border: `1px solid ${rm.color}22` }}>
                    <div className="h-6 w-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${rm.color}20` }}>
                      <Shield style={{ width: 12, height: 12, color: rm.color }} strokeWidth={2.5} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold truncate" style={{ color: rm.color }}>{rm.label}</p>
                      {r.scope && <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{r.scope}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Статус</p>
          <div className="flex items-center px-4 py-3 rounded-xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <StatusDot status={user.status} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════ */
export default function RectorStaffPage() {
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);

  const [users,     setUsers]     = useState<UserRow[]>([]);
  const [faculties, setFaculties] = useState<FacultyRow[]>([]);
  const [loading,   setLoading]   = useState(true);

  const [search,       setSearch]       = useState("");
  const [activeRoles,  setActiveRoles]  = useState<Set<AppRole>>(new Set());
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "blocked" | "noroles">("all");
  const [facultyFilter, setFacultyFilter] = useState<string>("all");

  const [detailUser, setDetailUser] = useState<UserRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "f" || e.key === "F") { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: profiles }, { data: roles }, { data: facs }] = await Promise.all([
        supabase.from("profiles")
          .select("user_id, email, first_name, last_name, status, last_login_at, created_at")
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),
        supabase.from("user_roles")
          .select("id, user_id, role, faculty_id, faculties(name_tg, code), departments(name_tg), groups(name)")
          .is("revoked_at", null),
        supabase.from("faculties").select("id, code, name_tg").is("deleted_at", null).order("name_tg"),
      ]);

      setFaculties((facs ?? []) as FacultyRow[]);
      const roleRows = (roles ?? []) as unknown as RawRoleRow[];

      const rows: UserRow[] = (profiles ?? [])
        .map(p => {
          const ur = roleRows.filter(r => r.user_id === p.user_id);
          return {
            user_id: p.user_id, email: p.email, first_name: p.first_name, last_name: p.last_name,
            status: p.status as UserStatus, last_login_at: p.last_login_at, created_at: p.created_at,
            roles: ur.map(r => r.role),
            role_ids: ur.map(r => ({
              id: r.id, role: r.role, faculty_id: r.faculty_id,
              scope: r.faculties?.name_tg || r.departments?.name_tg || r.groups?.name,
            })),
          };
        })
        // "Кадрҳо" — танҳо ҳисобҳое, ки ҳадди ақал як нақши воқеии кадрӣ доранд
        .filter(u => u.roles.some(r => (STAFF_ROLES as string[]).includes(r)));
      setUsers(rows);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои боргузории кадрҳо");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (detailUser) {
      const updated = users.find(u => u.user_id === detailUser.user_id);
      if (updated) setDetailUser(updated);
    }
  }, [users, detailUser]);

  const filtered = useMemo(() => {
    return users.filter(u => {
      const q = search.toLowerCase();
      const nm = `${u.first_name ?? ""} ${u.last_name ?? ""}`.toLowerCase();
      const mSrc = nm.includes(q) || (u.email ?? "").toLowerCase().includes(q);
      const mRole = activeRoles.size === 0 || u.roles.some(r => activeRoles.has(r));
      const mStatus = statusFilter === "all" ? true : statusFilter === "noroles" ? u.roles.length === 0 : u.status === statusFilter;
      const mFaculty = facultyFilter === "all" || u.role_ids.some(r => r.faculty_id === facultyFilter);
      return mSrc && mRole && mStatus && mFaculty;
    });
  }, [users, search, activeRoles, statusFilter, facultyFilter]);

  const insights = useMemo(() => ({
    total:   users.length,
    active:  users.filter(u => u.status === "active").length,
    blocked: users.filter(u => u.status === "blocked").length,
    nologin: users.filter(u => !u.last_login_at).length,
  }), [users]);

  const openDetail = (u: UserRow) => { setDetailUser(u); setDetailOpen(true); };

  return (
    <>
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent side="right" className="w-[400px] sm:w-[440px] p-0 overflow-hidden" style={{ background: "hsl(var(--card))" }}>
          {detailUser && (
            <StaffDetailPanel
              user={detailUser}
              onClose={() => setDetailOpen(false)}
              onOpenFullProfile={detailUser.roles.includes("teacher") ? () => navigate(`/rector/staff/${detailUser.user_id}`) : undefined}
            />
          )}
        </SheetContent>
      </Sheet>

      <div className="w-full pb-10 space-y-5">
        {/* ── Header ── */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Кадрҳо</h1>
              {!loading && (
                <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>{insights.total} корманд</span>
              )}
            </div>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Феҳристи ҳайати корӣ (танҳо мушоҳида) ·{" "}
              <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>F</kbd> ҷустуҷӯ
            </p>
          </div>
          <Button variant="outline" size="icon" onClick={() => void load()} className="h-9 w-9 rounded-xl" disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        </div>

        {/* ── Insight cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <InsightCard icon={UserCheck} label="Фаъол" value={insights.active}
            sub={`${insights.total > 0 ? Math.round(insights.active / insights.total * 100) : 0}% ҳамаи кадрҳо`}
            accent={{ bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" }}
            onClick={() => setStatusFilter(statusFilter === "active" ? "all" : "active")} active={statusFilter === "active"} />
          <InsightCard icon={LogIn} label="Ворид нашуда" value={insights.nologin}
            sub={insights.nologin > 0 ? "Ҳеҷ гоҳ дастрасӣ нашуданд" : "Ҳама ворид шудаанд"}
            accent={{ bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" }} />
          <InsightCard icon={Ban} label="Маҳкам" value={insights.blocked}
            sub={insights.blocked > 0 ? "Дастрасӣ маҳдуд аст" : "Ҳама озоданд"}
            accent={{ bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)", border: "hsl(0 72% 44% / 0.3)" }}
            onClick={() => setStatusFilter(statusFilter === "blocked" ? "all" : "blocked")} active={statusFilter === "blocked"} />
          <InsightCard icon={Building2} label="Факултетҳо" value={faculties.length} sub="Дар доираи система"
            accent={{ bg: "hsl(243 75% 59% / 0.1)", color: "hsl(243 70% 52%)", border: "hsl(243 70% 52% / 0.3)" }} />
        </div>

        {/* ── Search + filters ── */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 p-2 rounded-xl flex-wrap" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
              <input ref={searchRef} type="text" placeholder="Ҷустуҷӯ бо ном, насаб ё почта..." value={search} onChange={e => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-[13px] bg-transparent border-0 outline-none" style={{ color: "hsl(var(--foreground))" }} />
            </div>
            <Select value={facultyFilter} onValueChange={setFacultyFilter}>
              <SelectTrigger className="h-9 w-44 rounded-lg text-[12.5px]"><SelectValue placeholder="Факултет" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама факултетҳо</SelectItem>
                {faculties.map(f => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
              </SelectContent>
            </Select>
            {(search || activeRoles.size > 0 || statusFilter !== "all" || facultyFilter !== "all") && (
              <button type="button" onClick={() => { setSearch(""); setActiveRoles(new Set()); setStatusFilter("all"); setFacultyFilter("all"); }}
                className="flex items-center gap-1 text-[11.5px] px-2.5 py-1.5 rounded-lg transition-colors hover:bg-[hsl(var(--accent))]" style={{ color: "hsl(var(--muted-foreground))" }}>
                <X className="h-3.5 w-3.5" /> Тоза
              </button>
            )}
          </div>

          <div className="flex gap-1.5 flex-wrap">
            {STAFF_ROLES.map(role => {
              const m = ROLE_META[role];
              const isOn = activeRoles.has(role);
              const cnt = users.filter(u => u.roles.includes(role)).length;
              if (cnt === 0) return null;
              return (
                <button key={role} type="button"
                  onClick={() => setActiveRoles(prev => { const n = new Set(prev); if (n.has(role)) n.delete(role); else n.add(role); return n; })}
                  className={cn("inline-flex items-center gap-1.5 text-[11.5px] font-medium px-2.5 py-1 rounded-lg transition-all duration-150", isOn ? "ring-1" : "hover:scale-[1.02]")}
                  style={isOn ? { background: m.bg, color: m.color, border: `1px solid ${m.color}44`, boxShadow: `0 0 0 1px ${m.color}` } : { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
                  {m.label}
                  <span className="text-[10px] font-bold tabular-nums" style={{ color: isOn ? m.color : "hsl(var(--muted-foreground)/0.6)" }}>{cnt}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Table ── */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="grid grid-cols-[1fr_auto_auto_auto_auto] w-full gap-4 items-center pr-2">
              {["Корманд", "Нақшҳо", "Статус", "Вуруди охирин", ""].map((h, i) => (
                <span key={i} className="text-[10.5px] font-bold uppercase tracking-[0.07em]" style={{ color: "hsl(var(--muted-foreground))" }}>{h}</span>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="divide-y" style={{ borderColor: "hsl(var(--border)/0.5)" }}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-4">
                  <Skeleton className="h-10 w-10 rounded-xl flex-shrink-0" />
                  <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-3 w-28" /></div>
                  <Skeleton className="h-6 w-24 rounded-lg" /><Skeleton className="h-6 w-16 rounded-lg" /><Skeleton className="h-5 w-20 rounded-lg" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center" style={{ background: "hsl(var(--muted))" }}>
                <Users className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <div className="text-center">
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Корманд ёфт нашуд</p>
                {search && <p className="text-[12px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>«{search}» — дархостро тағйир деҳ</p>}
              </div>
            </div>
          ) : (
            <div>
              {filtered.map((u, idx) => {
                const m = u.roles[0] ? ROLE_META[u.roles[0]] : null;
                return (
                  <div key={u.user_id}
                    className="flex items-center gap-3 px-4 py-3.5 group cursor-pointer transition-colors"
                    style={{ borderBottom: idx < filtered.length - 1 ? "1px solid hsl(var(--border)/0.5)" : "none" }}
                    onMouseEnter={e => { e.currentTarget.style.background = "hsl(var(--accent)/0.25)"; }}
                    onMouseLeave={e => { e.currentTarget.style.background = ""; }}
                    onClick={() => openDetail(u)}>
                    <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                      <AvatarFallback className="rounded-xl text-[11px] font-bold" style={{ background: m ? m.bg : "hsl(var(--muted))", color: m ? m.color : "hsl(var(--foreground))" }}>
                        {initials(u.last_name, u.first_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold leading-tight truncate" style={{ color: "hsl(var(--foreground))" }}>{u.last_name} {u.first_name}</p>
                      <p className="text-[11.5px] flex items-center gap-1 mt-0.5 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                        <Mail className="h-3 w-3 flex-shrink-0" />{u.email ?? "—"}
                      </p>
                    </div>
                    <div className="hidden sm:flex items-center gap-1 min-w-[160px] max-w-[240px] flex-wrap">
                      {u.role_ids.slice(0, 2).map(r => <RolePill key={r.id} entry={r} />)}
                      {u.role_ids.length > 2 && (
                        <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>+{u.role_ids.length - 2}</span>
                      )}
                    </div>
                    <div className="hidden md:block w-20 flex-shrink-0"><StatusDot status={u.status} /></div>
                    <div className="hidden lg:flex items-center gap-1.5 text-[11.5px] w-24 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Clock className="h-3 w-3 flex-shrink-0" />{relDate(u.last_login_at)}
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </div>
                );
              })}
            </div>
          )}

          {!loading && filtered.length > 0 && (
            <div className="flex items-center justify-between px-5 py-3 text-[11.5px]" style={{ borderTop: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>
              <span>{filtered.length} корманд{filtered.length !== users.length && ` · ${users.length} ҷамъи кулл`}</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
