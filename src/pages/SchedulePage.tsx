import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  CalendarDays, Printer, Plus, UserCheck,
  MapPin, Loader2, Filter, AlertCircle, Lock,
  Edit3, Clock
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"] as const;
type WeekdayKey = typeof WEEKDAYS[number];

const KIND_STYLE: Record<string, string> = {
  lecture: "border-l-4 border-l-indigo-600 bg-indigo-50/40 text-indigo-900",
  seminar: "border-l-4 border-l-violet-600 bg-violet-50/40 text-violet-900",
  lab: "border-l-4 border-l-emerald-600 bg-emerald-50/40 text-emerald-900",
  consultation: "border-l-4 border-l-amber-600 bg-amber-50/40 text-amber-900",
};

export default function SchedulePage() {
  const { confirm, dialog } = useConfirm();
  const { t } = useTranslation();
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("");
  const [filters, setFilters] = useState({ faculty_id: "all", course: "all", group_id: "all", teacher_id: "all", classroom_id: "all" });
  const [editing, setEditing] = useState<any | null>(null);

  const KIND_LABEL: Record<string, string> = {
    lecture: t('schedule.kindLecture'),
    seminar: t('schedule.kindSeminar'),
    lab: t('schedule.kindLab'),
    consultation: t('schedule.kindConsult'),
  };

  // 1. Roles - STRICTLY VICE-DEAN ONLY
  const { data: userRole } = useQuery({
    queryKey: ["role-strict-v13"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { canEdit: false };
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id).is("revoked_at", null);
      const roleList = roles?.map(r => r.role) || [];
      return { canEdit: roleList.includes("vice_dean") };
    }
  });

  const canEdit = userRole?.canEdit;

  // 2. Semesters
  const { data: semesters = [] } = useQuery({
    queryKey: ["sem-v11"],
    queryFn: async () => (await supabase.from("semesters").select("*").order("start_date", { ascending: false })).data ?? []
  });

  useEffect(() => {
    if (semesters.length > 0 && !selectedSemesterId) {
      const cur = semesters.find((s: any) => s.is_current) || semesters[0];
      setSelectedSemesterId(cur.id);
    }
  }, [semesters]);

  // 3. Metadata
  const { data: faculties = [] } = useQuery({ queryKey: ["fac-v11"], queryFn: async () => (await supabase.from("faculties").select("id, name_tg").is("deleted_at", null)).data ?? [] });
  const { data: groups = [] } = useQuery({
    queryKey: ["grp-v11", filters.faculty_id, filters.course],
    queryFn: async () => {
      let q = supabase.from("groups").select("*").is("deleted_at", null);
      if (filters.faculty_id !== "all") q = q.eq("faculty_id", filters.faculty_id);
      if (filters.course !== "all") q = q.eq("course", Number(filters.course));
      return (await q.order("name")).data ?? [];
    }
  });
  const { data: teachers = [] } = useQuery({ queryKey: ["teach-v11"], queryFn: async () => (await supabase.from("profiles").select("user_id, first_name, last_name")).data ?? [] });
  const { data: rooms = [] } = useQuery({ queryKey: ["rms-v11"], queryFn: async () => (await supabase.from("classrooms").select("*").is("deleted_at", null)).data ?? [] });
  const { data: subjects = [] } = useQuery({ queryKey: ["subj-v11"], queryFn: async () => (await supabase.from("subjects").select("*").is("deleted_at", null)).data ?? [] });
  const { data: slots = [] } = useQuery({ queryKey: ["slots-v11"], queryFn: async () => (await supabase.from("time_slots").select("*").order("slot_number")).data ?? [] });

  // 4. Lessons
  const { data: rawLessons = [], isLoading: lessonsLoading, refetch } = useQuery({
    queryKey: ["less-v11", selectedSemesterId, filters],
    enabled: !!selectedSemesterId,
    queryFn: async () => {
      let q = supabase.from("schedule_lessons").select("*").eq("semester_id", selectedSemesterId);
      if (filters.group_id !== "all") q = q.eq("group_id", filters.group_id);
      if (filters.teacher_id !== "all") q = q.eq("teacher_id", filters.teacher_id);
      if (filters.classroom_id !== "all") q = q.eq("classroom_id", filters.classroom_id);
      return (await q).data ?? [];
    }
  });

  const subjMap = useMemo(() => new Map(subjects.map(s => [s.id, s])), [subjects]);
  const teachMap = useMemo(() => new Map(teachers.map(t => [t.user_id, t])), [teachers]);
  const rmMap = useMemo(() => new Map(rooms.map(r => [r.id, r])), [rooms]);

  const lessons = useMemo(() => (rawLessons || []).map((l: any) => ({
    ...l,
    subject: subjMap.get(l.subject_id),
    teacher: teachMap.get(l.teacher_id),
    classroom: rmMap.get(l.classroom_id)
  })), [rawLessons, subjMap, teachMap, rmMap]);

  const filteredGroups = useMemo(() => (filters.group_id !== "all" ? groups.filter(g => g.id === filters.group_id) : groups), [groups, filters.group_id]);

  const cellMap = useMemo(() => {
    const m = new Map<string, any[]>();
    lessons.forEach(l => {
      const k = `${l.group_id}|${l.weekday}|${l.time_slot_id}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(l);
    });
    return m;
  }, [lessons]);

  return (
    <div className="min-h-screen bg-[#f8fafc] print:bg-white p-6 md:p-8">
      {dialog}
      <style>{`
        .lesson-card-zoom { transition: all 0.2s ease-out; backface-visibility: hidden; }
        .lesson-card-zoom:hover { transform: scale(1.2); z-index: 50; position: relative; box-shadow: 0 20px 40px -10px rgba(0,0,0,0.15); }
        @media print {
          @page { size: landscape; margin: 5mm; }
          .no-print { display: none !important; }
          .print-break { page-break-after: always; margin: 0 !important; padding: 0 !important; border: none !important; }
          body { background: white !important; }
          .min-h-screen { min-height: auto !important; padding: 0 !important; }
          table { width: 100% !important; border-collapse: collapse !important; table-layout: fixed !important; }
          th, td { border: 1px solid #000 !important; color: black !important; padding: 4px !important; }
          .rounded-3xl, .rounded-2xl { border-radius: 0 !important; }
          .shadow-sm, .shadow-lg, .shadow-xl { shadow: none !important; box-shadow: none !important; }
          .bg-slate-50, .bg-indigo-50, .bg-violet-50, .bg-emerald-50, .bg-amber-50 { background-color: transparent !important; }
          .text-indigo-900, .text-violet-900, .text-emerald-900, .text-amber-900 { color: black !important; }
        }
      `}</style>

      <div className="max-w-[1800px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center no-print">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-lg"><CalendarDays className="h-7 w-7" /></div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">{t('schedule.universityTitle')}</h1>
              <Select value={selectedSemesterId} onValueChange={setSelectedSemesterId}>
                <SelectTrigger className="h-6 border-none p-0 bg-transparent text-indigo-600 font-bold text-[10px] uppercase tracking-wider"><SelectValue /></SelectTrigger>
                <SelectContent>{semesters.map((s: any) => <SelectItem key={s.id} value={s.id} className="text-[10px] font-bold">{s.academic_year} — {s.type}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-3">
            {!canEdit && <div className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-xl text-[10px] font-black tracking-widest"><Lock className="h-3 w-3" /> {t('schedule.readOnly')}</div>}
            <Button onClick={() => window.print()} variant="outline" className="h-10 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-sm"><Printer className="h-4 w-4 mr-2" /> {t('schedule.printBtn')}</Button>
            {canEdit && <Button onClick={() => setEditing({})} className="h-10 px-8 rounded-xl bg-indigo-600 text-white font-black text-[10px] uppercase tracking-widest shadow-xl shadow-indigo-100"><Plus className="h-4 w-4 mr-2" /> {t('schedule.addBtn')}</Button>}
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-6 rounded-3xl border no-print grid grid-cols-2 md:grid-cols-5 gap-4">
          <VSelect label={t('schedule.filterFaculty')} value={filters.faculty_id} onChange={v => setFilters({ ...filters, faculty_id: v, group_id: "all" })} options={faculties} />
          <VSelect label={t('schedule.filterCourse')} value={filters.course} onChange={v => setFilters({ ...filters, course: v, group_id: "all" })} options={[1, 2, 3, 4, 5].map(c => ({ id: c.toString(), name_tg: t('schedule.courseLabel', { n: c }) }))} />
          <VSelect label={t('schedule.filterGroup')} value={filters.group_id} onChange={v => setFilters({ ...filters, group_id: v })} options={groups.map(g => ({ id: g.id, name_tg: g.name }))} />
          <VSelect label={t('schedule.filterTeacher')} value={filters.teacher_id} onChange={v => setFilters({ ...filters, teacher_id: v })} options={teachers.map(t => ({ id: t.user_id, name_tg: `${t.last_name} ${t.first_name}` }))} />
          <VSelect label={t('schedule.filterClassroom')} value={filters.classroom_id} onChange={v => setFilters({ ...filters, classroom_id: v })} options={rooms.map(r => ({ id: r.id, name_tg: `${r.building}-${r.number}` }))} />
        </div>

        {/* Content */}
        <div className="space-y-10">
          {lessonsLoading ? (
            <div className="py-20 text-center"><Loader2 className="h-10 w-10 animate-spin mx-auto text-indigo-600" /></div>
          ) : filteredGroups.length === 0 ? (
            <div className="text-center py-32 bg-white rounded-3xl border"><AlertCircle className="h-12 w-12 mx-auto mb-4 text-slate-100" /> {t('schedule.noDataFound')}.</div>
          ) : (
            filteredGroups.map(group => (
              <div key={group.id} className="bg-white rounded-3xl border overflow-hidden shadow-sm print-break">
                <div className="bg-slate-50/50 p-6 border-b flex justify-between items-center print:bg-white">
                  <h2 className="text-xl font-black text-slate-900">{group.name} <span className="bg-indigo-600 text-white text-[9px] px-2 py-0.5 rounded-full ml-3 uppercase no-print">{t('schedule.courseLabel', { n: group.course })}</span></h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-slate-50/20 text-[10px] font-black uppercase text-slate-400 border-b">
                        <th className="w-24 p-5 text-left">{t('schedule.timeCol')}</th>
                        {WEEKDAYS.map(d => <th key={d} className="p-5 border-l text-center">{t(`weekday.${d}`)}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {slots.map(ts => (
                        <tr key={ts.id} className="border-b last:border-0 hover:bg-slate-50/10 transition-colors">
                          <td className="p-5 font-black text-sm text-slate-800 border-r">{ts.start_time.slice(0, 5)}</td>
                          {WEEKDAYS.map(d => {
                            const lsns = cellMap.get(`${group.id}|${d}|${ts.id}`) ?? [];
                            return (
                              <td key={d} className="p-2 border-l min-w-[170px] align-top">
                                {lsns.map(l => (
                                  <div
                                    key={l.id}
                                    onClick={() => canEdit && setEditing(l)}
                                    className={cn("p-4 rounded-2xl border mb-2 lesson-card-zoom shadow-sm group", canEdit ? "cursor-pointer" : "cursor-default", KIND_STYLE[l.lesson_kind])}
                                  >
                                    <div className="flex justify-between items-start mb-1.5 no-print">
                                      <span className="text-[9px] font-black uppercase opacity-60">{KIND_LABEL[l.lesson_kind]}</span>
                                      {!canEdit && <Lock className="h-3 w-3 opacity-20" />}
                                    </div>
                                    <p className="text-[13px] font-black leading-tight text-slate-900 mb-2">{l.subject?.name_tg}</p>
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600"><UserCheck className="h-3.5 w-3.5 text-indigo-600 no-print" /> <span className="truncate">{l.teacher?.last_name}</span></div>
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 mt-0.5"><MapPin className="h-3.5 w-3.5 no-print" /> {l.classroom?.building}-{l.classroom?.number}</div>
                                  </div>
                                ))}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {editing && <EditDialog editing={editing} onClose={() => setEditing(null)} refetch={refetch} semesterId={selectedSemesterId} subjects={subjects} teachers={teachers} rooms={rooms} groups={groups} slots={slots} />}
    </div>
  );
}

function VSelect({ label, value, onChange, options = [] }: any) {
  const { t } = useTranslation();
  return (
    <div className="space-y-1.5">
      <Label className="text-[10px] font-black uppercase text-slate-400 ml-1">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-10 rounded-xl bg-white border font-bold text-xs shadow-sm"><SelectValue /></SelectTrigger>
        <SelectContent className="rounded-xl border-none shadow-2xl">
          <SelectItem value="all" className="font-bold">{t('common.all')}</SelectItem>
          {options.map((o: any) => <SelectItem key={o.id} value={o.id} className="text-xs font-medium py-2.5">{o.name_tg || o.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function EditDialog({ editing, onClose, refetch, semesterId, subjects, teachers, rooms, groups, slots }: any) {
  const { t } = useTranslation();
  const isEdit = !!editing.id;
  const [form, setForm] = useState({ weekday: editing.weekday || "mon", time_slot_id: editing.time_slot_id || "", subject_id: editing.subject_id || "", teacher_id: editing.teacher_id || "", classroom_id: editing.classroom_id || "", group_id: editing.group_id || "", lesson_kind: editing.lesson_kind || "lecture", week_type: editing.week_type || "weekly" });

  const save = async () => {
    if (!form.subject_id || !form.teacher_id || !form.group_id || !form.time_slot_id) return toast.error(t('schedule.fillRequired'));
    const { error } = isEdit
      ? await supabase.from("schedule_lessons").update({ ...form, semester_id: semesterId }).eq("id", editing.id)
      : await supabase.from("schedule_lessons").insert({ ...form, semester_id: semesterId });
    if (error) toast.error(error.message);
    else { toast.success(t('schedule.savedSuccess')); refetch(); onClose(); }
  };

  const weekdayOptions = (["mon", "tue", "wed", "thu", "fri", "sat"] as const).map(d => ({ id: d, name: t(`weekday.${d}`) }));

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-xl p-10 rounded-[2rem] bg-white border-none shadow-2xl z-[300]">
        <DialogTitle className="text-2xl font-black mb-8 text-slate-900">{isEdit ? t('schedule.editLesson') : t('schedule.addLessonTitle')}</DialogTitle>
        <div className="space-y-4">
          <DSelect label={t('schedule.dayLabel')} value={form.weekday} onChange={v => setForm({ ...form, weekday: v })} options={weekdayOptions} />
          <DSelect label={t('schedule.filterGroup')} value={form.group_id} onChange={v => setForm({ ...form, group_id: v })} options={groups} />
          <DSelect label={t('schedule.subject')} value={form.subject_id} onChange={v => setForm({ ...form, subject_id: v })} options={subjects} />
          <DSelect label={t('schedule.filterTeacher')} value={form.teacher_id} onChange={v => setForm({ ...form, teacher_id: v })} options={teachers.map((t: any) => ({ id: t.user_id, name: `${t.last_name} ${t.first_name}` }))} />
          <DSelect label={t('schedule.filterClassroom')} value={form.classroom_id} onChange={v => setForm({ ...form, classroom_id: v })} options={rooms.map((r: any) => ({ id: r.id, name: `${r.building}-${r.number}` }))} />
          <DSelect label={t('schedule.timeCol')} value={form.time_slot_id} onChange={v => setForm({ ...form, time_slot_id: v })} options={slots.map((s: any) => ({ id: s.id, name: s.start_time.slice(0, 5) }))} />
        </div>
        <div className="mt-8 flex gap-4">
          <Button variant="ghost" onClick={onClose} className="h-12 px-8 rounded-xl font-black">{t('common.cancel')}</Button>
          <Button onClick={save} className="h-12 bg-indigo-600 text-white flex-1 rounded-xl font-black shadow-lg shadow-indigo-100">{t('common.save')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DSelect({ label, value, onChange, options = [] }: any) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[11px] font-black uppercase text-slate-400 ml-1">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-none font-bold text-sm px-5"><SelectValue /></SelectTrigger>
        <SelectContent className="rounded-xl border-none shadow-2xl">
          {options.map((o: any) => <SelectItem key={o.id} value={o.id} className="font-bold text-xs py-3">{o.name || o.name_tg}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
