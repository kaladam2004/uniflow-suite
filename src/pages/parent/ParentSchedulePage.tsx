import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CalendarDays } from "lucide-react";
import { InnovativeScheduleView } from "@/components/schedule/InnovativeScheduleView";
import { useParentChildren, childName, childInitials } from "./parentData";

interface LessonRow {
  id: string;
  weekday: string;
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
  const { children, loading: childrenLoading } = useParentChildren();
  const [selectedChild, setSelectedChild] = useState<string>("");
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [lessonsLoading, setLessonsLoading] = useState(false);

  useEffect(() => {
    if (!selectedChild && children[0]) setSelectedChild(children[0].id);
  }, [children, selectedChild]);

  useEffect(() => {
    const child = children.find((c) => c.id === selectedChild);
    if (!child?.group_id) { setLessons([]); return; }
    (async () => {
      setLessonsLoading(true);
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
        start_time: d.time_slots?.start_time ?? "",
        end_time: d.time_slots?.end_time ?? "",
        subject_name: d.subjects?.name_tg ?? "—",
        teacher_name: tMap.get(d.teacher_id) ?? "—",
        classroom: d.classrooms ? `${d.classrooms.building}-${d.classrooms.number}` : "—",
        lesson_kind: d.lesson_kind,
      }));
      setLessons(enriched);
      setLessonsLoading(false);
    })();
  }, [selectedChild, children]);

  const child = children.find((c) => c.id === selectedChild);

  const days = WEEKDAYS.map((wd) => ({
    name: WEEKDAY_LABELS[wd],
    lessons: lessons
      .filter((l) => l.weekday === wd)
      .map((l) => ({
        id: l.id,
        subject_name: l.subject_name,
        teacher_name: l.teacher_name,
        room_number: l.classroom,
        building: "",
        start_time: l.start_time?.slice(0, 5) ?? "",
        end_time: l.end_time?.slice(0, 5) ?? "",
        type: l.lesson_kind ?? "lecture",
      })),
  }));

  if (childrenLoading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 mb-1.5">
            <div className="h-1 w-6 rounded-full" style={{ background: "hsl(258 76% 50%)" }} />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: "hsl(258 76% 50%)" }}>Волидайн</span>
          </div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Ҷадвали дарсҳо</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
            {child ? `${childName(child)}${child.group?.name ? ` — гурӯҳи ${child.group.name}` : ""}` : "Ҷадвали ҳафтаинаи фарзанд"}
          </p>
        </div>
        {children.length > 1 && (
          <div className="flex items-center gap-1.5 p-1 rounded-xl flex-wrap" style={{ background: "hsl(var(--muted))" }}>
            {children.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedChild(c.id)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[12.5px] font-semibold transition-colors"
                style={selectedChild === c.id
                  ? { background: "hsl(var(--card))", color: "hsl(var(--foreground))", boxShadow: "0 1px 2px hsl(var(--foreground) / 0.06)" }
                  : { color: "hsl(var(--muted-foreground))" }}
              >
                <span
                  className="h-5 w-5 rounded-md flex items-center justify-center text-[9px] font-bold flex-shrink-0"
                  style={{ background: "hsl(258 83% 58% / 0.15)", color: "hsl(258 76% 50%)" }}
                >
                  {childInitials(c)}
                </span>
                {childName(c)}
              </button>
            ))}
          </div>
        )}
      </div>

      {children.length === 0 ? (
        <div className="rounded-2xl py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <CalendarDays className="h-9 w-9" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фарзанд пайваст нашудааст</p>
          <p className="text-[12px] max-w-sm text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Барои пайваст кардани фарзанд ба маъмурият муроҷиат кунед.</p>
        </div>
      ) : !child?.group_id ? (
        <div className="rounded-2xl py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <CalendarDays className="h-9 w-9" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ таъин нашудааст</p>
        </div>
      ) : lessonsLoading ? (
        <div className="rounded-2xl py-16 flex flex-col items-center gap-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="h-6 w-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
        </div>
      ) : (
        <InnovativeScheduleView days={days} />
      )}
    </div>
  );
}
