import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Search, User, ChevronRight, GraduationCap } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState } from "react";

export default function MyCoursesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");

  const { data: student } = useQuery({
    queryKey: ["student-self", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`id, group_id, course, group:groups(id, name)`)
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  const { data: courses = [], isLoading } = useQuery({
    queryKey: ["student-courses", student?.group_id],
    queryFn: async () => {
      if (!student?.group_id) return [];

      const { data: loads } = await supabase
        .from("teacher_loads")
        .select(`
          id,
          subject:subjects(id, name_tg, code, credits),
          teacher:profiles!teacher_loads_teacher_id_fkey(first_name, last_name, avatar_url)
        `)
        .eq("group_id", student.group_id)
        .is("deleted_at", null);

      if (!loads) return [];

      const [{ data: attendance }, { data: ratings }] = await Promise.all([
        supabase
          .from("attendance")
          .select(`status, lesson_instance:lesson_instances!inner(schedule_lesson:schedule_lessons!inner(subject_id))`)
          .eq("student_id", student.id),
        supabase.from("ratings").select("score, subject_id").eq("student_id", student.id),
      ]);

      // Deduplicate subjects (one card per subject)
      const seen = new Set<string>();
      const result: any[] = [];

      for (const load of loads) {
        const subject = (Array.isArray(load.subject) ? load.subject[0] : load.subject) as any;
        const teacher = (Array.isArray(load.teacher) ? load.teacher[0] : load.teacher) as any;
        const subId = subject?.id;
        if (!subId || seen.has(subId)) continue;
        seen.add(subId);

        const subAtt = attendance?.filter((a: any) => a.lesson_instance?.schedule_lesson?.subject_id === subId) || [];
        const attPct = subAtt.length > 0
          ? (subAtt.filter((a: any) => a.status === "present").length / subAtt.length) * 100
          : 0;

        const subRatings = ratings?.filter((r: any) => r.subject_id === subId && r.score !== -1) || [];
        const avgRating = subRatings.length > 0
          ? subRatings.reduce((acc: number, r: any) => acc + (r.score || 0), 0) / subRatings.length
          : 0;

        const progress = Math.round(attPct * 0.4 + avgRating * 0.6);

        result.push({
          id: subId,
          name: subject?.name_tg,
          code: subject?.code,
          credits: subject?.credits,
          teacher: teacher ? `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim() : "Номаълум",
          avatar: teacher?.avatar_url,
          progress: Math.min(progress, 100),
        });
      }

      return result;
    },
    enabled: !!student?.id,
  });

  const filteredCourses = courses.filter(
    (c: any) =>
      c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.code?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Курсҳои ман</h1>
            <p className="text-sm text-muted-foreground">
              Гурӯҳи {student?.group?.name ?? "—"} • Курси {student?.course ?? "—"} • {filteredCourses.length} фан
            </p>
          </div>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Ҷустуҷӯи курс…"
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-56 w-full rounded-lg" />
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <Card className="p-12 text-center border-dashed">
          <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-30" />
          <h3 className="text-lg font-semibold">Курсҳо ёфт нашуданд</h3>
          <p className="text-sm text-muted-foreground">
            {searchTerm
              ? "Кӯшиш кунед бо калимаи дигар ҷустуҷӯ кунед."
              : "Ҳоло барои гурӯҳи шумо ягон фан таъин нашудааст."}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course: any) => (
            <Card
              key={course.id}
              className="group hover:shadow-lg transition-all border-none bg-card shadow-md cursor-pointer"
              onClick={() => navigate(`/course-detail/${course.id}`)}
            >
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start mb-2">
                  <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 border-0 font-mono">
                    {course.code}
                  </Badge>
                  {course.credits != null && (
                    <Badge variant="outline" className="text-[10px]">
                      {course.credits} кредит
                    </Badge>
                  )}
                </div>
                <CardTitle className="text-base line-clamp-2 group-hover:text-primary transition-colors min-h-[2.5rem]">
                  {course.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="h-4 w-4 shrink-0" />
                  <span className="line-clamp-1">{course.teacher}</span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-muted-foreground">Пешравӣ</span>
                    <span className="text-primary font-bold">{course.progress}%</span>
                  </div>
                  <Progress value={course.progress} className="h-1.5" />
                </div>
              </CardContent>
              <CardFooter className="pt-0 border-t flex justify-end p-3">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-primary hover:text-primary hover:bg-primary/5 font-semibold"
                >
                  Дидан <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
