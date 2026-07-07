import { useState, useCallback, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft, GraduationCap, Hash, ChevronRight, Users, BookOpen,
  Edit2, RefreshCw, Check, Loader2, Search, ExternalLink, UserCheck,
  FlaskConical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { initials } from "@/lib/utils";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

// ─── Accent ───────────────────────────────────────────────────────────────────

const PALETTE = [
  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
];

const ROLE_LABEL: Partial<Record<AppRole, string>> = {
  teacher:            "Устод",
  head_of_department: "Мудири кафедра",
};

const ROLE_BG: Partial<Record<AppRole, { bg: string; color: string }>> = {
  teacher:            { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  head_of_department: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface Dept {
  id: string; code: string; name_tg: string; name_ru: string;
  description: string | null; faculty_id: string;
  created_at: string; updated_at: string;
}
interface Faculty { id: string; code: string; name_tg: string }
interface StaffMember {
  role_id: string; user_id: string;
  first_name: string | null; last_name: string | null; email: string | null;
  role: AppRole;
}
interface Subject {
  id: string; code: string; name_tg: string; name_ru: string;
  description: string | null;
}

// ─── DepartmentDetailPage ─────────────────────────────────────────────────────

export default function DepartmentDetailPage() {
  const { id }              = useParams<{ id: string }>();
  const navigate            = useNavigate();
  const { user: authUser }  = useAuth();

  const [dept,     setDept]     = useState<Dept | null>(null);
  const [faculty,  setFaculty]  = useState<Faculty | null>(null);
  const [staff,    setStaff]    = useState<StaffMember[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [staffSearch,    setStaffSearch]    = useState("");
  const [subjectSearch,  setSubjectSearch]  = useState("");
  const [deptIdx,  setDeptIdx]  = useState(0);

  // Edit dialog
  const [dlgOpen, setDlgOpen] = useState(false);
  const [form,    setForm]    = useState({ name_tg: "", name_ru: "", code: "", description: "" });
  const [saving,  setSaving]  = useState(false);

  const a = PALETTE[deptIdx % PALETTE.length];

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      // Dept
      const { data: deptData, error: deptErr } = await supabase
        .from("departments").select("*").eq("id", id).is("deleted_at", null).single();
      if (deptErr || !deptData) { navigate(-1); return; }

      setDept(deptData as Dept);
      setForm({
        name_tg: deptData.name_tg, name_ru: deptData.name_ru,
        code: deptData.code, description: deptData.description ?? "",
      });

      // Faculty + dept index for color
      const { data: facData } = await supabase
        .from("faculties").select("id, code, name_tg").eq("id", deptData.faculty_id).single();
      setFaculty(facData as Faculty);

      const { data: allDepts } = await supabase
        .from("departments").select("id").eq("faculty_id", deptData.faculty_id)
        .is("deleted_at", null).order("code");
      const idx = (allDepts ?? []).findIndex((d) => d.id === id);
      setDeptIdx(idx >= 0 ? idx : 0);

      // ── Staff: two-step query (more reliable than nested join) ──────────────
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("id, user_id, role")
        .eq("department_id", id)
        .in("role", ["teacher", "head_of_department"] as AppRole[])
        .is("revoked_at", null);

      const userIds = (roleRows ?? []).map((r) => r.user_id);

      let profileMap: Record<string, { first_name: string | null; last_name: string | null; email: string | null }> = {};
      if (userIds.length > 0) {
        const { data: profileRows } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name, email")
          .in("user_id", userIds);
        (profileRows ?? []).forEach((p: any) => { profileMap[p.user_id] = p; });
      }

      setStaff((roleRows ?? []).map((r) => ({
        role_id: r.id, user_id: r.user_id, role: r.role as AppRole,
        first_name: profileMap[r.user_id]?.first_name ?? null,
        last_name:  profileMap[r.user_id]?.last_name  ?? null,
        email:      profileMap[r.user_id]?.email      ?? null,
      })));

      // ── Subjects ─────────────────────────────────────────────────────────────
      const { data: subjectRows } = await supabase
        .from("subjects")
        .select("id, code, name_tg, name_ru, description")
        .eq("department_id", id)
        .is("deleted_at", null)
        .order("code");
      setSubjects((subjectRows ?? []) as Subject[]);

    } catch (e: any) {
      toast.error(e.message || "Хато");
    } finally { setLoading(false); }
  }, [id, navigate]);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!form.name_tg || !form.name_ru || !form.code) { toast.error("Ҳамаи майдонҳоро пур кунед"); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from("departments").update({
        name_tg: form.name_tg, name_ru: form.name_ru,
        code: form.code.toUpperCase(), description: form.description || null,
      }).eq("id", id!);
      if (error) throw error;
      await logAudit({ action: "department.updated", resource_type: "departments",
        resource_id: id, details: form, user_id: authUser?.id });
      toast.success("Кафедра навсозӣ шуд");
      setDlgOpen(false);
      void load();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const filteredStaff    = staff.filter((s) =>
    `${s.last_name ?? ""} ${s.first_name ?? ""} ${s.email ?? ""}`.toLowerCase().includes(staffSearch.toLowerCase()));
  const filteredSubjects = subjects.filter((s) =>
    `${s.name_tg} ${s.name_ru} ${s.code}`.toLowerCase().includes(subjectSearch.toLowerCase()));

  const teachers = staff.filter((s) => s.role === "teacher");
  const hods     = staff.filter((s) => s.role === "head_of_department");

  if (loading) {
    return (
      <div className="space-y-5 w-full">
        <Skeleton className="h-9 w-48 rounded-xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (!dept) return null;

  return (
    <>
      <div className="space-y-5 w-full">

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 flex-wrap text-[12.5px]">
          <button type="button"
            onClick={() => navigate("/super-admin/departments")}
            className="px-3 py-1.5 rounded-xl hover:bg-[hsl(var(--accent))] transition-colors"
            style={{ color: "hsl(var(--muted-foreground))" }}>
            <ArrowLeft className="h-4 w-4 inline mr-1" />Кафедраҳо
          </button>
          <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <span className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dept.name_tg}</span>
        </div>

        {/* Header */}
        <div
          className="flex items-start justify-between gap-5 p-6 rounded-2xl flex-wrap"
          style={{ background: "hsl(var(--card))", border: `1px solid ${a.border}`, boxShadow: `0 2px 20px ${a.bg}` }}
        >
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 flex items-center justify-center rounded-2xl text-[15px] font-bold flex-shrink-0"
              style={{ background: a.bg, color: a.color }}>
              {dept.code.slice(0, 3).toUpperCase()}
            </div>
            <div>
              <h1 className="text-[20px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{dept.name_tg}</h1>
              <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{dept.name_ru}</p>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                  style={{ background: a.bg, color: a.color }}>
                  <Hash className="h-2.5 w-2.5" />{dept.code}
                </span>
                {faculty && (
                  <button type="button"
                    onClick={() => navigate(`/super-admin/faculties/${dept.faculty_id}`)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-lg hover:opacity-80 transition-opacity"
                    style={{ background: "hsl(var(--muted)/0.8)", color: "hsl(var(--muted-foreground))" }}>
                    <GraduationCap className="h-2.5 w-2.5" />
                    {faculty.name_tg}
                    <ExternalLink className="h-2.5 w-2.5 ml-0.5" />
                  </button>
                )}
                {dept.description && (
                  <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    · {dept.description}
                  </span>
                )}
              </div>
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
            { icon: BookOpen,    label: "Устодон",   value: teachers.length,  hint: "Таъин шуда" },
            { icon: Users,       label: "Мудирон",   value: hods.length,      hint: "Мудири кафедра" },
            { icon: FlaskConical,label: "Фанҳо",     value: subjects.length,  hint: "Дар барнома" },
          ].map((s) => (
            <div key={s.label}
              className="flex flex-col gap-2 p-4 rounded-2xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-8 w-8 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                <s.icon style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[24px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                <p className="text-[10.5px]" style={{ color: a.color }}>{s.hint}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="staff">
          <TabsList className="h-auto p-1.5 gap-1 rounded-xl w-full justify-start"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <TabsTrigger value="staff"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">
              Кормандон
              <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md"
                style={{ background: a.bg, color: a.color }}>{staff.length}</span>
            </TabsTrigger>
            <TabsTrigger value="subjects"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm">
              Фанҳо
              <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md"
                style={{ background: a.bg, color: a.color }}>{subjects.length}</span>
            </TabsTrigger>
          </TabsList>

          {/* ── Кормандон ── */}
          <TabsContent value="staff" className="mt-5 space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none"
                    style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input type="text" placeholder="Ҷустуҷӯи корманд..."
                    value={staffSearch} onChange={(e) => setStaffSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                    style={{ color: "hsl(var(--foreground))" }} />
                </div>
              </div>
              <Button size="sm" variant="outline"
                onClick={() => navigate(`/super-admin/users`)}
                className="h-10 px-4 gap-1.5 text-[12.5px] rounded-xl flex-shrink-0">
                <UserCheck className="h-3.5 w-3.5" /> Таъини нақш
              </Button>
            </div>

            {filteredStaff.length === 0 ? (
              <div className="py-14 flex flex-col items-center gap-3">
                <div className="h-14 w-14 rounded-2xl flex items-center justify-center"
                  style={{ background: "hsl(var(--muted))" }}>
                  <BookOpen className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  {staffSearch ? "Корманд ёфт нашуд" : "Кормандон таъин нашудаанд"}
                </p>
                <p className="text-[12px] text-center max-w-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Барои таъин кардани устод, дар саҳифаи корбарон нақши "teacher" дода, кафедрро интихоб кунед
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredStaff.map((m) => {
                  const name  = `${m.last_name ?? ""} ${m.first_name ?? ""}`.trim() || m.email || "Корбар";
                  const rl    = ROLE_BG[m.role] ?? { bg: a.bg, color: a.color };
                  return (
                    <div key={m.role_id}
                      className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-colors"
                      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                      onClick={() => navigate(`/super-admin/teachers/${m.user_id}`)}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${a.color}44`; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}
                    >
                      <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
                        <AvatarFallback className="rounded-xl text-[11px] font-bold"
                          style={{ background: rl.bg, color: rl.color }}>
                          {initials(m.last_name, m.first_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{name}</p>
                        <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{m.email ?? "—"}</p>
                      </div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0"
                        style={{ background: rl.bg, color: rl.color }}>
                        {ROLE_LABEL[m.role] ?? m.role}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0"
                        style={{ color: "hsl(var(--muted-foreground))" }} />
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ── Фанҳо ── */}
          <TabsContent value="subjects" className="mt-5 space-y-4">
            <div className="flex items-center gap-2 p-1.5 rounded-xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none"
                  style={{ color: "hsl(var(--muted-foreground))" }} />
                <input type="text" placeholder="Ҷустуҷӯи фан..."
                  value={subjectSearch} onChange={(e) => setSubjectSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                  style={{ color: "hsl(var(--foreground))" }} />
              </div>
            </div>

            {filteredSubjects.length === 0 ? (
              <div className="py-14 flex flex-col items-center gap-3">
                <div className="h-14 w-14 rounded-2xl flex items-center justify-center"
                  style={{ background: "hsl(var(--muted))" }}>
                  <FlaskConical className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  {subjectSearch ? "Фан ёфт нашуд" : "Фанҳо мавҷуд нестанд"}
                </p>
                <p className="text-[12px] text-center max-w-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Дар бахши "Фанҳо" фан илова кунед ва ин кафедраро интихоб намоед
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredSubjects.map((sub) => (
                  <div key={sub.id}
                    className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl transition-colors"
                    style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${a.color}44`; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}
                  >
                    <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: a.bg }}>
                      <FlaskConical style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                        {sub.name_tg}
                      </p>
                      <p className="text-[11.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
                        {sub.description ?? sub.name_ru}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold font-mono px-2 py-0.5 rounded-lg flex-shrink-0"
                      style={{ background: a.bg, color: a.color }}>{sub.code}</span>
                  </div>
                ))}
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
              <DialogTitle className="text-[15px] font-bold">Таҳрири кафедра</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи тоҷикӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input value={form.name_tg}
                  onChange={(e) => setForm({ ...form, name_tg: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код</Label>
                <Input value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase" maxLength={8} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Номи русӣ</Label>
              <Input value={form.name_ru}
                onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
                className="h-10 rounded-xl text-[13px]" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
              <Textarea value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="rounded-xl text-[13px] resize-none" rows={2} />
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
