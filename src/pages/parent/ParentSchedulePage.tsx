import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartBadge } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "lucide-react";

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

export default function ParentSchedulePage() {
  const { user } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [selectedChild, setSelectedChild] = useState<string>("");
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Load linked children
  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      setLoading(true);
      const { data: pp } = await supabase
        .from("parent_profiles")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!pp?.id) {
        setChildren([]);
        setLoading(false);
        return;
      }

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

  // Load schedule for selected child
  useEffect(() => {
    const child = children.find((c) => c.id === selectedChild);
    if (!child?.group_id) {
      setLessons([]);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("schedule_lessons")
        .select(`
          id, weekday, lesson_kind, teacher_id,
          subjects(name_tg),
          time_slots(slot_number, start_time, end_time),
          classrooms(building, number)
        `)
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

  if (loading) {
    return <SmartCard title="Ҷадвали дарсҳо" number="01"><Skeleton className="h-40" /></SmartCard>;
  }

  if (children.length === 0) {
    return (
      <SmartCard title="Ҷадвали дарсҳои фарзанд" number="01">
        <p className="text-sm text-[hsl(var(--sm-text-muted))]">
          Ҳанӯз ягон фарзанд ба ҳисоби шумо пайваст нашудааст. Ба декан/раис муроҷиат кунед.
        </p>
      </SmartCard>
    );
  }

  return (
    <div className="space-y-4">
      <SmartCard
        title="Ҷадвали ҳафтаинаи фарзанд"
        number="01"
        icon={Calendar}
        action={
          children.length > 1 ? (
            <Select value={selectedChild} onValueChange={setSelectedChild}>
              <SelectTrigger className="h-8 w-56 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {children.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} {c.group_name ? `(${c.group_name})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null
        }
      >
        <p className="text-[13px] text-[hsl(var(--sm-text-muted))]">
          {child?.name} {child?.group_name ? `— гурӯҳи ${child.group_name}` : ""}
        </p>
      </SmartCard>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {WEEKDAYS.map((wd) => {
          const dayLessons = lessons
            .filter((l) => l.weekday === wd)
            .sort((a, b) => a.slot_number - b.slot_number);
          return (
            <SmartCard key={wd} title={WEEKDAY_LABELS[wd]} number={`${WEEKDAYS.indexOf(wd) + 1}`.padStart(2, "0")}>
              {dayLessons.length === 0 ? (
                <p className="text-xs text-[hsl(var(--sm-text-muted))] py-4 text-center">Дарс нест</p>
              ) : (
                <div className="space-y-2">
                  {dayLessons.map((l) => (
                    <div key={l.id} className="rounded-lg border bg-card p-2">
                      <div className="flex items-center justify-between text-[10px] font-mono text-[hsl(var(--sm-text-muted))]">
                        <span>{l.start_time?.slice(0, 5)}–{l.end_time?.slice(0, 5)}</span>
                        <SmartBadge variant="neutral">{l.lesson_kind}</SmartBadge>
                      </div>
                      <div className="text-sm font-medium mt-1">{l.subject_name}</div>
                      <div className="text-[11px] text-[hsl(var(--sm-text-muted))] flex justify-between mt-1">
                        <span>{l.teacher_name}</span>
                        <span className="font-mono">{l.classroom}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SmartCard>
          );
        })}
      </div>
    </div>
  );
}
