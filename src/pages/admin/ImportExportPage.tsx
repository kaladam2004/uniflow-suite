import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SmartBadge, useConfirm } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { 
  Download, FileText, Users, BarChart3, 
  FileCheck, Loader2, ShieldCheck, Zap, 
  LayoutGrid, Activity, ArrowUpRight, 
  FileSpreadsheet, Database, Table as TableIcon,
  Search, Filter, Info, Star, CheckCircle2,
  GraduationCap, ChevronRight, X
} from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";

type ExportKey = "students" | "attendance" | "ratings" | "contracts" | "teachers";

export default function ImportExportPage() {
  const [loading, setLoading] = useState<ExportKey | null>(null);

  // Filter States
  const [fFaculty, setFFaculty] = useState<string>("all");
  const [fGroup, setFGroup] = useState<string>("all");
  const [fCourse, setFCourse] = useState<string>("all");
  const [fBasis, setFBasis] = useState<string>("all");
  const [fForm, setFForm] = useState<string>("all");

  // Fetch Faculties
  const { data: faculties = [] } = useQuery({
    queryKey: ["export-faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").order("name_tg");
      return data || [];
    }
  });

  // Fetch Groups (filtered by faculty)
  const { data: groups = [] } = useQuery({
    queryKey: ["export-groups", fFaculty],
    queryFn: async () => {
      let query = supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null).order("name");
      if (fFaculty !== "all") query = query.eq("faculty_id", fFaculty);
      const { data } = await query;
      return data || [];
    }
  });

  const saveToExcel = (filename: string, data: any[], sheetName: string = "Data") => {
    if (data.length === 0) return toast.error("Маълумот барои содирот ёфт нашуд");
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, `${filename}_${new Date().toISOString().slice(0,10)}.xlsx`);
  };

  async function exportStudents() {
    setLoading("students");
    try {
      let query = supabase
        .from("students")
        .select("student_id_number, course, status, study_form, study_basis, profile:profiles!students_profile_fkey(first_name, last_name, email, phone), group:groups(name), faculty:faculties(name_tg)")
        .is("deleted_at", null);

      if (fFaculty !== "all") query = query.eq("faculty_id", fFaculty);
      if (fGroup !== "all") query = query.eq("group_id", fGroup);
      if (fCourse !== "all") query = query.eq("course", Number(fCourse));
      if (fBasis !== "all") query = query.eq("study_basis", fBasis);
      if (fForm !== "all") query = query.eq("study_form", fForm);

      const { data } = await query.order("created_at");

      const formatted = (data ?? []).map((s: any) => ({
        "ID-рақам": s.student_id_number || "",
        "Ному насаб": `${s.profile?.last_name || ""} ${s.profile?.first_name || ""}`,
        "Гурӯҳ": s.group?.name || "",
        "Факултет": s.faculty?.name_tg || "",
        "Курс": s.course || "",
        "Ҳолат": s.status || "",
        "Шакли таҳсил": s.study_form || "",
        "Асоси таҳсил": s.study_basis || "",
        "Email": s.profile?.email || "",
        "Телефон": s.profile?.phone || ""
      }));

      saveToExcel("students_filtered", formatted, "Students");
      toast.success(`${formatted.length} донишҷӯ содирот шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  async function exportAttendance() {
    setLoading("attendance");
    try {
      let query = supabase
        .from("attendance")
        .select(`
          status, created_at, 
          student:students!inner(
            student_id_number, 
            faculty_id, group_id, course, study_basis, study_form,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `);

      if (fFaculty !== "all") query = query.eq("student.faculty_id", fFaculty);
      if (fGroup !== "all") query = query.eq("student.group_id", fGroup);
      if (fCourse !== "all") query = query.eq("student.course", Number(fCourse));
      if (fBasis !== "all") query = query.eq("student.study_basis", fBasis);
      if (fForm !== "all") query = query.eq("student.study_form", fForm);

      const { data } = await query.order("created_at", { ascending: false }).limit(10000);

      const formatted = (data ?? []).map((a: any) => ({
        "Сана": a.created_at ? new Date(a.created_at).toLocaleDateString() : "",
        "Донишҷӯ": `${a.student?.profile?.last_name || ""} ${a.student?.profile?.first_name || ""}`,
        "ID-рақам": a.student?.student_id_number || "",
        "Ҳолат": a.status || ""
      }));

      saveToExcel("attendance_filtered", formatted, "Attendance");
      toast.success(`${formatted.length} сатр содирот шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  async function exportRatings() {
    setLoading("ratings");
    try {
      let query = supabase
        .from("ratings")
        .select(`
          score, kind, created_at, 
          student:students!inner(
            student_id_number, 
            faculty_id, group_id, course, study_basis, study_form,
            profile:profiles!students_profile_fkey(first_name, last_name)
          ), 
          subject:subjects(name_tg)
        `);

      if (fFaculty !== "all") query = query.eq("student.faculty_id", fFaculty);
      if (fGroup !== "all") query = query.eq("student.group_id", fGroup);
      if (fCourse !== "all") query = query.eq("student.course", Number(fCourse));
      if (fBasis !== "all") query = query.eq("student.study_basis", fBasis);
      if (fForm !== "all") query = query.eq("student.study_form", fForm);

      const { data } = await query.order("created_at", { ascending: false }).limit(10000);

      const formatted = (data ?? []).map((r: any) => ({
        "Донишҷӯ": `${r.student?.profile?.last_name || ""} ${r.student?.profile?.first_name || ""}`,
        "ID-рақам": r.student?.student_id_number || "",
        "Фан": r.subject?.name_tg || "",
        "Навъи баҳо": r.kind || "",
        "Балл": r.score || 0,
        "Сана": r.created_at ? new Date(r.created_at).toLocaleDateString() : ""
      }));

      saveToExcel("ratings_filtered", formatted, "Ratings");
      toast.success(`${formatted.length} баҳо содирот шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  async function exportContracts() {
    setLoading("contracts");
    try {
      let query = supabase
        .from("student_contracts")
        .select(`
          contract_number, status, amount, paid_amount, balance_amount, contract_date, 
          student:students!inner(
            student_id_number, 
            faculty_id, group_id, course, study_basis, study_form,
            profile:profiles!students_profile_fkey(first_name, last_name), 
            group:groups(name)
          )
        `);

      if (fFaculty !== "all") query = query.eq("student.faculty_id", fFaculty);
      if (fGroup !== "all") query = query.eq("student.group_id", fGroup);
      if (fCourse !== "all") query = query.eq("student.course", Number(fCourse));
      if (fBasis !== "all") query = query.eq("student.study_basis", fBasis);
      if (fForm !== "all") query = query.eq("student.study_form", fForm);

      const { data } = await query.is("deleted_at", null).order("created_at", { ascending: false });

      const formatted = (data ?? []).map((c: any) => ({
        "Донишҷӯ": `${c.student?.profile?.last_name || ""} ${c.student?.profile?.first_name || ""}`,
        "Гурӯҳ": c.student?.group?.name || "",
        "ID-рақам": c.student?.student_id_number || "",
        "Шартнома №": c.contract_number || "",
        "Ҳолат": c.status || "",
        "Маблағи умумӣ": c.amount || 0,
        "Пардохт": c.paid_amount || 0,
        "Бақия": c.balance_amount || 0,
        "Сана": c.contract_date ? new Date(c.contract_date).toLocaleDateString() : ""
      }));

      saveToExcel("contracts_filtered", formatted, "Contracts");
      toast.success(`${formatted.length} шартнома содирот шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  async function exportTeachers() {
    setLoading("teachers");
    try {
      const { data } = await supabase
        .from("teachers")
        .select("id, profile:profiles!teachers_profile_fkey(first_name, last_name, email, phone), department:departments(name_tg)")
        .is("deleted_at", null);

      const formatted = (data ?? []).map((t: any) => ({
        "Ному насаб": `${t.profile?.last_name || ""} ${t.profile?.first_name || ""}`,
        "Кафедра": t.department?.name_tg || "",
        "Email": t.profile?.email || "",
        "Телефон": t.profile?.phone || ""
      }));

      saveToExcel("teachers_report", formatted, "Teachers");
      toast.success(`${formatted.length} омӯзгор содир шуд`);
    } catch (e: any) { toast.error(e.message); }
    setLoading(null);
  }

  const reports = [
    { key: "students", label: "Донишҷӯён", icon: Users, tone: "blue", desc: "Рӯйхати донишҷӯён бо тафсилот" },
    { key: "attendance", label: "Давомот", icon: BarChart3, tone: "rose", desc: "Ҳисоботи ҳузуру ғоибӣ" },
    { key: "ratings", label: "Рейтингҳо", icon: Star, tone: "amber", desc: "Натиҷаҳои баҳогузорӣ" },
    { key: "contracts", label: "Шартномаҳо", icon: FileCheck, tone: "emerald", desc: "Ҳисоботи молиявии шартномаҳо" },
    { key: "teachers", label: "Омӯзгорон", icon: GraduationCap, tone: "violet", desc: "Рӯйхати ҳайати омӯзгорон" },
  ];

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1440px] mx-auto space-y-8 px-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-500/10"><FileSpreadsheet className="h-6 w-6" /></div>
             <div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-none">Маркази содирот (Excel)</h1>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-2">
                   <ShieldCheck className="h-3 w-3 text-emerald-500" /> Advanced Reporting & Data Export
                </p>
             </div>
          </div>

          <div className="flex items-center gap-3 bg-white/40 backdrop-blur-xl p-1.5 rounded-2xl border border-white shadow-sm">
            <div className="px-4 py-2 flex items-center gap-3">
               <Database className="h-4 w-4 text-slate-400" />
               <span className="text-[11px] font-black text-slate-900 uppercase tracking-widest">Supabase Engine</span>
            </div>
          </div>
        </div>

        {/* Stats / Quick Info */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
           {[
             { label: "Формат", value: "Excel (.xlsx)", icon: FileSpreadsheet, tone: "emerald" },
             { label: "Суръат", value: "Fast Export", icon: Zap, tone: "amber" },
             { label: "Навъи ҳисобот", value: reports.length, icon: TableIcon, tone: "blue" },
             { label: "Ҳолат", value: "Ready", icon: CheckCircle2, tone: "violet" },
           ].map((s, i) => (
             <div key={i} className="p-5 rounded-[2rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 flex items-center gap-5 group cursor-default">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg", 
                  s.tone === "blue" ? "bg-blue-500 shadow-blue-500/20" : 
                  s.tone === "amber" ? "bg-amber-500 shadow-amber-500/20" : 
                  s.tone === "emerald" ? "bg-emerald-500 shadow-emerald-500/20" : "bg-violet-500 shadow-violet-500/20")}>
                   <s.icon className="h-5 w-5" />
                </div>
                <div>
                   <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p>
                   <p className="text-sm font-black text-slate-800 leading-none mt-1">{s.value}</p>
                </div>
             </div>
           ))}
        </div>

        {/* Filter Bar */}
        <div className="bg-white/50 backdrop-blur-md p-4 rounded-[2.2rem] border border-white shadow-sm space-y-4">
           <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-3">
                 <Filter className="h-4 w-4 text-indigo-600" />
                 <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Филтрҳои содирот</span>
              </div>
              {(fFaculty !== "all" || fGroup !== "all" || fCourse !== "all" || fBasis !== "all" || fForm !== "all") && (
                 <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => { setFFaculty("all"); setFGroup("all"); setFCourse("all"); setFBasis("all"); setFForm("all"); }}
                    className="h-8 rounded-xl text-rose-500 hover:bg-rose-50 font-black text-[9px] uppercase tracking-widest gap-2"
                 >
                    <X className="h-3 w-3" /> Тоза кардан
                 </Button>
              )}
           </div>

           <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <Select value={fFaculty} onValueChange={(v) => { setFFaculty(v); setFGroup("all"); }}>
                 <SelectTrigger className="h-10 rounded-xl bg-white border-none shadow-sm font-bold text-[10px]">
                    <SelectValue placeholder="Факултет" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl border-slate-100 font-bold">
                    <SelectItem value="all">Ҳама Факултетҳо</SelectItem>
                    {faculties.map((f: any) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}
                 </SelectContent>
              </Select>

              <Select value={fGroup} onValueChange={setFGroup}>
                 <SelectTrigger className="h-10 rounded-xl bg-white border-none shadow-sm font-bold text-[10px]">
                    <SelectValue placeholder="Гурӯҳ" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl border-slate-100 font-bold">
                    <SelectItem value="all">Ҳама Гурӯҳҳо</SelectItem>
                    {groups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                 </SelectContent>
              </Select>

              <Select value={fCourse} onValueChange={setFCourse}>
                 <SelectTrigger className="h-10 rounded-xl bg-white border-none shadow-sm font-bold text-[10px]">
                    <SelectValue placeholder="Курс" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl border-slate-100 font-bold">
                    <SelectItem value="all">Ҳама Курсҳо</SelectItem>
                    {[1, 2, 3, 4, 5].map((c) => <SelectItem key={c} value={String(c)}>{c}-ум курс</SelectItem>)}
                 </SelectContent>
              </Select>

              <Select value={fBasis} onValueChange={setFBasis}>
                 <SelectTrigger className="h-10 rounded-xl bg-white border-none shadow-sm font-bold text-[10px]">
                    <SelectValue placeholder="Асос" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl border-slate-100 font-bold">
                    <SelectItem value="all">Ҳама Асосҳо</SelectItem>
                    <SelectItem value="budget">Буҷавӣ</SelectItem>
                    <SelectItem value="contract">Шартномавӣ</SelectItem>
                 </SelectContent>
              </Select>

              <Select value={fForm} onValueChange={setFForm}>
                 <SelectTrigger className="h-10 rounded-xl bg-white border-none shadow-sm font-bold text-[10px]">
                    <SelectValue placeholder="Шакл" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl border-slate-100 font-bold">
                    <SelectItem value="all">Ҳама Шаклҳо</SelectItem>
                    <SelectItem value="full_time">Рӯзона</SelectItem>
                    <SelectItem value="part_time">Ғоибона</SelectItem>
                    <SelectItem value="distance">Фосилавӣ</SelectItem>
                 </SelectContent>
              </Select>
           </div>
        </div>

        {/* Export Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reports.map((r) => {
            const Icon = r.icon;
            const isLoading = loading === r.key;
            
            const exportFn = 
              r.key === 'students' ? exportStudents :
              r.key === 'attendance' ? exportAttendance :
              r.key === 'ratings' ? exportRatings :
              r.key === 'contracts' ? exportContracts : exportTeachers;

            return (
              <div 
                key={r.key} 
                className="group relative rounded-[2.5rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/20 hover:border-primary/20 transition-all duration-500 overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-6">
                   <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg opacity-20 group-hover:opacity-100 transition-all transform group-hover:-rotate-12", 
                      r.tone === "blue" ? "bg-blue-500" : 
                      r.tone === "rose" ? "bg-rose-500" : 
                      r.tone === "amber" ? "bg-amber-500" : 
                      r.tone === "emerald" ? "bg-emerald-500" : "bg-violet-500"
                   )}>
                      <Icon className="h-6 w-6" />
                   </div>
                </div>

                <div className="p-10">
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Report Module</p>
                   <h3 className="text-xl font-black text-slate-900 mb-3">{r.label}</h3>
                   <p className="text-xs font-medium text-slate-400 leading-relaxed max-w-[200px] mb-10">
                      {r.desc}
                   </p>

                   <Button 
                      onClick={exportFn} 
                      disabled={!!loading}
                      className="w-full h-12 rounded-2xl bg-slate-900 text-white font-black text-[10px] uppercase tracking-widest gap-3 shadow-xl shadow-slate-900/10 hover:shadow-slate-900/20 transition-all"
                   >
                      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                      Содирот ба Excel
                   </Button>
                </div>

                <div className="px-10 py-5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                   <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Info className="h-3 w-3" /> XLSX Format Ready
                   </span>
                   <ArrowUpRight className="h-3.5 w-3.5 text-slate-200 group-hover:text-slate-400 transition-colors" />
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
}

// Re-using icon for teachers
const GraduationCap = (props: any) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </svg>
);
