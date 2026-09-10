import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  Shield, Users2, GraduationCap, LayoutDashboard, BookOpen,
  Wallet, BookMarked, BarChart3, Settings2, Search, Save,
  Loader2, AlertTriangle, CheckCircle2, ChevronDown,
  Info, UserCheck, ShieldCheck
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
  { id: "super_admin",        accent: { bg: "hsl(0 78% 52% / 0.12)",   color: "hsl(0 72% 44%)",   label: "Маъмури кул",    tier: "admin"    } },
  { id: "rector",             accent: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", label: "Ректор",          tier: "admin"    } },
  { id: "academic_council",   accent: { bg: "hsl(239 84% 60% / 0.12)", color: "hsl(239 80% 54%)", label: "Шурои академӣ",   tier: "admin"    } },
  { id: "dean",               accent: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", label: "Декан",           tier: "academic" } },
  { id: "vice_dean",          accent: { bg: "hsl(200 84% 54% / 0.12)", color: "hsl(200 76% 44%)", label: "Муовини декан",   tier: "academic" } },
  { id: "head_of_department", accent: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", label: "Мудири кафедра",  tier: "academic" } },
  { id: "teacher",            accent: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", label: "Устод",           tier: "academic" } },
  { id: "curator",            accent: { bg: "hsl(142 64% 38% / 0.12)", color: "hsl(142 58% 30%)", label: "Куратор",         tier: "academic" } },
  { id: "student",            accent: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", label: "Донишҷӯ",         tier: "learner"  } },
  { id: "parent",             accent: { bg: "hsl(22  90% 52% / 0.12)", color: "hsl(22  82% 40%)", label: "Волидайн",        tier: "learner"  } },
  { id: "registrar",          accent: { bg: "hsl(38  60% 45% / 0.12)", color: "hsl(38  56% 36%)", label: "Регистратор",     tier: "support"  } },
  { id: "librarian",          accent: { bg: "hsl(160 56% 42% / 0.12)", color: "hsl(160 50% 32%)", label: "Китобдор",        tier: "support"  } },
  { id: "dormitory_manager",  accent: { bg: "hsl(142 52% 44% / 0.12)", color: "hsl(142 48% 32%)", label: "Мудири хобгоҳ",   tier: "support"  } },
  { id: "exam_manager",       accent: { bg: "hsl(263 64% 56% / 0.12)", color: "hsl(263 58% 46%)", label: "Мудири имтиҳон",  tier: "support"  } },
  { id: "test_center_admin",  accent: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", label: "Маъмури тест",    tier: "support"  } },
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
        "relative flex flex-col items-start gap-3 p-3.5 rounded-[1.25rem] w-full text-left overflow-hidden group transition-all duration-300",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
        isActive ? "shadow-[0_8px_24px_rgba(0,0,0,0.06)]" : "hover:shadow-sm border border-transparent",
      )}
      style={isActive ? {
        background: "hsl(var(--card))",
        border: `1.5px solid ${role.accent.color}40`,
      } : {
        background: "hsl(var(--card))",
        border: "1px solid hsl(var(--border))",
      }}
    >
      {/* Background fill */}
      {isActive && <div className="absolute inset-0 opacity-[0.03]" style={{ background: role.accent.bg }} />}

      {/* Top row */}
      <div className="flex items-center justify-between w-full relative z-10">
        <div
          className="h-8 w-8 flex items-center justify-center rounded-xl flex-shrink-0 transition-transform group-hover:scale-105"
          style={{ background: role.accent.bg }}
        >
          <UserCheck style={{ width: 14, height: 14, color: role.accent.color }} strokeWidth={2.5} />
        </div>
        <div className="flex items-center gap-1.5 bg-background/50 backdrop-blur-sm px-2 py-1 rounded-full border border-border/50">
          {saveStatus === "saving" && <Loader2 className="h-3 w-3 animate-spin" style={{ color: role.accent.color }} />}
          {saveStatus === "success" && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
          {saveStatus === "error"   && <AlertTriangle className="h-3.5 w-3.5 text-red-500" />}
          {saveStatus === "idle" && isDirty && <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse shadow-[0_0_8px_rgba(251,191,36,0.6)]" />}
          {saveStatus === "idle" && !isDirty && <span className="text-[10px] font-bold text-muted-foreground tabular-nums">{grantedCount}/{permCount}</span>}
        </div>
      </div>

      <div className="w-full space-y-2 relative z-10">
        <p className={cn("text-[13px] font-bold leading-tight truncate transition-colors", isActive ? "text-foreground" : "text-foreground/80")}>
          {role.accent.label}
        </p>

        <div className="flex items-center gap-2">
          <div className="flex-1 h-1.5 rounded-full overflow-hidden bg-border/50">
            <div
              className="h-full rounded-full transition-all duration-700 ease-out"
              style={{ width: `${pct}%`, background: pct > 0 ? role.accent.color : "transparent" }}
            />
          </div>
          <span className="text-[10px] font-bold tabular-nums" style={{ color: isActive ? role.accent.color : "hsl(var(--muted-foreground))" }}>
            {pct}%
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
        "flex items-start sm:items-center justify-between gap-4 px-4 py-3.5 rounded-xl transition-colors group",
        "hover:bg-[hsl(var(--accent)/0.4)] border border-transparent",
        isDirty && "bg-amber-500/[0.04] border-amber-500/20",
        granted && "border-emerald-500/20 bg-emerald-500/[0.02]",
      )}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className={cn("text-[13px] font-semibold transition-colors", granted ? "text-foreground" : "text-foreground/80")}>
            {perm.label}
          </span>
          {isDirty && <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse shadow-[0_0_6px_rgba(251,191,36,0.5)]" />}
          {perm.dangerous && (
            <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-red-500/10 text-red-600 border border-red-500/20">
              <AlertTriangle className="h-2.5 w-2.5" /> Ҳассос
            </span>
          )}
        </div>
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">{perm.desc}</p>
      </div>

      <Switch
        checked={granted}
        onCheckedChange={handleChange}
        className="mt-1 sm:mt-0 shadow-sm data-[state=checked]:bg-emerald-500"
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
    <Collapsible open={open || !!searchQuery} onOpenChange={setOpen} className="group/col">
      <CollapsibleTrigger asChild>
        <div
          className={cn(
            "flex items-center justify-between gap-4 px-5 py-4 cursor-pointer select-none transition-all rounded-[1.25rem] border border-transparent",
            "hover:bg-[hsl(var(--accent)/0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            open && "bg-[hsl(var(--muted)/0.3)] border-border/50 rounded-b-none"
          )}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setOpen((v) => !v); }}
        >
          <div className="flex items-center gap-3.5 flex-1 min-w-0">
            <div className={cn("w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 transition-colors border shadow-sm", open ? "bg-background" : "bg-muted")}>
              <GroupIcon className="h-4 w-4 text-foreground" strokeWidth={2.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold text-foreground">{group.label}</span>
                {dirtyCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse shadow-[0_0_6px_rgba(251,191,36,0.6)]" />}
              </div>
              <p className="text-[11.5px] text-muted-foreground mt-0.5">{grantedCount} аз {visiblePerms.length} иҷозат фаъол аст</p>
            </div>
          </div>

          <div className="flex items-center gap-4 flex-shrink-0">
            <Switch
              checked={allGranted}
              onCheckedChange={(v) => {
                const newVal = v;
                visiblePerms.forEach((p) => {
                  if (p.dangerous && newVal && !permState[p.key]) onDangerPending(p);
                  else onToggle(p.key, newVal);
                });
              }}
              onClick={(e) => e.stopPropagation()}
              className="data-[state=checked]:bg-emerald-500 shadow-sm"
            />
            <div className="w-[1px] h-6 bg-border/50 hidden sm:block" />
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform duration-200",
                (open || !!searchQuery) && "rotate-180",
              )}
            />
          </div>
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className={cn(
          "px-3 pb-3 pt-1 space-y-1 rounded-b-[1.25rem] border border-t-0 border-border/50 bg-[hsl(var(--muted)/0.1)]",
        )}>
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
        <AlertDialogContent className="rounded-[2rem]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2.5 text-[18px]">
              <div className="w-10 h-10 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-500">
                <AlertTriangle className="h-5 w-5" />
              </div>
              Иҷозати ҳассос
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13.5px] leading-relaxed pt-2">
              {dangerPending?.perm.dangerMessage}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4">
            <AlertDialogCancel className="rounded-xl h-10 text-[13px]">Бекор кун</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDanger} className="rounded-xl h-10 text-[13px] bg-red-500 hover:bg-red-600 text-white border-transparent">
              Иҷозат деҳ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="w-full pb-16 space-y-6">

        {/* ── Page header ──────────────────────────────────────────────── */}
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div className="space-y-1.5">
            <h1 className="text-[26px] font-black tracking-tight text-foreground">
              Нақшҳо ва иҷозатҳо
            </h1>
            <p className="text-[14px] text-muted-foreground">
              Танзими дастрасии ҳар нақш ба модулҳои система
            </p>
          </div>
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-card border shadow-sm text-[12.5px] font-semibold text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>{ROLES.length} нақш</span>
            <span className="w-1 h-1 rounded-full bg-border mx-1" />
            <Settings2 className="h-4 w-4" />
            <span>{ALL_PERM_KEYS.length} иҷозат</span>
          </div>
        </div>

        {/* ── Tier filter + Role grid ───────────────────────────────────── */}
        <div className="rounded-[1.5rem] overflow-hidden bg-card border shadow-sm">
          {/* Tier filter tabs */}
          <div className="flex items-center gap-1 p-2 bg-muted/40 border-b border-border/50 overflow-x-auto custom-scrollbar">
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
                    "flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-bold whitespace-nowrap transition-all duration-300",
                    isActive
                      ? "bg-background text-foreground shadow-sm ring-1 ring-border/50"
                      : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                  )}
                >
                  {tier.label}
                  <span
                    className={cn(
                      "text-[10px] font-black px-1.5 py-0.5 rounded-md",
                      isActive
                        ? "bg-muted text-muted-foreground"
                        : "bg-muted/50 text-muted-foreground/70",
                    )}
                  >
                    {tierCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Role chips grid */}
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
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
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 p-6 rounded-[1.5rem] relative overflow-hidden"
            style={{
              background: "hsl(var(--card))",
              border: `1.5px solid ${activeRole.accent.color}40`,
              boxShadow: `0 8px 32px ${activeRole.accent.color}15`,
            }}
          >
            {/* Subtle glow */}
            <div className="absolute top-0 right-0 w-64 h-64 opacity-[0.04] blur-3xl rounded-full pointer-events-none" style={{ background: activeRole.accent.color }} />

            {/* Left: icon + name + progress */}
            <div className="flex items-center gap-5 flex-1 min-w-0 relative z-10">
              <div
                className="w-14 h-14 flex items-center justify-center rounded-[1.25rem] flex-shrink-0 shadow-sm border"
                style={{ background: activeRole.accent.bg, borderColor: `${activeRole.accent.color}40` }}
              >
                <Shield style={{ width: 26, height: 26, color: activeRole.accent.color }} strokeWidth={2.5} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-[18px] font-black text-foreground">
                    {activeRole.accent.label}
                  </h2>
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-md border"
                    style={{ background: activeRole.accent.bg, color: activeRole.accent.color, borderColor: `${activeRole.accent.color}30` }}
                  >
                    {activeGrantedCount} / {ALL_PERM_KEYS.length} иҷозат фаъол
                  </span>
                  {activeDirtyCount > 0 && (
                    <span className="flex items-center gap-1.5 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 border border-amber-500/20">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                      {activeDirtyCount} тағйирот
                    </span>
                  )}
                </div>
                {/* Progress bar */}
                <div className="flex items-center gap-3 mt-2.5">
                  <div className="flex-1 h-2 rounded-full overflow-hidden bg-border/50">
                    <div
                      className="h-full rounded-full transition-all duration-1000 ease-out"
                      style={{ width: `${activeGrantedPct}%`, background: activeRole.accent.color }}
                    />
                  </div>
                  <span className="text-[12px] font-black tabular-nums" style={{ color: activeRole.accent.color }}>
                    {activeGrantedPct}%
                  </span>
                </div>
              </div>
            </div>

            {/* Right: save button + search */}
            <div className="flex items-center gap-3 flex-shrink-0 w-full sm:w-auto relative z-10">
              <div className="relative flex-1 sm:w-56">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Ҷустуҷӯи иҷозат..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10 h-11 bg-background/50 backdrop-blur-sm border-border/60 focus-visible:bg-transparent rounded-xl text-[13px] shadow-sm transition-colors w-full"
                />
              </div>
              <Button
                disabled={activeDirtyCount === 0 || isSaving || isLoading}
                onClick={() => saveRole.mutate(activeRoleId)}
                className={cn(
                  "h-11 px-6 rounded-xl text-[13px] font-bold shadow-sm transition-all duration-300 gap-2",
                  activeDirtyCount > 0 ? "shadow-[0_4px_14px_rgba(0,0,0,0.1)]" : "opacity-60",
                )}
                style={activeDirtyCount > 0 ? { background: activeRole.accent.color, color: "#fff" } : undefined}
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Захира
              </Button>
            </div>
          </div>

          {/* Permission groups */}
          {isError ? (
            <div
              className="flex flex-col items-center gap-3 py-12 px-6 rounded-[1.5rem] text-center"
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
            <div className="space-y-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="rounded-[1.5rem] p-5 space-y-4 bg-card border shadow-sm">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-xl" />
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-5 w-14 rounded-full ml-auto" />
                  </div>
                  {[...Array(2)].map((_, j) => (
                    <div key={j} className="flex items-center justify-between px-5 py-3">
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-3.5 w-48" />
                        <Skeleton className="h-3 w-72" />
                      </div>
                      <Skeleton className="h-6 w-11 rounded-full" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : !hasSearchResults ? (
            <div
              className="flex flex-col items-center justify-center py-16 rounded-[1.5rem] bg-card border shadow-sm"
            >
              <Search className="h-8 w-8 mb-3 text-muted-foreground" />
              <p className="text-[15px] font-bold text-foreground">
                Ягон иҷозат ёфт нашуд
              </p>
              <p className="text-[13px] mt-1 text-muted-foreground">
                «{search}» — дархостро тағйир деҳ
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Info banner */}
              <div className="flex items-center gap-3 px-5 py-3.5 text-[12.5px] font-medium border rounded-[1.25rem] bg-sky-500/10 text-sky-700 border-sky-500/20 shadow-sm">
                <Info className="h-4 w-4 flex-shrink-0" />
                <span>Диққат: Тағйирот дар ин ҷадвал пас аз пахши "Захира" татбиқ мегардад. Амнияти воқеӣ дар сатҳи пойгоҳи маълумот (RLS) назорат мешавад.</span>
              </div>

              {/* Groups */}
              {PERM_GROUPS.map((group, i) => (
                <div key={group.id} className="bg-card border rounded-[1.5rem] shadow-sm">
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
          )}
        </div>
      </div>
    </>
  );
}
