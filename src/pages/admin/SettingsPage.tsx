import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { LucideIcon } from "lucide-react";
import {
  Building2, GraduationCap, Wallet, ShieldCheck, BellRing,
  BookOpen, Calculator, Save, Loader2, AlertTriangle,
  CheckCircle2, RefreshCw, Users2, ChevronRight, Clock,
  Activity, Cpu, BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SettingFieldDef {
  key: string;
  label: string;
  desc: string;
  type: "text" | "number" | "switch" | "select";
  options?: { value: string; label: string }[];
  placeholder?: string;
  dangerous?: boolean;
  dangerMessage?: string;
}

interface SettingGroup {
  id: string;
  title: string;
  icon: LucideIcon;
  description: string;
  fields: SettingFieldDef[];
}

type SectionStatus = "idle" | "saving" | "success" | "error";

// ─── Accent palette ───────────────────────────────────────────────────────────

const ACCENTS: Record<string, { iconBg: string; iconColor: string; chipBg: string; chipColor: string }> = {
  identity:       { iconBg: "hsl(239 84% 60% / 0.12)", iconColor: "hsl(239 80% 54%)", chipBg: "hsl(239 84% 60% / 0.09)", chipColor: "hsl(239 72% 46%)" },
  academic:       { iconBg: "hsl(217 91% 60% / 0.12)", iconColor: "hsl(217 80% 48%)", chipBg: "hsl(217 91% 60% / 0.09)", chipColor: "hsl(217 74% 42%)" },
  grading:        { iconBg: "hsl(263 80% 60% / 0.12)", iconColor: "hsl(263 78% 52%)", chipBg: "hsl(263 80% 60% / 0.09)", chipColor: "hsl(263 68% 44%)" },
  journal:        { iconBg: "hsl(38  92% 50% / 0.14)", iconColor: "hsl(38  86% 38%)", chipBg: "hsl(38  92% 50% / 0.1)",  chipColor: "hsl(38  76% 34%)" },
  financial:      { iconBg: "hsl(160 70% 36% / 0.12)", iconColor: "hsl(160 68% 32%)", chipBg: "hsl(160 70% 36% / 0.09)", chipColor: "hsl(160 62% 28%)" },
  communications: { iconBg: "hsl(22  90% 52% / 0.12)", iconColor: "hsl(22  82% 40%)", chipBg: "hsl(22  90% 52% / 0.09)", chipColor: "hsl(22  72% 34%)" },
  security:       { iconBg: "hsl(346 78% 52% / 0.12)", iconColor: "hsl(346 72% 42%)", chipBg: "hsl(346 78% 52% / 0.09)", chipColor: "hsl(346 64% 36%)" },
};

// ─── Settings schema ──────────────────────────────────────────────────────────

const GROUPS: SettingGroup[] = [
  {
    id: "identity",
    title: "Шиносномаи муассиса",
    icon: Building2,
    description: "Номи расмӣ, суроға ва маълумоте, ки дар ҳамаи ҳуҷҷатҳо нишон дода мешавад.",
    fields: [
      { key: "university_name",       label: "Номи пурра",     desc: "Дар сарлавҳаи ҳуҷҷатҳо, транскриптҳо ва дипломҳо", type: "text",   placeholder: "Донишгоҳи миллии Тоҷикистон" },
      { key: "university_short_name", label: "Аббревиатура",   desc: "Барои интерфейс, гузоришҳо ва мӯҳр",                type: "text",   placeholder: "ДМТ" },
      { key: "university_address",    label: "Суроғаи расмӣ", desc: "Дар поёни транскриптҳо ва дипломҳо чоп мешавад",    type: "text",   placeholder: "Душанбе, хиёбони Рӯдакӣ 17" },
    ],
  },
  {
    id: "academic",
    title: "Параметрҳои академӣ",
    icon: GraduationCap,
    description: "Соли таҳсилӣ ва семестри ҷорӣ — барои журнал, рейтинг, ҷадвал ва ҳамаи гузоришҳо.",
    fields: [
      {
        key: "current_academic_year", label: "Соли таҳсилии ҷорӣ", desc: "Барои ҳамаи модулҳо ва гузоришҳо",
        type: "select",
        options: [
          { value: "2023-2024", label: "2023–2024" },
          { value: "2024-2025", label: "2024–2025" },
          { value: "2025-2026", label: "2025–2026" },
          { value: "2026-2027", label: "2026–2027" },
        ],
      },
      {
        key: "current_semester", label: "Семестри ҷорӣ", desc: "1-ум: сентябр–январ · 2-юм: феврал–июн",
        type: "select",
        options: [
          { value: "1", label: "1-ум Семестр" },
          { value: "2", label: "2-юм Семестр" },
        ],
      },
      { key: "registration_open", label: "Бақайдгирӣ кушода", desc: "Иҷозати интихоби фанҳо ва бақайдгирии донишҷӯён", type: "switch" },
    ],
  },
  {
    id: "grading",
    title: "Сиёсати баҳогузорӣ",
    icon: Calculator,
    description: "Балли гузариш, давомнокии имтиҳон ва иҷозати такрор.",
    fields: [
      { key: "min_passing_score",  label: "Балли гузариш",             desc: "Ҳадди ақалл барои гузаштани фан",                          type: "number", placeholder: "60" },
      { key: "exam_duration_mins", label: "Давомнокии имтиҳон (дақ.)", desc: "Вақти пешфарз агар барои фан ҷудогона муайян нашуда бошад",  type: "number", placeholder: "90" },
      { key: "retakes_allowed",    label: "Имтиҳони такрорӣ иҷозат",  desc: "Имкони супоридани имтиҳон дубора пас аз нокомӣ",             type: "switch" },
    ],
  },
  {
    id: "journal",
    title: "Журнал ва давомот",
    icon: BookOpen,
    description: "Муҳлати ислоҳи журнал, остонаи НБ ва ҳатмии назорати давомот.",
    fields: [
      { key: "journal_edit_limit_hours", label: "Лимити ислоҳи журнал (соат)", desc: "Пас аз ин муддат устод баҳоро тағйир дода наметавонад",   type: "number", placeholder: "24" },
      { key: "nb_threshold_pct",         label: "Остонаи НБ (%)",              desc: "Агар давомот аз ин камтар бошад, дарс «НБ» мегирад",       type: "number", placeholder: "75" },
      { key: "attendance_required",      label: "Назорати давомот ҳатмӣ",      desc: "Устодон бояд иштироки ҳар дарсро дар журнал сабт кунанд",  type: "switch" },
    ],
  },
  {
    id: "financial",
    title: "Молия ва шартнома",
    icon: Wallet,
    description: "Асъор, мӯҳлати пардохт ва блоки автоматии қарздорон.",
    fields: [
      { key: "currency_symbol",      label: "Тамғаи асъор",           desc: "Дар шартномаҳо ва ҳисобҳо нишон дода мешавад",                      type: "text",   placeholder: "TJS" },
      { key: "payment_deadline_days", label: "Мӯҳлати пардохт (рӯз)", desc: "Чанд рӯз пас аз ифтитоҳ вақт барои пардохт дорад",                   type: "number", placeholder: "30" },
      { key: "contract_auto_block",   label: "Блоки автоматии қарздорон", desc: "Донишҷӯёни қарздор дастрасиашонро гум мекунанд",
        type: "switch", dangerous: true,
        dangerMessage: "Блоки автоматӣ фаъол мешавад. Ҳамаи донишҷӯёни қарздор фавран аз система маҳрум мешаванд. Тасдиқ мекунед?",
      },
    ],
  },
  {
    id: "communications",
    title: "Каналҳои огоҳиномаҳо",
    icon: BellRing,
    description: "SMS, Push ва Email барои огоҳиномаҳои автоматии система.",
    fields: [
      { key: "sms_notifications_enabled",  label: "SMS огоҳиномаҳо",     desc: "Паёмҳои матнӣ ба рақами телефони корбарон",             type: "switch" },
      { key: "push_notifications_enabled", label: "Push огоҳиномаҳо",    desc: "Паёмҳои браузерӣ ва мобилӣ ба дастгоҳҳои корбарон",     type: "switch" },
      { key: "system_email_sender",        label: "Email-и фиристонанда", desc: "Корбарон ин суроғаро дар ҳамаи огоҳиномаҳо мебинанд",  type: "text",   placeholder: "noreply@university.tj" },
    ],
  },
  {
    id: "security",
    title: "Амният ва дастрасӣ",
    icon: ShieldCheck,
    description: "Ҳолати техникӣ, забони пешфарз ва тасдиқи дукараи маъмурон.",
    fields: [
      { key: "maintenance_mode", label: "Ҳолати техникӣ (Maintenance)",
        desc: "Ҳамаи корбаронро (ба ҷуз маъмурон) фавран аз система хориҷ мекунад",
        type: "switch", dangerous: true,
        dangerMessage: "Ҳолати техникӣ фаъол мешавад. Ҳамаи корбарон аз система хориҷ мешаванд. Тасдиқ мекунед?",
      },
      {
        key: "default_language", label: "Забони пешфарз", desc: "Барои корбарони тозаворидшуда нишон дода мешавад",
        type: "select",
        options: [
          { value: "tg", label: "Тоҷикӣ" },
          { value: "ru", label: "Русский" },
          { value: "en", label: "English" },
        ],
      },
      { key: "two_factor_auth_required", label: "2FA барои маъмурон ҳатмӣ",
        desc: "Корбароне, ки ҳанӯз 2FA насохтааст, дастрасиашонро гум мекунад",
        type: "switch", dangerous: true,
        dangerMessage: "2FA барои тамоми маъмурон ҳатмӣ карда мешавад. Оё тасдиқ мекунед?",
      },
    ],
  },
];

// ─── Quick Actions ─────────────────────────────────────────────────────────────

interface QuickActionDef {
  id: string;
  label: string;
  sublabel: string;
  icon: LucideIcon;
  sectionId?: string;
  href?: string;
  badge?: string;
  iconBg: string;
  iconColor: string;
}

const QUICK_ACTIONS: QuickActionDef[] = [
  { id: "users",   label: "Корбарон",     sublabel: "Рӯйхат ва ҳуқуқ",   icon: Users2,       href: "/super-admin/users",  iconBg: "hsl(217 91% 60% / 0.12)", iconColor: "hsl(217 80% 48%)" },
  { id: "sec",     label: "Амният",       sublabel: "2FA, дастрасӣ",      icon: ShieldCheck,  sectionId: "security",       iconBg: "hsl(346 78% 52% / 0.12)", iconColor: "hsl(346 72% 42%)" },
  { id: "acad",    label: "Академӣ",      sublabel: "Сол, семестр",        icon: GraduationCap, sectionId: "academic",      iconBg: "hsl(239 84% 60% / 0.12)", iconColor: "hsl(239 80% 54%)" },
  { id: "fin",     label: "Молия",        sublabel: "Шартнома, пардохт",   icon: Wallet,       sectionId: "financial",      iconBg: "hsl(160 70% 36% / 0.12)", iconColor: "hsl(160 68% 32%)" },
  { id: "comms",   label: "Огоҳиномаҳо",  sublabel: "SMS, Push, Email",    icon: BellRing,     sectionId: "communications", iconBg: "hsl(22  90% 52% / 0.12)", iconColor: "hsl(22  82% 40%)" },
  { id: "ai",      label: "Ҳуши масн.",   sublabel: "Танзимоти AI",         icon: Cpu,          badge: "Дар нақша",          iconBg: "hsl(263 80% 60% / 0.12)", iconColor: "hsl(263 78% 52%)" },
];

// ─── Helper: relative time ────────────────────────────────────────────────────

function relTime(iso: string): string {
  try {
    const dist = formatDistanceToNow(new Date(iso), { addSuffix: false });
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return "ҳозир";
    if (mins < 60) return `${mins} дақ. пеш`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} соат пеш`;
    const days = Math.floor(hours / 24);
    return `${days} рӯз пеш`;
  } catch {
    return "";
  }
}

// ─── SettingRow ───────────────────────────────────────────────────────────────

interface SettingRowProps {
  field: SettingFieldDef;
  value: unknown;
  isDirty: boolean;
  isLoading: boolean;
  onChange: (v: unknown) => void;
}

function SettingRow({ field, value, isDirty, isLoading, onChange }: SettingRowProps) {
  const boolVal = value === true || value === "true";

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-6 px-5 py-4",
        "border-b border-[hsl(var(--border)/0.5)] last:border-0",
        "transition-colors duration-150",
        "hover:bg-[hsl(var(--accent)/0.35)]",
        isDirty && "bg-amber-500/[0.03]",
      )}
    >
      {/* Label + description */}
      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-center gap-2 flex-wrap">
          <Label
            htmlFor={field.key}
            className="text-[13px] font-medium leading-none cursor-default"
            style={{ color: "hsl(var(--foreground))" }}
          >
            {field.label}
          </Label>
          {isDirty && (
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 flex-shrink-0 animate-pulse" />
          )}
          {field.dangerous && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded"
              style={{ background: "hsl(0 84% 60% / 0.1)", color: "hsl(0 62% 42%)" }}
            >
              <AlertTriangle className="h-2.5 w-2.5" />
              Эҳтиёт
            </span>
          )}
        </div>
        <p
          className="text-[11.5px] leading-relaxed"
          style={{ color: "hsl(var(--muted-foreground))" }}
        >
          {field.desc}
        </p>
      </div>

      {/* Control */}
      <div className="flex-shrink-0 self-center">
        {isLoading ? (
          <Skeleton
            className={cn(
              "rounded-lg",
              field.type === "switch" ? "h-6 w-11" :
              field.type === "number" ? "h-9 w-[88px]" :
              field.type === "select" ? "h-9 w-44" :
              "h-9 w-56",
            )}
          />
        ) : field.type === "switch" ? (
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "text-[11.5px] font-semibold",
                boolVal
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-[hsl(var(--muted-foreground))]",
              )}
            >
              {boolVal ? "Фаъол" : "Хомӯш"}
            </span>
            <Switch
              id={field.key}
              checked={boolVal}
              onCheckedChange={(v) => onChange(v)}
              className="data-[state=checked]:bg-emerald-500"
            />
          </div>
        ) : field.type === "text" ? (
          <Input
            id={field.key}
            className="h-9 w-56 text-[13px]"
            placeholder={field.placeholder}
            value={(value as string) ?? ""}
            onChange={(e) => onChange(e.target.value)}
          />
        ) : field.type === "number" ? (
          <Input
            id={field.key}
            type="number"
            className="h-9 w-[88px] text-[13px] tabular-nums"
            placeholder={field.placeholder}
            value={(value as string) ?? ""}
            onChange={(e) => onChange(e.target.value)}
          />
        ) : (
          <Select
            value={(value as string) ?? ""}
            onValueChange={(v) => onChange(v)}
          >
            <SelectTrigger id={field.key} className="h-9 w-44 text-[13px]">
              <SelectValue placeholder="Интихоб..." />
            </SelectTrigger>
            <SelectContent>
              {field.options?.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-[13px]">
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
  );
}

// ─── SectionBlock ─────────────────────────────────────────────────────────────

interface SectionBlockProps {
  group: SettingGroup;
  values: Record<string, unknown>;
  dirtySet: Set<string>;
  status: SectionStatus;
  loading: boolean;
  sectionRef: (el: HTMLDivElement | null) => void;
  onFieldChange: (field: SettingFieldDef, v: unknown) => void;
  onSave: () => void;
  onReset: () => void;
}

function SectionBlock({
  group, values, dirtySet, status, loading,
  sectionRef, onFieldChange, onSave, onReset,
}: SectionBlockProps) {
  const GroupIcon = group.icon;
  const accent = ACCENTS[group.id];
  const isDirty = dirtySet.size > 0;
  const isSaving = status === "saving";
  const isSuccess = status === "success";
  const isError = status === "error";

  return (
    <div
      ref={sectionRef}
      id={`section-${group.id}`}
      className="scroll-mt-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-500 fill-mode-both"
    >
      {/* Section header */}
      <div className="flex items-start justify-between gap-4 mb-3">
        <div className="flex items-start gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
            style={{ background: accent.iconBg }}
          >
            <GroupIcon style={{ width: 17, height: 17, color: accent.iconColor }} strokeWidth={2.1} />
          </div>
          <div>
            <h3
              className="text-[14px] font-semibold"
              style={{ color: "hsl(var(--foreground))" }}
            >
              {group.title}
            </h3>
            <p
              className="text-[12px] mt-0.5 leading-relaxed max-w-[520px]"
              style={{ color: "hsl(var(--muted-foreground))" }}
            >
              {group.description}
            </p>
          </div>
        </div>

        {/* Status chip */}
        <div className="flex-shrink-0 mt-0.5">
          {isSuccess && (
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold animate-in fade-in-0 zoom-in-95 duration-200"
              style={{ background: "hsl(160 60% 36% / 0.1)", color: "hsl(160 52% 34%)" }}
            >
              <CheckCircle2 className="h-3 w-3" />
              Захира шуд
            </div>
          )}
          {isError && (
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
              style={{ background: "hsl(0 84% 60% / 0.1)", color: "hsl(0 60% 42%)" }}
            >
              <AlertTriangle className="h-3 w-3" />
              Хато рӯй дод
            </div>
          )}
          {!isSuccess && !isError && isDirty && (
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold"
              style={{ background: accent.chipBg, color: accent.chipColor }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 inline-block" />
              {dirtySet.size} тағйирот
            </div>
          )}
        </div>
      </div>

      {/* Fields container */}
      <div
        className="rounded-xl overflow-hidden transition-all duration-200"
        style={{
          border: isDirty
            ? "1px solid hsl(38 96% 54% / 0.3)"
            : "1px solid hsl(var(--border))",
          background: "hsl(var(--card))",
          boxShadow: "0 1px 3px hsl(0 0% 0% / 0.04)",
        }}
      >
        {group.fields.map((field) => (
          <SettingRow
            key={field.key}
            field={field}
            value={values[field.key]}
            isDirty={dirtySet.has(field.key)}
            isLoading={loading}
            onChange={(v) => onFieldChange(field, v)}
          />
        ))}

        {/* Section save footer */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-3"
          style={{
            borderTop: "1px solid hsl(var(--border))",
            background: "hsl(var(--muted) / 0.25)",
          }}
        >
          <div aria-live="polite">
            {isError && (
              <p className="text-[11.5px]" style={{ color: "hsl(0 60% 42%)" }}>
                Захира нашуд — дубора кӯшиш кунед
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            {isDirty && !isSaving && (
              <Button variant="ghost" size="sm" onClick={onReset} className="h-8 text-[12px] gap-1.5">
                <RefreshCw className="h-3 w-3" />
                Бозгардонӣ
              </Button>
            )}
            <Button
              size="sm"
              disabled={!isDirty || isSaving || loading}
              onClick={onSave}
              className="h-8 text-[12px] gap-1.5 min-w-[108px] transition-all duration-200"
            >
              {isSaving ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : isSuccess ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <Save className="h-3 w-3" />
              )}
              {isSaving ? "Захира шуда..." : "Захира кун"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── OverviewCard ─────────────────────────────────────────────────────────────

interface OverviewCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  statusDot?: "green" | "amber" | "red" | "none";
  loading?: boolean;
}

function OverviewCard({
  label, value, sub, icon: Icon, iconBg, iconColor, statusDot = "none", loading,
}: OverviewCardProps) {
  const dotColor =
    statusDot === "green" ? "hsl(160 60% 42%)" :
    statusDot === "amber" ? "hsl(38 96% 54%)" :
    statusDot === "red"   ? "hsl(0 65% 50%)" :
    "transparent";

  return (
    <div
      className="flex items-center gap-3.5 px-4 py-3.5 rounded-xl transition-all duration-200"
      style={{
        background: "hsl(var(--card))",
        border: "1px solid hsl(var(--border))",
        boxShadow: "0 1px 3px hsl(0 0% 0% / 0.04)",
      }}
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-lg flex-shrink-0"
        style={{ background: iconBg }}
      >
        <Icon style={{ width: 16, height: 16, color: iconColor }} strokeWidth={2.25} />
      </div>
      <div className="min-w-0 flex-1">
        <p
          className="text-[10px] font-bold uppercase tracking-[0.08em]"
          style={{ color: "hsl(var(--muted-foreground))" }}
        >
          {label}
        </p>
        {loading ? (
          <Skeleton className="h-4 w-20 mt-1.5" />
        ) : (
          <div className="flex items-center gap-1.5 mt-0.5">
            {statusDot !== "none" && (
              <span
                className={cn(
                  "h-2 w-2 rounded-full flex-shrink-0",
                  statusDot === "green" && "animate-pulse",
                )}
                style={{ background: dotColor }}
              />
            )}
            <span
              className="text-[13px] font-semibold truncate"
              style={{ color: "hsl(var(--foreground))" }}
            >
              {value}
            </span>
          </div>
        )}
        {sub && !loading && (
          <p
            className="text-[10.5px] mt-0.5 truncate"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── QuickActionCard ──────────────────────────────────────────────────────────

function QuickActionCard({
  action,
  onClick,
}: {
  action: QuickActionDef;
  onClick: () => void;
}) {
  const Icon = action.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!!action.badge}
      className={cn(
        "relative group flex flex-col items-start gap-3 p-4 rounded-xl w-full text-left",
        "transition-all duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
        action.badge
          ? "opacity-55 cursor-not-allowed"
          : "hover:shadow-md hover:-translate-y-px active:translate-y-0 active:shadow-sm",
      )}
      style={{
        background: "hsl(var(--card))",
        border: "1px solid hsl(var(--border))",
        boxShadow: "0 1px 3px hsl(0 0% 0% / 0.04)",
      }}
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105"
        style={{ background: action.iconBg }}
      >
        <Icon style={{ width: 16, height: 16, color: action.iconColor }} strokeWidth={2.25} />
      </div>
      <div className="w-full">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[12.5px] font-semibold"
            style={{ color: "hsl(var(--foreground))" }}
          >
            {action.label}
          </span>
          {action.badge ? (
            <span
              className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
            >
              {action.badge}
            </span>
          ) : (
            <ChevronRight
              className="h-3.5 w-3.5 flex-shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 opacity-40"
              style={{ color: "hsl(var(--foreground))" }}
            />
          )}
        </div>
        <p
          className="text-[11.5px] mt-0.5"
          style={{ color: "hsl(var(--muted-foreground))" }}
        >
          {action.sublabel}
        </p>
      </div>
    </button>
  );
}

// ─── SettingsPage ──────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [values, setValues]             = useState<Record<string, unknown>>({});
  const [loading, setLoading]           = useState(true);
  const [loadError, setLoadError]       = useState<string | null>(null);
  const [lastUpdated, setLastUpdated]   = useState<string | null>(null);
  const [dirtyByGroup, setDirtyByGroup] = useState<Record<string, Set<string>>>({});
  const [sectionStatus, setSectionStatus] = useState<Record<string, SectionStatus>>({});
  const [savingAll, setSavingAll]       = useState(false);
  const [dangerPending, setDangerPending] = useState<{
    groupId: string; key: string; value: unknown; message: string;
  } | null>(null);

  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // ── Load ──────────────────────────────────────────────────────────────────

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase
      .from("system_settings")
      .select("key, value, updated_at");
    if (error) {
      setLoadError(error.message);
    } else {
      const map: Record<string, unknown> = {};
      let latestTs: string | null = null;
      data?.forEach((row) => {
        map[row.key] = row.value;
        if (row.updated_at && (!latestTs || row.updated_at > latestTs)) latestTs = row.updated_at;
      });
      setValues(map);
      setLastUpdated(latestTs);
      setDirtyByGroup({});
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadSettings(); }, [loadSettings]);

  // ── Derived values ────────────────────────────────────────────────────────

  const maintenanceMode  = values["maintenance_mode"] === true || values["maintenance_mode"] === "true";
  const twoFactorEnabled = values["two_factor_auth_required"] === true || values["two_factor_auth_required"] === "true";
  const currentYear      = (values["current_academic_year"] as string | undefined) ?? "—";
  const currentSemester  = values["current_semester"] as string | undefined;
  const registrationOpen = values["registration_open"] === true || values["registration_open"] === "true";

  const totalDirtyFields = Object.values(dirtyByGroup).reduce((n, s) => n + s.size, 0);
  const totalDirtyGroups = Object.values(dirtyByGroup).filter((s) => s.size > 0).length;

  // ── Handlers ──────────────────────────────────────────────────────────────

  const applyChange = (groupId: string, key: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setDirtyByGroup((prev) => {
      const next = { ...prev };
      next[groupId] = new Set(prev[groupId] ?? []);
      next[groupId].add(key);
      return next;
    });
    setSectionStatus((prev) =>
      prev[groupId] === "idle" ? prev : { ...prev, [groupId]: "idle" },
    );
  };

  const handleFieldChange = (groupId: string, field: SettingFieldDef, value: unknown) => {
    if (field.dangerous && field.dangerMessage && (value === true || value === "true")) {
      setDangerPending({ groupId, key: field.key, value, message: field.dangerMessage });
    } else {
      applyChange(groupId, field.key, value);
    }
  };

  const confirmDanger = () => {
    if (!dangerPending) return;
    applyChange(dangerPending.groupId, dangerPending.key, dangerPending.value);
    setDangerPending(null);
  };

  const saveGroup = async (groupId: string): Promise<boolean> => {
    const dirty = dirtyByGroup[groupId];
    if (!dirty || dirty.size === 0) return true;
    setSectionStatus((prev) => ({ ...prev, [groupId]: "saving" }));
    const failed: string[] = [];
    for (const key of Array.from(dirty)) {
      const { error } = await supabase
        .from("system_settings")
        .upsert(
          { key, value: values[key], updated_by: user?.id, updated_at: new Date().toISOString() },
          { onConflict: "key" },
        );
      if (error) failed.push(key);
    }
    if (failed.length === 0) {
      setSectionStatus((prev) => ({ ...prev, [groupId]: "success" }));
      setDirtyByGroup((prev) => { const n = { ...prev }; delete n[groupId]; return n; });
      setLastUpdated(new Date().toISOString());
      setTimeout(() => setSectionStatus((prev) => ({ ...prev, [groupId]: "idle" })), 2500);
      return true;
    } else {
      setSectionStatus((prev) => ({ ...prev, [groupId]: "error" }));
      return false;
    }
  };

  const handleSaveAll = async () => {
    const ids = Object.keys(dirtyByGroup).filter((id) => (dirtyByGroup[id]?.size ?? 0) > 0);
    if (!ids.length) return;
    setSavingAll(true);
    let failCount = 0;
    for (const id of ids) { if (!(await saveGroup(id))) failCount++; }
    setSavingAll(false);
    if (failCount === 0) toast.success(`${totalDirtyFields} танзимот захира шуд`);
    else toast.error(`${failCount} бахш захира нашуд`);
  };

  const scrollToSection = (sectionId: string) => {
    sectionRefs.current[sectionId]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleQuickAction = (action: QuickActionDef) => {
    if (action.href) { navigate(action.href); return; }
    if (action.sectionId) scrollToSection(action.sectionId);
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Danger confirmation */}
      <AlertDialog
        open={dangerPending !== null}
        onOpenChange={(open) => { if (!open) setDangerPending(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Амали эҳтиётӣ
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] leading-relaxed">
              {dangerPending?.message}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Бекор кун</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDanger}
              className="bg-rose-500 hover:bg-rose-600 text-white"
            >
              Тасдиқ кунам
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="w-full pb-16 space-y-10">

        {/* ── 1. Page Header ──────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-6 flex-wrap">
          {/* Title block */}
          <div className="space-y-1">
            <h1
              className="text-[22px] font-bold tracking-tight"
              style={{ color: "hsl(var(--foreground))" }}
            >
              Танзимоти система
            </h1>
            <p className="text-[13.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              Маркази идоракунии глобалии донишгоҳ
            </p>
            {lastUpdated && !loading && (
              <div className="flex items-center gap-1.5 pt-0.5">
                <Clock className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                <span className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Охирин тағйирот: {relTime(lastUpdated)}
                </span>
              </div>
            )}
          </div>

          {/* Action block */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {totalDirtyGroups > 0 && !loading && (
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold"
                style={{ background: "hsl(38 96% 54% / 0.1)", color: "hsl(30 80% 36%)" }}
                role="status"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                {totalDirtyFields} тағйирот
              </div>
            )}
            {totalDirtyGroups > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadSettings()}
                disabled={savingAll}
                className="h-9 gap-1.5 text-[12.5px]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Бозгардонӣ
              </Button>
            )}
            <Button
              size="sm"
              disabled={totalDirtyGroups === 0 || savingAll || loading}
              onClick={handleSaveAll}
              className="h-9 gap-1.5 text-[12.5px]"
            >
              {savingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {savingAll ? "Захира шуда..." : "Ҳамаро захира кун"}
            </Button>
          </div>
        </div>

        {/* Load error */}
        {loadError && (
          <div
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-[13px]"
            style={{
              background: "hsl(0 84% 60% / 0.07)",
              border: "1px solid hsl(0 84% 60% / 0.18)",
              color: "hsl(0 65% 40%)",
            }}
            role="alert"
          >
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span className="flex-1">{loadError}</span>
            <button
              onClick={loadSettings}
              className="text-[12px] font-semibold underline underline-offset-2 hover:no-underline"
            >
              Дубора кӯшиш кун
            </button>
          </div>
        )}

        {/* ── 2. System Overview ──────────────────────────────────────── */}
        <section>
          <p
            className="text-[10.5px] font-bold uppercase tracking-[0.09em] mb-3"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            Вазъи система
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <OverviewCard
              label="Ҳолати система"
              value={maintenanceMode ? "Техникӣ" : "Онлайн"}
              sub={maintenanceMode ? "Дастрасӣ маҳдуд" : "Ҳама хидматҳо кор"}
              icon={Activity}
              iconBg={maintenanceMode ? "hsl(0 84% 60% / 0.1)" : "hsl(160 60% 36% / 0.1)"}
              iconColor={maintenanceMode ? "hsl(0 62% 42%)" : "hsl(160 60% 34%)"}
              statusDot={maintenanceMode ? "red" : "green"}
              loading={loading}
            />
            <OverviewCard
              label="Соли таҳсилӣ"
              value={currentYear}
              sub={registrationOpen ? "Бақайдгирӣ кушода" : "Бақайдгирӣ баста"}
              icon={GraduationCap}
              iconBg="hsl(217 91% 60% / 0.1)"
              iconColor="hsl(217 78% 46%)"
              statusDot={registrationOpen ? "green" : "amber"}
              loading={loading}
            />
            <OverviewCard
              label="Семестри ҷорӣ"
              value={currentSemester ? `${currentSemester}-юм Сем.` : "Муайян нашуд"}
              sub={currentSemester === "1" ? "Сент. – Янв." : currentSemester === "2" ? "Февр. – Июн" : undefined}
              icon={BarChart3}
              iconBg="hsl(263 80% 60% / 0.1)"
              iconColor="hsl(263 76% 50%)"
              statusDot="none"
              loading={loading}
            />
            <OverviewCard
              label="Амнияти система"
              value={twoFactorEnabled ? "2FA Фаъол" : "2FA Хомӯш"}
              sub={twoFactorEnabled ? "Тасдиқи дукарата ҳатмӣ" : "2FA ихтиёрӣ"}
              icon={ShieldCheck}
              iconBg={twoFactorEnabled ? "hsl(160 60% 36% / 0.1)" : "hsl(38 92% 50% / 0.1)"}
              iconColor={twoFactorEnabled ? "hsl(160 60% 34%)" : "hsl(38 86% 38%)"}
              statusDot={twoFactorEnabled ? "green" : "amber"}
              loading={loading}
            />
          </div>
        </section>

        {/* ── 3. Quick Actions ────────────────────────────────────────── */}
        <section>
          <p
            className="text-[10.5px] font-bold uppercase tracking-[0.09em] mb-3"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            Ба кадом бахш ниёз дорид?
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {QUICK_ACTIONS.map((action) => (
              <QuickActionCard
                key={action.id}
                action={action}
                onClick={() => handleQuickAction(action)}
              />
            ))}
          </div>
        </section>

        {/* ── 4. Settings Sections ────────────────────────────────────── */}
        <section>
          <p
            className="text-[10.5px] font-bold uppercase tracking-[0.09em] mb-6"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            Танзимоти муфассал
          </p>

          <div className="space-y-10">
            {GROUPS.map((group) => (
              <SectionBlock
                key={group.id}
                group={group}
                values={values}
                dirtySet={dirtyByGroup[group.id] ?? new Set()}
                status={sectionStatus[group.id] ?? "idle"}
                loading={loading}
                sectionRef={(el) => { sectionRefs.current[group.id] = el; }}
                onFieldChange={(field, v) => handleFieldChange(group.id, field, v)}
                onSave={() => saveGroup(group.id)}
                onReset={() => loadSettings()}
              />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
