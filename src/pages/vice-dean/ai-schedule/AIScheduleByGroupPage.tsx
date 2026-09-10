import { useMemo, useState } from "react";
import { Loader2, ChevronDown, ChevronRight } from "lucide-react";
import i18n from "@/i18n";
import { useAIScheduleData, relevantSlots } from "./useAIScheduleData";
import { AIScheduleMiniGrid } from "./AIScheduleMiniGrid";

export default function AIScheduleByGroupPage() {
  const isRu = i18n.language === "ru";
  const { data, isLoading, error, groupNameById, facultyId } = useAIScheduleData();
  const [expanded, setExpanded] = useState<string | null>(null);

  const rows = useMemo(() => {
    const groups = data?.groups ?? [];
    const lessons = data?.lessons ?? [];
    const byGroup = new Map<string, typeof lessons>();
    for (const l of lessons) byGroup.set(l.group_id, [...(byGroup.get(l.group_id) ?? []), l]);
    return groups
      .map((g) => {
        const gLessons = byGroup.get(g.id) ?? [];
        return { group: g, lessons: gLessons, subjectCount: new Set(gLessons.map((l) => l.subject_id)).size };
      })
      .sort((a, b) => b.lessons.length - a.lessons.length);
  }, [data?.groups, data?.lessons]);

  const maxCount = Math.max(1, ...rows.map((r) => r.lessons.length));

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <style type="text/css">
        {`
          @media print {
            @page { size: landscape; margin: 10mm; }
          }
        `}
      </style>
      <div className="print:hidden">
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "По группам" : "Намоиши гурӯҳҳо"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Расписание в разрезе каждой группы, с возможностью сравнения нагрузки между группами." : "Ҷадвали дарсӣ аз рӯи ҳар гурӯҳ, бо имконияти муқоисаи борҳо дар байни гурӯҳҳо."}
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl p-10 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Группы не найдены" : "Гурӯҳ ёфт нашуд"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map(({ group, lessons, subjectCount }) => (
            <div key={group.id} className={`rounded-2xl overflow-hidden print:border-none print:shadow-none print:bg-transparent ${expanded && expanded !== group.id ? 'print:hidden' : ''}`} style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <button
                className="flex w-full items-center gap-3 px-4 py-3 text-left print:hidden"
                onClick={() => setExpanded(expanded === group.id ? null : group.id)}
              >
                {expanded === group.id ? <ChevronDown className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} /> : <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />}
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-[12px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>{group.course}</div>
                <div className="min-w-[160px]">
                  <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{group.name}</p>
                  <p className="text-[10.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{group.code}</p>
                </div>
                <div className="flex-1 flex items-center gap-3">
                  <div className="h-2 flex-1 max-w-[280px] overflow-hidden rounded-full" style={{ background: "hsl(var(--muted))" }}>
                    <div className="h-full rounded-full" style={{ width: `${(lessons.length / maxCount) * 100}%`, background: "hsl(217 91% 60%)" }} />
                  </div>
                  <span className="text-[12px] font-bold tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{lessons.length}</span>
                  <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "занятий" : "дарс"} · {subjectCount} {isRu ? "предметов" : "фан"}</span>
                </div>
              </button>
              {expanded === group.id && (
                <div className="px-4 pb-4 print:p-0">
                  <div className="hidden print:block mb-6 text-center">
                    <h2 className="text-[20px] font-bold" style={{ color: "hsl(var(--foreground))" }}>
                      Ҷадвали дарсии гурӯҳи {group.name}
                    </h2>
                    <p className="text-[14px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                      Нимсолаи ҷорӣ
                    </p>
                  </div>
                  <AIScheduleMiniGrid
                    lessons={lessons}
                    slots={relevantSlots(lessons, data?.slots ?? [])}
                    subjectById={data?.subjectById ?? new Map()}
                    teacherById={data?.teacherById ?? new Map()}
                    roomById={data?.roomById ?? new Map()}
                    groupNameById={groupNameById}
                    axis="group"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
