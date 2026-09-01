import { useTranslation } from "react-i18next";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft, BookOpen, FileText, Download,
  Clock, CheckCircle, User,
  ExternalLink, FileIcon
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();

  // 1. Get Course Info
  const { data: course } = useQuery({
    queryKey: ["course-detail", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select(`
          *,
          teacher_loads:teacher_loads(
            teacher:profiles!teacher_loads_teacher_id_fkey(first_name, last_name, avatar_url)
          )
        `)
        .eq("id", id!)
        .maybeSingle();
      return data;
    },
    enabled: !!id,
  });

  // 2. Get Topics (from journal/syllabus)
  const { data: topics = [] } = useQuery({
    queryKey: ["course-topics", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("syllabi")
        .select("*, topics:syllabus_topics(*)")
        .eq("subject_id", id!)
        .maybeSingle();

      return data?.topics || [];
    },
    enabled: !!id,
  });

  // 3. Get Materials from syllabus topics with file attachments
  const { data: materials = [] } = useQuery({
    queryKey: ["course-materials", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("syllabi")
        .select("id, topics:syllabus_topics(id, topic_tg, topic_ru, attachment_url, week_number)")
        .eq("subject_id", id!)
        .maybeSingle();
      const topics = data?.topics ?? [];
      return topics
        .filter((t: any) => !!t.attachment_url)
        .map((t: any) => ({
          id: t.id,
          name: t.topic_tg || t.topic_ru || "Файл",
          url: t.attachment_url,
          week_number: t.week_number,
        }));
    },
    enabled: !!id,
  });

  // 4. Get Related Homework
  const { data: homework = [] } = useQuery({
    queryKey: ["course-homework", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("homework_assignments")
        .select("*, submissions:homework_submissions(status, score)")
        .eq("subject_id", id!)
        .eq("status", "published");
      return data || [];
    },
    enabled: !!id,
  });

  if (!course) {
    return (
      <div className="space-y-5 w-full">
        <p className="text-[13px] py-12 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Боркунӣ...</p>
      </div>
    );
  }

  const teacherRaw = course.teacher_loads?.[0]?.teacher as any;
  const teacher = Array.isArray(teacherRaw) ? teacherRaw[0] : teacherRaw;
  const teacherName = teacher ? `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim() || "Номаълум" : "Номаълум";

  return (
    <div className="space-y-5 w-full">

      {/* Breadcrumb */}
      <button type="button" onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12.5px] font-medium transition-colors hover:bg-[hsl(var(--accent))]"
        style={{ color: "hsl(var(--muted-foreground))" }}>
        <ChevronLeft className="h-4 w-4" /> Баргаштан
      </button>

      {/* Header */}
      <div className="flex items-start gap-4 p-5 rounded-2xl flex-wrap"
        style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="h-12 w-12 flex items-center justify-center rounded-2xl flex-shrink-0"
          style={{ background: "hsl(var(--primary)/0.1)" }}>
          <BookOpen className="h-6 w-6" style={{ color: "hsl(var(--primary))" }} />
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-lg"
              style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--muted-foreground))" }}>
              {course.code}
            </span>
            <span className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>Фанни таълимӣ</span>
          </div>
          <h1 className="text-[20px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{course.name_tg}</h1>
          <div className="flex items-center gap-1.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            <User className="h-3.5 w-3.5" />
            <span>Омӯзгор: {teacherName}</span>
          </div>
        </div>
      </div>

      <Tabs defaultValue="topics" className="w-full">
        <TabsList className="w-full justify-start rounded-none h-auto p-0 bg-transparent gap-6"
          style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <TabsTrigger value="topics"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary bg-transparent py-3 px-1 text-[13px] font-semibold text-muted-foreground data-[state=active]:text-foreground">
            Мавзӯъҳо
          </TabsTrigger>
          <TabsTrigger value="materials"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary bg-transparent py-3 px-1 text-[13px] font-semibold text-muted-foreground data-[state=active]:text-foreground">
            Маводҳо
          </TabsTrigger>
          <TabsTrigger value="homework"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary bg-transparent py-3 px-1 text-[13px] font-semibold text-muted-foreground data-[state=active]:text-foreground">
            Вазифаҳо
          </TabsTrigger>
        </TabsList>

        <TabsContent value="topics" className="mt-6 pt-2">
          {topics.length === 0 ? (
            <div className="py-12 text-center rounded-2xl" style={{ background: "hsl(var(--muted)/0.2)", border: "1px dashed hsl(var(--border))" }}>
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-20" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Нақшаи мавзӯъҳо ҳанӯз аз ҷониби омӯзгор илова нашудааст.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {topics.sort((a:any, b:any) => a.week_number - b.week_number).map((topic: any) => (
                <div key={topic.id} className="rounded-2xl overflow-hidden transition-shadow hover:shadow-sm"
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div className="flex flex-col sm:flex-row">
                    {/* Week Badge */}
                    <div className="p-4 sm:w-28 flex flex-col items-center justify-center border-b sm:border-b-0 sm:border-r shrink-0"
                      style={{ background: "hsl(var(--primary)/0.05)", borderColor: "hsl(var(--border))" }}>
                      <span className="text-[10px] uppercase font-bold tracking-wider mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳафтаи</span>
                      <span className="text-3xl font-black" style={{ color: "hsl(var(--primary)/0.8)" }}>{topic.week_number}</span>
                    </div>

                    {/* Topic Detail */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-[16px] leading-tight" style={{ color: "hsl(var(--foreground))" }}>{topic.topic_tg}</h4>
                        {topic.topic_ru && <p className="text-[13px] mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>{topic.topic_ru}</p>}
                      </div>

                      <div className="flex flex-wrap gap-2 mt-2">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                          style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--foreground))" }}>
                          {topic.hours || 2} соат
                        </span>
                        {topic.lesson_kind === 'lecture' ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                            style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                            Лексия
                          </span>
                        ) : topic.lesson_kind === 'seminar' ? (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                            style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                            Семинар
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="materials" className="mt-6 pt-2">
          {materials.length === 0 ? (
            <div className="py-12 text-center rounded-2xl" style={{ background: "hsl(var(--muted)/0.2)", border: "1px dashed hsl(var(--border))" }}>
              <FileIcon className="h-10 w-10 mx-auto mb-3 opacity-20" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Маводҳо ҳанӯз илова нашудаанд.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {materials.map((mat: any) => (
                <div key={mat.id} className="rounded-2xl p-4 flex items-center justify-between gap-3 transition-shadow hover:shadow-sm group"
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: "hsl(var(--primary)/0.1)", color: "hsl(var(--primary))" }}>
                      <FileIcon className="h-5 w-5" />
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-[13.5px] font-bold truncate transition-colors" style={{ color: "hsl(var(--foreground))" }}>{mat.name}</p>
                      {mat.week_number && (
                        <p className="text-[10px] uppercase tracking-widest font-bold mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳафтаи {mat.week_number}</p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 h-8 w-8 rounded-lg hover:bg-[hsl(var(--primary)/0.1)] hover:text-primary"
                    onClick={() => window.open(mat.url, "_blank")}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="homework" className="mt-6 pt-2">
          {homework.length === 0 ? (
            <div className="py-12 text-center rounded-2xl" style={{ background: "hsl(var(--muted)/0.2)", border: "1px dashed hsl(var(--border))" }}>
              <CheckCircle className="h-10 w-10 mx-auto mb-3 opacity-20" style={{ color: "hsl(var(--muted-foreground))" }} />
              <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Вазифаи хонагӣ нест. Озод!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {homework.map((hw: any) => {
                const sub = hw.submissions?.[0];
                const isLate = new Date() > new Date(hw.due_date);
                return (
                  <div key={hw.id} className="rounded-2xl p-5 flex items-center justify-between gap-4 transition-shadow hover:shadow-sm"
                    style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={sub
                          ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }
                          : { background: "hsl(var(--primary)/0.1)", color: "hsl(var(--primary))" }}>
                        {sub ? <CheckCircle className="h-6 w-6" /> : <Clock className="h-6 w-6" />}
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-[14px]" style={{ color: "hsl(var(--foreground))" }}>{hw.title}</p>
                        <div className="flex items-center gap-3 text-[12px]">
                          <span className="flex items-center gap-1 font-medium"
                            style={isLate && !sub ? { color: "hsl(0 72% 48%)" } : { color: "hsl(var(--muted-foreground))" }}>
                            <Clock className="h-3 w-3" /> Мӯҳлат: {new Date(hw.due_date).toLocaleDateString("tg-TJ")}
                          </span>
                          <span style={{ color: "hsl(var(--muted-foreground))" }}>• Макс. {hw.max_score} бал</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      {sub ? (
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg inline-block"
                            style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                            Супорида шуд
                          </span>
                          {sub.score !== null && <p className="text-[12px] font-bold" style={{ color: "hsl(160 68% 30%)" }}>{sub.score} бал</p>}
                        </div>
                      ) : (
                        <Button variant="outline" size="sm" className="rounded-lg" onClick={() => navigate('/homework')}>
                          Супоридан <ExternalLink className="h-3 w-3 ml-2" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
