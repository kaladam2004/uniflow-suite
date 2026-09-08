import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Home, CheckCircle, Clock, BedDouble, AlertTriangle, FileText,
  Phone, GraduationCap, Users, CalendarDays, BadgeCheck, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

// ── Status → NEXUS accent mapping ──────────────────────────────
type NxColor = "amber" | "emerald" | "rose" | "indigo";
const STATUS_META: Record<string, { color: NxColor; icon: LucideIcon }> = {
  submitted:    { color: "amber",   icon: Clock },
  under_review: { color: "amber",   icon: Clock },
  waitlisted:   { color: "amber",   icon: Clock },
  approved:     { color: "emerald", icon: CheckCircle },
  allocated:    { color: "emerald", icon: BadgeCheck },
  rejected:     { color: "rose",    icon: AlertTriangle },
};

// ── Phone validator ──────────────────────────────────────────
const PHONE_RE = /^\+?[0-9\s\-()]{7,18}$/;

// ── Shared NEXUS page header ────────────────────────────────
function PageHeader({ icon: Icon, color, title, subtitle }: { icon: LucideIcon; color: NxColor; title: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-3 nx-fade-up">
      <div className={cn("w-11 h-11 rounded-2xl flex items-center justify-center", `nx-accent-${color}`)}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-fluid-lg font-black tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
          {title}
        </p>
        <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {subtitle}
        </p>
      </div>
    </div>
  );
}

