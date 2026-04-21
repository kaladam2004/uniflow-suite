import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, Search, User, ChevronRight, GraduationCap } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState } from "react";

export default function MyCoursesPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("all");

  // 1. Get student record
  const { data: student } = useQuery({
    queryKey: ["student-self", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`
          id, group_id,
          group:groups(id, name)
        `)
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // 2. Get subjects for the student's group
  const { data: courses = [], isLoading } = useQuery({
    queryKey: ["student-courses", student?.group_id],
    queryFn: async () => {
      if (!student?.group_id) return [];
      
      // Fetch teacher loads (which links subjects to groups)
      const { data: loads } = await supabase
        .from("teacher_loads")
        .select(`
          id,
          subject:subjects(id, name_tg, code),
          teacher:profiles!teacher_loads_teacher_id_fkey(first_name, last_name, avatar_url)
        `)
        .eq("group_id", student.group_id)
        .is("deleted_at", null);

      if (!loads) return [];

      // Fetch all attendance for this student to calculate progress
      const { data: attendance } = await supabase
        .from("attendance")
        .select(`
          status,
          lesson_instance:lesson_instances!inner(
            schedule_lesson:schedule_lessons!inner(
              subject_id
            )
          )
        `)
        .eq("student_id", student.id);

      // Fetch all ratings for this student
      const { data: ratings } = await supabase
        .from("ratings")
        .select("score, subject_id")
        .eq("student_id", student.id);

      return loads.map(load => {
        const subjectRaw = load.subject as any;
        const subject = Array.isArray(subjectRaw) ? subjectRaw[0] : subjectRaw;
        const teacherRaw = load.teacher as any;
        const teacher = Array.isArray(teacherRaw) ? teacherRaw[0] : teacherRaw;
        const subId = subject?.id;
        
        // Attendance calculation
        const subAtt = attendance?.filter(a => (a.lesson_instance as any)?.schedule_lesson?.subject_id === subId) || [];
        const attPct = subAtt.length > 0 
          ? (subAtt.filter(a => a.status === 'present').length / subAtt.length) * 100 
          : 0;

        // Rating calculation
        const subRatings = ratings?.filter(r => r.subject_id === subId) || [];
        const avgRatingPct = subRatings.length > 0
          ? (subRatings.reduce((acc, r) => acc + (r.score || 0), 0) / subRatings.length)
          : 0; // Assuming rating is already 0-100

        // Progress = (AttendancePct * 0.4) + (AverageRatingPct * 0.6)
        const progress = Math.round((attPct * 0.4) + (avgRatingPct * 0.6));

        return {
          id: subId,
          name: subject?.name_tg,
          code: subject?.code,
          teacher: teacher ? `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim() : "Номаълум",
          avatar: teacher?.avatar_url,
          progress: Math.min(progress, 100),
        };
      });
    },
    enabled: !!student?.id,
  });

  const filteredCourses = courses.filter(c => 
    c.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6 max-w-7xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BookOpen className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Курсҳои ман</h1>
            <p className="text-sm text-muted-foreground">Рӯйхати фанҳои таълимӣ дар семестри ҷорӣ</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Ҷустуҷӯ..." 
              className="pl-9" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={semesterFilter} onValueChange={setSemesterFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Семестр" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Ҳамааш</SelectItem>
              <SelectItem value="current">Ҷорӣ</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3].map(i => (
            <Card key={i} className="animate-pulse h-48 bg-muted/40" />
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <Card className="p-12 text-center">
          <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-20" />
          <h3 className="text-lg font-medium">Курсҳо ёфт нашуданд</h3>
          <p className="text-muted-foreground">Шумо ҳоло ба ягон курс обуна нашудаед ё филтр натиҷа надод.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map(course => (
            <Card key={course.id} className="group hover:shadow-lg transition-all border-none bg-white shadow-premium">
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start mb-2">
                  <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 border-0">
                    {course.code}
                  </Badge>
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                    <GraduationCap className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
                <CardTitle className="text-lg line-clamp-1 group-hover:text-primary transition-colors">
                  {course.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="h-4 w-4" />
                  <span className="line-clamp-1">{course.teacher}</span>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-medium">
                    <span>Пешравӣ</span>
                    <span>{course.progress}%</span>
                  </div>
                  <Progress value={course.progress} className="h-2" />
                </div>
              </CardContent>
              <CardFooter className="pt-0 border-t border-gray-50 flex justify-end p-4">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-primary hover:text-primary hover:bg-primary/5 font-semibold"
                  onClick={() => navigate(`/course-detail/${course.id}`)}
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
