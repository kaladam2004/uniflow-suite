import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import i18n from "@/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAIScheduleData } from "./useAIScheduleData";
import { AIScheduleMiniGrid } from "./AIScheduleMiniGrid";

type Axis = "all" | "group" | "teacher" | "room";

export default function AIScheduleWeekViewPage() {
  const isRu = i18n.language === "ru";
  const { data, isLoading, error, groupNameById, facultyId } = useAIScheduleData();
  const [axis, setAxis] = useState<Axis>("all");
  const [entityId, setEntityId] = useState<string>("");

  const groups = data?.groups ?? [];
  const teacherIds = data?.teacherIds ?? [];
  const rooms = data?.rooms ?? [];
  const allLessons = data?.lessons ?? [];

  const visibleLessons = useMemo(() => {
    if (axis === "all" || !entityId) return allLessons;
    if (axis === "group") return allLessons.filter((l) => l.group_id === entityId);
    if (axis === "teacher") return allLessons.filter((l) => l.teacher_id === entityId);
    return allLessons.filter((l) => l.classroom_id === entityId);
  }, [allLessons, axis, entityId]);

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Факультет не определён" : "Факултет муайян нашудааст"}</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Вид недели" : "Намоиши ҳафта"}</h1>
        <p className="mt-1 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
          {isRu ? "Полное недельное расписание для всех групп, преподавателей и аудиторий в одном виде." : "Ҷадвали пурраи ҳафтаина барои ҳамаи гурӯҳҳо, омӯзгорон ва аудиторияҳо дар як назар."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl p-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <Select value={axis} onValueChange={(v) => { setAxis(v as Axis); setEntityId(""); }}>
          <SelectTrigger className="h-9 w-[170px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{isRu ? "Все вместе" : "Ҳама якҷоя"}</SelectItem>
            <SelectItem value="group">{isRu ? "По группе" : "Аз рӯи гурӯҳ"}</SelectItem>
            <SelectItem value="teacher">{isRu ? "По преподавателю" : "Аз рӯи омӯзгор"}</SelectItem>
            <SelectItem value="room">{isRu ? "По аудитории" : "Аз рӯи аудитория"}</SelectItem>
          </SelectContent>
        </Select>

        {axis === "group" && (
          <Select value={entityId} onValueChange={setEntityId}>
            <SelectTrigger className="h-9 w-[220px] rounded-xl text-[12.5px]"><SelectValue placeholder={isRu ? "Выберите группу" : "Гурӯҳро интихоб кунед"} /></SelectTrigger>
            <SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name} ({g.code})</SelectItem>)}</SelectContent>
          </Select>
        )}
        {axis === "teacher" && (
          <Select value={entityId} onValueChange={setEntityId}>
            <SelectTrigger className="h-9 w-[220px] rounded-xl text-[12.5px]"><SelectValue placeholder={isRu ? "Выберите преподавателя" : "Омӯзгорро интихоб кунед"} /></SelectTrigger>
            <SelectContent>{teacherIds.map((tid) => <SelectItem key={tid} value={tid}>{data?.teacherById.get(tid) ?? tid}</SelectItem>)}</SelectContent>
          </Select>
        )}
        {axis === "room" && (
          <Select value={entityId} onValueChange={setEntityId}>
            <SelectTrigger className="h-9 w-[220px] rounded-xl text-[12.5px]"><SelectValue placeholder={isRu ? "Выберите аудиторию" : "Аудиторияро интихоб кунед"} /></SelectTrigger>
            <SelectContent>{rooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.building}-{r.number}</SelectItem>)}</SelectContent>
          </Select>
        )}

        <span className="ml-auto text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
          {visibleLessons.length} {isRu ? "занятий" : "дарс"}
        </span>
      </div>

      {error ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{(error as Error).message}</p>
        </div>
      ) : isLoading ? (
        <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} /></div>
      ) : (
        <AIScheduleMiniGrid
          lessons={visibleLessons}
          slots={data?.slots ?? []}
          subjectById={data?.subjectById ?? new Map()}
          teacherById={data?.teacherById ?? new Map()}
          roomById={data?.roomById ?? new Map()}
          groupNameById={groupNameById}
          axis={axis === "all" ? undefined : axis}
        />
      )}
    </div>
  );
}
