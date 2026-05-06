import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { 
  CalendarDays, Search, Filter, ChevronRight, Clock, MapPin, 
  Users, BookOpen, Layers, Sparkles, User, ArrowRight
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const WEEKDAYS = [
  { key: "monday", label: "Душанбе" },
  { key: "tuesday", label: "Сешанбе" },
  { key: "wednesday", label: "Чоршанбе" },
  { key: "thursday", label: "Панҷшанбе" },
  { key: "friday", label: "Ҷумъа" },
  { key: "saturday", label: "Шанбе" },
];

export default function HodSchedulePage() {
  const { roles } = useAuth();
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("all");

  const hodRole = roles.find(r => r.role === 'head_of_department');
  const departmentId = hodRole?.department_id;

  const { data: semester } = useQuery({
    queryKey: ["active-semester-hod-schedule"],
    queryFn: async () => {
      const { data } = await supabase
        .from("semesters")
        .select("id")
        .eq("is_current", true)
        .maybeSingle();
      return data;
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-schedule-teachers", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("user_id, profile:profiles(first_name, last_name)")
        .eq("department_id", departmentId!)
        .is("deleted_at", null);
      return data ?? [];
    },
  });

  const teacherIds = (teachers as any[]).map((t) => t.user_id);

  const { data: lessons = [], isLoading } = useQuery({
    queryKey: ["hod-schedule-lessons", departmentId, semester?.id, teacherIds.join(",")],
    enabled: !!semester && teacherIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schedule_lessons")
        .select(
          "id, weekday, lesson_kind, week_type, teacher_id, subject:subjects(name_tg), group:groups(name), classroom:classrooms(name), time_slot:time_slots(start_time, end_time, slot_index)"
        )
        .eq("semester_id", semester!.id)
        .in("teacher_id", teacherIds)
        .is("deleted_at", null);
      if (error) throw error;
      return data ?? [];
    },
  });

  const filtered =
    selectedTeacherId === "all"
      ? (lessons as any[])
      : (lessons as any[]).filter((l) => l.teacher_id === selectedTeacherId);

  const getTeacherName = (id: string) => {
    const t = (teachers as any[]).find((t) => t.user_id === id);
    if (!t) return id;
    return `${t.profile?.last_name ?? ""} ${t.profile?.first_name ?? ""}`.trim();
  };

  const KIND_LABELS: Record<string, string> = {
     lecture: "Маъруза",
     practice: "Амалӣ",
     lab: "Лабораторӣ",
     seminar: "Семинар"
  };

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <CalendarDays className="h-3 w-3 mr-1" />
              Нақшаи машғулиятҳо
            </div>
            <h1 className="premium-h1">Ҷадвали кафедра</h1>
            <p className="premium-subtitle">Назорати ҷадвали дарсҳои ҳамаи омӯзгорони кафедра дар як ҷой.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="flex items-center gap-2 px-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
               <User className="h-3 w-3 text-primary" />
               Омӯзгор:
            </div>
            <Select value={selectedTeacherId} onValueChange={setSelectedTeacherId}>
              <SelectTrigger className="h-10 w-[240px] bg-white/60 border-none focus:ring-1 focus:ring-primary/20 transition-all rounded-xl font-bold text-xs">
                <SelectValue placeholder="Ҳама омӯзгорон" />
              </SelectTrigger>
              <SelectContent className="rounded-xl shadow-2xl">
                <SelectItem value="all" className="font-bold">Ҳама омӯзгорон</SelectItem>
                {(teachers as any[]).map((t) => (
                  <SelectItem key={t.user_id} value={t.user_id}>
                    {`${t.profile?.last_name ?? ""} ${t.profile?.first_name ?? ""}`.trim() || t.user_id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <div className="flex items-center gap-1.5 px-4 py-2 bg-white/60 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500">
               <Filter className="h-3 w-3 text-primary" />
               Филтр
            </div>
          </div>
        </div>

        {/* ── Grid ───────────────────────────────────────────── */}
        {isLoading ? (
           <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
              {Array.from({ length: 4 }).map((_, i) => (
                 <Skeleton key={i} className="h-[400px] w-full rounded-3xl" />
              ))}
           </div>
        ) : filtered.length === 0 ? (
           <div className="py-32 text-center bg-white/40 backdrop-blur-md rounded-[40px] border border-white/40 shadow-xl">
              <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 border border-dashed border-slate-200">
                 <CalendarDays className="h-10 w-10 text-slate-300" />
              </div>
              <h3 className="text-xl font-black text-slate-800">Дарс ёфт нашуд</h3>
              <p className="text-sm text-muted-foreground mt-2">Барои интихоби ҷорӣ ягон машғулият ба қайд гирифта нашудааст.</p>
           </div>
        ) : (
           <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">
              {WEEKDAYS.map((day) => {
                 const dayLessons = filtered
                   .filter((l) => l.weekday === day.key)
                   .sort((a: any, b: any) =>
                     (a.time_slot?.start_time ?? "").localeCompare(b.time_slot?.start_time ?? "")
                   );
                 
                 return (
                    <div key={day.key} className="premium-card p-0 flex flex-col h-full overflow-hidden">
                       {/* Day Header */}
                       <div className="p-6 border-b bg-slate-50/50 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                             <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center text-primary font-black">
                                {day.label[0]}
                             </div>
                             <div>
                                <h3 className="font-black text-slate-800 leading-tight">{day.label}</h3>
                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-0.5">
                                   {dayLessons.length} машғулият
                                </p>
                             </div>
                          </div>
                          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
                             <ChevronRight className="h-4 w-4 text-slate-300" />
                          </div>
                       </div>

                       {/* Lessons List */}
                       <div className="flex-1 p-6 space-y-4">
                          {dayLessons.length === 0 ? (
                             <div className="py-12 text-center">
                                <p className="text-xs text-muted-foreground italic font-medium">Дар ин рӯз дарс нест</p>
                             </div>
                          ) : (
                             dayLessons.map((lesson: any) => {
                                const ts = lesson.time_slot;
                                const time = ts ? `${ts.start_time?.slice(0, 5)}` : "—";
                                const endTime = ts ? `${ts.end_time?.slice(0, 5)}` : "";
                                
                                return (
                                   <div key={lesson.id} className="group relative flex gap-5 p-4 rounded-2xl bg-slate-50/30 hover:bg-white hover:shadow-xl hover:-translate-y-1 transition-all border border-transparent hover:border-slate-100">
                                      {/* Time Column */}
                                      <div className="flex flex-col items-center gap-1 shrink-0 pt-1">
                                         <span className="text-[11px] font-black text-slate-800 tracking-tighter">{time}</span>
                                         <div className="w-px h-6 bg-slate-200" />
                                         <span className="text-[9px] font-bold text-slate-400">{endTime}</span>
                                      </div>

                                      {/* Content Column */}
                                      <div className="flex-1 min-w-0">
                                         <div className="flex items-center gap-2 mb-1">
                                            <SmartBadge variant={lesson.lesson_kind === 'lecture' ? 'violet' : 'info'} className="text-[8px] px-1.5 py-0.5 uppercase">
                                               {KIND_LABELS[lesson.lesson_kind] ?? lesson.lesson_kind}
                                            </SmartBadge>
                                            <SmartBadge variant="neutral" className="text-[8px] px-1.5 py-0.5 uppercase">
                                               {lesson.week_type === "both" ? "Ҳар ҳ." : lesson.week_type === "odd" ? "Тоқ" : "Ҷуфт"}
                                            </SmartBadge>
                                         </div>
                                         <h4 className="font-bold text-sm leading-tight text-slate-800 group-hover:text-primary transition-colors truncate">
                                            {lesson.subject?.name_tg ?? "—"}
                                         </h4>
                                         
                                         <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-medium text-slate-500">
                                            <div className="flex items-center gap-1.5">
                                               <Users className="h-3 w-3 text-slate-400" />
                                               <span>{lesson.group?.name ?? "—"}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                               <MapPin className="h-3 w-3 text-slate-400" />
                                               <span>{lesson.classroom?.name ?? "—"}</span>
                                            </div>
                                         </div>

                                         {selectedTeacherId === "all" && (
                                            <div className="mt-3 pt-3 border-t border-slate-100/60 flex items-center justify-between">
                                               <div className="flex items-center gap-2">
                                                  <div className="w-5 h-5 rounded-md bg-slate-100 flex items-center justify-center text-[10px] text-slate-600 font-black">
                                                     <User className="h-2.5 w-2.5" />
                                                  </div>
                                                  <span className="text-[10px] font-bold text-slate-400 italic truncate max-w-[140px]">
                                                     {getTeacherName(lesson.teacher_id)}
                                                  </span>
                                               </div>
                                               <div className="flex items-center text-[9px] font-black uppercase tracking-tighter text-primary opacity-0 group-hover:opacity-100 transition-all">
                                                  Тафсилот <ArrowRight className="h-3 w-3 ml-1" />
                                               </div>
                                            </div>
                                         )}
                                      </div>
                                   </div>
                                )
                             })
                          )}
                       </div>
                    </div>
                 )
              })}
           </div>
        )}

      </div>
    </div>
  );
}
