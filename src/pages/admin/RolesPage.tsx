import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  Shield, Users2, GraduationCap, LayoutDashboard, BookOpen,
  Wallet, BookMarked, BarChart3, Settings2, Search, Save,
  Loader2, AlertTriangle, CheckCircle2, ChevronDown,
  Info, UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { logAudit } from "@/lib/auditLog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PermissionDef {
  key: string;
  label: string;
  desc: string;
  dangerous?: boolean;
  dangerMessage?: string;
}

interface PermGroupDef {
  id: string;
  label: string;
  icon: LucideIcon;
  permissions: PermissionDef[];
}

interface RoleAccent {
  bg: string;
  color: string;
  label: string;
  tier: "admin" | "academic" | "support" | "learner";
}

interface RolePermRow {
  role: string;
  permission: string;
  granted: boolean;
}

type DirtyMap = Record<string, Set<string>>;
type PermState = Record<string, Record<string, boolean>>;
type SaveStatus = "idle" | "saving" | "success" | "error";

// ─── Permission schema ────────────────────────────────────────────────────────

const PERM_GROUPS: PermGroupDef[] = [
  {
    id: "dashboard",
    label: "Доррессборд",
    icon: LayoutDashboard,
    permissions: [
      { key: "dashboard.view_dashboard", label: "Дидани доррессборд",   desc: "Дастрасӣ ба саҳифаи асосии идоракунӣ" },
      { key: "dashboard.view_analytics", label: "Таҳлилот ва оморист", desc: "Нишондиҳандаҳо, диаграммаҳо ва рейтингҳо" },
    ],
  },
  {
    id: "academic",
    label: "Идораи академӣ",
    icon: GraduationCap,
    permissions: [
      { key: "academic.manage_faculties",   label: "Идораи факултаҳо",       desc: "Илова, таҳрир ва ҳазфи факултаҳо" },
      { key: "academic.manage_departments", label: "Идораи кафедраҳо",       desc: "Илова, таҳрир ва ҳазфи кафедраҳо" },
      { key: "academic.manage_groups",      label: "Идораи гурӯҳҳо",         desc: "Созидани ва таҳрири гурӯҳҳои донишҷӯёна" },
      { key: "academic.manage_subjects",    label: "Идораи фанҳо",           desc: "Рӯйхати фанҳо, соатҳо ва кредитҳо" },
      { key: "academic.manage_curriculum",  label: "Идораи нақшаи таълим",   desc: "Курсикулум ва силлабуси фанҳо" },
      { key: "academic.manage_schedule",    label: "Идораи ҷадвали дарс",    desc: "Созидани ва тасдиқи ҷадвали ҳафтагӣ" },
      { key: "academic.manage_calendar",    label: "Идораи тақвими академӣ", desc: "Рӯзҳои таълимӣ, таатилот ва рӯйдодҳо" },
    ],
  },
  {
    id: "journal",
    label: "Журнал ва баҳогузорӣ",
    icon: BookOpen,
    permissions: [
      { key: "journal.view_journal",   label: "Дидани журнал",     desc: "Хондани баҳоҳо ва давомот бе тағйирот" },
      { key: "journal.edit_journal",   label: "Таҳрири журнал",    desc: "Гузоштани баҳоҳо ва сабти давомот" },
      { key: "journal.manage_exams",   label: "Идораи имтиҳонот",  desc: "Созидани тестҳо, вазифаҳо ва имтиҳонот" },
      { key: "journal.view_results",   label: "Дидани натиҷаҳо",   desc: "Натиҷаи имтиҳонот ва ҷамъбасти баҳоҳо" },
      { key: "journal.manage_results", label: "Идораи натиҷаҳо",   desc: "Таҳрир ва тасдиқи натиҷаҳои расмӣ" },
    ],
  },
  {
    id: "users",
    label: "Идораи корбарон",
    icon: Users2,
    permissions: [
      { key: "users.view_users",   label: "Дидани корбарон",  desc: "Хондани рӯйхат ва профили корбарон" },
      { key: "users.manage_users", label: "Идораи корбарон",  desc: "Таҳрир, ҳазф ва барқарорсозии аккаунтҳо" },
      {
        key: "users.assign_roles", label: "Таъини нақшҳо",    desc: "Таъини нақшҳои система ба корбарон",
        dangerous: true, dangerMessage: "Иҷозати «Таъини нақшҳо» имкон медиҳад ки нақшҳо ба ҳар корбар таъин карда шаванд. Ин амали ҳассос аст.",
      },
      {
        key: "users.revoke_roles", label: "Бозгирии нақшҳо",  desc: "Гирифтани нақшҳо аз корбарон",
        dangerous: true, dangerMessage: "Иҷозати «Бозгирии нақшҳо» метавонад дастрасии дигар корбаронро маҳдуд кунад.",
      },
    ],
  },
  {
    id: "financial",
    label: "Молия",
    icon: Wallet,
    permissions: [
      { key: "financial.view_contracts",   label: "Дидани шартномаҳо",  desc: "Хондани маълумоти молиявии донишҷӯён" },
      { key: "financial.manage_contracts", label: "Идораи шартномаҳо",  desc: "Созидани ва таҳрири шартномаҳо" },
      { key: "financial.manage_payments",  label: "Идораи пардохтҳо",   desc: "Сабти пардохтҳо ва вазъи молиявӣ" },
    ],
  },
  {
    id: "services",
    label: "Хидматҳои ёрдамчи",
    icon: BookMarked,
    permissions: [
      { key: "services.manage_library",       label: "Идораи китобхона",    desc: "Захираҳои китобхонавӣ ва қарздиҳии китоб" },
      { key: "services.manage_dormitory",     label: "Идораи хобгоҳ",       desc: "Хонаҳо, сокинон ва дархостҳо" },
      { key: "services.manage_announcements", label: "Идораи огоҳиномаҳо", desc: "Нашри эълонҳо ва иттилооти умумӣ" },
    ],
  },
  {
    id: "reports",
    label: "Гузоришҳо ва маълумот",
    icon: BarChart3,
    permissions: [
      { key: "reports.view_reports", label: "Дидани гузоришҳо",   desc: "Дастрасӣ ба гузоришҳои аналитикӣ" },
      { key: "reports.export_data",  label: "Содироти маълумот",  desc: "Баровардани маълумот ба Excel, PDF, CSV" },
      { key: "reports.import_data",  label: "Воридоти маълумот",  desc: "Боркунии маълумот аз файлҳои беруна" },
    ],
  },
  {
    id: "system",
    label: "Танзимот ва система",
    icon: Settings2,
    permissions: [
      { key: "system.view_settings",   label: "Дидани танзимот",  desc: "Хондани танзимоти глобалии система" },
      {
        key: "system.manage_settings", label: "Идораи танзимот",  desc: "Тағйир додани танзимоти системавӣ",
        dangerous: true, dangerMessage: "Иҷозати «Идораи танзимот» ба ҳамаи параметрҳои глобалии система дастрасӣ медиҳад.",
      },
      { key: "system.manage_audit",    label: "Аудити система",   desc: "Дидани журнали ҳамаи амалиётҳо" },
      {
        key: "system.system_backup",   label: "Захираи система",  desc: "Захирагирии пойгоҳи маълумот",
        dangerous: true, dangerMessage: "Захираи система ба захираҳои зиёди сервер ниёз дорад.",
      },
      { key: "system.manage_ai",       label: "Идораи AI",        desc: "Конфигуратсияи модулҳои ҳуши мустаъмал" },
    ],
  },
];

