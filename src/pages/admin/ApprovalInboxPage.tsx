/**
 * SMART UMS — Тасдиқи дархостҳо
 * Workflow: Рӯйхат → Интихоб → Тафсилот → Қарор → Навбатӣ
 */

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { differenceInDays, differenceInHours, format } from "date-fns";
import {
  Clock, CheckCircle2, Search, X, Loader2,
  BookOpen, FileText, CreditCard, Home, Layers,
  User, Building2, Calendar, AlertTriangle,
  CircleCheck, CircleX, Undo2, Inbox, Eye,
  ChevronRight, RefreshCw,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";

// ── Рангҳо ────────────────────────────────────────────────────────────────────
const BLUE    = "hsl(217 91% 60%)";
const AMBER   = "hsl(38 92% 50%)";
const EMERALD = "hsl(160 84% 39%)";
const VIOLET  = "hsl(258 90% 66%)";
const ROSE    = "hsl(347 89% 61%)";
const CYAN    = "hsl(187 85% 45%)";

// ── Намудҳо ───────────────────────────────────────────────────────────────────
type Source     = "syllabi" | "student_orders" | "check_submissions" | "dorm_applications" | "teacher_book_submissions";
type NormStatus = "pending" | "approved" | "rejected";

interface Item {
  id:            string;
  src:           Source;
  title:         string;
  submitter:     string;
  faculty:       string | null;
  group:         string | null;
  daysWaiting:   number;
  slaHoursLeft:  number;
  slaTargetDays: number;
  riskScore:     number;
  rawStatus:     string;
  norm:          NormStatus;
  createdAt:     string;
  reviewNotes:   string | null;
  raw:           Record<string, any>;
}

// ── Манбаъҳои конфиг ──────────────────────────────────────────────────────────
const SRC: Record<Source, { label: string; icon: React.ElementType; color: string; slaDays: number; baseRisk: number }> = {
  check_submissions:        { label: "Чек",      icon: CreditCard, color: EMERALD, slaDays: 3,  baseRisk: 6 },
  student_orders:           { label: "Фармон",   icon: FileText,   color: BLUE,    slaDays: 5,  baseRisk: 5 },
  dorm_applications:        { label: "Хобгоҳ",   icon: Home,       color: AMBER,   slaDays: 7,  baseRisk: 3 },
  syllabi:                  { label: "Силлабус", icon: BookOpen,   color: VIOLET,  slaDays: 7,  baseRisk: 2 },
  teacher_book_submissions: { label: "Китоб",    icon: Layers,     color: CYAN,    slaDays: 14, baseRisk: 1 },
};

const ORDER_TYPE: Record<string, string> = {
  admission: "Қабул", enroll: "Қабул", expulsion: "Ихроҷ", expel: "Ихроҷ",
  transfer: "Кӯчонидан", academic_leave: "Таътили академӣ",
  graduation: "Хатм", graduate: "Хатм", reinstatement: "Барқарорсозӣ",
  reinstate: "Барқарорсозӣ", other: "Дигар",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Лоиҳа", submitted: "Ирсол шуд", approved: "Тасдиқ",
  executed: "Иҷро шуд", archived: "Бойгонӣ", under_review: "Баррасӣ",
  rejected: "Рад шуд", pending: "Дар интизор", verified: "Тасдиқ",
  waitlisted: "Навбат", allocated: "Тахсис шуд",
};

// ── Ёрдамчиҳо ─────────────────────────────────────────────────────────────────
const fmtDate  = (d?: string | null) => { try { return d ? format(new Date(d), "dd.MM.yyyy") : "—"; } catch { return "—"; } };
const fullName = (p: any) => p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—" : "—";

function toNorm(s: string): NormStatus {
  if (["draft","submitted","under_review","pending","not_submitted"].includes(s)) return "pending";
  if (["approved","executed","issued","verified","waitlisted","allocated"].includes(s)) return "approved";
  return "rejected";
}

function makeItem(
  id: string, src: Source, title: string, submitter: string,
  faculty: string | null, group: string | null,
  rawStatus: string, createdAt: string,
  reviewNotes: string | null, raw: Record<string, any>,
): Item {
  const cfg         = SRC[src];
  const daysWaiting = differenceInDays(new Date(), new Date(createdAt));
  const expulMul    = src === "student_orders" && ["expulsion","expel"].includes(raw.order_type ?? "") ? 1.4 : 1;
  const riskScore   = Math.min(10, Math.round((cfg.baseRisk + daysWaiting * 0.4) * expulMul * 10) / 10);
  const slaDeadline = new Date(new Date(createdAt).getTime() + cfg.slaDays * 86_400_000);
  const slaHoursLeft = differenceInHours(slaDeadline, new Date());
  return {
    id, src, title, submitter, faculty, group,
    daysWaiting, slaHoursLeft, slaTargetDays: cfg.slaDays,
    riskScore, rawStatus, norm: toNorm(rawStatus),
    createdAt, reviewNotes, raw,
  };
}

// ════════════════════════════════════════════════════════════════════
// РӮЙХАТИ ҶУЗЪ
// ════════════════════════════════════════════════════════════════════
function QueueItem({ item, active, onClick }: { item: Item; active: boolean; onClick: () => void }) {
  const cfg       = SRC[item.src];
  const Icon      = cfg.icon;
  const overdue   = item.norm === "pending" && item.slaHoursLeft < 0;
  const nearSla   = item.norm === "pending" && !overdue && item.slaHoursLeft < item.slaTargetDays * 24 * 0.5;
  const dayColor  = overdue ? ROSE : nearSla ? AMBER : "hsl(var(--muted-foreground))";

  return (
    <button
      onClick={onClick}
      className="w-full text-left transition-colors hover:bg-[hsl(var(--accent)/0.4)]"
      style={{
        borderLeft: `3px solid ${active ? cfg.color : "transparent"}`,
        borderBottom: "1px solid hsl(var(--border)/0.5)",
        background: active ? cfg.color + "08" : "transparent",
        padding: "11px 14px 11px 12px",
      }}
    >
      <div className="flex items-start gap-2.5">
        {/* Иконка манбаъ */}
        <div className="h-7 w-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
          style={{ background: cfg.color + "18" }}>
          <Icon className="h-3.5 w-3.5" style={{ color: cfg.color }} />
        </div>

        <div className="flex-1 min-w-0">
          {/* Унвон + кунҷи рост */}
          <div className="flex items-start justify-between gap-2 mb-0.5">
            <p className="text-[12.5px] font-semibold leading-snug" style={{ color: "hsl(var(--foreground))" }}>
              {item.title}
            </p>
            {item.norm === "pending" && (
              <span className="text-[10px] font-bold flex-shrink-0 tabular-nums mt-0.5" style={{ color: dayColor }}>
                {item.daysWaiting}р
              </span>
            )}
          </div>

          {/* Зерсатр */}
          <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
            {item.submitter}{item.faculty ? ` · ${item.faculty}` : ""}
          </p>

          {/* Нишона барои ҳалшуда */}
          {item.norm !== "pending" && (
            <span className="inline-block mt-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
              style={{
                background: item.norm === "approved" ? EMERALD + "18" : ROSE + "15",
                color:      item.norm === "approved" ? EMERALD : ROSE,
              }}>
              {item.norm === "approved" ? "Тасдиқ" : "Рад"}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// ════════════════════════════════════════════════════════════════════
// ПАНЕЛИ ТАФСИЛОТ
// ════════════════════════════════════════════════════════════════════
function DetailPanel({ item, onApprove, onReject, onReturn, isActing }: {
  item:      Item;
  onApprove: (note: string) => void;
  onReject:  (note: string) => void;
  onReturn:  (note: string) => void;
  isActing:  boolean;
}) {
  const [comment, setComment] = useState("");
  const cfg     = SRC[item.src];
  const Icon    = cfg.icon;
  const raw     = item.raw;
  const canAct  = item.norm === "pending";
  const overdue = canAct && item.slaHoursLeft < 0;
  const nearSla = canAct && !overdue && item.slaHoursLeft < item.slaTargetDays * 24 * 0.5;

  useEffect(() => { setComment(""); }, [item.id]);

  return (
    <motion.div
      key={item.id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="flex flex-col h-full"
    >
      {/* ── Сарлавҳа ── */}
      <div className="flex-shrink-0 px-6 pt-5 pb-4 border-b" style={{ borderColor: "hsl(var(--border))" }}>
        {/* Навъи манбаъ + SLA */}
        <div className="flex items-center gap-2 mb-3">
          <div className="h-7 w-7 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: cfg.color + "18" }}>
            <Icon className="h-3.5 w-3.5" style={{ color: cfg.color }} />
          </div>
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: cfg.color }}>
            {cfg.label}
          </span>

          {overdue && (
            <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg ml-auto"
              style={{ background: ROSE + "15", color: ROSE, border: `1px solid ${ROSE}30` }}>
              <AlertTriangle className="h-3 w-3" />
              SLA +{Math.abs(Math.round(item.slaHoursLeft / 24))}р гузашт
            </span>
          )}
          {nearSla && (
            <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg ml-auto"
              style={{ background: AMBER + "15", color: AMBER, border: `1px solid ${AMBER}30` }}>
              <Clock className="h-3 w-3" />
              {item.slaHoursLeft < 48
                ? `${Math.round(item.slaHoursLeft)}с боқӣ`
                : `${Math.round(item.slaHoursLeft / 24)}р боқӣ`}
            </span>
          )}
        </div>

        {/* Унвон */}
        <h2 className="text-[18px] font-black leading-tight mb-2" style={{ color: "hsl(var(--foreground))" }}>
          {item.title}
        </h2>

        {/* Мета: ирсолкунанда, факултет, сана */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]"
          style={{ color: "hsl(var(--muted-foreground))" }}>
          <span className="flex items-center gap-1.5">
            <User className="h-3 w-3 flex-shrink-0" />{item.submitter}
          </span>
          {item.faculty && (
            <span className="flex items-center gap-1.5">
              <Building2 className="h-3 w-3 flex-shrink-0" />{item.faculty}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <Calendar className="h-3 w-3 flex-shrink-0" />{fmtDate(item.createdAt)}
          </span>
        </div>
      </div>

      {/* ── Мундариҷа ── */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

        {/* Чек */}
        {item.src === "check_submissions" && (
          <InfoBlock title="Маълумоти пардохт" color={cfg.color}>
            {raw.amount      && <InfoRow label="Маблағ"     val={`${raw.amount} ${raw.currency ?? "TJS"}`} bold />}
            {raw.bank_name   && <InfoRow label="Бонк"        val={raw.bank_name} />}
            {raw.check_number && <InfoRow label="Рақами чек" val={raw.check_number} />}
            {raw.check_date  && <InfoRow label="Санаи чек"   val={fmtDate(raw.check_date)} />}
          </InfoBlock>
        )}

        {/* Фармон */}
        {item.src === "student_orders" && (
          <InfoBlock title="Маълумоти фармон" color={cfg.color}>
            {raw.order_type    && <InfoRow label="Намуд"        val={ORDER_TYPE[raw.order_type] ?? raw.order_type} bold />}
            {raw.order_number  && <InfoRow label="Рақам"        val={`#${raw.order_number}`} />}
            {raw.order_date    && <InfoRow label="Санаи фармон" val={fmtDate(raw.order_date)} />}
            {raw.effective_date && <InfoRow label="Амалӣ аз"   val={fmtDate(raw.effective_date)} />}
            {raw.reason        && <InfoRow label="Сабаб"        val={raw.reason} multiline />}
          </InfoBlock>
        )}

        {/* Силлабус */}
        {item.src === "syllabi" && (
          <InfoBlock title="Маълумоти силлабус" color={cfg.color}>
            {raw.subject?.name_tg && <InfoRow label="Фан"       val={raw.subject.name_tg} bold />}
            {raw.group?.name      && <InfoRow label="Гурӯҳ"     val={raw.group.name} />}
            {raw.submitted_at     && <InfoRow label="Ирсол шуд" val={fmtDate(raw.submitted_at)} />}
          </InfoBlock>
        )}

        {/* Хобгоҳ */}
        {item.src === "dorm_applications" && (
          <InfoBlock title="Маълумоти дархост" color={cfg.color}>
            {raw.academic_year?.name && <InfoRow label="Соли таҳсилӣ" val={raw.academic_year.name} />}
            {raw.reason && <InfoRow label="Сабаб" val={raw.reason} multiline />}
          </InfoBlock>
        )}

        {/* Китоб */}
        {item.src === "teacher_book_submissions" && (
          <InfoBlock title="Маълумоти китоб" color={cfg.color}>
            {raw.title       && <InfoRow label="Ном"     val={raw.title} bold />}
            {raw.author      && <InfoRow label="Муаллиф" val={raw.author} />}
            {raw.description && <InfoRow label="Тавсиф"  val={raw.description} multiline />}
          </InfoBlock>
        )}

        {/* Вақт */}
        <div className="flex items-center gap-3 text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          <span>{item.daysWaiting} рӯз интизор</span>
          <span>·</span>
          <span>SLA: {item.slaTargetDays} рӯз</span>
          {!canAct && (
            <>
              <span>·</span>
              <span className="font-semibold" style={{ color: item.norm === "approved" ? EMERALD : ROSE }}>
                {item.norm === "approved" ? "✓ Тасдиқ шудааст" : "✗ Рад шудааст"}
              </span>
            </>
          )}
        </div>

        {/* Шарҳи қаблӣ */}
        {item.reviewNotes && (
          <div className="rounded-xl px-4 py-3" style={{ background: AMBER + "0A", border: `1px solid ${AMBER}25` }}>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: AMBER }}>
              Шарҳи қаблӣ
            </p>
            <p className="text-[13px]" style={{ color: "hsl(var(--foreground))" }}>{item.reviewNotes}</p>
          </div>
        )}

        {/* Тарихи амалиётҳо */}
        {(raw.reviewed_at || raw.submitted_at) && (
          <div className="space-y-2.5">
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
              Тарих
            </p>
            <AuditRow label="Дархост яратилди" date={item.createdAt} by={item.submitter} color={BLUE} />
            {raw.submitted_at && raw.submitted_at !== item.createdAt && (
              <AuditRow label="Баррасӣ учун ирсол шуд" date={raw.submitted_at} by={item.submitter} color={VIOLET} />
            )}
            {raw.reviewed_at && (
              <AuditRow
                label={STATUS_LABEL[item.rawStatus] ?? "Баррасӣ шуд"}
                date={raw.reviewed_at}
                by="Маъмур"
                color={item.norm === "approved" ? EMERALD : ROSE}
              />
            )}
          </div>
        )}
      </div>

      {/* ── Қарор ── */}
      {canAct ? (
        <div className="flex-shrink-0 border-t px-6 py-4 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
          <Textarea
            placeholder="Шарҳ (ихтиёрӣ) — рад ё баргардонида шавад, изоҳ сабт мешавад"
            value={comment}
            onChange={e => setComment(e.target.value)}
            className="text-[12.5px] rounded-xl resize-none"
            rows={2}
          />
          <div className="flex gap-2">
            <button
              onClick={() => onReturn(comment)}
              disabled={isActing}
              className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-[12px] font-semibold transition-all disabled:opacity-40 hover:opacity-80 flex-shrink-0"
              style={{ background: AMBER + "12", color: AMBER, border: `1px solid ${AMBER}30` }}
            >
              <Undo2 className="h-3.5 w-3.5" />Ислоҳ
            </button>
            <button
              onClick={() => onReject(comment)}
              disabled={isActing}
              className="flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl text-[12px] font-semibold transition-all disabled:opacity-40 hover:opacity-80"
              style={{ background: ROSE + "12", color: ROSE, border: `1px solid ${ROSE}30` }}
            >
              {isActing
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <CircleX className="h-3.5 w-3.5" />}
              Рад
            </button>
            <button
              onClick={() => onApprove(comment)}
              disabled={isActing}
              className="flex-1 flex items-center justify-center gap-2 h-10 rounded-xl text-[13px] font-black transition-all disabled:opacity-40 active:scale-[0.98]"
              style={{ background: EMERALD, color: "#fff", boxShadow: `0 4px 16px ${EMERALD}45` }}
            >
              {isActing
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <CircleCheck className="h-4 w-4" />}
              ТАСДИҚ
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-shrink-0 border-t px-6 py-4" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-center justify-center gap-2 h-10 rounded-xl"
            style={{ background: "hsl(var(--muted)/0.3)", border: "1px solid hsl(var(--border))" }}>
            <Eye className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
              {item.norm === "approved" ? "Тасдиқ шудааст" : "Рад шудааст"}
            </span>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Майдони маълумот ──────────────────────────────────────────────────────────
function InfoBlock({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
      <div className="px-4 py-2.5" style={{ background: color + "08", borderBottom: "1px solid hsl(var(--border)/0.5)" }}>
        <p className="text-[10.5px] font-bold uppercase tracking-widest" style={{ color }}>{title}</p>
      </div>
      <div className="px-4 py-3 space-y-2">{children}</div>
    </div>
  );
}

function InfoRow({ label, val, multiline, bold }: {
  label: string; val: string; multiline?: boolean; bold?: boolean;
}) {
  return (
    <div className={`flex ${multiline ? "flex-col gap-1" : "items-baseline justify-between gap-3"}`}>
      <span className="text-[11px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{label}</span>
      <span className={`text-[13px] ${multiline ? "" : "text-right"} ${bold ? "font-bold" : "font-medium"}`}
        style={{ color: "hsl(var(--foreground))" }}>{val}</span>
    </div>
  );
}

function AuditRow({ label, date, by, color }: { label: string; date: string; by: string; color: string }) {
  return (
    <div className="flex items-center gap-3 text-[11.5px]">
      <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: color }} />
      <span className="font-medium flex-1" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
      <span className="flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
        {fmtDate(date)} · {by}
      </span>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// АСОСИИ САҲИФА
// ════════════════════════════════════════════════════════════════════
export default function ApprovalInboxPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filterNorm, setFilterNorm] = useState<NormStatus | "all">("pending");
  const [filterSrc,  setFilterSrc]  = useState<Source | "all">("all");
  const [search,     setSearch]     = useState("");
  const [showSearch, setShowSearch] = useState(false);

  // ── Дархостҳо аз база ────────────────────────────────────────────
  const { data: rawSyllabi = [], isLoading: lS, refetch: rS } = useQuery({
    queryKey: ["aoc2-syllabi"], staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("syllabi")
        .select("id,status,submitted_at,reviewed_at,review_notes,created_at,subject:subjects(name_tg),group:groups(name),teacher_load:teacher_loads(teacher:profiles(first_name,last_name))")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(200);
      return (data ?? []) as any[];
    },
  });

  const { data: rawOrders = [], isLoading: lO, refetch: rO } = useQuery({
    queryKey: ["aoc2-orders"], staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("student_orders")
        .select("id,order_number,order_type,order_date,effective_date,reason,status,created_at,student:students(student_id_number,profile:profiles!students_profile_fkey(first_name,last_name),faculty:faculties(name_tg))")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(200);
      return (data ?? []) as any[];
    },
  });

  const { data: rawChecks = [], isLoading: lC, refetch: rC } = useQuery({
    queryKey: ["aoc2-checks"], staleTime: 30_000,
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("check_submissions")
        .select("id,amount,currency,check_number,bank_name,check_date,status,reviewed_at,review_notes,rejection_reason,created_at,student:students(student_id_number,profile:profiles!students_profile_fkey(first_name,last_name),faculty:faculties(name_tg))")
        .order("created_at", { ascending: false })
        .limit(200);
      return (data ?? []) as any[];
    },
  });

  const { data: rawDorms = [], isLoading: lD, refetch: rD } = useQuery({
    queryKey: ["aoc2-dorms"], staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("dorm_applications")
        .select("id,reason,status,review_notes,reviewed_at,created_at,academic_year:academic_years(name),student:students(student_id_number,profile:profiles!students_profile_fkey(first_name,last_name),faculty:faculties(name_tg))")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(200);
      return (data ?? []) as any[];
    },
  });

  const { data: rawBooks = [], isLoading: lB, refetch: rB } = useQuery({
    queryKey: ["aoc2-books"], staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_book_submissions")
        .select("id,title,author,description,status,review_notes,reviewed_at,created_at,teacher:profiles(first_name,last_name)")
        .order("created_at", { ascending: false })
        .limit(200);
      return (data ?? []) as any[];
    },
  });

  const isLoading = lS || lO || lC || lD || lB;

  const refetchAll = () => { rS(); rO(); rC(); rD(); rB(); };

  // ── Стандартизация ────────────────────────────────────────────────
  const allItems = useMemo<Item[]>(() => {
    const out: Item[] = [];

    for (const r of rawSyllabi) {
      const t = r.teacher_load?.teacher;
      out.push(makeItem(
        r.id, "syllabi",
        r.subject?.name_tg ?? "Силлабус",
        t ? fullName(t) : "—",
        null, r.group?.name ?? null,
        r.status, r.created_at, r.review_notes, r,
      ));
    }

    for (const r of rawOrders) {
      const p = r.student?.profile;
      out.push(makeItem(
        r.id, "student_orders",
        `${ORDER_TYPE[r.order_type] ?? r.order_type ?? "Фармон"}${r.order_number ? " №" + r.order_number : ""}`,
        fullName(p) || r.student?.student_id_number || "—",
        r.student?.faculty?.name_tg ?? null, null,
        r.status, r.created_at, null, r,
      ));
    }

    for (const r of rawChecks) {
      out.push(makeItem(
        r.id, "check_submissions",
        `Чек — ${r.amount ?? "?"} ${r.currency ?? "TJS"}`,
        fullName(r.student?.profile) || "—",
        r.student?.faculty?.name_tg ?? null, null,
        r.status, r.created_at,
        r.review_notes ?? r.rejection_reason ?? null, r,
      ));
    }

    for (const r of rawDorms) {
      const name = fullName(r.student?.profile) || "—";
      out.push(makeItem(
        r.id, "dorm_applications",
        `Хобгоҳ — ${name}`, name,
        r.student?.faculty?.name_tg ?? null, null,
        r.status, r.created_at, r.review_notes, r,
      ));
    }

    for (const r of rawBooks) {
      out.push(makeItem(
        r.id, "teacher_book_submissions",
        r.title ?? "Китоб",
        fullName(r.teacher) || "—",
        null, null,
        r.status, r.created_at, r.review_notes, r,
      ));
    }

    // Аввал «дар интизор», баъд аз рӯи хатари зиёд ва рӯзҳои интизор
    return out.sort((a, b) => {
      const np = (x: Item) => x.norm === "pending" ? 0 : 1;
      if (np(a) !== np(b)) return np(a) - np(b);
      return b.riskScore - a.riskScore || b.daysWaiting - a.daysWaiting;
    });
  }, [rawSyllabi, rawOrders, rawChecks, rawDorms, rawBooks]);

  // ── Филтр ─────────────────────────────────────────────────────────
  const filtered = useMemo(() => allItems.filter(item => {
    if (filterNorm !== "all" && item.norm !== filterNorm) return false;
    if (filterSrc  !== "all" && item.src  !== filterSrc)  return false;
    if (search) {
      const q = search.toLowerCase();
      if (
        !item.title.toLowerCase().includes(q) &&
        !item.submitter.toLowerCase().includes(q) &&
        !(item.faculty ?? "").toLowerCase().includes(q)
      ) return false;
    }
    return true;
  }), [allItems, filterNorm, filterSrc, search]);

  // Ref барои дуруст кор кардани auto-advance дар mutation
  const filteredRef = useRef<Item[]>([]);
  filteredRef.current = filtered;

  const selectedItem = allItems.find(i => i.id === selectedId) ?? null;

  // Аввалин «дар интизор» худ интихоб мешавад
  const hasAutoSelected = useRef(false);
  useEffect(() => {
    if (!isLoading && !hasAutoSelected.current) {
      const first = allItems.find(i => i.norm === "pending");
      if (first) { setSelectedId(first.id); hasAutoSelected.current = true; }
    }
  }, [isLoading, allItems]);

  // ── Амалиёт ───────────────────────────────────────────────────────
  const { mutate: act, isPending: isActing } = useMutation({
    mutationFn: async ({ item, newStatus, note }: { item: Item; newStatus: string; note: string }) => {
      const now  = new Date().toISOString();
      const base = { status: newStatus, reviewed_at: now, reviewed_by: user?.id, ...(note ? { review_notes: note } : {}) };

      if (item.src === "syllabi") {
        const { error } = await supabase.from("syllabi").update({ ...base, status: newStatus as any }).eq("id", item.id);
        if (error) throw error;
      } else if (item.src === "student_orders") {
        const upd: any = { status: newStatus };
        if (newStatus === "approved") upd.approved_at = now;
        const { error } = await supabase.from("student_orders").update(upd).eq("id", item.id);
        if (error) throw error;
      } else if (item.src === "check_submissions") {
        const { error } = await (supabase as any).from("check_submissions").update(base).eq("id", item.id);
        if (error) throw error;
      } else if (item.src === "dorm_applications") {
        const { error } = await supabase.from("dorm_applications").update({ ...base, status: newStatus as any }).eq("id", item.id);
        if (error) throw error;
      } else if (item.src === "teacher_book_submissions") {
        const { error } = await supabase.from("teacher_book_submissions").update({ ...base, status: newStatus as any }).eq("id", item.id);
        if (error) throw error;
      }

      await logAudit({
        action: "update",
        resource_type: item.src,
        resource_id: item.id,
        details: { new_status: newStatus, note },
      });
    },
    onSuccess: (_, vars) => {
      const label =
        vars.newStatus === "approved" ? "✓ Тасдиқ шуд"
        : vars.newStatus === "draft"  ? "Баргардонида шуд"
        : "Рад шуд";
      toast.success(label);

      ["aoc2-syllabi","aoc2-orders","aoc2-checks","aoc2-dorms","aoc2-books"]
        .forEach(k => qc.invalidateQueries({ queryKey: [k] }));

      // Худ ба навбатии «дар интизор» мегузарад
      const cur  = filteredRef.current;
      const idx  = cur.findIndex(i => i.id === vars.item.id);
      const next = [...cur.slice(idx + 1), ...cur.slice(0, idx)].find(i => i.norm === "pending");
      setSelectedId(next?.id ?? null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleApprove = useCallback((item: Item, note = "") =>
    act({ item, newStatus: "approved", note }), [act]);
  const handleReject  = useCallback((item: Item, note = "") =>
    act({ item, newStatus: item.src === "student_orders" ? "archived" : "rejected", note }), [act]);
  const handleReturn  = useCallback((item: Item, note = "") =>
    act({ item, newStatus: "draft", note }), [act]);

  // Клавиатура: A = тасдиқ, R = рад, ↑↓ = навигация
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const cur = filteredRef.current;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const i = cur.findIndex(x => x.id === selectedId);
        if (i < cur.length - 1) setSelectedId(cur[i + 1].id);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        const i = cur.findIndex(x => x.id === selectedId);
        if (i > 0) setSelectedId(cur[i - 1].id);
        return;
      }
      if (!selectedItem || selectedItem.norm !== "pending") return;
      if (e.key === "a" || e.key === "A") { e.preventDefault(); handleApprove(selectedItem); }
      if (e.key === "r" || e.key === "R") { e.preventDefault(); handleReject(selectedItem); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedItem, selectedId, handleApprove, handleReject]);

  const counts = useMemo(() => ({
    pending:  allItems.filter(i => i.norm === "pending").length,
    approved: allItems.filter(i => i.norm === "approved").length,
    rejected: allItems.filter(i => i.norm === "rejected").length,
    all:      allItems.length,
  }), [allItems]);

  // ── Рендер ────────────────────────────────────────────────────────
  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col"
      style={{ minHeight: "calc(100vh - 56px)", background: "hsl(var(--background))" }}>

      {/* Сарлавҳа */}
      <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b"
        style={{ borderColor: "hsl(var(--border))" }}>
        <div className="flex items-center gap-3">
          <h1 className="text-[16px] font-black" style={{ color: "hsl(var(--foreground))" }}>
            Тасдиқи дархостҳо
          </h1>
          {counts.pending > 0 && !isLoading && (
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
              style={{ background: AMBER + "20", color: AMBER }}>
              {counts.pending} дар интизор
            </span>
          )}
          {isLoading && (
            <Loader2 className="h-4 w-4 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={refetchAll}
            disabled={isLoading}
            className="h-9 w-9 rounded-xl flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))] disabled:opacity-40"
            style={{ border: "1px solid hsl(var(--border))" }}
          >
            <RefreshCw className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
          </button>
          <button
            onClick={() => setShowSearch(v => !v)}
            className="h-9 w-9 rounded-xl flex items-center justify-center transition-colors hover:bg-[hsl(var(--accent))]"
            style={{
              border: "1px solid hsl(var(--border))",
              background: showSearch ? "hsl(var(--accent))" : "transparent",
            }}
          >
            {showSearch
              ? <X      className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
              : <Search className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />}
          </button>
        </div>
      </div>

      {/* Асосӣ: чап + рост */}
      <div className="flex flex-1 overflow-hidden">

        {/* ─── Рӯйхат (чап) ─── */}
        <div className="flex flex-col border-r" style={{ width: "360px", flexShrink: 0, borderColor: "hsl(var(--border))" }}>

          {/* Табҳои ҳолат */}
          <div className="flex border-b flex-shrink-0" style={{ borderColor: "hsl(var(--border))" }}>
            {([
              { val: "pending",  label: "Интизор", color: AMBER   },
              { val: "approved", label: "Тасдиқ",  color: EMERALD },
              { val: "rejected", label: "Рад",     color: ROSE    },
              { val: "all",      label: "Ҳама",    color: BLUE    },
            ] as const).map(t => (
              <button key={t.val}
                onClick={() => setFilterNorm(t.val)}
                className="flex-1 py-3 text-[11px] font-semibold border-b-2 transition-all"
                style={{
                  borderColor: filterNorm === t.val ? t.color : "transparent",
                  color:       filterNorm === t.val ? t.color : "hsl(var(--muted-foreground))",
                }}>
                {t.label}
                {counts[t.val] > 0 && (
                  <span className="ml-1 text-[9.5px] opacity-60">{counts[t.val]}</span>
                )}
              </button>
            ))}
          </div>

          {/* Чипҳои манбаъ */}
          <div className="flex items-center gap-1.5 px-3 py-2 overflow-x-auto border-b flex-shrink-0"
            style={{ borderColor: "hsl(var(--border)/0.5)" }}>
            <button
              onClick={() => setFilterSrc("all")}
              className="flex-shrink-0 text-[10.5px] font-semibold px-2.5 py-1 rounded-xl transition-all"
              style={filterSrc === "all"
                ? { background: "hsl(var(--foreground))", color: "hsl(var(--background))" }
                : { color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
              Ҳама
            </button>
            {(Object.entries(SRC) as [Source, any][]).map(([key, cfg]) => (
              <button key={key}
                onClick={() => setFilterSrc(key)}
                className="flex-shrink-0 text-[10.5px] font-semibold px-2.5 py-1 rounded-xl transition-all"
                style={filterSrc === key
                  ? { background: cfg.color + "22", color: cfg.color, border: `1px solid ${cfg.color}40` }
                  : { color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                {cfg.label}
              </button>
            ))}
          </div>

          {/* Ҷустуҷӯ */}
          <AnimatePresence>
            {showSearch && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden flex-shrink-0 border-b"
                style={{ borderColor: "hsl(var(--border)/0.5)" }}
              >
                <div className="px-3 py-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
                      style={{ color: "hsl(var(--muted-foreground))" }} />
                    <Input
                      placeholder="Ном, ирсолкунанда, факултет…"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      autoFocus
                      className="pl-9 h-8 rounded-lg text-[12px]"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Ҷузъҳои рӯйхат */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-5 w-5 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-20 px-6 text-center">
                <Inbox className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground)/0.3)" }} />
                <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  {filterNorm === "pending" ? "Дархости нав нест" : "Ёфт нашуд"}
                </p>
                <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {filterNorm === "pending"
                    ? "Ҳамаи дархостҳо баррасӣ шуданд 🎉"
                    : "Фильтр ё ҷустуҷӯро тағйир диҳед"}
                </p>
              </div>
            ) : (
              filtered.map(item => (
                <QueueItem
                  key={item.id}
                  item={item}
                  active={item.id === selectedId}
                  onClick={() => setSelectedId(item.id === selectedId ? null : item.id)}
                />
              ))
            )}
          </div>
        </div>

        {/* ─── Тафсилот (рост) ─── */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <AnimatePresence mode="wait">
            {selectedItem ? (
              <DetailPanel
                key={selectedItem.id}
                item={selectedItem}
                onApprove={note => handleApprove(selectedItem, note)}
                onReject={note  => handleReject(selectedItem, note)}
                onReturn={note  => handleReturn(selectedItem, note)}
                isActing={isActing}
              />
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8"
              >
                <div className="h-14 w-14 rounded-2xl flex items-center justify-center"
                  style={{ background: "hsl(var(--muted)/0.3)" }}>
                  <ChevronRight className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground)/0.3)" }} />
                </div>
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Дархостро интихоб кунед
                </p>
                <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground)/0.6)" }}>
                  ↑ ↓ клавиатура ё рӯйхат аз тараф чап
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
