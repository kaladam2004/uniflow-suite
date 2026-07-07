import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Download, Users, BarChart3, FileCheck,
  Loader2, GraduationCap, FileSpreadsheet,
  X, Star, Filter,
} from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";

type ExportKey = "students" | "attendance" | "ratings" | "contracts" | "teachers";

/* Рангҳои акцент барои картҳо */
const TONE: Record<string, { bg: string; color: string }> = {
  blue:   { bg: "hsl(221 83% 53% / 0.1)", color: "hsl(221 83% 44%)" },
  rose:   { bg: "hsl(0 84% 60% / 0.1)",   color: "hsl(0 84% 48%)"   },
  amber:  { bg: "hsl(45 93% 47% / 0.1)",  color: "hsl(38 92% 32%)"  },
  green:  { bg: "hsl(142 71% 45% / 0.1)", color: "hsl(142 71% 34%)" },
  violet: { bg: "hsl(262 83% 58% / 0.1)", color: "hsl(262 83% 46%)" },
};

export default function ImportExportPage() {
  const [loading, setLoading] = useState<ExportKey | null>(null);

  const [fFaculty, setFFaculty] = useState("all");
  const [fGroup,   setFGroup]   = useState("all");
  const [fCourse,  setFCourse]  = useState("all");
  const [fBasis,   setFBasis]   = useState("all");
  const [fForm,    setFForm]    = useState("all");

  const { data: faculties = [] } = useQuery({
    queryKey: ["export-faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").order("name_tg");
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["export-groups", fFaculty],
    queryFn: async () => {
      let q = supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null).order("name");
      if (fFaculty !== "all") q = q.eq("faculty_id", fFaculty);
      const { data } = await q; return data ?? [];
    },
  });

  const saveToExcel = (filename: string, data: any[], sheetName = "Data") => {
    if (data.length === 0) { toast.error("Маълумот барои содирот ёфт нашуд"); return; }
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  async function exportStudents() {
    setLoading("students");
    try {
      let q = (supabase as any).from("students")
        .select("student_id_number, course, status, study_form, funding_type, profile:profiles!students_profile_fkey(first_name, last_name, email, phone), group:groups(name), faculty:faculties(name_tg)")
        .is("deleted_at", null);
      if (fFaculty !== "all") q = q.eq("faculty_id", fFaculty);
      if (fGroup   !== "all") q = q.eq("group_id",   fGroup);
      if (fCourse  !== "all") q = q.eq("course",     Number(fCourse));
      if (fBasis   !== "all") q = q.eq("funding_type", fBasis);
      if (fForm    !== "all") q = q.eq("study_form",  fForm);
      const { data } = await q.order("created_at");
      const rows = (data ?? []).map((s: any) => ({
        "ID-рақам":       s.student_id_number ?? "",
        "Ному насаб":     `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.trim(),
        "Гурӯҳ":         s.group?.name ?? "",
        "Факултет":      s.faculty?.name_tg ?? "",
        "Курс":          s.course ?? "",
        "Ҳолат":         s.status ?? "",
        "Шакли таҳсил":  s.study_form ?? "",
        "Асоси таҳсил":  s.funding_type ?? "",
        "Email":         s.profile?.email ?? "",
        "Телефон":       s.profile?.phone ?? "",
      }));
      saveToExcel("students", rows, "Students");
      toast.success(`${rows.length} донишҷӯ содирот шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  async function exportAttendance() {
    setLoading("attendance");
    try {
      let q = supabase.from("attendance").select(`
        status, created_at,
        student:students!inner(
          student_id_number, faculty_id, group_id, course, study_form,
          profile:profiles!students_profile_fkey(first_name, last_name)
        )
      `);
      if (fFaculty !== "all") q = q.eq("student.faculty_id", fFaculty);
      if (fGroup   !== "all") q = q.eq("student.group_id",   fGroup);
      if (fCourse  !== "all") q = q.eq("student.course",     Number(fCourse));
      if (fForm    !== "all") q = q.eq("student.study_form", fForm);
      const { data } = await q.order("created_at", { ascending: false }).limit(10000);
      const rows = (data ?? []).map((a: any) => ({
        "Сана":    a.created_at ? new Date(a.created_at).toLocaleDateString("tg-TJ") : "",
        "Донишҷӯ": `${a.student?.profile?.last_name ?? ""} ${a.student?.profile?.first_name ?? ""}`.trim(),
        "ID":      a.student?.student_id_number ?? "",
        "Ҳолат":  a.status ?? "",
      }));
      saveToExcel("attendance", rows, "Attendance");
      toast.success(`${rows.length} сатр содирот шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  async function exportRatings() {
    setLoading("ratings");
    try {
      let q = supabase.from("ratings").select(`
        score, kind, created_at,
        student:students!inner(
          student_id_number, faculty_id, group_id, course, study_form,
          profile:profiles!students_profile_fkey(first_name, last_name)
        ),
        subject:subjects(name_tg)
      `);
      if (fFaculty !== "all") q = q.eq("student.faculty_id", fFaculty);
      if (fGroup   !== "all") q = q.eq("student.group_id",   fGroup);
      if (fCourse  !== "all") q = q.eq("student.course",     Number(fCourse));
      const { data } = await q.order("created_at", { ascending: false }).limit(10000);
      const rows = (data ?? []).map((r: any) => ({
        "Донишҷӯ":  `${r.student?.profile?.last_name ?? ""} ${r.student?.profile?.first_name ?? ""}`.trim(),
        "ID":       r.student?.student_id_number ?? "",
        "Фан":      r.subject?.name_tg ?? "",
        "Навъ":     r.kind ?? "",
        "Балл":     r.score ?? 0,
        "Сана":     r.created_at ? new Date(r.created_at).toLocaleDateString("tg-TJ") : "",
      }));
      saveToExcel("ratings", rows, "Ratings");
      toast.success(`${rows.length} баҳо содирот шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  async function exportContracts() {
    setLoading("contracts");
    try {
      let q = supabase.from("student_contracts").select(`
        contract_number, status, amount, paid_amount, balance_amount, contract_date,
        student:students!inner(
          student_id_number, faculty_id, group_id, course, study_form,
          profile:profiles!students_profile_fkey(first_name, last_name),
          group:groups(name)
        )
      `);
      if (fFaculty !== "all") q = q.eq("student.faculty_id", fFaculty);
      if (fGroup   !== "all") q = q.eq("student.group_id",   fGroup);
      if (fCourse  !== "all") q = q.eq("student.course",     Number(fCourse));
      const { data } = await q.is("deleted_at", null).order("created_at", { ascending: false });
      const rows = (data ?? []).map((c: any) => ({
        "Донишҷӯ":     `${c.student?.profile?.last_name ?? ""} ${c.student?.profile?.first_name ?? ""}`.trim(),
        "Гурӯҳ":       c.student?.group?.name ?? "",
        "ID":          c.student?.student_id_number ?? "",
        "Шартнома №":  c.contract_number ?? "",
        "Ҳолат":       c.status ?? "",
        "Маблағ":      c.amount ?? 0,
        "Пардохт":     c.paid_amount ?? 0,
        "Бақия":       c.balance_amount ?? 0,
        "Сана":        c.contract_date ? new Date(c.contract_date).toLocaleDateString("tg-TJ") : "",
      }));
      saveToExcel("contracts", rows, "Contracts");
      toast.success(`${rows.length} шартнома содирот шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  async function exportTeachers() {
    setLoading("teachers");
    try {
      const { data } = await (supabase as any)
        .from("user_roles")
        .select("user_id, profile:profiles!user_roles_user_id_fkey(first_name, last_name, email, phone), department:departments(name_tg)")
        .eq("role", "teacher")
        .is("revoked_at", null);
      const rows = (data ?? []).map((t: any) => ({
        "Ному насаб": `${t.profile?.last_name ?? ""} ${t.profile?.first_name ?? ""}`.trim(),
        "Кафедра":    t.department?.name_tg ?? "",
        "Email":      t.profile?.email ?? "",
        "Телефон":    t.profile?.phone ?? "",
      }));
      saveToExcel("teachers", rows, "Teachers");
      toast.success(`${rows.length} омӯзгор содир шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  const REPORTS = [
    { key: "students",   label: "Донишҷӯён",   icon: Users,         tone: "blue",   desc: "Рӯйхати пурраи донишҷӯён бо маълумоти шахсӣ",    fn: exportStudents   },
    { key: "attendance", label: "Давомот",      icon: BarChart3,     tone: "rose",   desc: "Ҳисоботи ҳузуру ғоибии донишҷӯён",               fn: exportAttendance },
    { key: "ratings",    label: "Рейтингҳо",   icon: Star,          tone: "amber",  desc: "Натиҷаҳо ва баҳогузориҳои таълимӣ",              fn: exportRatings    },
    { key: "contracts",  label: "Шартномаҳо",  icon: FileCheck,     tone: "green",  desc: "Ҳисоботи молиявии шартномаҳои таҳсилӣ",          fn: exportContracts  },
    { key: "teachers",   label: "Омӯзгорон",   icon: GraduationCap, tone: "violet", desc: "Рӯйхати ҳайати омӯзгорону кормандон",            fn: exportTeachers   },
  ] as const;

  const hasFilters = fFaculty !== "all" || fGroup !== "all" || fCourse !== "all" || fBasis !== "all" || fForm !== "all";
  const clearFilters = () => { setFFaculty("all"); setFGroup("all"); setFCourse("all"); setFBasis("all"); setFForm("all"); };

  return (
    <div className="w-full space-y-5">
      {/* Сарлавҳа */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5"
          style={{ color: "hsl(var(--muted-foreground))" }}>Маъмурият</p>
        <h1 className="text-[22px] font-bold tracking-tight"
          style={{ color: "hsl(var(--foreground))" }}>Содирот ба Excel</h1>
      </div>

      {/* Картҳои иттилоот */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Формат содирот",    val: "Excel .xlsx",    col: "hsl(142 71% 34%)" },
          { label: "Навъи ҳисоботҳо",   val: REPORTS.length,   col: "hsl(var(--primary))" },
          { label: "Суръати содирот",    val: "Фаврӣ",         col: "hsl(38 92% 32%)"  },
          { label: "Ҳолати система",     val: "Омода",          col: "hsl(262 83% 46%)" },
        ].map((s, i) => (
          <div key={i} className="px-4 py-3 rounded-2xl flex items-center gap-3"
            style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div>
              <p className="text-[16px] font-bold leading-tight" style={{ color: s.col }}>{s.val}</p>
              <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Филтрҳо */}
      <div className="rounded-2xl p-4 space-y-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[12px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            <Filter className="h-3.5 w-3.5" />Филтрҳои содирот
          </div>
          {hasFilters && (
            <button onClick={clearFilters}
              className="flex items-center gap-1 text-[12px] font-medium hover:opacity-70 transition-opacity"
              style={{ color: "hsl(0 84% 48%)" }}>
              <X className="h-3.5 w-3.5" />Тоза
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <Select value={fFaculty} onValueChange={v => { setFFaculty(v); setFGroup("all"); }}>
            <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Факултет" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама факултетҳо</SelectItem>
              {(faculties as any[]).map((f: any) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={fGroup} onValueChange={setFGroup}>
            <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Гурӯҳ" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама гурӯҳҳо</SelectItem>
              {(groups as any[]).map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={fCourse} onValueChange={setFCourse}>
            <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Курс" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама курсҳо</SelectItem>
              {[1, 2, 3, 4, 5].map(c => <SelectItem key={c} value={String(c)}>{c}-ум курс</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={fBasis} onValueChange={setFBasis}>
            <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Асос" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама асосҳо</SelectItem>
              <SelectItem value="budget">Буҷавӣ</SelectItem>
              <SelectItem value="contract">Шартномавӣ</SelectItem>
            </SelectContent>
          </Select>
          <Select value={fForm} onValueChange={setFForm}>
            <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Шакл" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳама шаклҳо</SelectItem>
              <SelectItem value="full_time">Рӯзона</SelectItem>
              <SelectItem value="part_time">Ғоибона</SelectItem>
              <SelectItem value="distance">Фосилавӣ</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Картҳои ҳисоботҳо */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORTS.map(r => {
          const Icon = r.icon;
          const pal = TONE[r.tone];
          const busy = loading === r.key;

          return (
            <div key={r.key} className="group rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              {/* Акцент-чизиқ */}
              <div style={{ height: "3px", background: pal.color }} />
              <div className="p-5 space-y-4">
                {/* Иконка + Сарлавҳа */}
                <div className="flex items-start justify-between">
                  <div className="h-11 w-11 rounded-2xl flex items-center justify-center"
                    style={{ background: pal.bg }}>
                    <Icon className="h-5 w-5" style={{ color: pal.color }} />
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg"
                    style={{ background: "hsl(var(--muted)/0.5)", color: "hsl(var(--muted-foreground))" }}>
                    <FileSpreadsheet className="h-3 w-3" />XLSX
                  </div>
                </div>

                <div>
                  <h3 className="text-[15px] font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>{r.label}</h3>
                  <p className="text-[12px] leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>{r.desc}</p>
                </div>

                <Button onClick={() => r.fn()} disabled={!!loading}
                  className="w-full h-10 rounded-xl gap-2 text-[12.5px] font-semibold"
                  style={busy ? {} : { background: pal.color, color: "#fff" }}>
                  {busy
                    ? <><Loader2 className="h-4 w-4 animate-spin" />Содирот раванд...</>
                    : <><Download className="h-4 w-4" />Содирот ба Excel</>
                  }
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