const ALL_PERM_KEYS = PERM_GROUPS.flatMap((g) => g.permissions.map((p) => p.key));

// ─── Role config ──────────────────────────────────────────────────────────────

const ROLES: { id: string; accent: RoleAccent }[] = [
  { id: "super_admin",        accent: { bg: "hsl(0 78% 52% / 0.1)",   color: "hsl(0 72% 44%)",   label: "Маъмури кул",    tier: "admin"    } },
  { id: "rector",             accent: { bg: "hsl(263 80% 60% / 0.1)", color: "hsl(263 76% 52%)", label: "Ректор",          tier: "admin"    } },
  { id: "academic_council",   accent: { bg: "hsl(239 84% 60% / 0.1)", color: "hsl(239 80% 54%)", label: "Шурои академӣ",   tier: "admin"    } },
  { id: "dean",               accent: { bg: "hsl(217 91% 60% / 0.1)", color: "hsl(217 80% 48%)", label: "Декан",           tier: "academic" } },
  { id: "vice_dean",          accent: { bg: "hsl(200 84% 54% / 0.1)", color: "hsl(200 76% 44%)", label: "Муовини декан",   tier: "academic" } },
  { id: "head_of_department", accent: { bg: "hsl(187 70% 42% / 0.1)", color: "hsl(187 68% 32%)", label: "Мудири кафедра",  tier: "academic" } },
  { id: "teacher",            accent: { bg: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)", label: "Устод",           tier: "academic" } },
  { id: "curator",            accent: { bg: "hsl(142 64% 38% / 0.1)", color: "hsl(142 58% 30%)", label: "Куратор",         tier: "academic" } },
  { id: "student",            accent: { bg: "hsl(38  92% 50% / 0.1)", color: "hsl(38  84% 38%)", label: "Донишҷӯ",         tier: "learner"  } },
  { id: "parent",             accent: { bg: "hsl(22  90% 52% / 0.1)", color: "hsl(22  82% 40%)", label: "Волидайн",        tier: "learner"  } },
  { id: "registrar",          accent: { bg: "hsl(38  60% 45% / 0.1)", color: "hsl(38  56% 36%)", label: "Регистратор",     tier: "support"  } },
  { id: "librarian",          accent: { bg: "hsl(160 56% 42% / 0.1)", color: "hsl(160 50% 32%)", label: "Китобдор",        tier: "support"  } },
  { id: "dormitory_manager",  accent: { bg: "hsl(142 52% 44% / 0.1)", color: "hsl(142 48% 32%)", label: "Мудири хобгоҳ",   tier: "support"  } },
  { id: "exam_manager",       accent: { bg: "hsl(263 64% 56% / 0.1)", color: "hsl(263 58% 46%)", label: "Мудири имтиҳон",  tier: "support"  } },
  { id: "test_center_admin",  accent: { bg: "hsl(346 78% 52% / 0.1)", color: "hsl(346 72% 42%)", label: "Маъмури тест",    tier: "support"  } },
];

const TIERS: { id: RoleAccent["tier"]; label: string }[] = [
  { id: "admin",    label: "Маъмурон"          },
  { id: "academic", label: "Академӣ"            },
  { id: "support",  label: "Хидматрасон"        },
  { id: "learner",  label: "Таълимгирандагон"   },
];

// ─── RoleChip ─────────────────────────────────────────────────────────────────

interface RoleChipProps {
  role: typeof ROLES[0];
  isActive: boolean;
  isDirty: boolean;
  saveStatus: SaveStatus;
  grantedCount: number;
  permCount: number;
  onClick: () => void;
}

function RoleChip({ role, isActive, isDirty, saveStatus, grantedCount, permCount, onClick }: RoleChipProps) {
  const pct = permCount > 0 ? Math.round((grantedCount / permCount) * 100) : 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex flex-col items-start gap-2.5 p-3 rounded-xl w-full text-left",
        "transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
        isActive ? "shadow-md" : "hover:shadow-sm",
      )}
      style={isActive ? {
        background: role.accent.bg,
        border: `1.5px solid ${role.accent.color}44`,
        boxShadow: `0 2px 10px ${role.accent.color}22`,
      } : {
        background: "hsl(var(--card))",
        border: "1px solid hsl(var(--border))",
      }}
      aria-pressed={isActive}
    >
      {/* Top row: icon + status */}
      <div className="flex items-center justify-between w-full">
        <div
          className="h-7 w-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: role.accent.bg }}
        >
          <UserCheck style={{ width: 13, height: 13, color: role.accent.color }} strokeWidth={2.5} />
        </div>
        <div className="flex items-center gap-1">
          {saveStatus === "saving" && <Loader2 className="h-3 w-3 animate-spin" style={{ color: role.accent.color }} />}
          {saveStatus === "success" && <CheckCircle2 className="h-3 w-3" style={{ color: "hsl(160 84% 39%)" }} />}
          {saveStatus === "error"   && <AlertTriangle className="h-3 w-3" style={{ color: "hsl(0 84% 50%)" }} />}
          {saveStatus === "idle" && isDirty && (
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse block" />
          )}
        </div>
      </div>

      {/* Role name */}
      <div className="w-full space-y-1.5">
        <p
          className="text-[11.5px] font-semibold leading-tight truncate"
          style={{ color: isActive ? role.accent.color : "hsl(var(--foreground))" }}
        >
          {role.accent.label}
        </p>

        {/* Progress bar + count */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 h-[3px] rounded-full overflow-hidden" style={{ background: "hsl(var(--border))" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${pct}%`,
                background: pct > 0 ? role.accent.color : "transparent",
              }}
            />
          </div>
          <span
            className="text-[9.5px] font-bold flex-shrink-0 tabular-nums"
            style={{ color: isActive ? role.accent.color : "hsl(var(--muted-foreground))" }}
          >
            {grantedCount}/{permCount}
          </span>
        </div>
      </div>
    </button>
  );
}

