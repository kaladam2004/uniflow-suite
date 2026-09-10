import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft, Users2, Hash, ChevronRight, Users, RefreshCw,
  Edit2, Check, Loader2, Search, ExternalLink, Building2,
  GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn, initials } from "@/lib/utils";
import { useGroupDetail } from "@/hooks/useGroupDetail";
import { useEnumLabels } from "@/lib/enums";

// ─── Course palette ───────────────────────────────────────────────────────────

const COURSE_PALETTE: Record<number, { bg: string; color: string; border: string }> = {
  1: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  2: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  3: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  4: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  5: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  6: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
};

const STATUS_LABEL: Record<string, { label: string; bg: string; color: string }> = {
  active:         { label: "Фаъол",      bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  graduated:      { label: "Хатм кард",  bg: "hsl(217 91% 60% / 0.1)",  color: "hsl(217 80% 48%)" },
  expelled:       { label: "Хориҷ шуд",  bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)"   },
  academic_leave: { label: "Таътил",     bg: "hsl(38 92% 50% / 0.1)",   color: "hsl(38 84% 38%)"  },
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface Group {
  id: string; code: string; name: string;
  course: number; enrollment_year: number | null;
  is_active: boolean; faculty_id: string;
  curator_id: string | null;
  created_at: string;
}
interface Faculty { id: string; name_tg: string; code: string }
interface Curator  { user_id: string; first_name: string | null; last_name: string | null; email: string | null }
interface Student  {
  id: string; user_id: string; student_id_number: string;
  first_name: string | null; last_name: string | null; email: string | null;
  course: number; status: string; gpa: number | null;
}

// ─── GroupDetailPage ──────────────────────────────────────────────────────────

export default function GroupDetailPage() {
  const { id }             = useParams<{ id: string }>();
  const navigate           = useNavigate();
  const { user: authUser } = useAuth();
  const labels             = useEnumLabels();

  const { grp, faculty, curator, students, loading, notFound, reload: load } = useGroupDetail(id);
  const [search,   setSearch]   = useState("");

  // Edit dialog
  const [dlgOpen, setDlgOpen] = useState(false);
  const [form,    setForm]    = useState({
    name: "", code: "", course: "1", enrollment_year: "", is_active: true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (notFound) navigate(-1); }, [notFound, navigate]);
  useEffect(() => {
    if (grp) {
      setForm({
        name: grp.name, code: grp.code, course: String(grp.course),
        enrollment_year: grp.enrollment_year ? String(grp.enrollment_year) : "",
        is_active: grp.is_active,
      });
    }
  }, [grp]);

  const save = async () => {
    if (!form.name || !form.code) { toast.error("Ном ва кодро ворид кунед"); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from("groups").update({
        name: form.name, code: form.code.toUpperCase(), course: +form.course,
        enrollment_year: form.enrollment_year ? +form.enrollment_year : null,
        is_active: form.is_active,
      }).eq("id", id!);
      if (error) throw error;
      await logAudit({ action: "group.updated", resource_type: "groups",
        resource_id: id, details: form, user_id: authUser?.id });
      toast.success("Гурӯҳ навсозӣ шуд");
      setDlgOpen(false);
      void load();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const filteredStudents = students.filter((s) => {
    const q = search.toLowerCase();
    return `${s.last_name ?? ""} ${s.first_name ?? ""} ${s.student_id_number}`.toLowerCase().includes(q);
  });

  if (loading) {
    return (
      <div className="space-y-5 w-full">
        <Skeleton className="h-9 w-64 rounded-xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (!grp) return null;

  const a = COURSE_PALETTE[grp.course] ?? COURSE_PALETTE[1];
  const activeCount = students.filter((s) => s.status === "active").length;
  const avgGpa = students.filter((s) => s.gpa !== null).reduce((sum, s, _, arr) =>
    sum + (s.gpa ?? 0) / arr.length, 0);

  return (
    <>
      <div className="space-y-5 w-full">

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 flex-wrap text-[12.5px]">
          <button type="button"
            onClick={() => navigate("/super-admin/faculties")}
            className="px-3 py-1.5 rounded-xl hover:bg-[hsl(var(--accent))] transition-colors"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <ArrowLeft className="h-4 w-4 inline mr-1" />Факултетҳо
          </button>
          {faculty && (
            <>
              <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <button type="button"
                onClick={() => navigate(`/super-admin/faculties/${grp.faculty_id}`)}
                className="px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] font-medium"
                style={{ color: "hsl(var(--muted-foreground))" }}>
                {faculty.name_tg}
              </button>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{grp.name}</span>
        </div>

        {/* Header */}
        <div
          className="flex items-start justify-between gap-5 p-6 rounded-2xl flex-wrap"
          style={{ background: "hsl(var(--card))", border: `1px solid ${a.border}`, boxShadow: `0 2px 20px ${a.bg}` }}
        >
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 flex items-center justify-center rounded-2xl flex-shrink-0"
              style={{ background: a.bg }}>
              <Users2 style={{ width: 22, height: 22, color: a.color }} strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-[20px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{grp.name}</h1>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                  style={{ background: a.bg, color: a.color }}>
                  <Hash className="h-2.5 w-2.5" />{grp.code}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                  style={{ background: a.bg, color: a.color }}>
                  {grp.course}-курс
                </span>
                {grp.enrollment_year && (
                  <span className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {grp.enrollment_year} — {grp.enrollment_year + 4} й.
                  </span>
                )}
                {!grp.is_active && (
                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                    style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
                    Ғайрифаъол
                  </span>
                )}
              </div>

              {/* Curator */}
              {curator ? (
                <div className="flex items-center gap-2 mt-2.5">
                  <Avatar className="h-6 w-6 rounded-lg flex-shrink-0">
                    <AvatarFallback className="rounded-lg text-[9px] font-bold"
                      style={{ background: a.bg, color: a.color }}>
                      {initials(curator.last_name, curator.first_name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Куратор: <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {curator.last_name} {curator.first_name}
                    </span>
                  </span>
                </div>
              ) : (
                <p className="text-[11.5px] mt-2"
                  style={{ color: "hsl(38 84% 38%)" }}>
                  ⚠ Куратор таъин нашудааст
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button size="sm" variant="outline" onClick={() => setDlgOpen(true)}
              className="h-9 rounded-xl text-[12.5px] gap-1.5">
              <Edit2 className="h-3.5 w-3.5" /> Таҳрир
            </Button>
            <Button size="sm" variant="outline" onClick={() => void load()}
              className="h-9 w-9 rounded-xl p-0">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: Users,   label: "Донишҷӯён",  value: students.length,  hint: `${activeCount} фаъол` },
            { icon: GraduationCap, label: "Курс",  value: `${grp.course}-к`, hint: `${grp.enrollment_year ?? "—"} й. қабул` },
            { icon: Building2, label: "Ўртача GPA", value: students.length > 0 ? avgGpa.toFixed(2) : "—", hint: "Фаъол донишҷӯён" },
          ].map((s) => (
            <div key={s.label}
              className="flex flex-col gap-2 p-4 rounded-2xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                <s.icon style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[22px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                  {s.value}
                </p>
                <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                <p className="text-[10.5px]" style={{ color: a.color }}>{s.hint}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Students tab */}
        <Tabs defaultValue="students">
          <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full justify-start"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <TabsTrigger value="students"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">
              Донишҷӯён
              <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md"
                style={{ background: a.bg, color: a.color }}>{students.length}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="students" className="mt-5 space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none"
                    style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input type="text" placeholder="Ном ё рақами донишҷӯ..."
                    value={search} onChange={(e) => setSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                    style={{ color: "hsl(var(--foreground))" }} />
                </div>
              </div>
              <p className="text-[12px] flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                {filteredStudents.length}/{students.length}
              </p>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="py-14 flex flex-col items-center gap-3">
                <div className="h-14 w-14 rounded-2xl flex items-center justify-center"
                  style={{ background: "hsl(var(--muted))" }}>
                  <Users className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  {search ? "Донишҷӯ ёфт нашуд" : "Донишҷӯён мавҷуд нестанд"}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl" style={{ border: "1px solid hsl(var(--border))" }}>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>#</th>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Тамос</th>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Шакл ва Намуд</th>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-center" style={{ color: "hsl(var(--muted-foreground))" }}>GPA</th>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-right" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                    {filteredStudents.map((s, i) => {
                      const name = `${s.last_name ?? ""} ${s.first_name ?? ""}`.trim() || s.email || "Донишҷӯ";
                      const st   = STATUS_LABEL[s.status] ?? { label: s.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
                      return (
                        <tr key={s.id}
                          className="group transition-colors"
                          onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                        >
                          <td className="px-5 py-3">
                            <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</span>
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3.5">
                              <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                                <AvatarFallback className="rounded-xl text-[11px] font-bold"
                                  style={{ background: a.bg, color: a.color }}>
                                  {initials(s.last_name, s.first_name)}
                                </AvatarFallback>
                              </Avatar>
                              <Link to={`/super-admin/students/${s.user_id}`} className="min-w-[170px] hover:underline block cursor-pointer">
                                <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                                  {name}
                                </p>
                                <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                                  {s.student_id_number}
                                </p>
                              </Link>
                            </div>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              {s.phone && <span className="text-[11.5px] font-medium" style={{ color: "hsl(var(--foreground))" }}>{s.phone}</span>}
                              {s.email && <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.email}</span>}
                              {!s.phone && !s.email && <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>—</span>}
                            </div>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              {s.study_form && (
                                <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-lg inline-block w-fit" style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
                                  {labels.studyForm(s.study_form as Parameters<typeof labels.studyForm>[0])}
                                </span>
                              )}
                              {s.funding_type && (
                                <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                                  {labels.fundingType(s.funding_type as Parameters<typeof labels.fundingType>[0])}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap text-center">
                            {s.gpa !== null ? (
                              <span className="text-[12px] font-bold tabular-nums"
                                style={{ color: s.gpa >= 3.5 ? "hsl(160 68% 30%)" : s.gpa >= 2.5 ? a.color : "hsl(0 72% 44%)" }}>
                                {s.gpa.toFixed(2)}
                              </span>
                            ) : <span className="text-[12px] font-bold tabular-nums text-muted-foreground">—</span>}
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-3">
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0"
                                style={{ background: st.bg, color: st.color }}>{st.label}</span>
                              <Link to={`/super-admin/students/${s.user_id}`}>
                                <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                                  style={{ color: "hsl(var(--primary))" }} />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit dialog */}
      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                <Edit2 className="h-5 w-5" style={{ color: a.color }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">Таҳрири гурӯҳ</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Ном <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код</Label>
                <Input value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Курс</Label>
                <Select value={form.course} onValueChange={(v) => setForm({ ...form, course: v })}>
                  <SelectTrigger className="h-10 rounded-xl text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[1,2,3,4,5,6].map((c) => <SelectItem key={c} value={String(c)}>{c}-курс</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Соли қабул
                </Label>
                <Input type="number" value={form.enrollment_year}
                  onChange={(e) => setForm({ ...form, enrollment_year: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" />
              </div>
            </div>
            <div className="flex items-center justify-between px-4 py-3 rounded-xl"
              style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
              <p className="text-[13px] font-medium" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ фаъол аст</p>
              <button type="button"
                onClick={() => setForm({ ...form, is_active: !form.is_active })}
                className="relative h-6 w-11 rounded-full transition-colors flex-shrink-0"
                style={{ background: form.is_active ? "hsl(160 68% 30%)" : "hsl(var(--muted))" }}>
                <span className={cn("absolute top-0.5 h-5 w-5 rounded-full shadow transition-transform",
                  form.is_active ? "left-5" : "left-0.5")} style={{ background: "#fff" }} />
              </button>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setDlgOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={save} disabled={saving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Захира кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
