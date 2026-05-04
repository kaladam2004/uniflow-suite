import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Search, User, ChevronRight, GraduationCap } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { PremiumCard } from "@/components/ui/PremiumCard";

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
    <div className="space-y-8 animate-in fade-in duration-700 max-w-7xl mx-auto pb-10">
      {/* Premium Header */}
      <div className="relative group">
        <div className="absolute -inset-1 bg-gradient-to-r from-primary/20 to-blue-500/20 rounded-[32px] blur-xl opacity-50 group-hover:opacity-70 transition duration-1000"></div>
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-background/60 backdrop-blur-xl p-8 rounded-[32px] border border-primary/10">
          <div className="flex items-center gap-6">
            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner">
              <BookOpen className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-foreground">
                Курсҳои ман
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <Badge variant="outline" className="bg-primary/5 border-primary/10 text-primary font-bold">
                   Гурӯҳ: {student?.group?.name || "..."}
                </Badge>
                <Badge variant="outline" className="bg-muted/50 border-primary/5 text-muted-foreground font-bold">
                   Курс: {student?.course || "—"}
                </Badge>
                <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-2">
                   Ҳамагӣ: {courses.length} фан
                </span>
              </div>
            </div>
          </div>
          
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-primary opacity-50" />
            <Input
              placeholder="Ҷустуҷӯ аз рӯи номи фан ё код…"
              className="pl-12 h-14 bg-background/50 border-primary/10 rounded-2xl font-bold focus:ring-primary/20 shadow-inner"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-64 w-full rounded-[32px]" />
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <PremiumCard className="p-20 text-center border-primary/5 bg-muted/5 rounded-[40px] flex flex-col items-center justify-center">
          <div className="h-24 w-24 bg-muted/50 rounded-full flex items-center justify-center mb-6">
            <BookOpen className="h-12 w-12 text-muted-foreground/30" />
          </div>
          <h3 className="text-2xl font-black text-foreground">Фанҳо ёфт нашуданд</h3>
          <p className="text-muted-foreground mt-4 max-w-sm leading-relaxed font-medium">
            {searchTerm
              ? "Мутаассифона, бо ин калима ягон фан пайдо нашуд. Кӯшиш кунед бо калимаи дигар ҷустуҷӯ кунед."
              : "Дар ҳоли ҳозир барои шумо ягон курси фаъол таъин нашудааст."}
          </p>
        </PremiumCard>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course: any) => (
            <PremiumCard
              key={course.id}
              className="p-0 overflow-hidden group hover:shadow-2xl hover:shadow-primary/10 transition-all duration-500 border-primary/5 rounded-[32px] flex flex-col h-full cursor-pointer"
              onClick={() => navigate(`/course-detail/${course.id}`)}
            >
              <div className="p-8 flex-1">
                <div className="flex justify-between items-start mb-6">
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 font-black uppercase tracking-widest text-[9px] py-1 px-3 rounded-lg">
                    {course.code || "SC-001"}
                  </Badge>
                  {course.credits != null && (
                    <div className="flex items-center gap-1 text-[10px] font-black text-muted-foreground">
                       <GraduationCap className="h-3 w-3 text-primary" />
                       {course.credits} кредит
                    </div>
                  )}
                </div>
                
                <h3 className="text-xl font-black text-foreground group-hover:text-primary transition-colors leading-tight mb-6 line-clamp-2 min-h-[3.5rem]">
                  {course.name}
                </h3>
                
                <div className="flex items-center gap-3 p-3 rounded-2xl bg-muted/30 border border-primary/5">
                  <div className="h-10 w-10 rounded-xl bg-background border border-primary/5 flex items-center justify-center overflow-hidden">
                    {course.avatar ? (
                      <img src={course.avatar} alt={course.teacher} className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-5 w-5 text-muted-foreground/30" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest leading-none mb-1">Омӯзгор</p>
                    <p className="text-xs font-black text-foreground truncate">{course.teacher}</p>
                  </div>
                </div>
              </div>

              <div className="px-8 py-6 bg-muted/20 border-t border-primary/5 space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Пешравии таълим</span>
                    <span className="text-sm font-black text-primary">{course.progress}%</span>
                  </div>
                  <Progress value={course.progress} className="h-1.5 bg-primary/10 shadow-inner" />
                </div>
                
                <div className="flex justify-end pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 px-4 rounded-xl text-primary hover:text-primary hover:bg-primary/5 font-black text-[10px] uppercase tracking-widest"
                  >
                    Дидан <ChevronRight className="h-4 w-4 ml-1.5 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </div>
              </div>
            </PremiumCard>
          ))}
        </div>
      )}
    </div>
  );
}