// ─── PermissionRow ────────────────────────────────────────────────────────────

interface PermRowProps {
  perm: PermissionDef;
  granted: boolean;
  isDirty: boolean;
  onChange: (v: boolean) => void;
  onDangerConfirm: () => void;
}

function PermissionRow({ perm, granted, isDirty, onChange, onDangerConfirm }: PermRowProps) {
  const handleChange = (v: boolean) => {
    if (perm.dangerous && v) onDangerConfirm();
    else onChange(v);
  };

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 px-4 py-3 rounded-lg",
        "transition-all duration-150 group",
        "hover:bg-[hsl(var(--accent)/0.35)]",
        isDirty && "bg-amber-500/[0.05]",
        granted && "border-l-2 border-emerald-500/40 pl-3.5",
        !granted && "border-l-2 border-transparent pl-3.5",
      )}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[12.5px] font-medium" style={{ color: "hsl(var(--foreground))" }}>
            {perm.label}
          </span>
          {isDirty && (
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 flex-shrink-0 animate-pulse" />
          )}
          {perm.dangerous && (
            <span
              className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded"
              style={{ background: "hsl(0 84% 60% / 0.1)", color: "hsl(0 62% 42%)" }}
            >
              <AlertTriangle className="h-2.5 w-2.5" />
              Ҳассос
            </span>
          )}
        </div>
        <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          {perm.desc}
        </p>
      </div>

      <Switch
        checked={granted}
        onCheckedChange={handleChange}
        className="flex-shrink-0"
        aria-label={perm.label}
      />
    </div>
  );
}

