import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, Table as TableIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import i18n from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { downloadPdf } from "@/lib/exportPdf";
import { downloadCsv } from "@/lib/exportCsv";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useOwnFacultyId } from "./useScheduleVersions";

const DAY_NAMES: Record<string, string> = { mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе", thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе" };
const DAY_NAMES_RU: Record<string, string> = { mon: "Понедельник", tue: "Вторник", wed: "Среда", thu: "Четверг", fri: "Пятница", sat: "Суббота" };
const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat"];

export default function AIScheduleExportPage() {
  const isRu = i18n.language === "ru";
  const facultyId = useOwnFacultyId();
  const [groupId, setGroupId] = useState("");
  const [exporting, setExporting] = useState(false);

  const { data: groups = [] } = useQuery({
    queryKey: ["ai-schedule-export-groups", facultyId],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name").eq("faculty_id", facultyId!).eq("is_active", true).is("deleted_at", null).order("name");
      return data ?? [];
    },
    enabled: !!facultyId,
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["ai-schedule-export-semester"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type").eq("is_current", true);
      return data ?? [];
    },
  });
  const semester = semesters[0] ?? null;

  const buildRows = async () => {
    if (!groupId || !semester) return [];
    const { data: lessons, error } = await supabase
      .from("schedule_lessons")
      .select("weekday, time_slot_id, subject_id, teacher_id, classroom_id, lesson_kind")
      .eq("group_id", groupId).eq("semester_id", semester.id);
    if (error) throw error;
    if (!lessons || lessons.length === 0) return [];

    const slotIds = [...new Set(lessons.map((l) => l.time_slot_id))];
    const subjectIds = [...new Set(lessons.map((l) => l.subject_id))];
    const teacherIds = [...new Set(lessons.map((l) => l.teacher_id))];
    const roomIds = [...new Set(lessons.map((l) => l.classroom_id).filter(Boolean))] as string[];

    const [{ data: slots }, { data: subjects }, { data: profiles }, { data: rooms }] = await Promise.all([
      supabase.from("time_slots").select("id, start_time, end_time").in("id", slotIds),
      supabase.from("subjects").select("id, name_tg").in("id", subjectIds),
      supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", teacherIds),
      roomIds.length ? supabase.from("classrooms").select("id, building, number").in("id", roomIds) : Promise.resolve({ data: [] as any[] }),
    ]);
    const slotById = new Map((slots ?? []).map((s) => [s.id, s]));
    const subjectById = new Map((subjects ?? []).map((s) => [s.id, s.name_tg]));
    const teacherById = new Map((profiles ?? []).map((p) => [p.user_id, [p.last_name, p.first_name].filter(Boolean).join(" ")]));
    const roomById = new Map((rooms ?? []).map((r: any) => [r.id, `${r.building}-${r.number}`]));

    return lessons
      .map((l) => ({
        day: isRu ? DAY_NAMES_RU[l.weekday] ?? l.weekday : DAY_NAMES[l.weekday] ?? l.weekday,
        _dayOrder: DAY_ORDER.indexOf(l.weekday),
        time: slotById.get(l.time_slot_id) ? `${slotById.get(l.time_slot_id)!.start_time.slice(0, 5)}–${slotById.get(l.time_slot_id)!.end_time.slice(0, 5)}` : "",
        subject: subjectById.get(l.subject_id) ?? l.subject_id,
        teacher: teacherById.get(l.teacher_id) ?? l.teacher_id,
        room: l.classroom_id ? (roomById.get(l.classroom_id) ?? l.classroom_id) : "—",
      }))
      .sort((a, b) => a._dayOrder - b._dayOrder || a.time.localeCompare(b.time))
      .map(({ _dayOrder, ...rest }) => rest);
  };

  const exportAs = async (kind: "pdf" | "csv") => {
    if (!groupId) { toast.error(isRu ? "Выберите группу" : "Гурӯҳро интихоб кунед"); return; }
    setExporting(true);
    try {
      const rows = await buildRows();
      if (rows.length === 0) { toast.error(isRu ? "Расписание пусто" : "Ҷадвал холист"); return; }
      const groupName = groups.find((g) => g.id === groupId)?.name ?? groupId;
      const filename = `schedule-${groupName}`;
      const columns = [
        { key: "day", label: isRu ? "День" : "Рӯз" },
        { key: "time", label: isRu ? "Время" : "Вақт" },
        { key: "subject", label: isRu ? "Дисциплина" : "Фан" },
        { key: "teacher", label: isRu ? "Преподаватель" : "Омӯзгор" },
        { key: "room", label: isRu ? "Аудитория" : "Аудитория" },
      ];
      if (kind === "pdf") {
        downloadPdf({ filename: `${filename}.pdf`, title: isRu ? `Расписание — ${groupName}` : `Ҷадвали дарсӣ — ${groupName}`, rows, columns });
      } else {
        downloadCsv(`${filename}.csv`, rows);
      }
    } catch (e: any) {
      toast.error(e.message ?? (isRu ? "Ошибка экспорта" : "Хатои содирот"));
    } finally {
      setExporting(false);
    }
  };

  if (!facultyId) {
    return <div className="rounded-2xl p-8 text-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}><p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет муайян нашудааст</p></div>;
  }

  return (
    <div className="space-y-5 pb-10">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{isRu ? "Экспорт / Печать" : "Экспорт / Чоп"}</h1>
        <p className="mt-0.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>{isRu ? "Экспорт действующего расписания группы (из live-таблицы, не черновика)." : "Содироти ҷадвали зиндаи гурӯҳ (аз ҷадвали воқеӣ, на лоиҳа)."}</p>
      </div>

      <div className="rounded-2xl p-5" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Группа" : "Гурӯҳ"}</Label>
        <Select value={groupId} onValueChange={setGroupId}>
          <SelectTrigger className="h-10 w-full max-w-xs rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб кунед"} /></SelectTrigger>
          <SelectContent>{groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
        </Select>

        <div className="mt-4 flex gap-2">
          <Button onClick={() => exportAs("pdf")} disabled={exporting || !groupId} className="gap-1.5 rounded-xl">
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} PDF
          </Button>
          <Button onClick={() => exportAs("csv")} disabled={exporting || !groupId} variant="outline" className="gap-1.5 rounded-xl">
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TableIcon className="h-3.5 w-3.5" />} Excel (CSV)
          </Button>
        </div>
      </div>
    </div>
  );
}