export default function DormitoryPage() {
  const { t } = useTranslation();
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isStudent = hasAnyRole(["student"]);

  const APP_STATUS: Record<string, { label: string }> = {
    submitted:    { label: t('dormitoryPage.statusSubmitted') },
    under_review: { label: t('dormitoryPage.statusUnderReview') },
    approved:     { label: t('dormitoryPage.statusApproved') },
    rejected:     { label: t('dormitoryPage.statusRejected') },
    waitlisted:   { label: t('dormitoryPage.statusWaitlisted') },
    allocated:    { label: t('dormitoryPage.statusAllocated') },
  };

  // ── form state ────────────────────────────────────────────
  const [formOpen, setFormOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredRoomType, setPreferredRoomType] = useState<"2" | "4">("2");
  const [desiredStartDate, setDesiredStartDate] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // ── queries ───────────────────────────────────────────────
  const { data: studentFull } = useQuery({
    queryKey: ["my-student-full", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select(`
          id, course, admission_year, address,
          profile:profiles!students_profile_fkey(first_name, last_name, middle_name, phone),
          faculty:faculties(name_tg),
          group:groups(name)
        `)
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
    enabled: isStudent && !!user,
  });

  const { data: myApp } = useQuery({
    queryKey: ["my-dorm-app", studentFull?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_applications")
        .select("id, status, reason, review_notes, rejection_reason, cancelled_at, preferred_room_type, desired_start_date, created_at")
        .eq("student_id", studentFull!.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
    enabled: !!studentFull?.id,
  });

  const { data: myAllocation } = useQuery({
    queryKey: ["my-allocation", studentFull?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, start_date, end_date,
          bed:dorm_beds(
            bed_number,
            room:dorm_rooms(room_number, floor, dormitory:dormitories(name, address))
          )
        `)
        .eq("student_id", studentFull!.id)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data as any;
    },
    enabled: !!studentFull?.id,
  });

  // ── request history (status timeline) ─────────────────────
  const { data: appHistory = [] } = useQuery({
    queryKey: ["my-dorm-app-history", myApp?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_application_history")
        .select("id, old_status, new_status, review_notes, changed_at")
        .eq("application_id", myApp!.id)
        .order("changed_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as any[];
    },
    enabled: !!myApp?.id,
  });

  // ── cancel own application ────────────────────────────────
  const cancelApp = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("dorm_cancel_application" as any, {
        p_application_id: myApp!.id,
        p_reason: "Аз ҷониби донишҷӯ бекор карда шуд",
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-dorm-app"] });
      qc.invalidateQueries({ queryKey: ["my-dorm-app-history"] });
      toast.success("Дархост бекор карда шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  // ── submit application ────────────────────────────────────
  const submitApp = useMutation({
    mutationFn: async () => {
      const errs: Record<string, string> = {};
      if (!reason.trim() || reason.trim().length < 20)
        errs.reason = t('dormitoryPage.errReasonShort');
      if (!phone.trim()) errs.phone = t('dormitoryPage.errPhoneRequired');
      else if (!PHONE_RE.test(phone.trim())) errs.phone = t('dormitoryPage.errPhoneInvalid');
      if (!desiredStartDate) errs.desiredStartDate = t('dormitoryPage.errDateRequired');

      if (Object.keys(errs).length > 0) { setErrors(errs); throw new Error("validation"); }
      setErrors({});

      const { error } = await supabase.rpc("dorm_submit_application" as any, {
        p_reason: reason.trim(),
        p_preferred_room_type: Number(preferredRoomType),
        p_phone: phone.trim(),
        p_desired_start_date: desiredStartDate || null,
        p_documents: [],
        p_extra_notes: extraNotes.trim() || null,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-dorm-app"] });
      setFormOpen(false);
      setReason(""); setPhone(""); setPreferredRoomType("2");
      setDesiredStartDate(""); setExtraNotes(""); setErrors({});
      toast.success(t('dormitoryPage.successSubmit'));
    },
    onError: (e: any) => {
      if (e.message !== "validation") toast.error(e.message);
    },
  });

  // Open form and prefill phone from profile
  const openForm = () => {
    setPhone(studentFull?.profile?.phone ?? "");
    setDesiredStartDate("");
    setReason("");
    setExtraNotes("");
    setPreferredRoomType("2");
    setErrors({});
    setFormOpen(true);
  };

  if (!isStudent) return null;

  // ── CURRENT ALLOCATION VIEW ────────────────────────────────
  if (myAllocation) {
    return (
      <div className="space-y-5 max-w-6xl w-full mx-auto">
        <PageHeader
          icon={Home}
          color="emerald"
          title={t('dormitoryPage.title')}
          subtitle={t('dormitoryPage.currentAllocationSubtitle')}
        />

        <div className="nx-card p-6 nx-fade-up" style={{ animationDelay: "60ms" }}>
          <span className="nx-badge nx-badge-emerald inline-flex items-center gap-1.5 mb-5">
            <BadgeCheck className="h-3 w-3" /> {t('dormitoryPage.confirmedBadge')}
          </span>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-xl nx-accent-indigo flex items-center justify-center flex-shrink-0">
                  <BedDouble className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase font-bold tracking-wide" style={{ color: "hsl(var(--nx-t4))" }}>
                    {t('dormitoryPage.dormAndRoom')}
                  </p>
                  <p className="font-extrabold text-lg leading-tight" style={{ color: "hsl(var(--nx-t1))" }}>
                    {myAllocation.bed?.room?.dormitory?.name}
                  </p>
                  <p className="text-sm font-semibold mt-0.5" style={{ color: "hsl(var(--nx-indigo))" }}>
                    {t('dormitoryPage.roomLabel', { n: myAllocation.bed?.room?.room_number })}
                    {myAllocation.bed?.room?.floor ? ` (${t('dormitoryPage.floorLabel', { n: myAllocation.bed.room.floor })})` : ""}
                    {" · "}
                    {t('dormitoryPage.bedLabel', { n: myAllocation.bed?.bed_number })}
                  </p>
                  {myAllocation.bed?.room?.dormitory?.address && (
                    <p className="text-xs mt-0.5" style={{ color: "hsl(var(--nx-t4))" }}>
                      {myAllocation.bed.room.dormitory.address}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-xl nx-accent-cyan flex items-center justify-center flex-shrink-0">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold tracking-wide" style={{ color: "hsl(var(--nx-t4))" }}>
                    {t('dormitoryPage.allocationDate')}
                  </p>
                  <p className="font-bold text-sm" style={{ color: "hsl(var(--nx-t1))" }}>
                    {format(new Date(myAllocation.start_date), "dd MMMM yyyy")}
                  </p>
                </div>
              </div>
            </div>

            <div
              className="rounded-xl p-4 space-y-2.5"
              style={{ background: "hsl(var(--nx-overlay) / 0.5)", border: "1px solid hsl(var(--nx-line))" }}
            >
              <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--nx-t3))" }}>
                {t('dormitoryPage.rulesTitle')}
              </p>
              {[
                t('dormitoryPage.rule1'),
                t('dormitoryPage.rule2'),
                t('dormitoryPage.rule3'),
                t('dormitoryPage.rule4'),
              ].map((rule) => (
                <div key={rule} className="flex items-start gap-2 text-[12.5px]" style={{ color: "hsl(var(--nx-t2))" }}>
                  <CheckCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" style={{ color: "hsl(var(--nx-emerald))" }} />
                  <span>{rule}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── APPLICATION STATUS VIEW (application exists but not allocated) ─
  if (myApp && !formOpen) {
    const meta = STATUS_META[myApp.status] ?? { color: "indigo" as NxColor, icon: FileText };
    const st = APP_STATUS[myApp.status];
    const steps = [
      { label: t('dormitoryPage.stepSubmitted'),    done: true },
      { label: t('dormitoryPage.stepUnderReview'),  done: ["under_review","approved","waitlisted","allocated"].includes(myApp.status) },
      { label: t('dormitoryPage.stepApproved'),     done: ["approved","waitlisted","allocated"].includes(myApp.status) },
      { label: t('dormitoryPage.stepAllocated'),    done: myApp.status === "allocated" },
    ];

    return (
      <div className="space-y-5 max-w-6xl w-full mx-auto">
        <div className="flex items-center justify-between gap-3 nx-fade-up flex-wrap">
          <PageHeader
            icon={meta.icon}
            color={meta.color}
            title={t('dormitoryPage.applicationTitle')}
            subtitle={`№${myApp.id.slice(0, 8).toUpperCase()} аз ${format(new Date(myApp.created_at), "dd.MM.yyyy")}`}
          />
          <span className={cn("nx-badge", `nx-badge-${meta.color}`)}>{st?.label ?? myApp.status}</span>
        </div>

        {/* Step tracker */}
        <div className="nx-card p-6 nx-fade-up" style={{ animationDelay: "60ms" }}>
          <div className="flex items-center">
            {steps.map((step, i) => (
              <div key={i} className="flex items-center flex-1 last:flex-none">
                <div className="flex flex-col items-center">
                  <div
                    className="h-9 w-9 rounded-full flex items-center justify-center font-bold text-sm transition-colors"
                    style={
                      step.done
                        ? { background: "var(--gradient-primary)", color: "white" }
                        : { background: "hsl(var(--nx-overlay))", color: "hsl(var(--nx-t3))" }
                    }
                  >
                    {step.done ? <CheckCircle className="h-4 w-4" /> : i + 1}
                  </div>
                  <p
                    className="text-[10px] mt-1.5 font-semibold uppercase tracking-tight text-center w-20 leading-tight"
                    style={{ color: step.done ? "hsl(var(--nx-t2))" : "hsl(var(--nx-t4))" }}
                  >
                    {step.label}
                  </p>
                </div>
                {i < steps.length - 1 && (
                  <div
                    className="h-0.5 flex-1 mx-1 transition-colors"
                    style={{ background: steps[i + 1].done ? "hsl(var(--nx-indigo))" : "hsl(var(--nx-line))" }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Application summary */}
        <div className="nx-card p-5 space-y-3 nx-fade-up" style={{ animationDelay: "120ms" }}>
          <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--nx-t3))" }}>
            {t('dormitoryPage.appInfoTitle')}
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <p className="text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>{t('dormitoryPage.labelRoomType')}</p>
              <p className="text-sm font-semibold mt-0.5" style={{ color: "hsl(var(--nx-t1))" }}>
                {myApp.preferred_room_type ? t('dormitoryPage.roomTypeN', { n: myApp.preferred_room_type }) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>{t('dormitoryPage.labelStartDate')}</p>
              <p className="text-sm font-semibold mt-0.5" style={{ color: "hsl(var(--nx-t1))" }}>
                {myApp.desired_start_date
                  ? format(new Date(myApp.desired_start_date), "dd.MM.yyyy")
                  : "—"}
              </p>
            </div>
          </div>
          {myApp.reason && (
            <div>
              <p className="text-[10px]" style={{ color: "hsl(var(--nx-t4))" }}>{t('dormitoryPage.labelReason')}</p>
              <p className="text-[12.5px] mt-1 italic" style={{ color: "hsl(var(--nx-t3))" }}>"{myApp.reason}"</p>
            </div>
          )}
        </div>

        {/* Review notes (if any) */}
        {myApp.review_notes && (
          <div
            className="nx-card p-4 flex gap-3 nx-fade-up"
            style={{ animationDelay: "180ms", border: "1px solid hsl(var(--nx-amber) / 0.35)", background: "hsl(var(--nx-amber) / 0.05)" }}
          >
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" style={{ color: "hsl(var(--nx-amber))" }} />
            <div>
              <p className="text-sm font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{t('dormitoryPage.adminNotesLabel')}</p>
              <p className="text-[12.5px] italic mt-0.5" style={{ color: "hsl(var(--nx-t2))" }}>"{myApp.review_notes}"</p>
            </div>
          </div>
        )}

        {/* Rejection reason */}
        {myApp.status === "rejected" && myApp.rejection_reason && (
          <div
            className="nx-card p-4 flex gap-3 nx-fade-up"
            style={{ animationDelay: "200ms", border: "1px solid hsl(var(--nx-rose) / 0.35)", background: "hsl(var(--nx-rose) / 0.05)" }}
          >
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" style={{ color: "hsl(var(--nx-rose))" }} />
            <div>
              <p className="text-sm font-bold" style={{ color: "hsl(var(--nx-t1))" }}>Сабаби рад</p>
              <p className="text-[12.5px] italic mt-0.5" style={{ color: "hsl(var(--nx-t2))" }}>{myApp.rejection_reason}</p>
            </div>
          </div>
        )}

        {/* Request history */}
        {appHistory.length > 0 && (
          <div className="nx-card p-5 space-y-3 nx-fade-up" style={{ animationDelay: "220ms" }}>
            <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--nx-t3))" }}>
              Таърихи дархост
            </p>
            <div className="space-y-2">
              {appHistory.map((h) => (
                <div key={h.id} className="flex items-start gap-2.5">
                  <div className="h-2 w-2 rounded-full mt-1.5 shrink-0" style={{ background: "hsl(var(--nx-indigo))" }} />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--nx-t1))" }}>
                      {APP_STATUS[h.new_status]?.label ?? h.new_status}
                    </p>
                    <p className="text-[11px]" style={{ color: "hsl(var(--nx-t4))" }}>
                      {format(new Date(h.changed_at), "dd.MM.yyyy HH:mm")}
                      {h.review_notes ? ` · ${h.review_notes}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        {["submitted", "under_review", "approved", "waitlisted"].includes(myApp.status) && (
          <div className="text-center nx-fade-up" style={{ animationDelay: "240ms" }}>
            <Button
              variant="outline"
              disabled={cancelApp.isPending}
              onClick={() => cancelApp.mutate()}
            >
              Бекор кардани дархост
            </Button>
          </div>
        )}

        {myApp.status === "rejected" && (
          <div className="text-center nx-fade-up" style={{ animationDelay: "240ms" }}>
            <p className="text-[12.5px] mb-3" style={{ color: "hsl(var(--nx-t3))" }}>{t('dormitoryPage.reapplyText')}</p>
            <Button onClick={openForm} variant="outline">{t('dormitoryPage.reapplyBtn')}</Button>
          </div>
        )}
      </div>
    );
  }

  // ── APPLICATION FORM / INTRO ────────────────────────────────
  const p = studentFull?.profile;
  const fullName = [p?.last_name, p?.first_name, p?.middle_name].filter(Boolean).join(" ") || "—";

  return (
    <div className="space-y-5 max-w-6xl w-full mx-auto">
      <PageHeader
        icon={Home}
        color="indigo"
        title={t('dormitoryPage.title')}
        subtitle={t('dormitoryPage.newApplicationSubtitle')}
      />

      {!myApp && !formOpen ? (
        /* No application yet — show intro card */
        <div className="nx-card p-14 flex flex-col items-center justify-center gap-3 text-center nx-fade-up" style={{ animationDelay: "60ms" }}>
          <BedDouble className="h-10 w-10 opacity-20" style={{ color: "hsl(var(--nx-t3))" }} />
          <p className="text-sm font-bold" style={{ color: "hsl(var(--nx-t1))" }}>{t('dormitoryPage.noAppTitle')}</p>
          <p className="text-[12.5px] max-w-xs" style={{ color: "hsl(var(--nx-t3))" }}>
            {t('dormitoryPage.noAppDesc')}
          </p>
          <Button
            onClick={openForm}
            className="mt-2 px-8 text-white border-0 transition-transform hover:scale-[1.02] hover:text-white"
            style={{ background: "var(--gradient-primary)" }}
          >
            {t('dormitoryPage.applyBtn')}
          </Button>
        </div>
      ) : null}

      {formOpen && (
        /* ── Official application form ── */
        <div className="nx-card overflow-hidden nx-fade-up" style={{ animationDelay: "60ms" }}>

          {/* Form header — university document style */}
          <div className="p-5" style={{ background: "var(--gradient-primary)", color: "white" }}>
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 opacity-80" />
              <div>
                <p className="text-[10px] uppercase tracking-widest opacity-70 font-medium">{t('dormitoryPage.formUniversity')}</p>
                <h2 className="text-lg font-extrabold tracking-tight">{t('dormitoryPage.formTitle')}</h2>
              </div>
            </div>
          </div>

          <div className="divide-y" style={{ borderColor: "hsl(var(--nx-line))" }}>

            {/* Section 1: Student info (read-only) */}
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold" style={{ color: "hsl(var(--nx-t3))" }}>
                <GraduationCap className="h-4 w-4" /> {t('dormitoryPage.sectionStudent')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs" style={{ color: "hsl(var(--nx-t3))" }}>{t('dormitoryPage.labelFullName')}</Label>
                  <p
                    className="mt-1 text-sm font-semibold rounded-md px-3 py-2"
                    style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t2))" }}
                  >
                    {fullName}
                  </p>
                </div>
                <div>
                  <Label className="text-xs" style={{ color: "hsl(var(--nx-t3))" }}>{t('dormitoryPage.labelStudentId')}</Label>
                  <p
                    className="mt-1 text-sm font-mono rounded-md px-3 py-2"
                    style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t2))" }}
                  >
                    {studentFull?.profile ? (studentFull as any)?.student_id_number ?? "—" : "—"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs" style={{ color: "hsl(var(--nx-t3))" }}>{t('dormitoryPage.labelFaculty')}</Label>
                  <p
                    className="mt-1 text-sm rounded-md px-3 py-2"
                    style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t2))" }}
                  >
                    {studentFull?.faculty?.name_tg ?? "—"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs" style={{ color: "hsl(var(--nx-t3))" }}>{t('dormitoryPage.labelGroupCourse')}</Label>
                  <p
                    className="mt-1 text-sm rounded-md px-3 py-2"
                    style={{ background: "hsl(var(--nx-overlay) / 0.6)", border: "1px solid hsl(var(--nx-line))", color: "hsl(var(--nx-t2))" }}
                  >
                    {studentFull?.group?.name ?? "—"} · {studentFull?.course ? t('dormitoryPage.courseLabel', { n: studentFull.course }) : "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* Section 2: Contact */}
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold" style={{ color: "hsl(var(--nx-t3))" }}>
                <Phone className="h-4 w-4" /> {t('dormitoryPage.sectionContact')}
              </div>
              <div className="max-w-xs">
                <Label htmlFor="phone" style={{ color: "hsl(var(--nx-t2))" }}>
                  {t('dormitoryPage.labelPhone')} <span style={{ color: "hsl(var(--nx-rose))" }}>*</span>
                </Label>
                <Input
                  id="phone"
                  className={cn(
                    "mt-1 bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))]",
                    errors.phone && "border-destructive focus-visible:ring-destructive",
                  )}
                  value={phone}
                  onChange={(e) => { setPhone(e.target.value); setErrors((p) => ({ ...p, phone: "" })); }}
                  placeholder="+992 XX XXX XXXX"
                />
                {errors.phone && <p className="text-xs mt-1" style={{ color: "hsl(var(--nx-rose))" }}>{errors.phone}</p>}
              </div>
            </div>

            {/* Section 3: Application details */}
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold" style={{ color: "hsl(var(--nx-t3))" }}>
                <Users className="h-4 w-4" /> {t('dormitoryPage.sectionDetails')}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label style={{ color: "hsl(var(--nx-t2))" }}>
                    {t('dormitoryPage.labelPreferredRoom')} <span style={{ color: "hsl(var(--nx-rose))" }}>*</span>
                  </Label>
                  <Select value={preferredRoomType} onValueChange={(v) => setPreferredRoomType(v as "2" | "4")}>
                    <SelectTrigger className="mt-1 bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2">{t('dormitoryPage.room2Person')}</SelectItem>
                      <SelectItem value="4">{t('dormitoryPage.room4Person')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="startDate" style={{ color: "hsl(var(--nx-t2))" }}>
                    {t('dormitoryPage.labelEntryDate')} <span style={{ color: "hsl(var(--nx-rose))" }}>*</span>
                  </Label>
                  <Input
                    id="startDate"
                    type="date"
                    className={cn(
                      "mt-1 bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))]",
                      errors.desiredStartDate && "border-destructive",
                    )}
                    value={desiredStartDate}
                    min={format(new Date(), "yyyy-MM-dd")}
                    onChange={(e) => { setDesiredStartDate(e.target.value); setErrors((p) => ({ ...p, desiredStartDate: "" })); }}
                  />
                  {errors.desiredStartDate && <p className="text-xs mt-1" style={{ color: "hsl(var(--nx-rose))" }}>{errors.desiredStartDate}</p>}
                </div>
              </div>

              <div>
                <Label htmlFor="reason" style={{ color: "hsl(var(--nx-t2))" }}>
                  {t('dormitoryPage.labelReasonFull')} <span style={{ color: "hsl(var(--nx-rose))" }}>*</span>
                  <span className="text-xs ml-1 font-normal" style={{ color: "hsl(var(--nx-t4))" }}>{t('dormitoryPage.reasonHint')}</span>
                </Label>
                <Textarea
                  id="reason"
                  className={cn(
                    "mt-1 resize-none bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))]",
                    errors.reason && "border-destructive focus-visible:ring-destructive",
                  )}
                  rows={4}
                  value={reason}
                  onChange={(e) => { setReason(e.target.value); setErrors((p) => ({ ...p, reason: "" })); }}
                  placeholder={t('dormitoryPage.reasonPlaceholder')}
                />
                {errors.reason && <p className="text-xs mt-1" style={{ color: "hsl(var(--nx-rose))" }}>{errors.reason}</p>}
                <p className="text-xs mt-1 text-right" style={{ color: "hsl(var(--nx-t4))" }}>
                  {t('dormitoryPage.charCount', { n: reason.length })}
                </p>
              </div>
            </div>

            {/* Section 4: Extra notes (optional) */}
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold" style={{ color: "hsl(var(--nx-t3))" }}>
                <FileText className="h-4 w-4" /> {t('dormitoryPage.sectionExtra')}
                <span className="normal-case font-normal" style={{ color: "hsl(var(--nx-t4))" }}>{t('dormitoryPage.optionalLabel')}</span>
              </div>
              <Textarea
                className="resize-none bg-[hsl(var(--nx-overlay)/0.6)] border-[hsl(var(--nx-line))] text-[hsl(var(--nx-t1))]"
                rows={2}
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder={t('dormitoryPage.extraPlaceholder')}
              />
            </div>

            {/* Disclaimer */}
            <div className="px-5 py-3" style={{ background: "hsl(var(--nx-overlay) / 0.5)" }}>
              <p className="text-[11px] leading-relaxed" style={{ color: "hsl(var(--nx-t4))" }}>
                {t('dormitoryPage.disclaimer')}
              </p>
            </div>

            {/* Actions */}
            <div className="p-5 flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
              {myApp?.status !== "rejected" && (
                <Button
                  variant="outline"
                  onClick={() => { setFormOpen(false); setErrors({}); }}
                >
                  {t('dormitoryPage.cancelBtn')}
                </Button>
              )}
              <Button
                className="min-w-[140px] text-white border-0 transition-transform hover:scale-[1.02] hover:text-white disabled:opacity-50"
                style={{ background: "var(--gradient-primary)" }}
                onClick={() => submitApp.mutate()}
                disabled={submitApp.isPending}
              >
                {submitApp.isPending ? t('dormitoryPage.submittingBtn') : t('dormitoryPage.submitBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
