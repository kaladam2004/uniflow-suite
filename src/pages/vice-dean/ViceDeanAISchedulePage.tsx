import { useState, useMemo } from "react";
import { Sparkles, Loader2, Calendar, Target, Settings2, ShieldCheck, Zap, Info, CheckCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { InnovativeScheduleView } from "@/components/schedule/InnovativeScheduleView";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_NAMES: Record<string, string> = {
  mon: "Душанбе", tue: "Сешанбе", wed: "Чоршанбе",
  thu: "Панҷшанбе", fri: "Ҷумъа", sat: "Шанбе",
};

const AI_RULES = [
  { label: "Бархӯрди муаллимон санҷида мешавад", ok: true },
  { label: "Ишғоли синфхонаҳо санҷида мешавад", ok: true },
  { label: "Вақти холии устодон", ok: true },
  { label: "Маҳдудияти 50-дақиқа + 10-дақиқа танаффус", ok: true },
  { label: "Баст 1: 08:00–13:00 / Баст 2: 13:00–18:00", ok: true },
];

export default function ViceDeanAISchedulePage() {
  const [groupId, setGroupId] = useState("");
  const [shift, setShift] = useState<"shift1" | "shift2">("shift1");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<any>(null);

  const { data: groups = [] } = useQuery({
    queryKey: ["groups-extended"],
    queryFn: async () => {
      const { data, error } = await supabase.from("groups").select("id, code, name, course").is("deleted_at", null).eq("is_active", true).order("name");
      if (error) { console.error("groups load error", error); throw error; }
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["semester-current"],
    queryFn: async () => {
      const { data } = await supabase.from("semesters").select("id, type, is_current").eq("is_current", true);
      return data ?? [];
    },
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-all"],
    queryFn: async () => {
      const { data } = await supabase.from("subjects").select("id, name_tg, code").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["teachers-profiles"],
    queryFn: async () => {
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "teacher").is("revoked_at", null);
      const ids = (roles ?? []).map((r: any) => r.user_id);
      if (!ids.length) return [];
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids).is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: classrooms = [] } = useQuery({
    queryKey: ["classrooms-all"],
    queryFn: async () => {
      const { data } = await supabase.from("classrooms").select("id, building, number").is("deleted_at", null).eq("is_active", true);
      return data ?? [];
    },
  });

  const subjectMap = useMemo(() => new Map((subjects as any[]).map((s: any) => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map((teachers as any[]).map((t: any) => [t.user_id, t])), [teachers]);
  const classroomMap = useMemo(() => new Map((classrooms as any[]).map((c: any) => [c.id, c])), [classrooms]);
  const selectedGroup = useMemo(() => (groups as any[]).find((g: any) => g.id === groupId), [groups, groupId]);

  const generate = async () => {
    if (!groupId || !semesters[0]) { toast.error("Гурӯҳ ва семестрро интихоб кунед"); return; }
    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-schedule-generate", {
        body: {
          group_id: groupId,
          semester_id: (semesters[0] as any).id,
          shift,
          weekdays: ["mon", "tue", "wed", "thu", "fri"],
        },
      });
      if (error) throw error;
      if (data?.error) {
        toast.error(data.error);
      } else {
        setResult(data);
        toast.success(`${(data?.lessons ?? []).length} дарс сохта шуд`);
      }
    } catch (e: any) {
      toast.error(e.message ?? "Хатогӣ рӯй дод");
    } finally {
      setLoading(false);
    }
  };

  const saveSchedule = async () => {
    if (!result?.lessons?.length || !semesters[0]) return;
    setSaving(true);
    try {
      // Delete existing lessons for group+semester if overwriting
      await supabase.from("schedule_lessons").delete()
        .eq("group_id", groupId)
        .eq("semester_id", (semesters[0] as any).id);

      // Insert new lessons
      const rows = (result.lessons as any[]).map((l: any) => ({
        group_id: groupId,
        semester_id: (semesters[0] as any).id,
        weekday: l.weekday,
        time_slot_id: l.time_slot_id,
        subject_id: l.subject_id,
        teacher_id: l.teacher_id,
        classroom_id: l.classroom_id ?? null,
        lesson_kind: l.lesson_kind ?? "lecture",
        week_type: l.week_type ?? "weekly",
        subgroup: l.subgroup ?? null,
        notes: l.notes ?? "",
      }));

      const { error } = await supabase.from("schedule_lessons").insert(rows);
      if (error) throw error;
      toast.success("Ҷадвал бо муваффақият сабт шуд!");
      setResult(null);
    } catch (e: any) {
      toast.error(e.message ?? "Хатои сабт");
    } finally {
      setSaving(false);
    }
  };

  const dayLessons = useMemo(() => {
    if (!result?.lessons) return [];
    return WEEKDAYS.map((dayKey) => ({
      name: DAY_NAMES[dayKey],
      lessons: (result.lessons as any[])
        .filter((l: any) => l.weekday === dayKey)
        .map((l: any) => {
          const subj = subjectMap.get(l.subject_id);
          const teach = teacherMap.get(l.teacher_id);
          const room = l.classroom_id ? classroomMap.get(l.classroom_id) : null;
          return {
            id: l.id || Math.random().toString(),
            subject_name: subj ? `${subj.code} — ${subj.name_tg}` : (l.subject_id ?? "—"),
            teacher_name: teach ? `${teach.last_name ?? ""} ${teach.first_name ?? ""}`.trim() : (l.teacher_id ?? "—"),
            room_number: room ? `${room.building}-${room.number}` : (l.classroom_id ? l.classroom_id : "TBD"),
            building: room?.building ?? "—",
            start_time: l.start_time ?? "08:00",
            end_time: l.end_time ?? "08:50",
            type: l.lesson_kind ?? "lecture",
          };
        }),
    }));
  }, [result, subjectMap, teacherMap, classroomMap]);

  const totalLessons = result?.lessons?.length ?? 0;
  const conflicts = (result?.lessons ?? []).filter((l: any) => l.conflict).length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto py-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2">AI Scheduling Console</h1>
          <p className="text-gray-500 text-sm">Генератсияи интеллектуалии ҷадвали дарсӣ бо назардошти тамоми маҳдудиятҳо</p>
        </div>
        <Badge className="bg-gradient-to-r from-blue-600 to-violet-600 text-white px-4 py-1.5 rounded-full text-xs font-bold">
          <Zap className="h-3 w-3 mr-1" /> POWERED BY AI
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="p-6 rounded-[32px] border-gray-100 shadow-xl space-y-6">
            {/* Group select */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Гурӯҳ</Label>
              <Select value={groupId} onValueChange={setGroupId}>
                <SelectTrigger className="h-12 rounded-2xl border-gray-200 bg-gray-50/50">
                  <SelectValue placeholder="Гурӯҳро интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="rounded-2xl">
                  {(groups as any[]).map((g: any) => (
                    <SelectItem key={g.id} value={g.id}>{g.name} ({g.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Shift select */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Баст</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["shift1", "shift2"] as const).map((s) => (
                  <button key={s} onClick={() => setShift(s)}
                    className={`py-2.5 rounded-2xl text-xs font-bold border-2 transition-all ${shift === s ? "bg-[#1e3a8a] text-white border-[#1e3a8a]" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                    {s === "shift1" ? "Басти 1\n08:00–13:00" : "Басти 2\n13:00–18:00"}
                  </button>
                ))}
              </div>
            </div>

            {/* Group info */}
            {selectedGroup && (
              <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
                <div className="flex items-start gap-2 text-blue-700">
                  <Info className="h-4 w-4 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold">{selectedGroup.name}</p>
                    <p className="text-xs opacity-70">{shift === "shift1" ? "08:00 – 13:00/14:00" : "13:00 – 18:00/19:00"}</p>
                  </div>
                </div>
              </div>
            )}

            {/* AI Rules */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">AI Маҳдудиятҳо</h4>
              {AI_RULES.map((r) => (
                <div key={r.label} className="flex items-center gap-2 py-1.5 px-3 bg-green-50 rounded-xl">
                  <ShieldCheck className="h-3.5 w-3.5 text-green-500 shrink-0" />
                  <span className="text-[11px] font-semibold text-green-800">{r.label}</span>
                </div>
              ))}
            </div>

            <Button className="w-full h-14 rounded-2xl bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6] text-white text-sm font-bold shadow-xl shadow-blue-900/20 hover:opacity-90 transition-all"
              onClick={generate} disabled={!groupId || loading || !(semesters as any[]).length}>
              {loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Sparkles className="h-5 w-5 mr-2 text-blue-200" />}
              {loading ? "Генератсия..." : "AI Генератсия"}
            </Button>
          </Card>

          <Card className="p-5 rounded-[24px] bg-amber-50 border-amber-200 border shadow-none">
            <h5 className="font-bold text-sm mb-2 flex items-center gap-2 text-amber-900">
              <AlertTriangle className="h-4 w-4" /> Эҳтиёт
            </h5>
            <p className="text-xs leading-relaxed text-amber-800">
              Пеш аз сабт кардан ҷадвалро бодиққат санҷед. Пас аз тасдиқ, ҷадвали қаблӣ ҳазф мешавад.
            </p>
          </Card>
        </div>

        {/* Preview Area */}
        <div className="lg:col-span-3">
          {result ? (
            <div className="space-y-6 animate-in zoom-in-95 duration-500">
              {/* Result stats bar */}
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Target className="h-5 w-5 text-blue-600" />
                    <span className="text-xl font-black text-gray-900">{totalLessons} дарс сохта шуд</span>
                  </div>
                  {conflicts > 0 ? (
                    <Badge className="bg-red-100 text-red-700 border-red-200">{conflicts} конфликт</Badge>
                  ) : (
                    <Badge className="bg-green-100 text-green-700 border-green-200"><CheckCircle className="h-3 w-3 mr-1" />Конфликт нест</Badge>
                  )}
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" className="rounded-xl font-bold border-gray-200" onClick={() => setResult(null)}>
                    Дубора
                  </Button>
                  <Button
                    className="rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold shadow-lg shadow-green-900/20"
                    onClick={saveSchedule}
                    disabled={saving || conflicts > 0}
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                    {saving ? "Сабт..." : "Тасдиқ ва Сабт"}
                  </Button>
                </div>
              </div>

              <InnovativeScheduleView days={dayLessons} />
            </div>
          ) : (
            <div className="h-full min-h-[500px] flex flex-col items-center justify-center border-2 border-dashed border-gray-100 rounded-[48px] bg-gray-50/30">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-50 to-blue-100 rounded-full flex items-center justify-center mb-6">
                <Settings2 className="h-10 w-10 text-blue-300" />
              </div>
              <p className="text-gray-400 font-bold uppercase tracking-widest text-xs mb-2">Интизори генератсия</p>
              <p className="text-gray-300 text-xs">Гурӯҳро интихоб кунед ва «AI Генератсия» -ро пахш кунед</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
