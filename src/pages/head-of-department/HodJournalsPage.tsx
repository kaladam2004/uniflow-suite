import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { BookOpen } from "lucide-react";
import { format } from "date-fns";

interface Lesson {
  id: string;
  lesson_date: string;
  topic: string | null;
  schedule_lesson_id: string;
  teacher_name: string;
  group_name: string;
  subject_name: string;
  attendance_summary: { present: number; absent: number; late: number; excused: number };
}

export default function HodJournalsPage() {
  const { roles } = useAuth();
  const departmentId = roles.find((r) => r.role === "head_of_department")?.department_id;
  const facultyId = roles.find((r) => r.role === "head_of_department")?.faculty_id;

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [teacherFilter, setTeacherFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>(
    format(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), "yyyy-MM-dd"),
  );
  const [dateTo, setDateTo] = useState<string>(format(new Date(), "yyyy-MM-dd"));

  useEffect(() => {
    if (!departmentId && !facultyId) { setLoading(false); return; }
    (async () => {
      setLoading(true);

      // 1) Resolve teacher user_ids belonging to this department
      let teacherIds: string[] = [];
      if (departmentId) {
        const { data: tp } = await supabase
          .from("teacher_profiles")
          .select("user_id")
          .eq("department_id", departmentId);
        teacherIds = ((tp ?? []) as any[]).map((t) => t.user_id).filter(Boolean);
        // Also include any user_roles entry with role=teacher and matching department
        const { data: ur } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "teacher")
          .eq("department_id", departmentId)
          .is("revoked_at", null);
        ((ur ?? []) as any[]).forEach((r) => {
          if (r.user_id && !teacherIds.includes(r.user_id)) teacherIds.push(r.user_id);
        });
      }

      if (teacherIds.length === 0) {
        setLessons([]);
        setLoading(false);
        return;
      }

      // 2) Lesson instances in date range for those teachers
      const { data: instances } = await supabase
        .from("lesson_instances")
        .select(`
          id, lesson_date, topic, schedule_lesson_id,
          schedule_lessons!inner(
            id, teacher_id, group_id, subject_id,
            groups(name),
            subjects(name_tg)
          )
        `)
        .in("schedule_lessons.teacher_id", teacherIds)
        .gte("lesson_date", dateFrom)
        .lte("lesson_date", dateTo)
        .order("lesson_date", { ascending: false })
        .limit(200);

      const teacherProfiles = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name")
        .in("user_id", teacherIds);
      const tMap = new Map<string, string>();
      ((teacherProfiles.data ?? []) as any[]).forEach((p) => {
        tMap.set(p.user_id, `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || "—");
      });

      // 3) Attendance summary per instance
      const insIds = ((instances ?? []) as any[]).map((i) => i.id);
      let attMap = new Map<string, { present: number; absent: number; late: number; excused: number }>();
      if (insIds.length > 0) {
        const { data: attendance } = await supabase
          .from("attendance_records")
          .select("lesson_instance_id, status")
          .in("lesson_instance_id", insIds);
        ((attendance ?? []) as any[]).forEach((a) => {
          const cur = attMap.get(a.lesson_instance_id) ?? { present: 0, absent: 0, late: 0, excused: 0 };
          if (cur[a.status as keyof typeof cur] !== undefined) cur[a.status as keyof typeof cur] += 1;
          attMap.set(a.lesson_instance_id, cur);
        });
      }

      const enriched: Lesson[] = ((instances ?? []) as any[]).map((i) => ({
        id: i.id,
        lesson_date: i.lesson_date,
        topic: i.topic,
        schedule_lesson_id: i.schedule_lesson_id,
        teacher_name: tMap.get(i.schedule_lessons?.teacher_id) ?? "—",
        group_name: i.schedule_lessons?.groups?.name ?? "—",
        subject_name: i.schedule_lessons?.subjects?.name_tg ?? "—",
        attendance_summary: attMap.get(i.id) ?? { present: 0, absent: 0, late: 0, excused: 0 },
      }));

      setLessons(enriched);
      setLoading(false);
    })();
  }, [departmentId, facultyId, dateFrom, dateTo]);

  const teachers = useMemo(() => {
    const set = new Map<string, string>();
    lessons.forEach((l) => set.set(l.teacher_name, l.teacher_name));
    return Array.from(set.values());
  }, [lessons]);

  const groups = useMemo(() => {
    const set = new Map<string, string>();
    lessons.forEach((l) => set.set(l.group_name, l.group_name));
    return Array.from(set.values());
  }, [lessons]);

  const filtered = lessons.filter(
    (l) =>
      (teacherFilter === "all" || l.teacher_name === teacherFilter) &&
      (groupFilter === "all" || l.group_name === groupFilter),
  );

  if (!departmentId) {
    return (
      <SmartCard title="Журналҳои кафедра" number="01">
        <p className="text-[13px] text-[hsl(var(--sm-text-muted))]">
          Шумо ба ягон кафедра таъин нашудаед. Ба админ муроҷиат кунед.
        </p>
      </SmartCard>
    );
  }

  return (
    <div className="space-y-4">
      <SmartCard title="Журналҳои электронии кафедра (танҳо хондан)" number="01">
        <p className="text-[13px] text-[hsl(var(--sm-text-muted))]">
          Журналҳои омӯзгорони кафедраи шумо. Дида баромадан, тафтиш ва назорат.
        </p>
      </SmartCard>

      <SmartCard title="Филтрҳо" number="02">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] text-[hsl(var(--sm-text-muted))] mb-1 block">Аз сана</label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 text-xs" />
          </div>
          <div>
            <label className="text-[11px] text-[hsl(var(--sm-text-muted))] mb-1 block">То сана</label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-8 text-xs" />
          </div>
          <div>
            <label className="text-[11px] text-[hsl(var(--sm-text-muted))] mb-1 block">Омӯзгор</label>
            <Select value={teacherFilter} onValueChange={setTeacherFilter}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама</SelectItem>
                {teachers.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[11px] text-[hsl(var(--sm-text-muted))] mb-1 block">Гурӯҳ</label>
            <Select value={groupFilter} onValueChange={setGroupFilter}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Ҳама</SelectItem>
                {groups.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </SmartCard>

      <SmartCard title={`Дарсҳо (${filtered.length})`} number="03" icon={BookOpen}>
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : (
          <SmartTable
            rows={filtered}
            rowKey={(r) => r.id}
            emptyMessage="Дарс ёфт нашуд"
            columns={[
              { key: "date", header: "Сана", width: "110px", render: (r) => <span className="font-mono text-xs">{format(new Date(r.lesson_date), "dd.MM.yyyy")}</span> },
              { key: "subj", header: "Фан", render: (r) => <span className="font-medium text-sm">{r.subject_name}</span> },
              { key: "teacher", header: "Омӯзгор", render: (r) => <span className="text-xs">{r.teacher_name}</span> },
              { key: "group", header: "Гурӯҳ", width: "100px", render: (r) => <SmartBadge variant="info">{r.group_name}</SmartBadge> },
              { key: "topic", header: "Мавзӯъ", render: (r) => <span className="text-xs text-[hsl(var(--sm-text-muted))] line-clamp-1">{r.topic ?? "—"}</span> },
              {
                key: "att", header: "Иштирок", width: "180px",
                render: (r) => (
                  <div className="flex items-center gap-1 text-[10px] font-mono">
                    <SmartBadge variant="success">+{r.attendance_summary.present}</SmartBadge>
                    <SmartBadge variant="danger">-{r.attendance_summary.absent}</SmartBadge>
                    <SmartBadge variant="warn">~{r.attendance_summary.late}</SmartBadge>
                    <SmartBadge variant="info">У{r.attendance_summary.excused}</SmartBadge>
                  </div>
                ),
              },
            ]}
          />
        )}
      </SmartCard>
    </div>
  );
}
