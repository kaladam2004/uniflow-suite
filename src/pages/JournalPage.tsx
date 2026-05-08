import { useMemo, useState, useEffect } from "react";
import { 
  Save, Printer, Calendar, BookOpen, CheckCircle2, 
  MessageSquare, ChevronRight, ClipboardCheck, 
  Users, UserCheck, School, Search,
  Filter, LayoutGrid, ListChecks, 
  AlertCircle, Loader2, ChevronLeft, ChevronRight as ChevronRightIcon,
  Plus, MessageCircle, MoreHorizontal
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useJournal, StudentWithProfile } from "@/hooks/useJournal";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, endOfMonth, addDays, parseISO, startOfWeek } from "date-fns";
import { ru } from "date-fns/locale";

export default function JournalPage() {
  const { user, primaryRole } = useAuth();
  const journal = useJournal();

  // 1. State
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [filters, setFilters] = useState({ faculty_id: "all", teacher_id: "all", group_id: "all" });
  const [selectedLessonId, setSelectedLessonId] = useState("");

  const isManager = ["super_admin", "dean", "vice_dean", "head_of_department"].includes(primaryRole || "");
  const canEdit = ["teacher", "vice_dean", "super_admin"].includes(primaryRole || "");

  // 2. Metadata Filters
  const { data: faculties = [] } = useQuery({ queryKey: ["fac-j-v5"], queryFn: async () => (await supabase.from("faculties").select("id, name_tg").is("deleted_at", null)).data ?? [] });
  const { data: teachers = [] } = useQuery({ queryKey: ["teach-j-v5"], queryFn: async () => (await supabase.from("profiles").select("user_id, first_name, last_name")).data ?? [] });
  const { data: groups = [] } = useQuery({ 
    queryKey: ["grp-j-v5", filters.faculty_id], 
    queryFn: async () => {
      let q = supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null);
      if (filters.faculty_id !== "all") q = q.eq("faculty_id", filters.faculty_id);
      return (await q).data ?? [];
    }
  });

  // 3. Lessons Fetching
  const { data: lessons = [], isLoading: lessonsLoading } = useQuery({
    queryKey: ["journal-lessons-v5", filters, primaryRole, user?.id],
    queryFn: async () => {
      let q = supabase.from("schedule_lessons").select(`
        *,
        group:groups(name, faculty_id),
        subject:subjects(name_tg, name_ru),
        teacher:profiles!teacher_id(first_name, last_name)
      `);
      const { data: sem } = await supabase.from("semesters").select("id").eq("is_current", true).maybeSingle();
      if (sem) q = q.eq("semester_id", sem.id);
      if (primaryRole === "teacher") q = q.eq("teacher_id", user?.id);
      else {
        if (filters.teacher_id !== "all") q = q.eq("teacher_id", filters.teacher_id);
        if (filters.group_id !== "all") q = q.eq("group_id", filters.group_id);
      }
      const { data } = await q;
      let result = data || [];
      if (filters.faculty_id !== "all") result = result.filter((l: any) => l.group?.faculty_id === filters.faculty_id);
      return result;
    }
  });

  const selectedLesson = useMemo(() => lessons.find((l: any) => l.id === selectedLessonId), [lessons, selectedLessonId]);

  // 4. Monthly/Period Instances
  const monthStart = startOfMonth(selectedMonth);
  const monthEnd = endOfMonth(selectedMonth);
  
  const { data: instances = [], refetch: refetchInstances } = useQuery({
    queryKey: ["journal-month-instances-v5", selectedLessonId, format(monthStart, "yyyy-MM")],
    enabled: !!selectedLessonId,
    queryFn: async () => {
      const { data } = await supabase
        .from("lesson_instances")
        .select("*")
        .eq("schedule_lesson_id", selectedLessonId)
        .gte("lesson_date", format(monthStart, "yyyy-MM-dd"))
        .lte("lesson_date", format(monthEnd, "yyyy-MM-dd"))
        .order("lesson_date");
      return data || [];
    }
  });

  // 5. Students
  const { data: students = [], isLoading: studentsLoading } = journal.useGroupStudents(selectedLesson?.group_id);

  // 6. Attendance & Notes
  const { data: journalData = { attendance: {}, notes: {} }, refetch: refetchData } = useQuery({
    queryKey: ["journal-data-v5", instances.map(i => i.id)],
    enabled: instances.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("attendance").select("*").in("lesson_instance_id", instances.map(i => i.id));
      const attMap: Record<string, string> = {};
      const noteMap: Record<string, string> = {};
      data?.forEach(a => {
        attMap[`${a.lesson_instance_id}_${a.student_id}`] = a.status;
        noteMap[`${a.lesson_instance_id}_${a.student_id}`] = a.notes || "";
      });
      return { attendance: attMap, notes: noteMap };
    }
  });

  const [localAtt, setLocalAtt] = useState<Record<string, string>>({});
  const [localNotes, setLocalNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (journalData) { setLocalAtt(journalData.attendance); setLocalNotes(journalData.notes); }
  }, [journalData]);

  const toggleAtt = (instId: string, studId: string) => {
    if (!canEdit) return;
    const k = `${instId}_${studId}`;
    setLocalAtt(prev => ({ ...prev, [k]: prev[k] === "absent" ? "present" : "absent" }));
  };

  const handleSave = async () => {
    if (instances.length === 0 || !students.length) return;
    const rows = [];
    for (const inst of instances) {
      for (const stud of students) {
        const k = `${inst.id}_${stud.id}`;
        rows.push({ lesson_instance_id: inst.id, student_id: stud.id, status: localAtt[k] || "present", notes: localNotes[k] || null, recorded_by: user?.id });
      }
    }
    const { error } = await supabase.from("attendance").upsert(rows, { onConflict: "lesson_instance_id,student_id" });
    if (error) toast.error(error.message); else { toast.success("Захира шуд"); refetchData(); }
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9] p-4 md:p-6 space-y-4 animate-in fade-in duration-300">
      <style>{`
        .edupage-table { border-spacing: 0; border-collapse: separate; }
        .edupage-table th, .edupage-table td { border-right: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0; }
        .sticky-col { position: sticky; left: 0; background: white; z-index: 10; border-right: 2px solid #cbd5e1 !important; }
        .vertical-header { writing-mode: vertical-rl; transform: rotate(180deg); padding: 12px 4px; font-size: 10px; font-weight: 800; text-transform: uppercase; }
        .att-cell { width: 34px; height: 34px; display: flex; items-center justify-center; cursor: pointer; transition: all 0.1s; font-weight: 900; font-size: 14px; }
        .att-cell:hover { opacity: 0.8; transform: scale(1.05); }
        .att-present { background-color: #22c55e; color: white; }
        .att-absent { background-color: #ef4444; color: white; }
        .att-empty { background-color: #f8fafc; color: #cbd5e1; }
      `}</style>

      {/* Header */}
      <div className="flex justify-between items-center bg-white p-4 rounded-xl border shadow-sm no-print">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-indigo-600 flex items-center justify-center text-white"><BookOpen className="h-6 w-6" /></div>
          <div><h1 className="text-xl font-black text-slate-900">Журнали EduPage</h1><p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Давомот ва қайди мавзӯъҳо</p></div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-100 rounded-lg p-1 mr-4">
             <Button size="icon" variant="ghost" className="h-8 w-8" onClick={()=>setSelectedMonth(d => addDays(d, -30))}><ChevronLeft className="h-4 w-4" /></Button>
             <span className="px-4 text-xs font-black uppercase">{format(selectedMonth, "LLLL yyyy", { locale: ru })}</span>
             <Button size="icon" variant="ghost" className="h-8 w-8" onClick={()=>setSelectedMonth(d => addDays(d, 30))}><ChevronRightIcon className="h-4 w-4" /></Button>
          </div>
          <Button onClick={() => window.print()} variant="outline" className="h-9 px-4 rounded-lg font-black text-[10px] uppercase"><Printer className="h-4 w-4 mr-2" /> ЧОП</Button>
          {canEdit && <Button onClick={handleSave} className="h-9 px-6 rounded-lg bg-emerald-600 text-white font-black text-[10px] uppercase shadow-md hover:bg-emerald-700 transition-all"><Save className="h-4 w-4 mr-2" /> ЗАХИРА</Button>}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border shadow-sm no-print grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {isManager && (
            <>
              <ESelect label="Факултет" value={filters.faculty_id} onChange={v => setFilters({...filters, faculty_id: v})} options={faculties} />
              <ESelect label="Омӯзгор" value={filters.teacher_id} onChange={v => setFilters({...filters, teacher_id: v})} options={teachers.map(t => ({id: t.user_id, name: `${t.last_name} ${t.first_name}`}))} />
              <ESelect label="Гурӯҳ" value={filters.group_id} onChange={v => setFilters({...filters, group_id: v})} options={groups} />
            </>
          )}
          <div className="md:col-span-2 space-y-1">
            <label className="text-[9px] font-black uppercase text-slate-400 ml-1">Интихоби Дарс</label>
            <Select value={selectedLessonId} onValueChange={setSelectedLessonId}>
              <SelectTrigger className="h-9 rounded-lg bg-slate-50 border-none font-bold text-xs"><SelectValue placeholder="Дарсро интихоб кунед" /></SelectTrigger>
              <SelectContent>{lessons.map((l: any) => <SelectItem key={l.id} value={l.id} className="text-xs font-bold py-2"><span className="text-indigo-600">{l.group?.name}</span> • {l.subject?.name_tg}</SelectItem>)}</SelectContent>
            </Select>
          </div>
      </div>

      {/* EduPage Journal Table */}
      {!selectedLessonId ? (
        <div className="bg-white py-40 rounded-2xl border border-dashed text-center"><Search className="h-10 w-10 mx-auto text-slate-200 mb-4" /><h3 className="text-lg font-black text-slate-400 uppercase">Интихоби дарс лозим аст</h3></div>
      ) : (
        <div className="bg-white rounded-xl border shadow-lg overflow-hidden flex flex-col h-[calc(100vh-280px)]">
          <div className="overflow-auto flex-1 relative">
            <table className="edupage-table w-full text-left">
              <thead className="sticky top-0 z-20 bg-slate-50">
                <tr>
                  <th className="sticky-col top-0 p-4 min-w-[250px] bg-slate-100 font-black text-[11px] uppercase tracking-widest text-slate-500">Донишҷӯ</th>
                  {instances.map(inst => (
                    <th key={inst.id} className="p-0 text-center bg-white min-w-[40px]">
                      <div className="flex flex-col items-center">
                        <div className="vertical-header h-32 flex items-center justify-center text-slate-600">
                          {format(parseISO(inst.lesson_date), "dd MMMM, EEEE", { locale: ru })}
                        </div>
                        <div className="bg-slate-100 w-full py-1 text-[10px] font-black border-t">{format(parseISO(inst.lesson_date), "dd.MM")}</div>
                      </div>
                    </th>
                  ))}
                  <th className="bg-slate-100 min-w-[500px]"></th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {studentsLoading ? <tr><td colSpan={instances.length + 2} className="p-20 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-indigo-600" /></td></tr> : students.map((student, sIdx) => (
                  <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                    <td className="sticky-col p-3 font-bold text-[12px] text-slate-700 flex items-center gap-3">
                      <span className="text-[9px] text-slate-300 font-black w-4">{sIdx + 1}</span>
                      {student.last_name} {student.first_name}
                    </td>
                    {instances.map(inst => {
                      const k = `${inst.id}_${student.id}`;
                      const st = localAtt[k];
                      return (
                        <td key={inst.id} className="p-0 text-center">
                          <div 
                            onClick={() => toggleAtt(inst.id, student.id)}
                            className={cn(
                              "att-cell mx-auto",
                              st === "absent" ? "att-absent" : st === "present" ? "att-present" : "att-empty"
                            )}
                          >
                            {st === "absent" ? "Н" : st === "present" ? "Ҳ" : ""}
                          </div>
                        </td>
                      );
                    })}
                    <td className="p-0"></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Footer for Topics */}
          <div className="bg-slate-50 border-t p-4 no-print overflow-x-auto">
            <div className="flex gap-4">
               <div className="min-w-[200px] flex items-center gap-2"><LayoutGrid className="h-4 w-4 text-slate-400" /><span className="text-[10px] font-black uppercase text-slate-500">Мавзӯъҳои дарсӣ:</span></div>
               {instances.map(inst => (
                 <div key={inst.id} className="min-w-[150px] space-y-1">
                    <p className="text-[9px] font-black text-slate-400">{format(parseISO(inst.lesson_date), "dd.MM")}</p>
                    <Input 
                      value={inst.topic || ""} 
                      onChange={async (e) => { await supabase.from("lesson_instances").update({ topic: e.target.value }).eq("id", inst.id); refetchInstances(); }}
                      className="h-8 text-[10px] font-bold border-slate-200 focus:bg-white" 
                    />
                 </div>
               ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ESelect({ label, value, onChange, options = [] }: any) {
  return (
    <div className="space-y-1">
      <label className="text-[9px] font-black uppercase text-slate-400 ml-1">{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 rounded-lg bg-slate-50 border-none font-bold text-xs"><SelectValue /></SelectTrigger>
        <SelectContent className="rounded-lg border-none shadow-xl">{options.map((o: any) => <SelectItem key={o.id} value={o.id} className="text-xs font-bold py-2">{o.name_tg || o.name}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}
