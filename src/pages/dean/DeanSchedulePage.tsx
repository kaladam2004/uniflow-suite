import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart";
import { CalendarDays, Filter, Search, Users, User, Clock, MapPin, BookOpen } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface ScheduleItem {
  id: string;
  subject_name: string;
  teacher_name: string;
  group_name: string;
  day_of_week: number;
  lesson_number: number;
  room: string;
  type: string;
}

const DAYS = ["Душанбе", "Сешанбе", "Чоршанбе", "Панҷшанбе", "Ҷумъа", "Шанбе"];
const TIMES = [
  "08:00 - 09:20",
  "09:30 - 10:50",
  "11:10 - 12:30",
  "12:40 - 14:00",
  "14:10 - 15:30",
  "15:40 - 17:00",
];

export default function DeanSchedulePage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;

  const [loading, setLoading] = useState(true);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [filterType, setFilterType] = useState<"group" | "teacher">("group");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!facultyId) return;
    fetchSchedule();
  }, [facultyId]);

  const fetchSchedule = async () => {
    try {
      setLoading(true);
      const { data, error } = await (supabase as any)
        .from("schedules")
        .select(`
          id,
          day_of_week,
          lesson_number,
          room,
          lesson_type,
          subject:subjects(name_tg),
          group:groups!inner(name, faculty_id),
          teacher:profiles(first_name, last_name)
        `)
        .eq("groups.faculty_id", facultyId)
        .is("deleted_at", null);

      if (error) throw error;

      const formatted: ScheduleItem[] = (data ?? []).map((s: any) => ({
        id: s.id,
        subject_name: s.subject?.name_tg || "—",
        teacher_name: s.teacher ? `${s.teacher.last_name} ${s.teacher.first_name}` : "—",
        group_name: s.group?.name || "—",
        day_of_week: s.day_of_week,
        lesson_number: s.lesson_number,
        room: s.room || "—",
        type: s.lesson_type || "lecture",
      }));

      setSchedule(formatted);
    } catch (err) {
      console.error("Schedule fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredSchedule = schedule.filter(item => {
    const q = search.toLowerCase();
    if (filterType === "group") return item.group_name.toLowerCase().includes(q);
    return item.teacher_name.toLowerCase().includes(q);
  });

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8">
        
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="premium-header">
          <div>
            <div className="premium-eyebrow">
              <CalendarDays className="h-3 w-3 mr-1" />
              Ҷадвали таълим
            </div>
            <h1 className="premium-h1">Ҷадвали дарсҳои факултет</h1>
            <p className="premium-subtitle">Назорати умумии машғулиятҳо дар тамоми кафедраҳо ва гурӯҳҳо.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white/40 backdrop-blur-md p-2 rounded-2xl border border-white/40 shadow-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder={filterType === "group" ? "Ҷустуҷӯи гурӯҳ..." : "Ҷустуҷӯи омӯзгор..."}
                className="h-10 pl-10 w-[240px] bg-white/60 border-none focus-visible:ring-1 focus-visible:ring-primary/20 transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="h-6 w-px bg-slate-200 mx-1" />
            <Select value={filterType} onValueChange={(v: any) => setFilterType(v)}>
              <SelectTrigger className="h-10 w-[160px] border-none bg-white/60 font-semibold text-xs">
                <div className="flex items-center gap-2">
                  <Filter className="h-3 w-3 text-primary" />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="group">Бино ба гурӯҳ</SelectItem>
                <SelectItem value="teacher">Бино ба омӯзгор</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* ── Days Grid ──────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-12">
          {DAYS.map((dayName, dayIdx) => {
            const dayItems = filteredSchedule.filter(s => s.day_of_week === dayIdx + 1)
              .sort((a, b) => a.lesson_number - b.lesson_number);

            if (dayItems.length === 0 && search) return null;

            return (
              <div key={dayName} className="space-y-4">
                <div className="flex items-center gap-4">
                   <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center font-black text-xl shadow-lg shadow-primary/20">
                      0{dayIdx + 1}
                   </div>
                   <div>
                      <h2 className="text-xl font-black tracking-tight">{dayName}</h2>
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
                        {dayItems.length} машғулият ба нақша гирифта шудааст
                      </p>
                   </div>
                   <div className="flex-1 h-px bg-gradient-to-r from-slate-200 to-transparent" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {loading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="premium-card p-4 space-y-3">
                         <Skeleton className="h-4 w-3/4" />
                         <Skeleton className="h-3 w-1/2" />
                         <div className="flex gap-2">
                           <Skeleton className="h-6 w-20 rounded-full" />
                           <Skeleton className="h-6 w-20 rounded-full" />
                         </div>
                      </div>
                    ))
                  ) : dayItems.length === 0 ? (
                    <div className="col-span-full py-8 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                      <p className="text-sm text-muted-foreground italic">Дар ин рӯз дарс нест</p>
                    </div>
                  ) : (
                    dayItems.map((item) => (
                      <div key={item.id} className="premium-card p-5 group hover:border-primary/20 hover:shadow-xl transition-all relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                           <BookOpen className="h-12 w-12 text-primary" />
                        </div>

                        <div className="flex items-start justify-between mb-4">
                           <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-primary/5 text-primary text-[10px] font-black uppercase tracking-tighter">
                              <Clock className="h-3 w-3" />
                              {item.lesson_number}-юм ҷуфт
                           </div>
                           <SmartBadge variant={item.type === "lecture" ? "info" : "violet"} className="text-[9px]">
                              {item.type}
                           </SmartBadge>
                        </div>

                        <h4 className="font-bold text-sm mb-2 leading-tight group-hover:text-primary transition-colors">
                          {item.subject_name}
                        </h4>

                        <div className="space-y-2 mt-4 pt-4 border-t border-slate-50">
                           <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              {filterType === "group" ? (
                                <>
                                  <User className="h-3 w-3 text-slate-400" />
                                  <span className="font-medium">{item.teacher_name}</span>
                                </>
                              ) : (
                                <>
                                  <Users className="h-3 w-3 text-slate-400" />
                                  <span className="font-medium">{item.group_name}</span>
                                </>
                              )}
                           </div>
                           {filterType === "group" ? (
                             <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                <Users className="h-3 w-3 text-slate-400" />
                                <span>Гурӯҳ: <span className="font-bold text-slate-700">{item.group_name}</span></span>
                             </div>
                           ) : (
                             <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                <User className="h-3 w-3 text-slate-400" />
                                <span>Омӯзгор: <span className="font-bold text-slate-700">{item.teacher_name}</span></span>
                             </div>
                           )}
                           <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                              <MapPin className="h-3 w-3 text-slate-400" />
                              <span>Аудитория: <span className="font-bold text-slate-700">{item.room}</span></span>
                           </div>
                           <div className="mt-2 text-[10px] text-slate-400 font-mono">
                              {TIMES[item.lesson_number - 1]}
                           </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
}
