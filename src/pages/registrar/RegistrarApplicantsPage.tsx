import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { logAudit } from "@/lib/auditLog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";
import {
  UserPlus, Users, ClipboardCheck, CheckCircle2, XCircle, GraduationCap,
  Search, Loader2, KeyRound, ExternalLink,
} from "lucide-react";
import { toast } from "sonner";

type Applicant = {
  id: string;
  full_name: string;
  birth_date: string | null;
  national_id: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  desired_faculty_id: string | null;
  desired_program: string | null;
  education_level: string | null;
  previous_school: string | null;
  exam_score: number | null;
  status: string;
  applied_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  decision_reason: string | null;
  assigned_group_id: string | null;
  assigned_department_id: string | null;
  converted_student_id: string | null;
  notes: string | null;
  faculty?: { name_tg: string } | null;
};

const STATUS_TABS = [
  { value: "", label: "Ҳама" },
  { value: "pending", label: "Дар интизор" },
  { value: "under_review", label: "Дар баррасӣ" },
  { value: "accepted", label: "Қабулшуда" },
  { value: "rejected", label: "Радшуда" },
  { value: "enrolled", label: "Сабтшуда" },
];

const statusLabel = (s: string) =>
  ({ pending: "Дар интизор", under_review: "Дар баррасӣ", accepted: "Қабулшуда", rejected: "Радшуда", enrolled: "Сабтшуда" }[s] ?? s);

