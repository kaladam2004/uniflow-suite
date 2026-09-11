import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Sheet, SheetContent, SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, UserPlus, UserCheck, UserX, Search, Filter,
  RefreshCw, MoreVertical, X, Shield, ShieldCheck, ShieldPlus,
  Mail, Calendar, Key, Lock, Trash2, Copy, Check,
  Info, AlertTriangle, Loader2, ChevronRight, Clock,
  LogIn, Ban,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn, initials } from "@/lib/utils";
import { getAssignableRoles } from "@/lib/roleAssignment";
import type { Database } from "@/integrations/supabase/types";

type AppRole    = Database["public"]["Enums"]["app_role"];
type UserStatus = Database["public"]["Enums"]["user_status"];

// ─── Role meta ────────────────────────────────────────────────────────────────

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
const ALL_ROLES = Object.keys(ROLE_META) as AppRole[];

// ─── Types ────────────────────────────────────────────────────────────────────

interface RoleEntry {
  id: string;
  role: AppRole;
  faculty_id?: string | null;
  faculty_code?: string;
  scope?: string;
}
interface UserRow {
  user_id: string; email: string | null;
  first_name: string | null; last_name: string | null;
  status: UserStatus; last_login_at: string | null;
  created_at?: string | null;
  roles: AppRole[]; role_ids: RoleEntry[];
}
interface FacultyRow  { id: string; code: string; name_tg: string }
interface DeptRow     { id: string; name_tg: string; faculty_id: string }
interface GroupRow    { id: string; name: string; faculty_id: string }

// ─── Helpers ──────────────────────────────────────────────────────────────────

function relDate(iso: string | null | undefined): string {
  if (!iso) return "Ҳеҷ гоҳ";
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const days = Math.floor(diff / 86400000);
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

// ─── RolePill ─────────────────────────────────────────────────────────────────

function RolePill({ entry, onRevoke }: { entry: RoleEntry; onRevoke?: () => void }) {
  const m = ROLE_META[entry.role];
  return (
    <span
      className="group/p inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md"
      style={{ background: m.bg, color: m.color }}
    >
      {m.label}
      {entry.scope && (
        <span className="opacity-55 text-[9.5px] pl-1 border-l" style={{ borderColor: `${m.color}40` }}>
          {entry.scope}
        </span>
      )}
      {onRevoke && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRevoke(); }}
          className="ml-0.5 rounded-sm p-0.5 opacity-0 group-hover/p:opacity-100 transition-opacity hover:bg-[hsl(0_84%_50%/0.1)]" style={{ color: "hsl(0 84% 50%)" }}
        >
          <X className="h-2.5 w-2.5" />
        </button>
      )}
    </span>
  );
}

// ─── StatusDot ────────────────────────────────────────────────────────────────

function StatusDot({ status }: { status: UserStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px]"
      style={{ color: status === "active" ? "hsl(160 68% 30%)" : "hsl(0 72% 44%)" }}>
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: status === "active" ? "hsl(160 68% 30%)" : "hsl(0 72% 44%)" }}
      />
      {status === "active" ? "Фаъол" : "Маҳкам"}
    </span>
  );
}

// ─── InsightCard ──────────────────────────────────────────────────────────────

function InsightCard({
  icon: Icon, label, value, sub, accent, onClick, active,
}: {
  icon: React.ElementType; label: string; value: number | string; sub?: string;
  accent: { bg: string; color: string; border: string };
  onClick?: () => void; active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-start gap-3 px-4 py-3.5 rounded-xl text-left w-full transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
        onClick ? "cursor-pointer hover:scale-[1.01]" : "cursor-default",
        active ? "ring-2" : "",
      )}
      style={{
        background: active ? accent.bg : "hsl(var(--card))",
        border: `1px solid ${active ? accent.border : "hsl(var(--border))"}`,
        ...(active ? { ringColor: accent.color } : {}),
      }}
    >
      <div
        className="h-8 w-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
        style={{ background: accent.bg }}
      >
        <Icon style={{ width: 15, height: 15, color: accent.color }} strokeWidth={2} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] leading-none mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>
          {label}
        </p>
        <p className="text-[22px] font-bold leading-none tabular-nums"
          style={{ color: active ? accent.color : "hsl(var(--foreground))" }}>
          {value}
        </p>
        {sub && (
          <p className="text-[10.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{sub}</p>
        )}
      </div>
    </button>
  );
}

// ─── UserDetailPanel ──────────────────────────────────────────────────────────

