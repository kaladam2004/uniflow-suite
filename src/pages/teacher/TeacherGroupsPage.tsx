import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartStatCard } from "@/components/smart";
import { SmartEmptyState } from "@/components/smart/SmartEmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Users, Search, BookOpen, Clock, ChevronRight, GraduationCap } from "lucide-react";

export default function TeacherGroupsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const { data: loads = [], isLoading } = useQuery({
    queryKey: ["teacher-groups-page", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("teacher_loads")
        .select(`
          id, hours_per_week, lecture_hours, seminar_hours, lab_hours,
          subject:subjects(id, name_tg, code),
          group:groups(id, name, course, faculty:faculties(name_tg)),
          semester:semesters(id, type, is_current, academic_year:academic_years(name))
        `)
        .eq("teacher_id", user!.id)
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return loads;
    return loads.filter((l) =>
      [l.group?.name, l.subject?.name_tg, l.subject?.code, l.group?.faculty?.name_tg]
        .filter(Boolean)
        .some((v: string) => v.toLowerCase().includes(q))
    );
  }, [loads, search]);

  const stats = useMemo(() => {
    const groups = new Set(loads.map((l) => l.group?.id).filter(Boolean));
    const subjects = new Set(loads.map((l) => l.subject?.id).filter(Boolean));
    const totalHours = loads.reduce(
      (acc, l) =>
        acc +
        (Number(l.lecture_hours) || 0) +
        (Number(l.seminar_hours) || 0) +
        (Number(l.lab_hours) || 0),
      0
    );
    return { groups: groups.size, subjects: subjects.size, totalHours, loads: loads.length };
  }, [loads]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Гурӯҳҳои ман</h1>
        <p className="text-sm text-muted-foreground">
          Рӯйхати гурӯҳҳо ва фанҳои таъиншуда барои омӯзгор
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SmartStatCard label="Гурӯҳҳо" value={stats.groups} icon={Users} tone="indigo" />
        <SmartStatCard label="Фанҳо" value={stats.subjects} icon={BookOpen} tone="emerald" />
        <SmartStatCard label="Сарборӣ" value={stats.loads} icon={GraduationCap} tone="amber" />
        <SmartStatCard label="Соатҳои умумӣ" value={stats.totalHours} icon={Clock} tone="indigo" />
      </div>

      <SmartCard title="Сарбории таълимӣ" icon={Users} tone="indigo" flush>
        <div className="p-4 border-b">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Ҷустуҷӯи гурӯҳ ё фан..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <SmartEmptyState
            icon={Users}
            title={search ? "Натиҷа ёфт нашуд" : "Сарборӣ нест"}
            description={
              search
                ? "Калимаи дигар санҷед"
                : "Ҳанӯз барои шумо гурӯҳ ё фан таъин нашудааст"
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Гурӯҳ</TableHead>
                <TableHead className="hidden md:table-cell">Курс</TableHead>
                <TableHead className="hidden lg:table-cell">Факултет</TableHead>
                <TableHead>Фан</TableHead>
                <TableHead className="hidden md:table-cell">Семестр</TableHead>
                <TableHead className="text-center">Соат/ҳафта</TableHead>
                <TableHead className="text-right">Амал</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((l) => (
                <TableRow key={l.id} className="hover:bg-muted/50">
                  <TableCell className="font-semibold text-sm">{l.group?.name}</TableCell>
                  <TableCell className="hidden md:table-cell text-sm">
                    <Badge variant="outline">{l.group?.course}</Badge>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                    {l.group?.faculty?.name_tg}
                  </TableCell>
                  <TableCell className="text-sm">
                    <div className="font-medium">{l.subject?.name_tg}</div>
                    <div className="text-[10px] uppercase font-mono text-muted-foreground">
                      {l.subject?.code}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                    {l.semester?.academic_year?.name} ·{" "}
                    {l.semester?.type === "autumn" ? "Тирамоҳ" : "Баҳор"}
                    {l.semester?.is_current && (
                      <Badge variant="secondary" className="ml-2 text-[9px] px-1 py-0">
                        Ҷорӣ
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-center font-bold text-sm">
                    {l.hours_per_week}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs"
                      onClick={() =>
                        navigate(
                          `/teacher/journal?group=${l.group?.id}&subject=${l.subject?.id}&load=${l.id}`
                        )
                      }
                    >
                      Журнал <ChevronRight className="h-3 w-3 ml-1" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </SmartCard>
    </div>
  );
}
