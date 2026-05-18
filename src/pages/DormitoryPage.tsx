import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Home, CheckCircle, Clock, BedDouble, AlertTriangle, FileText,
  Phone, GraduationCap, Users, CalendarDays, BadgeCheck,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

// ── Status config ──────────────────────────────────────────────
const APP_STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  submitted:    "secondary",
  under_review: "outline",
  approved:     "default",
  rejected:     "destructive",
  waitlisted:   "outline",
  allocated:    "default",
};

// ── Phone validator ──────────────────────────────────────────
const PHONE_RE = /^\+?[0-9\s\-()]{7,18}$/;

export default function DormitoryPage() {
  const { t } = useTranslation();
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isStudent = hasAnyRole(["student"]);

  const APP_STATUS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    submitted:    { label: t('dormitoryPage.statusSubmitted'),    variant: APP_STATUS_VARIANTS.submitted },
    under_review: { label: t('dormitoryPage.statusUnderReview'),  variant: APP_STATUS_VARIANTS.under_review },
    approved:     { label: t('dormitoryPage.statusApproved'),     variant: APP_STATUS_VARIANTS.approved },
    rejected:     { label: t('dormitoryPage.statusRejected'),     variant: APP_STATUS_VARIANTS.rejected },
    waitlisted:   { label: t('dormitoryPage.statusWaitlisted'),   variant: APP_STATUS_VARIANTS.waitlisted },
    allocated:    { label: t('dormitoryPage.statusAllocated'),    variant: APP_STATUS_VARIANTS.allocated },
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
        .select("id, status, reason, review_notes, preferred_room_type, desired_start_date, created_at")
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

      const { data: ay } = await supabase
        .from("academic_years")
        .select("id")
        .eq("is_current", true)
        .maybeSingle();

      const { error } = await supabase.from("dorm_applications").insert({
        student_id: studentFull!.id,
        academic_year_id: ay?.id ?? null,
        reason: reason.trim(),
        phone: phone.trim(),
        preferred_room_type: Number(preferredRoomType) as any,
        desired_start_date: desiredStartDate || null,
        extra_notes: extraNotes.trim() || null,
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
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
            <Home className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">{t('dormitoryPage.title')}</h1>
            <p className="text-sm text-muted-foreground">{t('dormitoryPage.currentAllocationSubtitle')}</p>
          </div>
        </div>

        <Card className="border-none shadow-md bg-gradient-to-br from-indigo-50 to-white overflow-hidden relative">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500 rounded-l" />
          <CardHeader className="pb-2 pl-6">
            <div className="flex items-center gap-2 text-indigo-600 font-bold uppercase tracking-wider text-xs">
              <BadgeCheck className="h-4 w-4" /> {t('dormitoryPage.confirmedBadge')}
            </div>
          </CardHeader>
          <CardContent className="pl-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                    <BedDouble className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-bold tracking-tight">{t('dormitoryPage.dormAndRoom')}</p>
                    <p className="font-extrabold text-lg leading-tight">{myAllocation.bed?.room?.dormitory?.name}</p>
                    <p className="text-sm text-indigo-600 font-medium">
                      {t('dormitoryPage.roomLabel', { n: myAllocation.bed?.room?.room_number })}
                      {myAllocation.bed?.room?.floor ? ` (${t('dormitoryPage.floorLabel', { n: myAllocation.bed.room.floor })})` : ""}
                      {" · "}
                      {t('dormitoryPage.bedLabel', { n: myAllocation.bed?.bed_number })}
                    </p>
                    {myAllocation.bed?.room?.dormitory?.address && (
                      <p className="text-xs text-muted-foreground mt-0.5">{myAllocation.bed.room.dormitory.address}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-bold tracking-tight">{t('dormitoryPage.allocationDate')}</p>
                    <p className="font-bold">{format(new Date(myAllocation.start_date), "dd MMMM yyyy")}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white/70 rounded-xl p-4 border border-indigo-100 space-y-2.5">
                <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">{t('dormitoryPage.rulesTitle')}</p>
                {[
                  t('dormitoryPage.rule1'),
                  t('dormitoryPage.rule2'),
                  t('dormitoryPage.rule3'),
                  t('dormitoryPage.rule4'),
                ].map((rule) => (
                  <div key={rule} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <span>{rule}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── APPLICATION STATUS VIEW (application exists but not allocated) ─
  if (myApp && !formOpen) {
    const st = APP_STATUS[myApp.status];
    const steps = [
      { label: t('dormitoryPage.stepSubmitted'),    done: true },
      { label: t('dormitoryPage.stepUnderReview'),  done: ["under_review","approved","waitlisted","allocated"].includes(myApp.status) },
      { label: t('dormitoryPage.stepApproved'),     done: ["approved","waitlisted","allocated"].includes(myApp.status) },
      { label: t('dormitoryPage.stepAllocated'),    done: myApp.status === "allocated" },
    ];

    return (
      <div className="max-w-2xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold">{t('dormitoryPage.applicationTitle')}</h1>
              <p className="text-sm text-muted-foreground">
                №{myApp.id.slice(0, 8).toUpperCase()} аз{" "}
                {format(new Date(myApp.created_at), "dd.MM.yyyy")}
              </p>
            </div>
          </div>
          <Badge variant={st?.variant ?? "secondary"} className="h-7 px-3 text-xs font-bold">
            {st?.label ?? myApp.status}
          </Badge>
        </div>

        {/* Step tracker */}
        <Card className="border-none shadow-sm">
          <CardContent className="pt-6">
            <div className="flex items-center">
              {steps.map((step, i) => (
                <div key={i} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center">
                    <div className={`h-9 w-9 rounded-full flex items-center justify-center font-bold text-sm transition-colors
                      ${step.done ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground"}`}>
                      {step.done ? <CheckCircle className="h-4 w-4" /> : i + 1}
                    </div>
                    <p className="text-[10px] mt-1.5 font-semibold uppercase tracking-tight text-center w-20 leading-tight">
                      {step.label}
                    </p>
                  </div>
                  {i < steps.length - 1 && (
                    <div className={`h-0.5 flex-1 mx-1 transition-colors
                      ${steps[i + 1].done ? "bg-indigo-600" : "bg-muted"}`} />
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Application summary */}
        <Card className="border-none shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-muted-foreground uppercase tracking-wide">{t('dormitoryPage.appInfoTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              <div>
                <p className="text-xs text-muted-foreground">{t('dormitoryPage.labelRoomType')}</p>
                <p className="font-medium">{myApp.preferred_room_type ? t('dormitoryPage.roomTypeN', { n: myApp.preferred_room_type }) : "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('dormitoryPage.labelStartDate')}</p>
                <p className="font-medium">
                  {myApp.desired_start_date
                    ? format(new Date(myApp.desired_start_date), "dd.MM.yyyy")
                    : "—"}
                </p>
              </div>
            </div>
            {myApp.reason && (
              <div>
                <p className="text-xs text-muted-foreground">{t('dormitoryPage.labelReason')}</p>
                <p className="text-sm mt-0.5 text-muted-foreground italic">"{myApp.reason}"</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Review notes (if any) */}
        {myApp.review_notes && (
          <Card className="border-none bg-amber-50 shadow-sm">
            <CardContent className="pt-4 flex gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-900">{t('dormitoryPage.adminNotesLabel')}</p>
                <p className="text-sm text-amber-800 italic mt-0.5">"{myApp.review_notes}"</p>
              </div>
            </CardContent>
          </Card>
        )}

        {myApp.status === "rejected" && (
          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-3">{t('dormitoryPage.reapplyText')}</p>
            <Button onClick={openForm} variant="outline">{t('dormitoryPage.reapplyBtn')}</Button>
          </div>
        )}
      </div>
    );
  }

  // ── APPLICATION FORM ───────────────────────────────────────
  const p = studentFull?.profile;
  const fullName = [p?.last_name, p?.first_name, p?.middle_name].filter(Boolean).join(" ") || "—";

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-6">

      {/* Page header */}
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
          <Home className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t('dormitoryPage.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('dormitoryPage.newApplicationSubtitle')}</p>
        </div>
      </div>

      {!myApp ? (
        /* No application yet — show intro card */
        <Card className="border-none shadow-sm text-center py-10">
          <CardContent>
            <BedDouble className="h-14 w-14 mx-auto text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-bold mb-1">{t('dormitoryPage.noAppTitle')}</h3>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto mb-6">
              {t('dormitoryPage.noAppDesc')}
            </p>
            <Button onClick={openForm} className="bg-indigo-600 hover:bg-indigo-700 px-8">
              {t('dormitoryPage.applyBtn')}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {(formOpen || (!myApp)) && formOpen && (
        /* ── Official application form ── */
        <div className="space-y-0">

          {/* Form header — university document style */}
          <div className="rounded-t-xl border border-b-0 bg-gradient-to-r from-indigo-700 to-indigo-600 text-white p-5">
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 opacity-80" />
              <div>
                <p className="text-xs uppercase tracking-widest opacity-70 font-medium">{t('dormitoryPage.formUniversity')}</p>
                <h2 className="text-lg font-extrabold tracking-tight">{t('dormitoryPage.formTitle')}</h2>
              </div>
            </div>
          </div>

          <div className="rounded-b-xl border border-t-0 bg-white dark:bg-card shadow-md divide-y">

            {/* Section 1: Student info (read-only) */}
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground font-bold">
                <GraduationCap className="h-4 w-4" /> {t('dormitoryPage.sectionStudent')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-muted-foreground">{t('dormitoryPage.labelFullName')}</Label>
                  <p className="mt-1 text-sm font-semibold border rounded-md px-3 py-2 bg-muted/40 text-muted-foreground">
                    {fullName}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{t('dormitoryPage.labelStudentId')}</Label>
                  <p className="mt-1 text-sm font-mono border rounded-md px-3 py-2 bg-muted/40 text-muted-foreground">
                    {studentFull?.profile ? (studentFull as any)?.student_id_number ?? "—" : "—"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{t('dormitoryPage.labelFaculty')}</Label>
                  <p className="mt-1 text-sm border rounded-md px-3 py-2 bg-muted/40 text-muted-foreground">
                    {studentFull?.faculty?.name_tg ?? "—"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{t('dormitoryPage.labelGroupCourse')}</Label>
                  <p className="mt-1 text-sm border rounded-md px-3 py-2 bg-muted/40 text-muted-foreground">
                    {studentFull?.group?.name ?? "—"} · {studentFull?.course ? t('dormitoryPage.courseLabel', { n: studentFull.course }) : "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* Section 2: Contact */}
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground font-bold">
                <Phone className="h-4 w-4" /> {t('dormitoryPage.sectionContact')}
              </div>
              <div className="max-w-xs">
                <Label htmlFor="phone">
                  {t('dormitoryPage.labelPhone')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="phone"
                  className={`mt-1 ${errors.phone ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  value={phone}
                  onChange={(e) => { setPhone(e.target.value); setErrors((p) => ({ ...p, phone: "" })); }}
                  placeholder="+992 XX XXX XXXX"
                />
                {errors.phone && <p className="text-xs text-destructive mt-1">{errors.phone}</p>}
              </div>
            </div>

            {/* Section 3: Application details */}
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground font-bold">
                <Users className="h-4 w-4" /> {t('dormitoryPage.sectionDetails')}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>
                    {t('dormitoryPage.labelPreferredRoom')} <span className="text-destructive">*</span>
                  </Label>
                  <Select value={preferredRoomType} onValueChange={(v) => setPreferredRoomType(v as "2" | "4")}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2">{t('dormitoryPage.room2Person')}</SelectItem>
                      <SelectItem value="4">{t('dormitoryPage.room4Person')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="startDate">
                    {t('dormitoryPage.labelEntryDate')} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="startDate"
                    type="date"
                    className={`mt-1 ${errors.desiredStartDate ? "border-destructive" : ""}`}
                    value={desiredStartDate}
                    min={format(new Date(), "yyyy-MM-dd")}
                    onChange={(e) => { setDesiredStartDate(e.target.value); setErrors((p) => ({ ...p, desiredStartDate: "" })); }}
                  />
                  {errors.desiredStartDate && <p className="text-xs text-destructive mt-1">{errors.desiredStartDate}</p>}
                </div>
              </div>

              <div>
                <Label htmlFor="reason">
                  {t('dormitoryPage.labelReasonFull')} <span className="text-destructive">*</span>
                  <span className="text-xs text-muted-foreground ml-1 font-normal">{t('dormitoryPage.reasonHint')}</span>
                </Label>
                <Textarea
                  id="reason"
                  className={`mt-1 resize-none ${errors.reason ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  rows={4}
                  value={reason}
                  onChange={(e) => { setReason(e.target.value); setErrors((p) => ({ ...p, reason: "" })); }}
                  placeholder={t('dormitoryPage.reasonPlaceholder')}
                />
                {errors.reason && <p className="text-xs text-destructive mt-1">{errors.reason}</p>}
                <p className="text-xs text-muted-foreground mt-1 text-right">
                  {t('dormitoryPage.charCount', { n: reason.length })}
                </p>
              </div>
            </div>

            {/* Section 4: Extra notes (optional) */}
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground font-bold">
                <FileText className="h-4 w-4" /> {t('dormitoryPage.sectionExtra')}
                <span className="normal-case font-normal text-muted-foreground">{t('dormitoryPage.optionalLabel')}</span>
              </div>
              <Textarea
                className="resize-none"
                rows={2}
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder={t('dormitoryPage.extraPlaceholder')}
              />
            </div>

            {/* Disclaimer */}
            <div className="px-5 py-3 bg-muted/30">
              <p className="text-[11px] text-muted-foreground leading-relaxed">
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
                className="bg-indigo-600 hover:bg-indigo-700 min-w-[140px]"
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
