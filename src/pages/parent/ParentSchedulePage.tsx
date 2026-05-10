import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Clock, User, MapPin, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface Child {
  id: string;
  name: string;
  group_id: string | null;
  group_name: string | null;
}

interface LessonRow {
  id: string;
  weekday: string;
  slot_number: number;
  start_time: string;
  end_time: string;
  subject_name: string;
  teacher_name: string;
  classroom: string;
  lesson_kind: string;
}

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WEEKDAY_LABELS: Record<string, string> = {
  monday: "Душанбе", tuesday: "Сешанбе", wednesday: "Чоршанбе",
  thursday: "Панҷшанбе", friday: "Ҷумъа", saturday: "Шанбе",
};

const KIND_COLOR: Record<string, string> = {
  lecture:   "bg-violet-50 text-violet-700",
  seminar:   "bg-blue-50 text-blue-700",
  lab:       "bg-emerald-50 text-emerald-700",
  practice:  "bg-amber-50 text-amber-700",
};

export default function ParentSchedulePage() {
  const { user } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [selectedChild, setSelectedChild] = useState<string>("");
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      setLoading(true);
      const { data: pp } = await supabase
        .from("parent_profiles")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!pp?.id) { setChildren([]); setLoading(false); return; }

      const { data: links } = await supabase
        .from("parent_students")
        .select("student:students(id, group_id, user_id, groups(name))")
        .eq("parent_id", pp.id);

      const studentRows = ((links ?? []) as any[]).map((l) => l.student).filter(Boolean);
      const userIds = studentRows.map((s: any) => s.user_id).filter(Boolean);
      const { data: profs } = userIds.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", userIds)
        : { data: [] as any[] };
      const pMap = new Map<string, string>();
      ((profs ?? []) as any[]).forEach((p) => {
        pMap.set(p.user_id, `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—");
      });

      const ch: Child[] = studentRows.map((s: any) => ({
        id: s.id,
        name: pMap.get(s.user_id) ?? "—",
        group_id: s.group_id,
        group_name: s.groups?.name ?? null,
      }));
      setChildren(ch);
      if (ch[0]) setSelectedChild(ch[0].id);
      setLoading(false);
    })();
  }, [user?.id]);

  useEffect(() => {
    const child = children.find((c) => c.id === selectedChild);
    if (!child?.group_id) { setLessons([]); return; }
    (async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select(`id, weekday, lesson_kind, teacher_id, subjects(name_tg), time_slots(slot_number, start_time, end_time), classrooms(building, number)`)
        .eq("group_id", child.group_id!)
        .is("deleted_at", null);

      const teacherIds = Array.from(new Set(((data ?? []) as any[]).map((d) => d.teacher_id).filter(Boolean)));
      const { data: profs } = teacherIds.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds)
        : { data: [] as any[] };
      const tMap = new Map<string, string>();
      ((profs ?? []) as any[]).forEach((p) => tMap.set(p.user_id, `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—"));

      const enriched: LessonRow[] = ((data ?? []) as any[]).map((d) => ({
        id: d.id,
        weekday: d.weekday,
        slot_number: d.time_slots?.slot_number ?? 0,
        start_time: d.time_slots?.start_time ?? "",
        end_time: d.time_slots?.end_time ?? "",
        subject_name: d.subjects?.name_tg ?? "—",
        teacher_name: tMap.get(d.teacher_id) ?? "—",
        classroom: d.classrooms ? `${d.classrooms.building}-${d.classrooms.number}` : "—",
        lesson_kind: d.lesson_kind,
      }));
      setLessons(enriched);
    })();
  }, [selectedChild, children]);

  const child = children.find((c) => c.id === selectedChild);
  const activeDays = WEEKDAYS.filter((wd) => lessons.some((l) => l.weekday === wd));

  return (
    <div className="premium-page animate-in fade-in duration-500">
      <div className="max-w-[1400px] mx-auto space-y-8 px-6 pb-16">

        {/* Header */}
        <div className="relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-200 p-8 shadow-sm flex flex-col md:flex-row items-start md:items-center gap-6">
          <div className="absolute top-0 right-0 w-64 h-64 bg-violet-50 rounded-full blur-3xl pointer-events-none transform translate-x-1/2 -translate-y-1/2" />
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center" style={{ background: "var(--gradient-primary)" }}>
              <CalendarDays className="h-7 w-7 text-white" />
            </div>
            <div>
              <div className="px-2 py-0.5 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-black text-violet-700 uppercase tracking-widest inline-flex mb-1">
                Волидайн
              </div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">Ҷадвали дарсҳо</h1>
              <p className="text-sm text-slate-500 mt-0.5">
                {child ? `${child.name}${child.group_name ? ` — гурӯҳи ${child.group_name}` : ""}` : "Ҷадвали ҳафтаинаи фарзанд"}
              </p>
            </div>
          </div>
          {children.length > 1 && (
            <div className="relative z-10 md:ml-auto">
              <Select value={selectedChild} onValueChange={setSelectedChild}>
                <SelectTrigger className="h-10 w-56 rounded-xl border-slate-200 bg-white text-sm font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {children.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="font-semibold">
                      {c.name} {c.group_name ? `(${c.group_name})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Schedule grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1,2,3,4,5,6].map((i) => <Skeleton key={i} className="h-52 rounded-[1.5rem]" />)}
          </div>
        ) : children.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-slate-200 bg-white rounded-[2rem]">
            <div className="w-16 h-16 rounded-full bg-violet-50 flex items-center justify-center mb-6">
              <CalendarDays className="h-8 w-8 text-violet-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">Фарзанд пайваст нашудааст</h3>
            <p className="text-sm text-slate-500 max-w-sm">Барои пайваст кардани фарзанд ба маъмурият муроҷиат кунед.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {WEEKDAYS.map((wd, wi) => {
              const dayLessons = lessons
                .filter((l) => l.weekday === wd)
                .sort((a, b) => a.slot_number - b.slot_number);
              const hasLessons = dayLessons.length > 0;

              return (
                <PremiumCard key={wd} className={cn(
                  "border transition-all duration-300",
                  hasLessons ? "border-slate-100 hover:border-violet-200" : "border-slate-100 opacity-60"
                )}>
                  {/* Day header */}
                  <div className="px-5 pt-5 pb-3 flex items-center justify-between border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black text-white",
                        hasLessons ? "" : "opacity-40"
                      )} style={{ background: hasLessons ? "var(--gradient-primary)" : "#94a3b8" }}>
                        {wi + 1}
                      </div>
                      <span className="text-sm font-black text-slate-800">{WEEKDAY_LABELS[wd]}</span>
                    </div>
                    {hasLessons && (
                      <Badge className="bg-violet-50 text-violet-700 border-none font-bold text-[10px]">
                        {dayLessons.length} дарс
                      </Badge>
                    )}
                  </div>

                  {/* Lessons */}
                  <div className="p-4 space-y-3">
                    {!hasLessons ? (
                      <div className="py-6 flex flex-col items-center text-center">
                        <CalendarDays className="h-6 w-6 text-slate-300 mb-2" />
                        <p className="text-xs text-slate-400 font-semibold">Дарс нест</p>
                      </div>
                    ) : (
                      dayLessons.map((l) => (
                        <div key={l.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 group hover:border-violet-200 hover:bg-violet-50/30 transition-all duration-200">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500">
                              <Clock className="h-3 w-3" />
                              <span className="font-mono font-bold">{l.start_time?.slice(0, 5)}–{l.end_time?.slice(0, 5)}</span>
                            </div>
                            <Badge className={cn(
                              "text-[9px] font-black border-none px-1.5",
                              KIND_COLOR[l.lesson_kind] ?? "bg-slate-100 text-slate-600"
                            )}>
                              {l.lesson_kind}
                            </Badge>
                          </div>
                          <p className="text-sm font-bold text-slate-800 leading-tight mb-2 line-clamp-2">
                            {l.subject_name}
                          </p>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1 text-[11px] text-slate-500">
                              <User className="h-3 w-3" />
                              <span className="truncate max-w-[100px]">{l.teacher_name}</span>
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono">
                              <MapPin className="h-3 w-3" />
                              {l.classroom}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </PremiumCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