// ─── PermGroupAccordion ───────────────────────────────────────────────────────

interface PermGroupProps {
  group: PermGroupDef;
  permState: Record<string, boolean>;
  dirtyKeys: Set<string>;
  searchQuery: string;
  onToggle: (key: string, v: boolean) => void;
  onDangerPending: (perm: PermissionDef) => void;
  defaultOpen?: boolean;
}

function PermGroupAccordion({
  group, permState, dirtyKeys, searchQuery, onToggle, onDangerPending, defaultOpen = false,
}: PermGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  const GroupIcon = group.icon;

  const visiblePerms = useMemo(() => {
    if (!searchQuery) return group.permissions;
    const q = searchQuery.toLowerCase();
    return group.permissions.filter(
      (p) => p.label.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q),
    );
  }, [group.permissions, searchQuery]);

  if (visiblePerms.length === 0) return null;

  const grantedCount = visiblePerms.filter((p) => permState[p.key] === true).length;
  const dirtyCount   = visiblePerms.filter((p) => dirtyKeys.has(p.key)).length;
  const allGranted   = grantedCount === visiblePerms.length;

  return (
    <Collapsible open={open || !!searchQuery} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <div
          className={cn(
            "flex items-center justify-between gap-3 px-4 py-3.5 cursor-pointer select-none",
            "transition-colors duration-150 rounded-lg",
            "hover:bg-[hsl(var(--accent)/0.3)]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
          )}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setOpen((v) => !v); }}
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div
              className="h-7 w-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: "hsl(var(--muted))" }}
            >
              <GroupIcon className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            </div>
            <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              {group.label}
            </span>

            <span
              className="text-[10.5px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
              style={grantedCount === visiblePerms.length
                ? { background: "hsl(160 84% 39% / 0.1)", color: "hsl(160 84% 34%)" }
                : grantedCount === 0
                  ? { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }
                  : { background: "hsl(38 92% 50% / 0.1)", color: "hsl(38 86% 30%)" }}
            >
              {grantedCount}/{visiblePerms.length}
            </span>

            {dirtyCount > 0 && (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 flex-shrink-0 animate-pulse" />
            )}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const newVal = !allGranted;
                visiblePerms.forEach((p) => {
                  if (p.dangerous && newVal) onDangerPending(p);
                  else onToggle(p.key, newVal);
                });
              }}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors duration-150 hover:bg-[hsl(var(--accent))]"
              style={{ color: allGranted ? "hsl(160 84% 34%)" : "hsl(var(--muted-foreground))" }}
            >
              {allGranted ? "Ҳама фаъол" : grantedCount === 0 ? "Ҳеҷ кадом" : "Қисман"}
            </button>

            <ChevronDown
              className={cn(
                "h-4 w-4 transition-transform duration-200 flex-shrink-0",
                (open || !!searchQuery) && "rotate-180",
              )}
              style={{ color: "hsl(var(--muted-foreground))" }}
            />
          </div>
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="pl-2 pb-2 space-y-0.5">
          {visiblePerms.map((perm) => (
            <PermissionRow
              key={perm.key}
              perm={perm}
              granted={permState[perm.key] === true}
              isDirty={dirtyKeys.has(perm.key)}
              onChange={(v) => onToggle(perm.key, v)}
              onDangerConfirm={() => onDangerPending(perm)}
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// ─── RolesPage ────────────────────────────────────────────────────────────────

export default function RolesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [activeRoleId, setActiveRoleId] = useState(ROLES[0].id);
  const [activeTier, setActiveTier]     = useState<RoleAccent["tier"]>("admin");
  const [search, setSearch]             = useState("");
  const [localState, setLocalState]     = useState<PermState>({});
  const [dirtyByRole, setDirtyByRole]   = useState<DirtyMap>({});
  const [saveStatusByRole, setSaveStatusByRole] = useState<Record<string, SaveStatus>>({});
  const [dangerPending, setDangerPending] = useState<{ roleId: string; perm: PermissionDef } | null>(null);

  // ── Load permissions ────────────────────────────────────────────────────

  const initialized = useRef(false);

  const { isLoading, isError, data: permRows } = useQuery<RolePermRow[]>({
    queryKey: ["role-permissions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("role_permissions")
        .select("role, permission, granted");
      if (error) throw error;
      return (data ?? []) as RolePermRow[];
    },
    retry: 1,
  });

  useEffect(() => {
    if (!permRows || initialized.current) return;
    const state: PermState = {};
    permRows.forEach((row) => {
      if (!state[row.role]) state[row.role] = {};
      state[row.role][row.permission] = row.granted;
    });
    setLocalState(state);
    initialized.current = true;
  }, [permRows]);

  // ── Save ────────────────────────────────────────────────────────────────

  const saveRole = useMutation({
    mutationFn: async (roleId: string) => {
      const dirty = dirtyByRole[roleId];
      if (!dirty || dirty.size === 0) return;
      const rows = Array.from(dirty).map((permKey) => ({
        role: roleId as any,
        permission: permKey,
        granted: localState[roleId]?.[permKey] ?? false,
        updated_by: user?.id ?? null,
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase
        .from("role_permissions")
        .upsert(rows, { onConflict: "role,permission" });
      if (error) throw error;
      await logAudit({ action: "role_permissions.updated", resource_type: "role_permissions", resource_id: roleId, details: { changed: rows.map((r) => ({ permission: r.permission, granted: r.granted })) }, user_id: user?.id });
    },
    onMutate: (roleId) => {
      setSaveStatusByRole((prev) => ({ ...prev, [roleId]: "saving" }));
    },
    onSuccess: (_data, roleId) => {
      setSaveStatusByRole((prev) => ({ ...prev, [roleId]: "success" }));
      setDirtyByRole((prev) => { const n = { ...prev }; delete n[roleId]; return n; });
      initialized.current = false;
      queryClient.invalidateQueries({ queryKey: ["role-permissions"] });
      setTimeout(() => setSaveStatusByRole((prev) => ({ ...prev, [roleId]: "idle" })), 2500);
      toast.success(`«${ROLES.find((r) => r.id === roleId)?.accent.label}» — иҷозатҳо захира шуд`);
    },
    onError: (_err, roleId) => {
      setSaveStatusByRole((prev) => ({ ...prev, [roleId]: "error" }));
      toast.error("Захира нашуд — дубора кӯшиш кунед");
    },
  });

  // ── Handlers ────────────────────────────────────────────────────────────

  const handleToggle = useCallback((roleId: string, permKey: string, value: boolean) => {
    setLocalState((prev) => ({
      ...prev,
      [roleId]: { ...(prev[roleId] ?? {}), [permKey]: value },
    }));
    setDirtyByRole((prev) => {
      const next = { ...prev };
      next[roleId] = new Set(prev[roleId] ?? []);
      next[roleId].add(permKey);
      return next;
    });
    setSaveStatusByRole((prev) =>
      prev[roleId] === "idle" ? prev : { ...prev, [roleId]: "idle" },
    );
  }, []);

  const confirmDanger = () => {
    if (!dangerPending) return;
    handleToggle(dangerPending.roleId, dangerPending.perm.key, true);
    setDangerPending(null);
  };

  // ── Derived state ────────────────────────────────────────────────────────

  const activeRole         = ROLES.find((r) => r.id === activeRoleId)!;
  const activePerms        = localState[activeRoleId] ?? {};
  const activeDirty        = dirtyByRole[activeRoleId] ?? new Set<string>();
  const activeStatus       = saveStatusByRole[activeRoleId] ?? "idle";
  const activeGrantedCount = ALL_PERM_KEYS.filter((k) => activePerms[k] === true).length;
  const activeDirtyCount   = activeDirty.size;
  const isSaving           = activeStatus === "saving";

  const tierRoles = useMemo(() =>
    ROLES.filter((r) => r.accent.tier === activeTier),
    [activeTier],
  );

  const hasSearchResults = useMemo(() => {
    if (!search) return true;
    const q = search.toLowerCase();
    return PERM_GROUPS.some((g) =>
      g.permissions.some((p) => p.label.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)),
    );
  }, [search]);

  const activeGrantedPct = ALL_PERM_KEYS.length > 0
    ? Math.round((activeGrantedCount / ALL_PERM_KEYS.length) * 100)
    : 0;

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <>
      {/* Danger dialog */}
      <AlertDialog
        open={dangerPending !== null}
        onOpenChange={(o) => { if (!o) setDangerPending(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Иҷозати ҳассос
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] leading-relaxed">
              {dangerPending?.perm.dangerMessage}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Бекор кун</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDanger} style={{ background: "hsl(0 84% 50%)", color: "#fff" }}>
              Иҷозат деҳ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="w-full pb-16 space-y-6">

        {/* ── Page header ──────────────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="space-y-1">
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
              Нақшҳо ва иҷозатҳо
            </h1>
            <p className="text-[13.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              Танзими дастрасии ҳар нақш ба модулҳои система
            </p>
          </div>
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-[12px]"
            style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
          >
            <Shield className="h-3.5 w-3.5" />
            {ROLES.length} нақш · {ALL_PERM_KEYS.length} иҷозат
          </div>
        </div>

        {/* ── Tier filter + Role grid ───────────────────────────────────── */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
          }}
        >
          {/* Tier filter tabs */}
          <div
            className="flex items-center gap-1 px-4 pt-4 pb-3"
            style={{ borderBottom: "1px solid hsl(var(--border)/0.5)" }}
          >
            {TIERS.map((tier) => {
              const isActive = activeTier === tier.id;
              const tierCount = ROLES.filter((r) => r.accent.tier === tier.id).length;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    setActiveTier(tier.id);
                    const first = ROLES.find((r) => r.accent.tier === tier.id);
                    if (first) setActiveRoleId(first.id);
                  }}
                  className={cn(
                    "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-medium",
                    "transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
                    isActive
                      ? "bg-[hsl(var(--foreground))] text-[hsl(var(--background))] shadow-sm"
                      : "text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--accent)/0.5)]",
                  )}
                >
                  {tier.label}
                  <span
                    className={cn(
                      "text-[10px] font-bold px-1.5 py-0.5 rounded-full",
                      isActive
                        ? "bg-[rgba(255,255,255,0.2)] text-current"
                        : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
                    )}
                  >
                    {tierCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Role chips grid */}
          <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {tierRoles.map((role) => {
              const rolePerms    = localState[role.id] ?? {};
              const grantedCount = ALL_PERM_KEYS.filter((k) => rolePerms[k] === true).length;
              return (
                <RoleChip
                  key={role.id}
                  role={role}
                  isActive={activeRoleId === role.id}
                  isDirty={(dirtyByRole[role.id]?.size ?? 0) > 0}
                  saveStatus={saveStatusByRole[role.id] ?? "idle"}
                  grantedCount={grantedCount}
                  permCount={ALL_PERM_KEYS.length}
                  onClick={() => setActiveRoleId(role.id)}
                />
              );
            })}
          </div>
        </div>

        {/* ── Active role panel ─────────────────────────────────────────── */}
        <div className="space-y-4">

          {/* Role header */}
          <div
            className="flex items-center justify-between gap-4 p-5 rounded-2xl flex-wrap"
            style={{
              background: "hsl(var(--card))",
              border: `1.5px solid ${activeRole.accent.color}33`,
              boxShadow: `0 2px 12px ${activeRole.accent.color}10`,
            }}
          >
            {/* Left: icon + name + progress */}
            <div className="flex items-center gap-4 flex-1 min-w-0">
              <div
                className="h-12 w-12 flex items-center justify-center rounded-2xl flex-shrink-0"
                style={{ background: activeRole.accent.bg }}
              >
                <Shield style={{ width: 22, height: 22, color: activeRole.accent.color }} strokeWidth={2} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-[15px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                    {activeRole.accent.label}
                  </h2>
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      background: activeRole.accent.bg,
                      color: activeRole.accent.color,
                    }}
                  >
                    {activeGrantedCount}/{ALL_PERM_KEYS.length} иҷозат
                  </span>
                  {activeDirtyCount > 0 && (
                    <span
                      className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
                      style={{ background: "hsl(38 96% 54% / 0.12)", color: "hsl(30 80% 36%)" }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                      {activeDirtyCount} тағйирот
                    </span>
                  )}
                </div>
                {/* Progress bar */}
                <div className="flex items-center gap-2 mt-2">
                  <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--border))" }}>
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${activeGrantedPct}%`,
                        background: activeRole.accent.color,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold flex-shrink-0 tabular-nums"
                    style={{ color: activeRole.accent.color }}>
                    {activeGrantedPct}%
                  </span>
                </div>
              </div>
            </div>

            {/* Right: status + save button */}
            <div className="flex items-center gap-2.5 flex-shrink-0">
              {activeStatus === "success" && (
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold"
                  style={{ background: "hsl(160 60% 36% / 0.1)", color: "hsl(160 52% 34%)" }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Захира шуд
                </div>
              )}
              {activeStatus === "error" && (
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold"
                  style={{ background: "hsl(0 84% 60% / 0.1)", color: "hsl(0 60% 42%)" }}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Хато
                </div>
              )}

              <Button
                size="sm"
                disabled={activeDirtyCount === 0 || isSaving || isLoading}
                onClick={() => saveRole.mutate(activeRoleId)}
                className={cn(
                  "h-9 gap-1.5 text-[12.5px] min-w-[120px] transition-all duration-300",
                  activeDirtyCount > 0
                    ? "opacity-100 translate-y-0"
                    : "opacity-50",
                )}
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {isSaving ? "Захира мешавад..." : "Захира кун"}
              </Button>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none"
              style={{ color: "hsl(var(--muted-foreground))" }}
            />
            <Input
              placeholder="Ҷустуҷӯи иҷозат..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10 text-[13px]"
            />
          </div>

          {/* Permission groups */}
          {isError ? (
            <div
              className="flex flex-col items-center gap-3 py-12 px-6 rounded-2xl text-center"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(0 84% 60% / 0.18)" }}
            >
              <AlertTriangle className="h-8 w-8" style={{ color: "hsl(0 65% 50%)" }} />
              <div>
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  Ҷадвали иҷозатҳо дастрас нест
                </p>
                <p className="text-[12px] mt-1 leading-relaxed max-w-[340px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Migration-и <code className="text-[11px] bg-[hsl(var(--muted))] px-1 rounded">role_permissions</code> бояд
                  дар Supabase Dashboard иҷро шавад.
                </p>
              </div>
            </div>
          ) : isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="rounded-xl p-4 space-y-3"
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-7 w-7 rounded-lg" />
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-5 w-10 rounded-full ml-auto" />
                  </div>
                  {[...Array(2)].map((_, j) => (
                    <div key={j} className="flex items-center justify-between px-4 py-2">
                      <div className="space-y-1.5 flex-1">
                        <Skeleton className="h-3.5 w-40" />
                        <Skeleton className="h-3 w-60" />
                      </div>
                      <Skeleton className="h-6 w-11 rounded-full" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : !hasSearchResults ? (
            <div
              className="flex flex-col items-center justify-center py-14 rounded-2xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
            >
              <Search className="h-8 w-8 mb-3" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                Ягон иҷозат ёфт нашуд
              </p>
              <p className="text-[12.5px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                «{search}» — дархостро тағйир деҳ
              </p>
            </div>
          ) : (
            <div
              className="rounded-2xl overflow-hidden"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
            >
              {/* Info banner */}
              <div
                className="flex items-center gap-2.5 px-4 py-2.5 text-[11.5px]"
                style={{
                  borderBottom: "1px solid hsl(var(--border))",
                  background: "hsl(var(--muted)/0.4)",
                  color: "hsl(var(--muted-foreground))",
                }}
              >
                <Info className="h-3.5 w-3.5 flex-shrink-0" />
                Диққат: ин ҷадвал ҳуҷҷатест барои назорат — ҳеҷ route, компонент ё RLS policy онро ҳанӯз намесанҷад. Тағйир додани тугмаҳо дар поён дастрасии воқеии корбаронро иваз намекунад; амнияти воқеӣ танҳо тавассути RLS policy-ҳои пойгоҳи маълумот таъмин мешавад.
              </div>

              {/* Groups */}
              <div className="divide-y divide-[hsl(var(--border)/0.5)]">
                {PERM_GROUPS.map((group, i) => (
                  <div key={group.id} className="px-2 py-1">
                    <PermGroupAccordion
                      group={group}
                      permState={activePerms}
                      dirtyKeys={activeDirty}
                      searchQuery={search}
                      onToggle={(key, v) => handleToggle(activeRoleId, key, v)}
                      onDangerPending={(perm) => setDangerPending({ roleId: activeRoleId, perm })}
                      defaultOpen={i === 0}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