const statusStyle = (s: string): { background: string; color: string } => ({
  pending:      { background: "hsl(var(--muted))",         color: "hsl(var(--muted-foreground))" },
  under_review: { background: "hsl(38 92% 50% / 0.12)",    color: "hsl(38 84% 38%)" },
  accepted:     { background: "hsl(160 70% 36% / 0.12)",   color: "hsl(160 68% 30%)" },
  rejected:     { background: "hsl(0 78% 52% / 0.1)",      color: "hsl(0 72% 44%)" },
  enrolled:     { background: "hsl(217 91% 60% / 0.12)",   color: "hsl(217 80% 48%)" },
}[s] ?? { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" });

const emptyApplicant = {
  full_name: "", birth_date: "", national_id: "", phone: "", email: "", address: "",
  desired_faculty_id: "", desired_program: "", education_level: "bachelor",
  previous_school: "", exam_score: "", notes: "",
};

const emptyEnroll = {
  email: "", first_name: "", last_name: "", middle_name: "", phone: "",
  student_id_number: "", group_id: "", faculty_id: "", department_id: "",
  course: 1, study_form: "full_time", funding_type: "budget",
  admission_year: new Date().getFullYear(), education_level: "bachelor",
};

export default function RegistrarApplicantsPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyApplicant);
  const [saving, setSaving] = useState(false);

  const [decisionTarget, setDecisionTarget] = useState<Applicant | null>(null);
  const [decisionKind, setDecisionKind] = useState<"accept" | "reject" | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [decisionBusy, setDecisionBusy] = useState(false);

  const [enrollTarget, setEnrollTarget] = useState<Applicant | null>(null);
  const [enrollForm, setEnrollForm] = useState(emptyEnroll);
  const [enrolling, setEnrolling] = useState(false);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);

  const { data: applicants = [], isLoading } = useQuery({
    queryKey: ["applicants", statusFilter],
    queryFn: async () => {
      let q = supabase.from("applicants").select("*, faculty:faculties(name_tg)").order("applied_at", { ascending: false });
      if (statusFilter) q = q.eq("status", statusFilter);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as Applicant[];
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["applicants-faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["applicants-groups"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null).eq("is_active", true);
      return data ?? [];
    },
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["applicants-departments"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null);
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return applicants;
    return applicants.filter((a) =>
      a.full_name.toLowerCase().includes(q) ||
      (a.national_id ?? "").toLowerCase().includes(q) ||
      (a.email ?? "").toLowerCase().includes(q) ||
      (a.faculty?.name_tg ?? "").toLowerCase().includes(q)
    );
  }, [applicants, search]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const a of applicants) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [applicants]);

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const setE = (k: string, v: any) => setEnrollForm((f) => ({ ...f, [k]: v }));

  const submitApplicant = async () => {
    if (!form.full_name.trim()) { toast.error("Ном ҳатмист"); return; }
    setSaving(true);
    try {
      const { data, error } = await supabase.from("applicants").insert({
        full_name: form.full_name,
        birth_date: form.birth_date || null,
        national_id: form.national_id || null,
        phone: form.phone || null,
        email: form.email || null,
        address: form.address || null,
        desired_faculty_id: form.desired_faculty_id || null,
        desired_program: form.desired_program || null,
        education_level: form.education_level || null,
        previous_school: form.previous_school || null,
        exam_score: form.exam_score ? Number(form.exam_score) : null,
        notes: form.notes || null,
        status: "pending",
      }).select("id").single();
      if (error) throw error;
      await logAudit({ action: "applicant_created", resource_type: "applicant", resource_id: data.id, details: { full_name: form.full_name } });
      toast.success("Довталаб сабт шуд");
      setCreateOpen(false);
      setForm(emptyApplicant);
      qc.invalidateQueries({ queryKey: ["applicants"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    } finally { setSaving(false); }
  };

  const takeToReview = async (a: Applicant) => {
    try {
      const { error } = await supabase.rpc("set_applicant_status" as any, { p_applicant_id: a.id, p_status: "under_review" });
      if (error) throw error;
      await logAudit({ action: "applicant_under_review", resource_type: "applicant", resource_id: a.id });
      toast.success("Ба баррасӣ гирифта шуд");
      qc.invalidateQueries({ queryKey: ["applicants"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    }
  };

  const openDecision = (a: Applicant, kind: "accept" | "reject") => {
    setDecisionTarget(a);
    setDecisionKind(kind);
    setDecisionReason("");
  };

  const submitDecision = async () => {
    if (!decisionTarget || !decisionKind) return;
    if (decisionKind === "reject" && !decisionReason.trim()) {
      toast.error("Сабаби рад ҳатмист"); return;
    }
    setDecisionBusy(true);
    try {
      const newStatus = decisionKind === "accept" ? "accepted" : "rejected";
      const { error } = await supabase.rpc("set_applicant_status" as any, {
        p_applicant_id: decisionTarget.id, p_status: newStatus, p_reason: decisionReason || null,
      });
      if (error) throw error;
      await logAudit({
        action: `applicant_${newStatus}`, resource_type: "applicant", resource_id: decisionTarget.id,
        details: { reason: decisionReason || null },
      });
      toast.success(decisionKind === "accept" ? "Довталаб қабул шуд" : "Довталаб рад шуд");
      setDecisionTarget(null);
      setDecisionKind(null);
      qc.invalidateQueries({ queryKey: ["applicants"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    } finally { setDecisionBusy(false); }
  };

  const openEnroll = (a: Applicant) => {
    const [last_name = "", first_name = "", middle_name = ""] = a.full_name.split(" ");
    setEnrollTarget(a);
    setEnrollForm({
      ...emptyEnroll,
      email: a.email ?? "",
      first_name, last_name, middle_name,
      phone: a.phone ?? "",
      faculty_id: a.desired_faculty_id ?? "",
      group_id: a.assigned_group_id ?? "",
      department_id: a.assigned_department_id ?? "",
      education_level: a.education_level ?? "bachelor",
    });
  };

  const filteredEnrollGroups = enrollForm.faculty_id ? (groups as any[]).filter((g) => g.faculty_id === enrollForm.faculty_id) : groups as any[];
  const filteredEnrollDepts = enrollForm.faculty_id ? (departments as any[]).filter((d) => d.faculty_id === enrollForm.faculty_id) : departments as any[];

  const submitEnroll = async () => {
    if (!enrollTarget) return;
    if (!enrollForm.email || !enrollForm.first_name || !enrollForm.last_name || !enrollForm.student_id_number || !enrollForm.group_id || !enrollForm.faculty_id) {
      toast.error("Майдонҳои ҳатмиро пур кунед"); return;
    }
    setEnrolling(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-create-student", { body: enrollForm });
      if (error) throw error;
      const result = data as { user_id: string; temp_password: string; email: string };

      const { data: studentRow, error: sErr } = await supabase.from("students").select("id").eq("user_id", result.user_id).single();
      if (sErr) throw sErr;

      const { error: rpcErr } = await supabase.rpc("set_applicant_status" as any, {
        p_applicant_id: enrollTarget.id, p_status: "enrolled",
        p_assigned_group_id: enrollForm.group_id, p_assigned_department_id: enrollForm.department_id || null,
        p_converted_student_id: studentRow.id,
      });
      if (rpcErr) throw rpcErr;

      await logAudit({
        action: "applicant_enrolled", resource_type: "applicant", resource_id: enrollTarget.id,
        details: { student_id: studentRow.id, group_id: enrollForm.group_id },
      });

      setCredentials({ email: result.email, password: result.temp_password });
      setEnrollTarget(null);
      toast.success("Донишҷӯ сабт шуд");
      qc.invalidateQueries({ queryKey: ["applicants"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    } finally { setEnrolling(false); }
  };

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Довталабон</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Аз аризаи довталаб то сабти донишҷӯ</p>
        </div>
        <Button className="h-9 px-4 rounded-xl gap-1.5 font-semibold text-[12.5px]" onClick={() => { setForm(emptyApplicant); setCreateOpen(true); }}>
          <UserPlus className="h-4 w-4" />
          Довталаби нав
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { key: "pending", label: "Дар интизор", icon: Users, color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
          { key: "under_review", label: "Дар баррасӣ", icon: ClipboardCheck, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
          { key: "accepted", label: "Қабулшуда", icon: CheckCircle2, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { key: "rejected", label: "Радшуда", icon: XCircle, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
          { key: "enrolled", label: "Сабтшуда", icon: GraduationCap, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
        ].map((s) => (
          <div key={s.key} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{counts[s.key] ?? 0}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <div className="flex gap-1.5 flex-wrap">
            {STATUS_TABS.map((o) => (
              <button
                key={o.value}
                onClick={() => setStatusFilter(o.value)}
                className={cn("px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition-all",
                  statusFilter === o.value ? "bg-primary text-primary-foreground border-primary" : "border-transparent")}
                style={statusFilter === o.value ? undefined : { color: "hsl(var(--muted-foreground))", background: "hsl(var(--muted))" }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <Input className="pl-9 h-9 w-full sm:w-[220px] rounded-xl text-[13px]" placeholder="Ном, факултет..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Довталаб ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((a) => (
              <div key={a.id} className="flex items-center gap-3.5 px-5 py-3.5 flex-wrap">
                <Avatar className="h-9 w-9 flex-shrink-0">
                  <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                    {initials(a.full_name.split(" ")[1], a.full_name.split(" ")[0])}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-[160px]">
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{a.full_name}</p>
                  <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{a.email || a.national_id || "—"}</p>
                </div>
                <div className="hidden sm:block text-[12px] font-semibold truncate max-w-[160px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {a.faculty?.name_tg || "—"}
                </div>
                <div className="hidden md:block text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {a.exam_score != null ? `Балл: ${a.exam_score}` : "—"}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <Badge className="font-semibold rounded-lg text-[10px] border-0" style={statusStyle(a.status)}>
                    {statusLabel(a.status)}
                  </Badge>

                  {a.status === "pending" && (
                    <Button size="sm" variant="outline" className="rounded-xl font-semibold text-[12px] h-8" onClick={() => takeToReview(a)}>
                      Ба баррасӣ
                    </Button>
                  )}
                  {a.status === "under_review" && (
                    <>
                      <Button size="sm" className="rounded-xl font-semibold text-[12px] h-8 gap-1" onClick={() => openDecision(a, "accept")}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Қабул
                      </Button>
                      <Button size="sm" variant="outline" className="rounded-xl font-semibold text-[12px] h-8 gap-1" style={{ color: "hsl(0 72% 44%)" }} onClick={() => openDecision(a, "reject")}>
                        <XCircle className="h-3.5 w-3.5" /> Рад
                      </Button>
                    </>
                  )}
                  {a.status === "accepted" && (
                    <Button size="sm" className="rounded-xl font-semibold text-[12px] h-8 gap-1" onClick={() => openEnroll(a)}>
                      <GraduationCap className="h-3.5 w-3.5" /> Сабти донишҷӯ
                    </Button>
                  )}
                  {a.status === "rejected" && a.decision_reason && (
                    <span className="text-[11px] max-w-[200px] truncate" style={{ color: "hsl(var(--muted-foreground))" }} title={a.decision_reason}>
                      {a.decision_reason}
                    </span>
                  )}
                  {a.status === "enrolled" && a.converted_student_id && (
                    <Link to={`/registrar/students`} className="text-[11.5px] font-semibold flex items-center gap-1" style={{ color: "hsl(217 80% 48%)" }}>
                      Донишҷӯ <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create applicant */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader><DialogTitle>Довталаби нав</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 pt-1">
            {[
              { label: "Ному насаб *", key: "full_name", full: true },
              { label: "Email", key: "email", type: "email" },
              { label: "Телефон", key: "phone" },
              { label: "Рӯзи таваллуд", key: "birth_date", type: "date" },
              { label: "Рақами шиноснома", key: "national_id" },
              { label: "Балли имтиҳон", key: "exam_score", type: "number" },
              { label: "Мактаби қаблӣ", key: "previous_school", full: true },
              { label: "Суроға", key: "address", full: true },
            ].map((f) => (
              <div key={f.key} className={f.full ? "col-span-2" : undefined}>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{f.label}</Label>
                <Input type={f.type ?? "text"} value={(form as any)[f.key]} onChange={(e) => set(f.key, e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
            ))}
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Факултети дилхоҳ</Label>
              <Select value={form.desired_faculty_id} onValueChange={(v) => set("desired_faculty_id", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>{(faculties as any[]).map((f) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дараҷаи таҳсилот</Label>
              <Select value={form.education_level} onValueChange={(v) => set("education_level", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bachelor">Бакалавр</SelectItem>
                  <SelectItem value="master">Магистр</SelectItem>
                  <SelectItem value="phd">PhD / Доктор</SelectItem>
                  <SelectItem value="specialist">Мутахассис</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Барномаи дилхоҳ</Label>
              <Input value={form.desired_program} onChange={(e) => set("desired_program", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
            </div>
            <div className="col-span-2">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Эзоҳ</Label>
              <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} className="mt-1 rounded-lg text-[13px]" rows={2} />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setCreateOpen(false)}>Бекор</Button>
            <Button className="rounded-xl gap-1.5" onClick={submitApplicant} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Сабт
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Accept/Reject decision */}
      <Dialog open={!!decisionTarget} onOpenChange={(o) => { if (!o) { setDecisionTarget(null); setDecisionKind(null); } }}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>{decisionKind === "accept" ? "Қабули довталаб" : "Радди довталаб"}</DialogTitle>
          </DialogHeader>
          <div className="pt-1">
            <p className="text-[13px] font-semibold mb-3" style={{ color: "hsl(var(--foreground))" }}>{decisionTarget?.full_name}</p>
            <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
              {decisionKind === "accept" ? "Эзоҳ (ихтиёрӣ)" : "Сабаби рад *"}
            </Label>
            <Textarea value={decisionReason} onChange={(e) => setDecisionReason(e.target.value)} className="mt-1 rounded-lg text-[13px]" rows={3} />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => { setDecisionTarget(null); setDecisionKind(null); }}>Бекор</Button>
            <Button className="rounded-xl gap-1.5" onClick={submitDecision} disabled={decisionBusy}>
              {decisionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
              Тасдиқ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Enroll */}
      <Dialog open={!!enrollTarget} onOpenChange={(o) => { if (!o) setEnrollTarget(null); }}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader><DialogTitle>Сабти донишҷӯ: {enrollTarget?.full_name}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 pt-1">
            {[
              { label: "Электронная почта *", key: "email", type: "email", full: true },
              { label: "Ном *", key: "first_name" },
              { label: "Насаб *", key: "last_name" },
              { label: "Номи падар", key: "middle_name" },
              { label: "Телефон", key: "phone" },
              { label: "Шумораи донишҷӯ *", key: "student_id_number" },
              { label: "Соли қабул *", key: "admission_year", type: "number" },
              { label: "Курс *", key: "course", type: "number" },
            ].map((f) => (
              <div key={f.key} className={f.full ? "col-span-2" : undefined}>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{f.label}</Label>
                <Input
                  type={f.type ?? "text"}
                  value={(enrollForm as any)[f.key]}
                  onChange={(e) => setE(f.key, f.type === "number" ? Number(e.target.value) : e.target.value)}
                  className="mt-1 h-9 rounded-lg text-[13px]"
                />
              </div>
            ))}
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет *</Label>
              <Select value={enrollForm.faculty_id} onValueChange={(v) => { setE("faculty_id", v); setE("group_id", ""); }}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>{(faculties as any[]).map((f) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ *</Label>
              <Select value={enrollForm.group_id} onValueChange={(v) => setE("group_id", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>{filteredEnrollGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Кафедра</Label>
              <Select value={enrollForm.department_id} onValueChange={(v) => setE("department_id", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>{filteredEnrollDepts.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шакли таҳсил</Label>
              <Select value={enrollForm.study_form} onValueChange={(v) => setE("study_form", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_time">Рӯзона</SelectItem>
                  <SelectItem value="part_time">Ғоибона</SelectItem>
                  <SelectItem value="evening">Шабона</SelectItem>
                  <SelectItem value="distance">Фосилавӣ</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Асоси маблағ</Label>
              <Select value={enrollForm.funding_type} onValueChange={(v) => setE("funding_type", v)}>
                <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="budget">Буҷетӣ</SelectItem>
                  <SelectItem value="contract">Шартномавӣ</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setEnrollTarget(null)}>Бекор</Button>
            <Button className="rounded-xl gap-1.5" onClick={submitEnroll} disabled={enrolling}>
              {enrolling && <Loader2 className="h-4 w-4 animate-spin" />}
              Сабт кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Credentials after enroll */}
      {credentials && (
        <Dialog open={!!credentials} onOpenChange={() => setCredentials(null)}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
                Муваффақ! Маълумоти вуруд
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-1">
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯро ба ин маълумот огоҳ кунед:</p>
              <div className="rounded-xl p-4 space-y-2 font-mono text-[13px]" style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}>
                <div><span style={{ color: "hsl(var(--muted-foreground))" }}>Email: </span><strong>{credentials.email}</strong></div>
                <div><span style={{ color: "hsl(var(--muted-foreground))" }}>Парол: </span><strong>{credentials.password}</strong></div>
              </div>
              <p className="text-[11.5px] font-semibold" style={{ color: "hsl(38 84% 38%)" }}>Паролро пас аз вуруди аввал иваз кунед.</p>
            </div>
            <DialogFooter>
              <Button className="rounded-xl" onClick={() => setCredentials(null)}>Фаҳмидам</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
