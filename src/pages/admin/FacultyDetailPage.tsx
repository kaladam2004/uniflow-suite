import { useState, useCallback, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft, Building2, GraduationCap, Users2, BookOpen, Users,
  Plus, Edit2, Archive, MoreVertical, Search, Check,
  Loader2, RefreshCw, Hash, ChevronRight, UserCheck, X,
  ExternalLink, GraduationCap as StudentIcon,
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
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { logAudit } from "@/lib/auditLog";
import { useAuth } from "@/contexts/AuthContext";
import { cn, initials } from "@/lib/utils";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

// ─── Palette ──────────────────────────────────────────────────────────────────

const PALETTE = [
  { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)", border: "hsl(217 80% 48% / 0.3)" },
  { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)", border: "hsl(263 76% 52% / 0.3)" },
  { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 68% 30% / 0.3)" },
  { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)", border: "hsl(38  84% 38% / 0.3)"  },
  { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)", border: "hsl(346 72% 42% / 0.3)" },
  { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)", border: "hsl(187 68% 32% / 0.3)" },
  { bg: "hsl(142 64% 38% / 0.12)", color: "hsl(142 58% 30%)", border: "hsl(142 58% 30% / 0.3)" },
  { bg: "hsl(22  90% 52% / 0.12)", color: "hsl(22  82% 40%)",  border: "hsl(22  82% 40% / 0.3)"  },
];

// ─── Types ────────────────────────────────────────────────────────────────────

interface Faculty {
  id: string; code: string;
  name_tg: string; name_ru: string;
  description: string | null;
  created_at: string; updated_at: string;
}
interface Department {
  id: string; code: string;
  name_tg: string; name_ru: string;
  description: string | null; faculty_id: string;
}
interface Group {
  id: string; code: string; name: string;
  course: number; enrollment_year: number | null;
  is_active: boolean; faculty_id: string;
}
interface StaffMember {
  user_id: string;
  first_name: string | null; last_name: string | null; email: string | null;
  role: AppRole;
  dept_name?: string;
  role_entry_id: string;
}
interface Student {
  id: string; user_id: string;
  first_name: string | null; last_name: string | null; email: string | null;
  course: number; status: string;
  group_name?: string;
  student_id_number: string;
}

// ─── Course color ─────────────────────────────────────────────────────────────

const COURSE_COLOR: Record<number, { bg: string; color: string }> = {
  1: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  2: { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  3: { bg: "hsl(263 80% 60% / 0.12)", color: "hsl(263 76% 52%)" },
  4: { bg: "hsl(38  92% 50% / 0.12)", color: "hsl(38  84% 38%)"  },
  5: { bg: "hsl(346 78% 52% / 0.12)", color: "hsl(346 72% 42%)" },
  6: { bg: "hsl(187 70% 42% / 0.12)", color: "hsl(187 68% 32%)" },
};

const ROLE_LABEL: Partial<Record<AppRole, string>> = {
  teacher:            "Устод",
  head_of_department: "Мудири кафедра",
  dean:               "Декан",
  vice_dean:          "Муовини декан",
};

const STATUS_LABEL: Record<string, { label: string; bg: string; color: string }> = {
  active:      { label: "Фаъол",      bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" },
  graduated:   { label: "Хатм кард",  bg: "hsl(217 91% 60% / 0.1)",  color: "hsl(217 80% 48%)" },
  expelled:    { label: "Хориҷ шуд",  bg: "hsl(0 78% 52% / 0.1)",    color: "hsl(0 72% 44%)"   },
  academic_leave: { label: "Таътил",  bg: "hsl(38 92% 50% / 0.1)",   color: "hsl(38 84% 38%)"  },
};

// ─── DeptRow ─────────────────────────────────────────────────────────────────

function DeptRow({
  dept, accentColor, accentBg, onNavigate, onEdit, onArchive,
}: {
  dept: Department; accentColor: string; accentBg: string;
  onNavigate: () => void; onEdit: () => void; onArchive: () => void;
}) {
  return (
    <div
      className="group flex items-center gap-4 px-4 py-3.5 rounded-2xl cursor-pointer transition-all duration-150"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = `${accentColor}55`;
        e.currentTarget.style.boxShadow   = `0 2px 12px ${accentBg}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "hsl(var(--border))";
        e.currentTarget.style.boxShadow   = "";
      }}
      onClick={onNavigate}
    >
      <div
        className="h-10 w-10 flex items-center justify-center rounded-xl text-[11px] font-bold flex-shrink-0"
        style={{ background: accentBg, color: accentColor }}
      >
        {dept.code.slice(0, 3).toUpperCase()}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-[13.5px] font-semibold leading-tight truncate"
          style={{ color: "hsl(var(--foreground))" }}>{dept.name_tg}</p>
        <p className="text-[11.5px] mt-0.5 truncate" style={{ color: "hsl(var(--muted-foreground))" }}>
          {dept.name_ru}
        </p>
        {dept.description && (
          <p className="text-[11px] mt-0.5 line-clamp-1"
            style={{ color: "hsl(var(--muted-foreground)/0.7)" }}>{dept.description}</p>
        )}
      </div>

      <span
        className="hidden sm:flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0"
        style={{ background: accentBg, color: accentColor }}
      >
        <Hash className="h-2.5 w-2.5" />{dept.code}
      </span>

      {/* Arrow hint */}
      <ChevronRight className="h-4 w-4 flex-shrink-0 opacity-0 group-hover:opacity-60 transition-opacity"
        style={{ color: accentColor }} />

      <div data-stop onClick={(e) => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon"
              className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
            <DropdownMenuItem onClick={onNavigate}
              className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
              <ChevronRight className="h-3.5 w-3.5" /> Кушодан
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onEdit}
              className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
              <Edit2 className="h-3.5 w-3.5" /> Таҳрир
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onArchive}
              className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" style={{ color: "hsl(0 84% 50%)" }}>
              <Archive className="h-3.5 w-3.5" /> Архив
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

// ─── GroupCard ────────────────────────────────────────────────────────────────

function GroupCard({
  grp, facAccentColor, facAccentBg, onNavigate, onEdit, onArchive,
}: {
  grp: Group; facAccentColor: string; facAccentBg: string;
  onNavigate: () => void; onEdit: () => void; onArchive: () => void;
}) {
  const cc = COURSE_COLOR[grp.course] ?? COURSE_COLOR[1];
  return (
    <div
      className="group relative flex flex-col gap-3 p-4 rounded-2xl cursor-pointer transition-all duration-150"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = `${facAccentColor}55`;
        e.currentTarget.style.boxShadow   = `0 3px 12px ${facAccentBg}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "hsl(var(--border))";
        e.currentTarget.style.boxShadow   = "";
      }}
      onClick={onNavigate}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[14px] font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>
            {grp.name}
          </p>
          <p className="text-[10.5px] mt-0.5 font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>
            {grp.code}
          </p>
        </div>
        <div data-stop onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon"
                className="h-7 w-7 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                <MoreVertical className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
              <DropdownMenuItem onClick={onNavigate}
                className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                <ChevronRight className="h-3.5 w-3.5" /> Кушодан
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onEdit}
                className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2">
                <Edit2 className="h-3.5 w-3.5" /> Таҳрир
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onArchive}
                className="rounded-lg gap-2.5 text-[12.5px] cursor-pointer py-2" style={{ color: "hsl(0 84% 50%)" }}>
                <Archive className="h-3.5 w-3.5" /> Архив
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg"
          style={{ background: cc.bg, color: cc.color }}>
          {grp.course}-курс
        </span>
        {grp.enrollment_year && (
          <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {grp.enrollment_year} й.
          </span>
        )}
        {!grp.is_active && (
          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
            style={{ background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
            Ғайрифаъол
          </span>
        )}
      </div>

      {/* Enter arrow */}
      <div
        className="flex items-center gap-1 text-[11px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ color: facAccentColor }}
      >
        Кушодан <ChevronRight className="h-3.5 w-3.5" />
      </div>
    </div>
  );
}

// ─── StaffRow ─────────────────────────────────────────────────────────────────

function StaffRow({
  member, accentBg, accentColor, onNavigate,
}: {
  member: StaffMember; accentBg: string; accentColor: string;
  onNavigate: () => void;
}) {
  const name = `${member.last_name ?? ""} ${member.first_name ?? ""}`.trim() || member.email || "Корбар";
  return (
    <div
      className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-colors"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onClick={onNavigate}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${accentColor}44`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}
    >
      <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
        <AvatarFallback className="rounded-xl text-[11px] font-bold"
          style={{ background: accentBg, color: accentColor }}>
          {initials(member.last_name, member.first_name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold leading-tight truncate"
          style={{ color: "hsl(var(--foreground))" }}>{name}</p>
        <p className="text-[11.5px] truncate mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          {member.email ?? "—"}
          {member.dept_name && <span className="ml-2 opacity-60">· {member.dept_name}</span>}
        </p>
      </div>
      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg flex-shrink-0"
        style={{ background: accentBg, color: accentColor }}>
        {ROLE_LABEL[member.role] ?? member.role}
      </span>
      <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0"
        style={{ color: "hsl(var(--muted-foreground))" }} />
    </div>
  );
}

// ─── StudentRow ───────────────────────────────────────────────────────────────

function StudentRow({
  s, accentBg, accentColor, onNavigate,
}: {
  s: Student; accentBg: string; accentColor: string;
  onNavigate: () => void;
}) {
  const name = `${s.last_name ?? ""} ${s.first_name ?? ""}`.trim() || s.email || "Донишҷӯ";
  const st   = STATUS_LABEL[s.status] ?? { label: s.status, bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
  const cc   = COURSE_COLOR[s.course] ?? COURSE_COLOR[1];
  return (
    <div
      className="group flex items-center gap-3.5 px-4 py-3 rounded-2xl cursor-pointer transition-colors"
      style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
      onClick={onNavigate}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${accentColor}44`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; }}
    >
      <Avatar className="h-9 w-9 rounded-xl flex-shrink-0">
        <AvatarFallback className="rounded-xl text-[11px] font-bold"
          style={{ background: accentBg, color: accentColor }}>
          {initials(s.last_name, s.first_name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold leading-tight truncate"
          style={{ color: "hsl(var(--foreground))" }}>{name}</p>
        <p className="text-[11.5px] mt-0.5 flex items-center gap-2 truncate"
          style={{ color: "hsl(var(--muted-foreground))" }}>
          <span className="font-mono text-[10.5px]">{s.student_id_number}</span>
          {s.group_name && <span className="opacity-70">· {s.group_name}</span>}
        </p>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md"
          style={{ background: cc.bg, color: cc.color }}>{s.course}-к</span>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
          style={{ background: st.bg, color: st.color }}>{st.label}</span>
      </div>
      <ExternalLink className="h-3.5 w-3.5 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0"
        style={{ color: "hsl(var(--muted-foreground))" }} />
    </div>
  );
}

// ─── FacultyDetailPage ────────────────────────────────────────────────────────

export default function FacultyDetailPage() {
  const { id }              = useParams<{ id: string }>();
  const navigate            = useNavigate();
  const { user: authUser }  = useAuth();
  const { confirm, dialog } = useConfirm();

  // Data
  const [fac,         setFac]         = useState<Faculty | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [groups,      setGroups]      = useState<Group[]>([]);
  const [staff,       setStaff]       = useState<StaffMember[]>([]);
  const [students,    setStudents]    = useState<Student[]>([]);
  const [facIdx,      setFacIdx]      = useState(0);
  const [loading,     setLoading]     = useState(true);

  // Search/filter
  const [deptSearch, setDeptSearch] = useState("");
  const [grpSearch,  setGrpSearch]  = useState("");
  const [grpCourse,  setGrpCourse]  = useState("all");
  const [stuSearch,  setStuSearch]  = useState("");
  const [stuCourse,  setStuCourse]  = useState("all");
  const [staffSearch, setStaffSearch] = useState("");

  // Dept dialog
  const [deptDlgOpen,    setDeptDlgOpen]    = useState(false);
  const [deptEditTarget, setDeptEditTarget] = useState<Department | null>(null);
  const [deptForm,       setDeptForm]       = useState({ name_tg: "", name_ru: "", code: "", description: "" });
  const [deptSaving,     setDeptSaving]     = useState(false);

  // Group dialog
  const [grpDlgOpen,    setGrpDlgOpen]    = useState(false);
  const [grpEditTarget, setGrpEditTarget] = useState<Group | null>(null);
  const [grpForm,       setGrpForm]       = useState({
    name: "", code: "", course: "1", enrollment_year: "", is_active: true,
  });
  const [grpSaving, setGrpSaving] = useState(false);

  // Faculty edit dialog
  const [facDlgOpen, setFacDlgOpen] = useState(false);
  const [facForm,    setFacForm]    = useState({ name_tg: "", name_ru: "", code: "", description: "" });
  const [facSaving,  setFacSaving]  = useState(false);

  const a = PALETTE[facIdx % PALETTE.length];

  // ── Load ──────────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      // 1. Faculty + palette index
      const [{ data: facData }, { data: allFacs }] = await Promise.all([
        supabase.from("faculties").select("*").eq("id", id).is("deleted_at", null).single(),
        supabase.from("faculties").select("id").is("deleted_at", null).order("code"),
      ]);
      if (!facData) { navigate("/super-admin/faculties"); return; }

      setFac(facData as Faculty);
      setFacForm({
        name_tg: facData.name_tg, name_ru: facData.name_ru,
        code: facData.code, description: facData.description ?? "",
      });
      const idx = (allFacs ?? []).findIndex((f) => f.id === id);
      setFacIdx(idx >= 0 ? idx : 0);

      // 2. Departments of this faculty
      const { data: depts } = await supabase
        .from("departments").select("id, code, name_tg, name_ru, description, faculty_id")
        .eq("faculty_id", id).is("deleted_at", null).order("code");
      setDepartments((depts ?? []) as Department[]);

      const deptIds = (depts ?? []).map((d: any) => d.id);

      // 3. Groups of this faculty
      const { data: grps } = await supabase
        .from("groups").select("id, code, name, course, enrollment_year, is_active, faculty_id")
        .eq("faculty_id", id).is("deleted_at", null).order("course").order("name");
      setGroups((grps ?? []) as Group[]);

      const groupMap: Record<string, string> = {};
      (grps ?? []).forEach((g: any) => { groupMap[g.id] = g.name; });

      // 4. Staff (two-step: roles first, then profiles separately)
      const [{ data: facRoles }, { data: deptRoles }] = await Promise.all([
        supabase.from("user_roles")
          .select("id, user_id, role")
          .eq("faculty_id", id)
          .in("role", ["dean", "vice_dean"] as any[])
          .is("revoked_at", null),
        deptIds.length > 0
          ? supabase.from("user_roles")
              .select("id, user_id, role, department_id")
              .in("department_id", deptIds)
              .in("role", ["teacher", "head_of_department"] as any[])
              .is("revoked_at", null)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const allRoleRows = [...(facRoles ?? []), ...(deptRoles ?? [])];
      const allUserIds  = [...new Set(allRoleRows.map((r) => r.user_id))];

      let profileMap: Record<string, { first_name: string | null; last_name: string | null; email: string | null }> = {};
      if (allUserIds.length > 0) {
        const { data: profRows } = await supabase
          .from("profiles").select("user_id, first_name, last_name, email")
          .in("user_id", allUserIds);
        (profRows ?? []).forEach((p: any) => { profileMap[p.user_id] = p; });
      }

      const deptIdList = [...new Set((deptRoles ?? []).map((r: any) => r.department_id).filter(Boolean))];
      let deptNameMap: Record<string, string> = {};
      if (deptIdList.length > 0) {
        const { data: deptNameRows } = await supabase
          .from("departments").select("id, name_tg").in("id", deptIdList);
        (deptNameRows ?? []).forEach((d: any) => { deptNameMap[d.id] = d.name_tg; });
      }

      const staffList: StaffMember[] = [
        ...(facRoles ?? []).map((r: any) => ({
          user_id: r.user_id, role: r.role as AppRole,
          first_name: profileMap[r.user_id]?.first_name ?? null,
          last_name:  profileMap[r.user_id]?.last_name  ?? null,
          email:      profileMap[r.user_id]?.email      ?? null,
          dept_name: undefined, role_entry_id: r.id,
        })),
        ...(deptRoles ?? []).map((r: any) => ({
          user_id: r.user_id, role: r.role as AppRole,
          first_name: profileMap[r.user_id]?.first_name ?? null,
          last_name:  profileMap[r.user_id]?.last_name  ?? null,
          email:      profileMap[r.user_id]?.email      ?? null,
          dept_name: r.department_id ? deptNameMap[r.department_id] : undefined,
          role_entry_id: r.id,
        })),
      ];
      const seen = new Set<string>();
      setStaff(staffList.filter((s) => { if (seen.has(s.user_id)) return false; seen.add(s.user_id); return true; }));

      // 5. Students (two-step)
      const { data: stuRows } = await supabase
        .from("students")
        .select("id, user_id, course, status, student_id_number, group_id")
        .eq("faculty_id", id)
        .is("deleted_at", null)
        .order("course")
        .order("student_id_number");

      const stuUserIds = (stuRows ?? []).map((s: any) => s.user_id);
      let stuProfileMap: Record<string, { first_name: string | null; last_name: string | null; email: string | null }> = {};
      if (stuUserIds.length > 0) {
        const { data: stuProfRows } = await supabase
          .from("profiles").select("user_id, first_name, last_name, email")
          .in("user_id", stuUserIds);
        (stuProfRows ?? []).forEach((p: any) => { stuProfileMap[p.user_id] = p; });
      }

      setStudents(
        (stuRows ?? []).map((s: any) => ({
          id:                s.id,
          user_id:           s.user_id,
          first_name:        stuProfileMap[s.user_id]?.first_name ?? null,
          last_name:         stuProfileMap[s.user_id]?.last_name  ?? null,
          email:             stuProfileMap[s.user_id]?.email      ?? null,
          course:            s.course,
          status:            s.status,
          student_id_number: s.student_id_number,
          group_name:        groupMap[s.group_id] ?? undefined,
        })),
      );
    } catch (e: any) {
      toast.error(e.message || "Хато ҳангоми боргузорӣ");
    } finally { setLoading(false); }
  }, [id, navigate]);

  useEffect(() => { void load(); }, [load]);

  // ── Filtered ──────────────────────────────────────────────────────────────

  const filteredDepts = useMemo(() => {
    const q = deptSearch.toLowerCase();
    return departments.filter((d) =>
      d.name_tg.toLowerCase().includes(q) || d.name_ru.toLowerCase().includes(q) || d.code.toLowerCase().includes(q),
    );
  }, [departments, deptSearch]);

  const filteredGrps = useMemo(() => {
    const q = grpSearch.toLowerCase();
    return groups.filter((g) =>
      (g.name.toLowerCase().includes(q) || g.code.toLowerCase().includes(q)) &&
      (grpCourse === "all" || g.course === +grpCourse),
    );
  }, [groups, grpSearch, grpCourse]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.toLowerCase();
    return staff.filter((s) => {
      const name = `${s.last_name ?? ""} ${s.first_name ?? ""} ${s.email ?? ""}`.toLowerCase();
      return name.includes(q);
    });
  }, [staff, staffSearch]);

  const filteredStudents = useMemo(() => {
    const q = stuSearch.toLowerCase();
    return students.filter((s) => {
      const name = `${s.last_name ?? ""} ${s.first_name ?? ""} ${s.student_id_number}`.toLowerCase();
      return name.includes(q) && (stuCourse === "all" || s.course === +stuCourse);
    });
  }, [students, stuSearch, stuCourse]);

  // ── Department CRUD ───────────────────────────────────────────────────────

  const openDeptCreate = () => {
    setDeptEditTarget(null);
    setDeptForm({ name_tg: "", name_ru: "", code: "", description: "" });
    setDeptDlgOpen(true);
  };
  const openDeptEdit = (d: Department, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeptEditTarget(d);
    setDeptForm({ name_tg: d.name_tg, name_ru: d.name_ru, code: d.code, description: d.description ?? "" });
    setDeptDlgOpen(true);
  };
  const saveDept = async () => {
    if (!deptForm.name_tg || !deptForm.name_ru || !deptForm.code) {
      toast.error("Ҳамаи майдонҳои лозимиро пур кунед"); return;
    }
    setDeptSaving(true);
    try {
      if (deptEditTarget) {
        const { error } = await supabase.from("departments").update({
          name_tg: deptForm.name_tg, name_ru: deptForm.name_ru,
          code: deptForm.code.toUpperCase(), description: deptForm.description || null,
        }).eq("id", deptEditTarget.id);
        if (error) throw error;
        toast.success("Кафедра навсозӣ шуд");
      } else {
        const { error } = await supabase.from("departments").insert({
          faculty_id: id!, name_tg: deptForm.name_tg, name_ru: deptForm.name_ru,
          code: deptForm.code.toUpperCase(), description: deptForm.description || null,
        });
        if (error) {
          if (error.message.includes("unique") || error.message.includes("duplicate"))
            throw new Error(`Коди «${deptForm.code.toUpperCase()}» аллакай мавҷуд аст`);
          throw error;
        }
        toast.success("Кафедра сохта шуд");
      }
      setDeptDlgOpen(false);
      void load();
    } catch (e: any) { toast.error(e.message); } finally { setDeptSaving(false); }
  };
  const archiveDept = async (d: Department, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!(await confirm({
      title: "Кафедраро архив кардан?",
      description: `«${d.name_tg}» аз феҳрист хориҷ мешавад.`,
      destructive: true,
    }))) return;
    try {
      const { error } = await supabase.from("departments").update({ deleted_at: new Date().toISOString() }).eq("id", d.id);
      if (error) throw error;
      toast.success("Кафедра архив карда шуд");
      void load();
    } catch (e: any) { toast.error(e.message); }
  };

  // ── Group CRUD ────────────────────────────────────────────────────────────

  const openGrpCreate = () => {
    setGrpEditTarget(null);
    setGrpForm({ name: "", code: "", course: "1", enrollment_year: "", is_active: true });
    setGrpDlgOpen(true);
  };
  const openGrpEdit = (g: Group, e: React.MouseEvent) => {
    e.stopPropagation();
    setGrpEditTarget(g);
    setGrpForm({ name: g.name, code: g.code, course: String(g.course),
      enrollment_year: g.enrollment_year ? String(g.enrollment_year) : "", is_active: g.is_active });
    setGrpDlgOpen(true);
  };
  const saveGrp = async () => {
    if (!grpForm.name || !grpForm.code) { toast.error("Ном ва кодро ворид кунед"); return; }
    setGrpSaving(true);
    try {
      const payload = {
        name: grpForm.name, code: grpForm.code.toUpperCase(), course: +grpForm.course,
        enrollment_year: grpForm.enrollment_year ? +grpForm.enrollment_year : null,
        is_active: grpForm.is_active,
      };
      if (grpEditTarget) {
        const { error } = await supabase.from("groups").update(payload).eq("id", grpEditTarget.id);
        if (error) throw error;
        toast.success("Гурӯҳ навсозӣ шуд");
      } else {
        const { error } = await supabase.from("groups").insert({ ...payload, faculty_id: id! });
        if (error) {
          if (error.message.includes("unique") || error.message.includes("duplicate"))
            throw new Error(`Коди «${grpForm.code.toUpperCase()}» аллакай мавҷуд аст`);
          throw error;
        }
        toast.success("Гурӯҳ сохта шуд");
      }
      setGrpDlgOpen(false);
      void load();
    } catch (e: any) { toast.error(e.message); } finally { setGrpSaving(false); }
  };
  const archiveGrp = async (g: Group, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!(await confirm({
      title: "Гурӯҳро архив кардан?",
      description: `«${g.name}»`,
      destructive: true,
    }))) return;
    try {
      const { error } = await supabase.from("groups").update({ deleted_at: new Date().toISOString() }).eq("id", g.id);
      if (error) throw error;
      toast.success("Гурӯҳ архив карда шуд");
      void load();
    } catch (e: any) { toast.error(e.message); }
  };

  // ── Faculty edit ──────────────────────────────────────────────────────────

  const saveFac = async () => {
    if (!facForm.name_tg || !facForm.name_ru || !facForm.code) {
      toast.error("Ҳамаи майдонҳоро пур кунед"); return;
    }
    setFacSaving(true);
    try {
      const { error } = await supabase.from("faculties").update({
        name_tg: facForm.name_tg, name_ru: facForm.name_ru,
        code: facForm.code.toUpperCase(), description: facForm.description || null,
      }).eq("id", id!);
      if (error) throw error;
      await logAudit({ action: "faculty.updated", resource_type: "faculties",
        resource_id: id, details: facForm, user_id: authUser?.id });
      toast.success("Факултет навсозӣ шуд");
      setFacDlgOpen(false);
      void load();
    } catch (e: any) { toast.error(e.message); } finally { setFacSaving(false); }
  };

  // ── Helpers ───────────────────────────────────────────────────────────────

  const courses = [...new Set(groups.map((g) => g.course))].sort();
  const stuCourses = [...new Set(students.map((s) => s.course))].sort();

  // ── Loading ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-5 w-full">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-5 w-4 rounded" />
          <Skeleton className="h-5 w-48 rounded" />
        </div>
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <Skeleton className="h-12 rounded-xl w-96" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (!fac) return null;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      {dialog}

      <div className="space-y-5 w-full">

        {/* ── Breadcrumb ─────────────────────────────────────────────── */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => navigate("/super-admin/faculties")}
            className="flex items-center gap-1.5 text-[12.5px] font-medium px-3 py-1.5 rounded-xl transition-colors hover:bg-[hsl(var(--accent))]"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            <ArrowLeft className="h-4 w-4" />
            Факултетҳо
          </button>
          <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <span className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            {fac.name_tg}
          </span>
        </div>

        {/* ── Faculty header ─────────────────────────────────────────── */}
        <div
          className="flex items-start justify-between gap-5 p-6 rounded-2xl flex-wrap"
          style={{
            background: "hsl(var(--card))",
            border: `1px solid ${a.border}`,
            boxShadow: `0 2px 20px ${a.bg}`,
          }}
        >
          <div className="flex items-start gap-5">
            <div
              className="h-16 w-16 flex items-center justify-center rounded-2xl flex-shrink-0 text-[18px] font-bold"
              style={{ background: a.bg, color: a.color }}
            >
              {fac.code.slice(0, 3).toUpperCase()}
            </div>
            <div>
              <h1 className="text-[20px] font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>
                {fac.name_tg}
              </h1>
              <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                {fac.name_ru}
              </p>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                  style={{ background: a.bg, color: a.color }}
                >
                  <Hash className="h-2.5 w-2.5" />{fac.code}
                </span>
                {fac.description && (
                  <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    · {fac.description}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <Button size="sm" variant="outline" onClick={() => setFacDlgOpen(true)}
              className="h-9 rounded-xl text-[12.5px] gap-1.5">
              <Edit2 className="h-3.5 w-3.5" /> Таҳрир
            </Button>
            <Button size="sm" variant="outline"
              onClick={() => navigate(`/super-admin/users?faculty=${fac.code}`)}
              className="h-9 rounded-xl text-[12.5px] gap-1.5">
              <Users className="h-3.5 w-3.5" /> Корбарон
            </Button>
            <Button size="sm" variant="outline" onClick={() => void load()}
              className="h-9 w-9 rounded-xl p-0">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* ── Stats ──────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: GraduationCap, label: "Кафедраҳо",  value: departments.length, hint: `${departments.length} фаъол` },
            { icon: Users2,        label: "Гурӯҳҳо",    value: groups.length,      hint: `${groups.filter((g) => g.is_active).length} фаъол` },
            { icon: BookOpen,      label: "Кормандон",  value: staff.length,       hint: `${staff.filter((s) => s.role === "teacher").length} устод` },
            { icon: Users,         label: "Донишҷӯён",  value: students.length,    hint: `${students.filter((s) => s.status === "active").length} фаъол` },
          ].map((s) => (
            <div key={s.label}
              className="flex flex-col gap-2 p-4 rounded-2xl"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-8 w-8 flex items-center justify-center rounded-xl"
                style={{ background: a.bg }}>
                <s.icon style={{ width: 15, height: 15, color: a.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[24px] font-bold tabular-nums leading-none"
                  style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                <p className="text-[11px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {s.label}
                </p>
                <p className="text-[10.5px]" style={{ color: a.color }}>{s.hint}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Tabs ───────────────────────────────────────────────────── */}
        <Tabs defaultValue="departments">
          <TabsList
            className="h-auto p-1.5 gap-1 rounded-xl w-full justify-start flex-wrap"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
          >
            {[
              { val: "departments", label: "Кафедраҳо",  count: departments.length },
              { val: "groups",      label: "Гурӯҳҳо",    count: groups.length },
              { val: "staff",       label: "Кормандон",   count: staff.length },
              { val: "students",    label: "Донишҷӯён",  count: students.length },
            ].map((t) => (
              <TabsTrigger
                key={t.val} value={t.val}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-[12.5px] font-semibold data-[state=active]:shadow-sm"
              >
                {t.label}
                <span
                  className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-md tabular-nums"
                  style={{ background: a.bg, color: a.color }}
                >
                  {t.count}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ── Departments ──────────────────────────────────────────── */}
          <TabsContent value="departments" className="mt-5 space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <div
                className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none"
                    style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input type="text" placeholder="Ҷустуҷӯ..."
                    value={deptSearch} onChange={(e) => setDeptSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                    style={{ color: "hsl(var(--foreground))" }} />
                </div>
              </div>
              <Button size="sm" onClick={openDeptCreate}
                className="h-10 px-4 gap-1.5 text-[12.5px] rounded-xl flex-shrink-0">
                <Plus className="h-3.5 w-3.5" /> Кафедраи нав
              </Button>
            </div>
            {filteredDepts.length === 0 ? (
              <div className="py-14 flex flex-col items-center gap-3">
                <div className="h-14 w-14 rounded-2xl flex items-center justify-center"
                  style={{ background: "hsl(var(--muted))" }}>
                  <GraduationCap className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  {deptSearch ? "Кафедра ёфт нашуд" : "Кафедраҳо мавҷуд нестанд"}
                </p>
                {!deptSearch && (
                  <Button size="sm" onClick={openDeptCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                    <Plus className="h-3.5 w-3.5" /> Кафедраи нав
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredDepts.map((d) => (
                  <DeptRow
                    key={d.id} dept={d}
                    accentColor={a.color} accentBg={a.bg}
                    onNavigate={() => navigate(`/super-admin/departments/${d.id}`)}
                    onEdit={((e: any) => openDeptEdit(d, e as any)) as any}
                    onArchive={((e: any) => { void archiveDept(d, e as any); }) as any}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── Groups ───────────────────────────────────────────────── */}
          <TabsContent value="groups" className="mt-5 space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <div
                className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none"
                    style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input type="text" placeholder="Ҷустуҷӯ..."
                    value={grpSearch} onChange={(e) => setGrpSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                    style={{ color: "hsl(var(--foreground))" }} />
                </div>
              </div>
              {/* Course filter chips */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button type="button" onClick={() => setGrpCourse("all")}
                  className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                  style={grpCourse === "all"
                    ? { background: a.bg, color: a.color, border: `1px solid ${a.border}` }
                    : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                  Ҳама
                </button>
                {courses.map((c) => {
                  const cc = COURSE_COLOR[c] ?? COURSE_COLOR[1];
                  const isOn = grpCourse === String(c);
                  return (
                    <button key={c} type="button"
                      onClick={() => setGrpCourse(isOn ? "all" : String(c))}
                      className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg transition-colors"
                      style={isOn
                        ? { background: cc.bg, color: cc.color, border: `1px solid ${cc.color}44` }
                        : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                      {c}-курс
                    </button>
                  );
                })}
              </div>
              <Button size="sm" onClick={openGrpCreate}
                className="h-10 px-4 gap-1.5 text-[12.5px] rounded-xl flex-shrink-0">
                <Plus className="h-3.5 w-3.5" /> Гурӯҳи нав
              </Button>
            </div>
            {filteredGrps.length === 0 ? (
              <div className="py-14 flex flex-col items-center gap-3">
                <div className="h-14 w-14 rounded-2xl flex items-center justify-center"
                  style={{ background: "hsl(var(--muted))" }}>
                  <Users2 className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  {grpSearch ? "Гурӯҳ ёфт нашуд" : "Гурӯҳҳо мавҷуд нестанд"}
                </p>
                {!grpSearch && (
                  <Button size="sm" onClick={openGrpCreate} className="h-9 px-4 gap-1.5 text-[12.5px] rounded-xl">
                    <Plus className="h-3.5 w-3.5" /> Гурӯҳи нав
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredGrps.map((g) => (
                  <GroupCard
                    key={g.id} grp={g}
                    facAccentColor={a.color} facAccentBg={a.bg}
                    onNavigate={() => navigate(`/super-admin/groups/${g.id}`)}
                    onEdit={((e: any) => openGrpEdit(g, e as any)) as any}
                    onArchive={((e: any) => { void archiveGrp(g, e as any); }) as any}
                  />
                ))}
                <button type="button" onClick={openGrpCreate}
                  className="flex items-center justify-center gap-2 p-4 rounded-2xl text-[12.5px] font-semibold transition-all"
                  style={{ border: "2px dashed hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${a.color}55`; e.currentTarget.style.color = a.color; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "hsl(var(--border))"; e.currentTarget.style.color = "hsl(var(--muted-foreground))"; }}>
                  <Plus className="h-4 w-4" /> Гурӯҳи нав
                </button>
              </div>
            )}
          </TabsContent>

          {/* ── Staff ────────────────────────────────────────────────── */}
          <TabsContent value="staff" className="mt-5 space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <div
                className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none"
                    style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input type="text" placeholder="Ҷустуҷӯ..."
                    value={staffSearch} onChange={(e) => setStaffSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                    style={{ color: "hsl(var(--foreground))" }} />
                </div>
              </div>
              <Button size="sm" variant="outline"
                onClick={() => navigate(`/super-admin/users?faculty=${fac.code}`)}
                className="h-10 px-4 gap-1.5 text-[12.5px] rounded-xl flex-shrink-0">
                <ExternalLink className="h-3.5 w-3.5" /> Ҳама корбарон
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
                <Button size="sm" variant="outline"
                  onClick={() => navigate(`/super-admin/users?faculty=${fac.code}`)}
                  className="h-9 rounded-xl text-[12.5px] gap-1.5">
                  <UserCheck className="h-3.5 w-3.5" /> Нақш таъин кардан
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredStaff.map((m) => (
                  <StaffRow
                    key={m.role_entry_id} member={m}
                    accentBg={a.bg} accentColor={a.color}
                    onNavigate={() => navigate(`/super-admin/teachers/${m.user_id}`)}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── Students ─────────────────────────────────────────────── */}
          <TabsContent value="students" className="mt-5 space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <div
                className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none"
                    style={{ color: "hsl(var(--muted-foreground))" }} />
                  <input type="text" placeholder="Ном ё рақами студент..."
                    value={stuSearch} onChange={(e) => setStuSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
                    style={{ color: "hsl(var(--foreground))" }} />
                </div>
              </div>
              {/* Course chips */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button type="button" onClick={() => setStuCourse("all")}
                  className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg"
                  style={stuCourse === "all"
                    ? { background: a.bg, color: a.color, border: `1px solid ${a.border}` }
                    : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                  Ҳама
                </button>
                {stuCourses.map((c) => {
                  const cc = COURSE_COLOR[c] ?? COURSE_COLOR[1];
                  const isOn = stuCourse === String(c);
                  return (
                    <button key={c} type="button"
                      onClick={() => setStuCourse(isOn ? "all" : String(c))}
                      className="text-[11.5px] font-semibold px-2.5 py-1 rounded-lg"
                      style={isOn
                        ? { background: cc.bg, color: cc.color, border: `1px solid ${cc.color}44` }
                        : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}>
                      {c}-курс
                    </button>
                  );
                })}
              </div>
              <p className="text-[12px] ml-auto flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>
                {filteredStudents.length} / {students.length}
              </p>
            </div>
            {filteredStudents.length === 0 ? (
              <div className="py-14 flex flex-col items-center gap-3">
                <div className="h-14 w-14 rounded-2xl flex items-center justify-center"
                  style={{ background: "hsl(var(--muted))" }}>
                  <Users className="h-7 w-7" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                  {stuSearch ? "Донишҷӯ ёфт нашуд" : "Донишҷӯён мавҷуд нестанд"}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredStudents.map((s) => (
                  <StudentRow
                    key={s.id} s={s}
                    accentBg={a.bg} accentColor={a.color}
                    onNavigate={() => navigate(`/super-admin/students/${s.user_id}`)}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* ── Faculty edit dialog ─────────────────────────────────────── */}
      <Dialog open={facDlgOpen} onOpenChange={setFacDlgOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                <Edit2 className="h-5 w-5" style={{ color: a.color }} />
              </div>
              <DialogTitle className="text-[15px] font-bold">Таҳрири факултет</DialogTitle>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи тоҷикӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input value={facForm.name_tg}
                  onChange={(e) => setFacForm({ ...facForm, name_tg: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Код</Label>
                <Input value={facForm.code}
                  onChange={(e) => setFacForm({ ...facForm, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase" maxLength={8} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Номи русӣ</Label>
              <Input value={facForm.name_ru}
                onChange={(e) => setFacForm({ ...facForm, name_ru: e.target.value })}
                className="h-10 rounded-xl text-[13px]" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
              <Textarea value={facForm.description}
                onChange={(e) => setFacForm({ ...facForm, description: e.target.value })}
                className="rounded-xl text-[13px] resize-none" rows={3} />
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setFacDlgOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={saveFac} disabled={facSaving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {facSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Захира кардан
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Department dialog ───────────────────────────────────────── */}
      <Dialog open={deptDlgOpen} onOpenChange={setDeptDlgOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                <GraduationCap className="h-5 w-5" style={{ color: a.color }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">
                  {deptEditTarget ? "Таҳрири кафедра" : "Кафедраи нав"}
                </DialogTitle>
                <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{fac.name_tg}</p>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи тоҷикӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input placeholder="Кафедраи информатика..."
                  value={deptForm.name_tg} onChange={(e) => setDeptForm({ ...deptForm, name_tg: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Код <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input placeholder="INF"
                  value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase" maxLength={8} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                Номи русӣ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
              </Label>
              <Input placeholder="Кафедра информатики..."
                value={deptForm.name_ru} onChange={(e) => setDeptForm({ ...deptForm, name_ru: e.target.value })}
                className="h-10 rounded-xl text-[13px]" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Тавсиф</Label>
              <Textarea placeholder="Шарҳи мухтасар..."
                value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                className="rounded-xl text-[13px] resize-none" rows={2} />
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setDeptDlgOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={saveDept} disabled={deptSaving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {deptSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {deptEditTarget ? "Захира" : "Сохтан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Group dialog ────────────────────────────────────────────── */}
      <Dialog open={grpDlgOpen} onOpenChange={setGrpDlgOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 flex items-center justify-center rounded-xl" style={{ background: a.bg }}>
                <Users2 className="h-5 w-5" style={{ color: a.color }} />
              </div>
              <div>
                <DialogTitle className="text-[15px] font-bold">
                  {grpEditTarget ? "Таҳрири гурӯҳ" : "Гурӯҳи нав"}
                </DialogTitle>
                <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{fac.name_tg}</p>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Номи гурӯҳ <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input placeholder="ИТФ-101"
                  value={grpForm.name} onChange={(e) => setGrpForm({ ...grpForm, name: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Код <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Input placeholder="ITF-101"
                  value={grpForm.code} onChange={(e) => setGrpForm({ ...grpForm, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl text-[13px] font-mono uppercase" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Курс <span style={{ color: "hsl(0 84% 50%)" }}>*</span>
                </Label>
                <Select value={grpForm.course} onValueChange={(v) => setGrpForm({ ...grpForm, course: v })}>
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
                <Input type="number" placeholder={String(new Date().getFullYear())}
                  value={grpForm.enrollment_year}
                  onChange={(e) => setGrpForm({ ...grpForm, enrollment_year: e.target.value })}
                  className="h-10 rounded-xl text-[13px]" />
              </div>
            </div>
            <div className="flex items-center justify-between px-4 py-3 rounded-xl"
              style={{ background: "hsl(var(--muted)/0.5)", border: "1px solid hsl(var(--border))" }}>
              <div>
                <p className="text-[13px] font-medium" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳ фаъол аст</p>
                <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Ғайрифаъол гурӯҳҳо дар феҳрист намоён нестанд
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGrpForm({ ...grpForm, is_active: !grpForm.is_active })}
                className="relative h-6 w-11 rounded-full transition-colors flex-shrink-0"
                style={{ background: grpForm.is_active ? "hsl(160 68% 30%)" : "hsl(var(--muted))" }}
              >
                <span className={cn("absolute top-0.5 h-5 w-5 rounded-full shadow transition-transform",
                  grpForm.is_active ? "left-5" : "left-0.5")} style={{ background: "#fff" }} />
              </button>
            </div>
          </div>
          <DialogFooter className="px-6 pb-6 gap-2" style={{ borderTop: "1px solid hsl(var(--border))", paddingTop: "1.25rem" }}>
            <Button variant="ghost" onClick={() => setGrpDlgOpen(false)} className="rounded-xl text-[13px]">Бекор</Button>
            <Button onClick={saveGrp} disabled={grpSaving} className="flex-1 rounded-xl text-[13px] gap-1.5">
              {grpSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {grpEditTarget ? "Захира" : "Сохтан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