function UserDetailPanel({
  user, faculties, departments, groups, currentUserId, canManageRoles,
  onClose, onStatusChange, onRoleRevoke, onRoleAssign, onForcePassword,
}: {
  user: UserRow;
  faculties: FacultyRow[]; departments: DeptRow[]; groups: GroupRow[];
  currentUserId?: string;
  canManageRoles: boolean;
  onClose: () => void;
  onStatusChange: () => void;
  onRoleRevoke: (entry: RoleEntry) => void;
  onRoleAssign: (u: UserRow) => void;
  onForcePassword: (uid: string) => void;
}) {
  const isBlocked = user.status === "blocked";
  const name = `${user.last_name ?? ""} ${user.first_name ?? ""}`.trim() || user.email || "Корбар";
  const abbr = initials(user.last_name, user.first_name);

  const primaryRole = user.roles[0];
  const m = primaryRole ? ROLE_META[primaryRole] : null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div
        className="flex items-start justify-between gap-3 px-6 py-5 flex-shrink-0"
        style={{ borderBottom: "1px solid hsl(var(--border))" }}
      >
        <div className="flex items-center gap-4">
          <Avatar className="h-12 w-12 rounded-2xl flex-shrink-0">
            <AvatarFallback
              className="rounded-2xl text-[14px] font-bold"
              style={{
                background: m ? m.bg : "hsl(var(--muted))",
                color: m ? m.color : "hsl(var(--foreground))",
              }}
            >
              {abbr}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <SheetTitle className="text-[15px] font-bold leading-tight truncate"
              style={{ color: "hsl(var(--foreground))" }}>
              {name}
            </SheetTitle>
            <p className="text-[12px] mt-0.5 flex items-center gap-1 truncate"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <Mail className="h-3 w-3 flex-shrink-0" />
              {user.email ?? "—"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-7 w-7 rounded-lg flex items-center justify-center hover:bg-[hsl(var(--accent))] transition-colors flex-shrink-0"
        >
          <X className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5 space-y-6">

        {/* Meta info */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: Calendar,   label: "Вуруди охирин", value: relDate(user.last_login_at) },
            { icon: Clock,      label: "Сабт шуд",      value: fmtDate(user.created_at) },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-start gap-2.5 p-3 rounded-xl"
              style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}
            >
              <item.icon className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              <div>
                <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{item.label}</p>
                <p className="text-[12.5px] font-semibold mt-0.5" style={{ color: "hsl(var(--foreground))" }}>
                  {item.value}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Roles */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              Нақшҳо ({user.role_ids.length})
            </p>
            {canManageRoles && (
              <button
                type="button"
                onClick={() => onRoleAssign(user)}
                className="flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg transition-colors hover:bg-[hsl(var(--accent))]"
                style={{ color: "hsl(var(--primary))" }}
              >
                <ShieldPlus className="h-3.5 w-3.5" />
                Таъин кун
              </button>
            )}
          </div>

          {user.role_ids.length === 0 ? (
            <div
              className="flex items-center gap-2.5 px-3 py-3 rounded-xl"
              style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}
            >
              <AlertTriangle className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(38 84% 38%)" }} />
              <p className="text-[12px]" style={{ color: "hsl(38 70% 30%)" }}>
                Нақш таъин нашудааст — корбар дастрасӣ надорад
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {user.role_ids.map((r) => {
                const rm = ROLE_META[r.role];
                return (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl"
                    style={{ background: rm.bg, border: `1px solid ${rm.color}22` }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="h-6 w-6 flex items-center justify-center rounded-lg flex-shrink-0"
                        style={{ background: `${rm.color}20` }}
                      >
                        <Shield style={{ width: 12, height: 12, color: rm.color }} strokeWidth={2.5} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold truncate" style={{ color: rm.color }}>
                          {rm.label}
                        </p>
                        {r.scope && (
                          <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {r.scope}
                          </p>
                        )}
                      </div>
                    </div>
                    {canManageRoles && (
                      <button
                        type="button"
                        onClick={() => onRoleRevoke(r)}
                        className="h-6 w-6 flex items-center justify-center rounded-lg flex-shrink-0 transition-colors hover:bg-[hsl(0_84%_50%/0.1)]"
                        style={{ color: "hsl(var(--muted-foreground))" }}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Status */}
        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            Статус
          </p>
          <div
            className="flex items-center justify-between px-4 py-3 rounded-xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
          >
            <StatusDot status={user.status} />
            <Button
              size="sm"
              variant={isBlocked ? "outline" : "destructive"}
              onClick={onStatusChange}
              className={cn(
                "h-8 text-[12px] rounded-lg gap-1.5",
                !isBlocked && "",
              )}
            >
              {isBlocked ? <UserCheck className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
              {isBlocked ? "Фаъол кун" : "Маҳкам кун"}
            </Button>
          </div>
        </div>

        {/* Security */}
        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            Амниятӣ
          </p>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onForcePassword(user.user_id)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-left transition-colors hover:bg-[hsl(var(--accent)/0.5)]"
              style={{ border: "1px solid hsl(var(--border))" }}
            >
              <div className="flex items-center gap-2.5">
                <Key className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                <div>
                  <p className="text-[12.5px] font-medium" style={{ color: "hsl(var(--foreground))" }}>
                    Ивазкунии парол
                  </p>
                  <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Дар воридшавии навбатӣ пароли нав лозим мешавад
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── BulkBar ──────────────────────────────────────────────────────────────────

function BulkBar({
  count, onBlock, onActivate, onForcePassword, onClear, loading,
}: {
  count: number; loading: boolean;
  onBlock: () => void; onActivate: () => void;
  onForcePassword: () => void; onClear: () => void;
}) {
  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl"
      style={{
        background: "hsl(var(--foreground))",
        color: "hsl(var(--background))",
        border: "1px solid hsl(var(--border)/0.2)",
        boxShadow: "0 8px 32px hsl(0 0% 0% / 0.25)",
      }}
    >
      <span className="text-[12.5px] font-semibold pr-3"
        style={{ borderRight: "1px solid hsl(var(--background)/0.2)", color: "hsl(var(--background)/0.7)" }}>
        {count} танлаб шуд
      </span>
      <button
        type="button"
        onClick={onBlock}
        disabled={loading}
        className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-xl transition-colors hover:bg-[hsl(0_84%_50%/0.15)]" style={{ color: "hsl(0 84% 70%)" }}
      >
        <Ban className="h-3.5 w-3.5" />
        Маҳкам
      </button>
      <button
        type="button"
        onClick={onActivate}
        disabled={loading}
        className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-xl transition-colors hover:bg-[hsl(160_84%_39%/0.15)]" style={{ color: "hsl(160 84% 60%)" }}
      >
        <UserCheck className="h-3.5 w-3.5" />
        Фаъол
      </button>
      <button
        type="button"
        onClick={onForcePassword}
        disabled={loading}
        className="flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-xl transition-colors"
        style={{ color: "hsl(var(--background)/0.6)" }}
      >
        <Key className="h-3.5 w-3.5" />
        Ивази парол
      </button>
      <button
        type="button"
        onClick={onClear}
        className="h-7 w-7 flex items-center justify-center rounded-xl transition-colors ml-1"
        style={{ color: "hsl(var(--background)/0.5)" }}
        aria-label="Бекор"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

// ─── UsersPage ────────────────────────────────────────────────────────────────

export default function UsersPage() {
  const { user: currentUser, roles: myRoleAssignments, hasAnyRole } = useAuth();
  const canManageRoles        = hasAnyRole(["super_admin"]);
  const assignableRoles = useMemo(() => getAssignableRoles(myRoleAssignments.map(r => r.role)), [myRoleAssignments]);
  const { confirm, dialog }   = useConfirm();
  const [searchParams]        = useSearchParams();
  const facultySlug           = searchParams.get("faculty");
  const searchRef             = useRef<HTMLInputElement>(null);

  // ── Data ────────────────────────────────────────────────────────────────
  const [users,       setUsers]       = useState<UserRow[]>([]);
  const [faculties,   setFaculties]   = useState<FacultyRow[]>([]);
  const [departments, setDepartments] = useState<DeptRow[]>([]);
  const [groups,      setGroups]      = useState<GroupRow[]>([]);
  const [loading,     setLoading]     = useState(true);

  // ── Filters ─────────────────────────────────────────────────────────────
  const [search,          setSearch]          = useState(searchParams.get("q") ?? "");
  const [activeRoles,     setActiveRoles]     = useState<Set<AppRole>>(
    () => new Set(searchParams.get("role") ? [searchParams.get("role") as AppRole] : []),
  );
  const [statusFilter,    setStatusFilter]    = useState<"all" | "active" | "blocked" | "noroles">(
    () => {
      const s = searchParams.get("status");
      return s === "active" || s === "blocked" || s === "noroles" ? s : "all";
    },
  );

  // Voice / deep-link filters: keep the UI in sync when the URL changes.
  useEffect(() => {
    const q = searchParams.get("q");
    const role = searchParams.get("role");
    const status = searchParams.get("status");
    if (q !== null) setSearch(q);
    if (role) setActiveRoles(new Set([role as AppRole]));
    if (status === "active" || status === "blocked" || status === "noroles") setStatusFilter(status);
  }, [searchParams]);


  // ── Selection ───────────────────────────────────────────────────────────
  const [selectedIds,  setSelectedIds]  = useState<Set<string>>(new Set());
  const [bulkLoading,  setBulkLoading]  = useState(false);

  // ── Detail panel ────────────────────────────────────────────────────────
  const [detailUser,  setDetailUser]  = useState<UserRow | null>(null);
  const [detailOpen,  setDetailOpen]  = useState(false);

  // ── Role assignment dialog ───────────────────────────────────────────────
  const [assignOpen,       setAssignOpen]       = useState(false);
  const [assignTarget,     setAssignTarget]     = useState<UserRow | null>(null);
  const [assignRole,       setAssignRole]       = useState<AppRole>("teacher");
  const [assignFaculty,    setAssignFaculty]    = useState("");
  const [assignDept,       setAssignDept]       = useState("");
  const [assignGroup,      setAssignGroup]      = useState("");
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  // ── Create user dialog ───────────────────────────────────────────────────
  const [createOpen,    setCreateOpen]    = useState(false);
  const [createForm,    setCreateForm]    = useState({
    email: "", first_name: "", last_name: "",
    role: "teacher" as AppRole,
    faculty_id: "", department_id: "", group_id: "",
  });
  const [createResult,  setCreateResult]  = useState<{ temp_password: string; email: string } | null>(null);
  const [createLoading, setCreateLoading] = useState(false);
  const [copied,        setCopied]        = useState(false);

  // ── Keyboard shortcut: N → new user, F → focus search ───────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); openCreate(); }
      if (e.key === "f" || e.key === "F") { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // ── Load ─────────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: profiles },
        { data: roles },
        { data: facs },
        { data: depts },
        { data: grps },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("user_id, email, first_name, last_name, status, last_login_at, created_at")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(2000),
        supabase
          .from("user_roles")
          .select("id, user_id, role, faculty_id, department_id, group_id, faculties(name_tg, code), departments(name_tg), groups(name)")
          .is("revoked_at", null)
          .limit(2000),
        supabase.from("faculties").select("id, code, name_tg").is("deleted_at", null).order("name_tg"),
        supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null).order("name_tg"),
        supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null).order("name"),
      ]);

      setFaculties((facs ?? []) as FacultyRow[]);
      setDepartments((depts ?? []) as DeptRow[]);
      setGroups((grps ?? []) as GroupRow[]);

      const rows: UserRow[] = (profiles ?? []).map((p) => {
        const ur = (roles ?? []).filter((r) => r.user_id === p.user_id);
        return {
          user_id:       p.user_id,
          email:         p.email,
          first_name:    p.first_name,
          last_name:     p.last_name,
          status:        p.status as UserStatus,
          last_login_at: p.last_login_at,
          created_at:    p.created_at,
          roles:         ur.map((r) => r.role as AppRole),
          role_ids:      ur.map((r) => ({
            id:          r.id,
            role:        r.role as AppRole,
            faculty_id:  r.faculty_id,
            faculty_code: (r as any).faculties?.code,
            scope:       (r as any).faculties?.name_tg
                      || (r as any).departments?.name_tg
                      || (r as any).groups?.name,
          })),
        };
      });
      setUsers(rows);
    } catch (e: any) {
      toast.error(e.message || "Хатои боргузории корбарон");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // ── Sync detailUser live ─────────────────────────────────────────────────
  useEffect(() => {
    if (detailUser) {
      const updated = users.find((u) => u.user_id === detailUser.user_id);
      if (updated) setDetailUser(updated);
    }
  }, [users]);

  // ── Filtering ────────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const q   = search.toLowerCase();
      const nm  = `${u.first_name ?? ""} ${u.last_name ?? ""}`.toLowerCase();
      const mSrc = nm.includes(q) || (u.email ?? "").toLowerCase().includes(q);
      const mRole = activeRoles.size === 0 || u.roles.some((r) => activeRoles.has(r));
      const mStatus =
        statusFilter === "all"     ? true :
        statusFilter === "noroles" ? u.roles.length === 0 :
        u.status === statusFilter;
      const mFac = !facultySlug || u.role_ids.some((r) => r.faculty_code === facultySlug);
      return mSrc && mRole && mStatus && mFac;
    });
  }, [users, search, activeRoles, statusFilter, facultySlug]);

  // ── Stats / insights ─────────────────────────────────────────────────────
  const insights = useMemo(() => ({
    total:    users.length,
    active:   users.filter((u) => u.status === "active").length,
    blocked:  users.filter((u) => u.status === "blocked").length,
    noroles:  users.filter((u) => u.roles.length === 0).length,
    nologin:  users.filter((u) => !u.last_login_at).length,
  }), [users]);

  // ── Bulk selection ───────────────────────────────────────────────────────
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };
  const toggleAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((u) => u.user_id)));
    }
  };

  // ── Bulk actions ─────────────────────────────────────────────────────────
  const bulkSetStatus = async (newStatus: UserStatus) => {
    if (!(await confirm({
      title: newStatus === "blocked" ? "Корбаронро маҳкам кардан?" : "Корбаронро фаъол кардан?",
      description: `${selectedIds.size} корбар таъсир мегирад.`,
      destructive: newStatus === "blocked",
    }))) return;

    setBulkLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ status: newStatus })
        .in("user_id", Array.from(selectedIds));
      if (error) throw error;
      toast.success(`${selectedIds.size} корбар навсозӣ шуд`);
      setSelectedIds(new Set());
      void load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBulkLoading(false);
    }
  };

  const bulkForcePassword = async () => {
    setBulkLoading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ must_change_password: true })
        .in("user_id", Array.from(selectedIds));
      if (error) throw error;
      toast.success(`${selectedIds.size} корбар барои ивази парол қайд шуд`);
      setSelectedIds(new Set());
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBulkLoading(false);
    }
  };

  // ── Single actions ───────────────────────────────────────────────────────
  const revokeRole = async (entry: RoleEntry, userId: string) => {
    if (!(await confirm({
      title: "Нақшро бекор кардан?",
      description: `Нақши «${ROLE_META[entry.role].label}» аз ин корбар хориҷ мешавад.`,
      destructive: true,
    }))) return;
    try {
      const { error } = await supabase
        .from("user_roles")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", entry.id);
      if (error) throw error;
      await logAudit({ action: "role.revoked", resource_type: "user_roles", resource_id: entry.id,
        details: { role: entry.role, target_user: userId }, user_id: currentUser?.id });
      toast.success("Нақш бекор карда шуд");
      void load();
    } catch (e: any) { toast.error(e.message); }
  };

  const toggleStatus = async (u: UserRow) => {
    const blocking = u.status === "active";
    if (!(await confirm({
      title: blocking ? "Корбарро маҳкам кардан?" : "Корбарро фаъол кардан?",
      description: blocking ? "Корбар дастрасиро гум мекунад." : "Корбар дубора дастрасӣ пайдо мекунад.",
      destructive: blocking,
    }))) return;
    try {
      const newStatus: UserStatus = blocking ? "blocked" : "active";
      const { error } = await supabase.from("profiles").update({ status: newStatus }).eq("user_id", u.user_id);
      if (error) throw error;
      await logAudit({ action: blocking ? "user.blocked" : "user.activated",
        resource_type: "profiles", resource_id: u.user_id,
        details: { old_status: u.status, new_status: newStatus }, user_id: currentUser?.id });
      toast.success(blocking ? "Корбар маҳкам шуд" : "Корбар фаъол шуд");
      void load();
    } catch (e: any) { toast.error(e.message); }
  };

  const forcePasswordChange = async (userId: string) => {
    if (!(await confirm({
      title: "Маҷбури ивази парол?",
      description: "Дар воридшавии навбатӣ пароли нав талаб карда мешавад.",
    }))) return;
    try {
      const { error } = await supabase.from("profiles").update({ must_change_password: true }).eq("user_id", userId);
      if (error) throw error;
      toast.success("Танзимот сабт шуд");
    } catch (e: any) { toast.error(e.message); }
  };

  // ── Grant role ────────────────────────────────────────────────────────────
  const grantRole = async () => {
    if (!assignTarget) return;
    if ((assignRole === "dean" || assignRole === "vice_dean") && !assignFaculty) {
      toast.error("Факултетро интихоб кунед"); return;
    }
    if (assignRole === "curator" && !assignGroup) {
      toast.error("Гурӯҳро интихоб кунед"); return;
    }
    setAssignSubmitting(true);
    try {
      const { data, error } = await supabase.from("user_roles").insert({
        user_id: assignTarget.user_id, role: assignRole,
        faculty_id: assignFaculty || null, department_id: assignDept || null,
        group_id: assignGroup || null, granted_by: currentUser?.id,
      }).select("id").single();
      if (error) throw error;
      await logAudit({ action: "role.granted", resource_type: "user_roles", resource_id: data?.id,
        details: { target_user: assignTarget.user_id, role: assignRole }, user_id: currentUser?.id });
      toast.success("Нақш таъин шуд");
      setAssignOpen(false); setAssignFaculty(""); setAssignDept(""); setAssignGroup("");
      void load();
    } catch (e: any) {
      const m = e?.message || "";
      if (m.includes("row-level security") || m.includes("permission")) toast.error("Ҳуқуқи таъин нест");
      else if (m.includes("duplicate") || m.includes("unique")) toast.error("Нақш аллакай мавҷуд аст");
      else toast.error(m || "Хато");
    } finally { setAssignSubmitting(false); }
  };

  // ── Create user ────────────────────────────────────────────────────────────
  const createUser = async () => {
    if (!createForm.email || !createForm.first_name || !createForm.last_name) {
      toast.error("Ҳамаи майдонҳоро пур кунед"); return;
    }
    setCreateLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", { body: createForm });
      if (error) throw error;
      setCreateResult(data);
      toast.success("Корбар сохта шуд");
      void load();
    } catch (e: any) { toast.error(e.message || "Хато"); } finally { setCreateLoading(false); }
  };

  const copyPassword = () => {
    if (!createResult) return;
    void navigator.clipboard.writeText(createResult.temp_password);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
    toast.success("Парол нусхабардорӣ шуд");
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  const openAssign = (u: UserRow) => {
    setAssignTarget(u); setAssignRole("teacher");
    setAssignFaculty(""); setAssignDept(""); setAssignGroup("");
    setAssignOpen(true);
  };
  const openCreate = () => {
    setCreateResult(null);
    setCreateForm({ email: "", first_name: "", last_name: "", role: "teacher", faculty_id: "", department_id: "", group_id: "" });
    setCreateOpen(true);
  };
  const openDetail = (u: UserRow) => { setDetailUser(u); setDetailOpen(true); };

  const activeFacultyName = useMemo(
    () => faculties.find((f) => f.code === facultySlug)?.name_tg ?? null,
    [faculties, facultySlug],
  );

  const allChecked = filtered.length > 0 && selectedIds.size === filtered.length;
  const someChecked = selectedIds.size > 0 && selectedIds.size < filtered.length;

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <>
      {dialog}

      {/* Detail panel */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent
          side="right"
          className="w-[400px] sm:w-[440px] p-0 overflow-hidden"
          style={{ background: "hsl(var(--card))" }}
        >
          {detailUser && (
            <UserDetailPanel
              user={detailUser}
              faculties={faculties} departments={departments} groups={groups}
              currentUserId={currentUser?.id}
              canManageRoles={canManageRoles}
              onClose={() => setDetailOpen(false)}
              onStatusChange={() => toggleStatus(detailUser)}
              onRoleRevoke={(entry) => revokeRole(entry, detailUser.user_id)}
              onRoleAssign={(u) => { setDetailOpen(false); openAssign(u); }}
              onForcePassword={forcePasswordChange}
            />
          )}
        </SheetContent>
      </Sheet>

      <div className="w-full pb-24 space-y-5">

        {/* ── Header ───────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
                Корбарон
              </h1>
              {activeFacultyName && (
                <span
                  className="text-[12px] font-semibold px-2.5 py-1 rounded-lg"
                  style={{ background: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)" }}
                >
                  {activeFacultyName}
                </span>
              )}
              {!loading && (
                <span className="text-[13px] tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {insights.total} корбар
                </span>
              )}
            </div>
            <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
              Идоракунии дастрасӣ ва нақшҳо · <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono"
                style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>N</kbd> корбари нав ·{" "}
              <kbd className="text-[10px] px-1 py-0.5 rounded border font-mono"
                style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}>F</kbd> ҷустуҷӯ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => void load()} className="h-9 w-9 rounded-xl" disabled={loading}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Button size="sm" onClick={openCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
              <UserPlus className="h-3.5 w-3.5" />
              Корбари нав
            </Button>
          </div>
        </div>

        {/* ── Insight cards ─────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <InsightCard
            icon={UserCheck} label="Фаъол" value={insights.active}
            sub={`${insights.total > 0 ? Math.round(insights.active / insights.total * 100) : 0}% ҳамаи корбарон`}
            accent={{ bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" }}
            onClick={() => setStatusFilter(statusFilter === "active" ? "all" : "active")}
            active={statusFilter === "active"}
          />
          <InsightCard
            icon={AlertTriangle} label="Бе нақш" value={insights.noroles}
            sub={insights.noroles > 0 ? "Дастрасии нопурра дорад" : "Ҳама корбарон нақш доранд"}
            accent={{ bg: "hsl(38 92% 50% / 0.1)", color: "hsl(38 84% 38%)", border: "hsl(38 84% 38% / 0.3)" }}
            onClick={() => setStatusFilter(statusFilter === "noroles" ? "all" : "noroles")}
            active={statusFilter === "noroles"}
          />
          <InsightCard
            icon={LogIn} label="Ворид нашуда" value={insights.nologin}
            sub={insights.nologin > 0 ? "Ҳеҷ гоҳ дастрасӣ нашуданд" : "Ҳамаи корбарон ворид шудаанд"}
            accent={{ bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" }}
          />
          <InsightCard
            icon={Ban} label="Маҳкам" value={insights.blocked}
            sub={insights.blocked > 0 ? "Дастрасӣ маҳдуд аст" : "Ҳама корбарон озоданд"}
            accent={{ bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)", border: "hsl(0 72% 44% / 0.3)" }}
            onClick={() => setStatusFilter(statusFilter === "blocked" ? "all" : "blocked")}
            active={statusFilter === "blocked"}
          />
        </div>

        {/* ── Search + role filter chips ────────────────────────────────── */}
        <div className="space-y-2.5">
          <div
            className="flex items-center gap-2 p-2 rounded-xl"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none"
                style={{ color: "hsl(var(--muted-foreground))" }} />
              <input
                ref={searchRef}
                type="text"
                placeholder="Ҷустуҷӯ бо ном, насаб ё почта..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-[13px] bg-transparent border-0 outline-none"
                style={{ color: "hsl(var(--foreground))" }}
              />
            </div>
            {(search || activeRoles.size > 0 || statusFilter !== "all") && (
              <button
                type="button"
                onClick={() => { setSearch(""); setActiveRoles(new Set()); setStatusFilter("all"); }}
                className="flex items-center gap-1 text-[11.5px] px-2.5 py-1.5 rounded-lg transition-colors hover:bg-[hsl(var(--accent))]"
                style={{ color: "hsl(var(--muted-foreground))" }}
              >
                <X className="h-3.5 w-3.5" /> Тоза
              </button>
            )}
          </div>

          {/* Role chips */}
          <div className="flex gap-1.5 flex-wrap">
            {ALL_ROLES.map((role) => {
              const m    = ROLE_META[role];
              const isOn = activeRoles.has(role);
              const cnt  = users.filter((u) => u.roles.includes(role)).length;
              if (cnt === 0) return null;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setActiveRoles((prev) => {
                      const n = new Set(prev);
                      n.has(role) ? n.delete(role) : n.add(role);
                      return n;
                    });
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 text-[11.5px] font-medium px-2.5 py-1 rounded-lg transition-all duration-150",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
                    isOn ? "ring-1" : "hover:scale-[1.02]",
                  )}
                  style={isOn ? {
                    background: m.bg,
                    color: m.color,
                    border: `1px solid ${m.color}44`,
                    ["--tw-ring-color" as any]: m.color,
                  } : {
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    color: "hsl(var(--muted-foreground))",
                  }}
                >
                  {m.label}
                  <span
                    className="text-[10px] font-bold tabular-nums"
                    style={{ color: isOn ? m.color : "hsl(var(--muted-foreground)/0.6)" }}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Users table ───────────────────────────────────────────────── */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
        >
          {/* Table head */}
          <div
            className="flex items-center gap-3 px-4 py-3"
            style={{ borderBottom: "1px solid hsl(var(--border))" }}
          >
            <Checkbox
              checked={allChecked}
              ref={(el) => { if (el) (el as any).indeterminate = someChecked; }}
              onCheckedChange={toggleAll}
              className="flex-shrink-0"
              aria-label="Ҳамаро интихоб кун"
            />
            <div className="grid grid-cols-[1fr_auto_auto_auto_auto] w-full gap-4 items-center pr-2">
              {["Корбар", "Нақшҳо", "Статус", "Вуруди охирин", ""].map((h, i) => (
                <span
                  key={i}
                  className="text-[10.5px] font-bold uppercase tracking-[0.07em]"
                  style={{ color: "hsl(var(--muted-foreground))" }}
                >
                  {h}
                </span>
              ))}
            </div>
          </div>

          {/* Rows */}
          {loading ? (
            <div className="divide-y" style={{ borderColor: "hsl(var(--border)/0.5)" }}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-4">
                  <Skeleton className="h-4 w-4 rounded" />
                  <Skeleton className="h-10 w-10 rounded-xl flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                  <Skeleton className="h-6 w-24 rounded-lg" />
                  <Skeleton className="h-6 w-16 rounded-lg" />
                  <Skeleton className="h-5 w-20 rounded-lg" />
                  <Skeleton className="h-7 w-7 rounded-lg ml-auto" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 flex flex-col items-center gap-3">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center"
                style={{ background: "hsl(var(--muted))" }}>
                <Users className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
              <div className="text-center">
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  Корбар ёфт нашуд
                </p>
                {search && (
                  <p className="text-[12px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                    «{search}» — дархостро тағйир деҳ
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div>
              {filtered.map((u, idx) => {
                const isSelected = selectedIds.has(u.user_id);
                const m = u.roles[0] ? ROLE_META[u.roles[0]] : null;
                return (
                  <div
                    key={u.user_id}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3.5 group cursor-pointer transition-colors",
                    )}
                    style={{
                      borderBottom: idx < filtered.length - 1 ? "1px solid hsl(var(--border)/0.5)" : "none",
                      background: isSelected ? "hsl(var(--accent)/0.4)" : undefined,
                    }}
                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = "hsl(var(--accent)/0.25)"; }}
                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = ""; }}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('[data-no-row-click]')) return;
                      openDetail(u);
                    }}
                  >
                    {/* Checkbox */}
                    <div data-no-row-click>
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleSelect(u.user_id)}
                        onClick={(e) => e.stopPropagation()}
                        className="flex-shrink-0"
                      />
                    </div>

                    {/* Avatar */}
                    <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                      <AvatarFallback
                        className="rounded-xl text-[11px] font-bold"
                        style={{
                          background: m ? m.bg : "hsl(var(--muted))",
                          color: m ? m.color : "hsl(var(--foreground))",
                        }}
                      >
                        {initials(u.last_name, u.first_name)}
                      </AvatarFallback>
                    </Avatar>

                    {/* Name + email */}
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold leading-tight truncate"
                        style={{ color: "hsl(var(--foreground))" }}>
                        {u.last_name} {u.first_name}
                      </p>
                      <p className="text-[11.5px] flex items-center gap-1 mt-0.5 truncate"
                        style={{ color: "hsl(var(--muted-foreground))" }}>
                        <Mail className="h-3 w-3 flex-shrink-0" />
                        {u.email ?? "—"}
                      </p>
                    </div>

                    {/* Roles — max 2 + overflow */}
                    <div className="hidden sm:flex items-center gap-1 min-w-[160px] max-w-[220px] flex-wrap">
                      {u.role_ids.slice(0, 2).map((r) => (
                        <RolePill key={r.id} entry={r} />
                      ))}
                      {u.role_ids.length > 2 && (
                        <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md"
                          style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                          +{u.role_ids.length - 2}
                        </span>
                      )}
                      {u.role_ids.length === 0 && (
                        <span className="text-[11px]" style={{ color: "hsl(38 84% 38%)" }}>
                          Бе нақш
                        </span>
                      )}
                    </div>

                    {/* Status */}
                    <div className="hidden md:block w-20 flex-shrink-0">
                      <StatusDot status={u.status} />
                    </div>

                    {/* Last login */}
                    <div className="hidden lg:flex items-center gap-1.5 text-[11.5px] w-24 flex-shrink-0"
                      style={{ color: "hsl(var(--muted-foreground))" }}>
                      <Clock className="h-3 w-3 flex-shrink-0" />
                      {relDate(u.last_login_at)}
                    </div>

                    {/* Actions */}
                    <div data-no-row-click className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg"
                            onClick={(e) => e.stopPropagation()}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
                          <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider px-2 py-1.5"
                            style={{ color: "hsl(var(--muted-foreground))" }}>Амалҳо</DropdownMenuLabel>
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openDetail(u); }}
                            className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                            <ChevronRight className="h-4 w-4" /> Кушодани профил
                          </DropdownMenuItem>
                          {canManageRoles && (
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openAssign(u); }}
                              className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                              <ShieldPlus className="h-4 w-4" /> Таъини нақш
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); toggleStatus(u); }}
                            className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                            {u.status === "active"
                              ? <><Lock className="h-4 w-4" style={{ color: "hsl(0 84% 50%)" }} /> Маҳкам кардан</>
                              : <><UserCheck className="h-4 w-4" style={{ color: "hsl(160 84% 39%)" }} /> Фаъол кардан</>}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); forcePasswordChange(u.user_id); }}
                            className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2 text-amber-600 focus:text-amber-600 focus:bg-amber-500/10">
                            <Key className="h-4 w-4" /> Ивази парол
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" style={{ color: "hsl(0 84% 50%)" }}>
                            <Trash2 className="h-4 w-4" /> Хориҷ аз система
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer */}
          {!loading && filtered.length > 0 && (
            <div
              className="flex items-center justify-between px-5 py-3 text-[11.5px]"
              style={{ borderTop: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
            >
              <span>
                {filtered.length} корбар
                {filtered.length !== users.length && ` · ${users.length} ҷамъи кулл`}
              </span>
              {selectedIds.size > 0 && (
                <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  {selectedIds.size} танлаб шуд
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Bulk action bar ─────────────────────────────────────────────── */}
      {selectedIds.size > 0 && (
        <BulkBar
          count={selectedIds.size}
          loading={bulkLoading}
          onBlock={() => bulkSetStatus("blocked")}
          onActivate={() => bulkSetStatus("active")}
          onForcePassword={bulkForcePassword}
          onClear={() => setSelectedIds(new Set())}
        />
      )}

      {/* ── Role assignment dialog ─────────────────────────────────────── */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl"
                style={{ background: "hsl(263 80% 60% / 0.1)" }}>
                <ShieldCheck className="h-5 w-5" style={{ color: "hsl(263 76% 52%)" }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">Таъини нақши нав</DialogTitle>
                <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {assignTarget?.last_name} {assignTarget?.first_name}
                </p>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Нақш</Label>
              <Select value={assignRole} onValueChange={(v) => { setAssignRole(v as AppRole); setAssignFaculty(""); setAssignDept(""); setAssignGroup(""); }}>
                <SelectTrigger className="h-10 text-[13px] rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {assignableRoles.map((r) => <SelectItem key={r} value={r}>{ROLE_META[r].label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {(["dean","vice_dean","head_of_department","teacher","registrar"] as AppRole[]).includes(assignRole) && (
              <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Факултет {(["dean","vice_dean"] as AppRole[]).includes(assignRole) && <span style={{ color: "hsl(0 84% 50%)" }}>*</span>}
                </Label>
                <Select value={assignFaculty} onValueChange={(v) => { setAssignFaculty(v); setAssignDept(""); }}>
                  <SelectTrigger className="h-10 text-[13px] rounded-xl"><SelectValue placeholder="Интихоби факултет" /></SelectTrigger>
                  <SelectContent>
                    {faculties.map((f) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {(["head_of_department","teacher"] as AppRole[]).includes(assignRole) && (
              <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Кафедра</Label>
                <Select value={assignDept} onValueChange={setAssignDept}>
                  <SelectTrigger className="h-10 text-[13px] rounded-xl"><SelectValue placeholder={assignFaculty ? "Кафедра" : "Аввал факултет"} /></SelectTrigger>
                  <SelectContent>
                    {departments.filter((d) => !assignFaculty || d.faculty_id === assignFaculty).map((d) => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {assignRole === "curator" && (
              <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                <Select value={assignGroup} onValueChange={setAssignGroup}>
                  <SelectTrigger className="h-10 text-[13px] rounded-xl"><SelectValue placeholder="Гурӯҳ" /></SelectTrigger>
                  <SelectContent>
                    {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setAssignOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={grantRole} disabled={assignSubmitting} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {assignSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldPlus className="h-4 w-4" />}
              Тасдиқ ва таъин
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create user dialog ─────────────────────────────────────────── */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          {!createResult ? (
            <>
              <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl"
                    style={{ background: "hsl(217 91% 60% / 0.1)" }}>
                    <UserPlus className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
                  </div>
                  <div>
                    <DialogTitle className="text-[15px] font-bold">Корбари нав</DialogTitle>
                    <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Парол худкор сохта мешавад</p>
                  </div>
                </div>
              </DialogHeader>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Насаб", key: "last_name" as const, ph: "Раҳимов" },
                    { label: "Ном", key: "first_name" as const, ph: "Аҳмад" },
                  ].map((f) => (
                    <div key={f.key} className="space-y-1.5">
                      <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {f.label} <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                      </Label>
                      <Input placeholder={f.ph} value={createForm[f.key]}
                        onChange={(e) => setCreateForm({ ...createForm, [f.key]: e.target.value })}
                        className="h-10 rounded-xl text-[13px]" />
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Почтаи электронӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                  </Label>
                  <Input type="email" placeholder="example@smartums.tj" value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    className="h-10 rounded-xl text-[13px]" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Нақш <span style={{ color: "hsl(0 84% 50%)" }}>*</span></Label>
                    <Select value={createForm.role} onValueChange={(v) => setCreateForm({ ...createForm, role: v as AppRole, faculty_id: "", department_id: "", group_id: "" })}>
                      <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                      <SelectContent>{assignableRoles.map((r) => <SelectItem key={r} value={r}>{ROLE_META[r].label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  {(["dean","vice_dean","teacher","head_of_department"] as AppRole[]).includes(createForm.role) && (
                    <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
                      <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет</Label>
                      <Select value={createForm.faculty_id} onValueChange={(v) => setCreateForm({ ...createForm, faculty_id: v })}>
                        <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Интихоб..." /></SelectTrigger>
                        <SelectContent>{faculties.map((f) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                {(["head_of_department","teacher"] as AppRole[]).includes(createForm.role) && (
                  <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Кафедра</Label>
                    <Select value={createForm.department_id} onValueChange={(v) => setCreateForm({ ...createForm, department_id: v })}>
                      <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder={createForm.faculty_id ? "Кафедра..." : "Аввал факултет"} /></SelectTrigger>
                      <SelectContent>{departments.filter((d) => !createForm.faculty_id || d.faculty_id === createForm.faculty_id).map((d) => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}
                {createForm.role === "curator" && (
                  <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
                    <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ</Label>
                    <Select value={createForm.group_id} onValueChange={(v) => setCreateForm({ ...createForm, group_id: v })}>
                      <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue placeholder="Гурӯҳ..." /></SelectTrigger>
                      <SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
                <Button variant="ghost" onClick={() => setCreateOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
                <Button onClick={createUser} disabled={createLoading} className="flex-1 rounded-xl text-[13px] gap-1.5">
                  {createLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  Сохтан ва сабт
                </Button>
              </DialogFooter>
            </>
          ) : (
            <div className="p-8 space-y-6 text-center">
              <div className="h-14 w-14 rounded-2xl flex items-center justify-center mx-auto"
                style={{ background: "hsl(160 70% 36% / 0.1)" }}>
                <ShieldCheck className="h-7 w-7" style={{ color: "hsl(160 68% 30%)" }} />
              </div>
              <div>
                <h3 className="text-[16px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Корбар сохта шуд!</h3>
                <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумотро ба корбар фиристед</p>
              </div>
              <div className="rounded-xl p-5 space-y-4 text-left"
                style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Email</p>
                  <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{createResult.email}</p>
                </div>
                <div className="h-px" style={{ background: "hsl(var(--border))" }} />
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-2" style={{ color: "hsl(var(--muted-foreground))" }}>Пароли муваққатӣ</p>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl"
                    style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                    <code className="text-[18px] font-bold tracking-wider" style={{ color: "hsl(var(--foreground))" }}>{createResult.temp_password}</code>
                    <Button variant="ghost" size="icon" onClick={copyPassword} className="h-8 w-8 rounded-lg flex-shrink-0">
                      {copied ? <Check className="h-4 w-4 " style={{ color: "hsl(160 84% 39%)" }} /> : <Copy className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />}
                    </Button>
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl text-left"
                style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.2)" }}>
                <Info className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "hsl(38 84% 38%)" }} />
                <p className="text-[11.5px] leading-relaxed" style={{ color: "hsl(38 70% 30%)" }}>
                  Ин парол танҳо як бор нишон дода мешавад. Корбар дар воридшавии аввал бояд онро иваз кунад.
                </p>
              </div>
              <Button onClick={() => setCreateOpen(false)} className="w-full rounded-xl text-[13px]">Фаҳмо, баргаштан</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
