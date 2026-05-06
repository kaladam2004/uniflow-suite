import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { CalendarDays, Filter, Search, Users, User } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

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
      // Query schedules joined with subjects, groups (via faculty_id) and profiles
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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CalendarDays className="h-6 w-6 text-primary" />
          <div>
            <h2 className="text-2xl font-bold">Ҷадвали дарсҳои факултет</h2>
            <p className="text-sm text-muted-foreground">Назорати умумии машғулиятҳо</p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-muted/50 p-1 rounded-lg border">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder={filterType === "group" ? "Ҷустуҷӯи гурӯҳ..." : "Ҷустуҷӯи омӯзгор..."}
              className="h-8 pl-9 w-[200px] bg-transparent border-none focus-visible:ring-0"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={filterType} onValueChange={(v: any) => setFilterType(v)}>
            <SelectTrigger className="h-8 w-[130px] border-none bg-background shadow-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="group">Бино ба гурӯҳ</SelectItem>
              <SelectItem value="teacher">Бино ба омӯзгор</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {DAYS.map((dayName, dayIdx) => {
          const dayItems = filteredSchedule.filter(s => s.day_of_week === dayIdx + 1)
            .sort((a, b) => a.lesson_number - b.lesson_number);

          if (dayItems.length === 0 && search) return null;

          return (
            <SmartCard key={dayName} title={dayName} number={`0${dayIdx + 1}`}>
              <SmartTable
                rows={dayItems}
                rowKey={(r) => r.id}
                emptyMessage="Дар ин рӯз дарс нест"
                columns={[
                  { 
                    key: "num", 
                    header: "№", 
                    width: "50px", 
                    render: (r) => <span className="font-bold text-primary">{r.lesson_number}</span> 
                  },
                  { 
                    key: "subj", 
                    header: "Фан", 
                    render: (r) => (
                      <div className="flex flex-col">
                        <span className="font-medium text-sm">{r.subject_name}</span>
                        <span className="text-[10px] uppercase text-muted-foreground tracking-wider">{r.type}</span>
                      </div>
                    )
                  },
                  { 
                    key: "target", 
                    header: filterType === "group" ? "Омӯзгор" : "Гурӯҳ", 
                    render: (r) => (
                      <div className="flex items-center gap-2">
                        {filterType === "group" ? <User className="h-3 w-3" /> : <Users className="h-3 w-3" />}
                        <span className="text-sm">{filterType === "group" ? r.teacher_name : r.group_name}</span>
                      </div>
                    )
                  },
                  { 
                    key: "room", 
                    header: "Аудитория", 
                    width: "120px",
                    render: (r) => <SmartBadge variant="outline">{r.room}</SmartBadge>
                  }
                ]}
              />
            </SmartCard>
          );
        })}
      </div>
    </div>
  );
}
