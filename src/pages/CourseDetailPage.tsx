import { useTranslation } from "react-i18next";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  ChevronLeft, BookOpen, FileText, Download, 
  Clock, CheckCircle, AlertCircle, User, 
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

  if (!course) return <div className="p-12 text-center">Боркунӣ...</div>;

  const teacherRaw = course.teacher_loads?.[0]?.teacher as any;
  const teacher = Array.isArray(teacherRaw) ? teacherRaw[0] : teacherRaw;
  const teacherName = teacher ? `${teacher.last_name ?? ""} ${teacher.first_name ?? ""}`.trim() || "Номаълум" : "Номаълум";

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <Button variant="ghost" onClick={() => navigate(-1)} className="mb-2">
        <ChevronLeft className="h-4 w-4 mr-1" /> Баргаштан
      </Button>

      <div className="flex flex-col md:flex-row justify-between items-start gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="outline">{course.code}</Badge>
            <span className="text-sm text-muted-foreground">• Фанни таълимӣ</span>
          </div>
          <h1 className="smart-page-h1 text-4xl">{course.name_tg}</h1>
          <div className="flex items-center gap-2 text-muted-foreground mt-2">
            <User className="h-4 w-4" />
            <span className="smart-page-subtitle">Омӯзгор: {teacherName}</span>
          </div>
        </div>
      </div>

      <Tabs defaultValue="topics" className="w-full">
        <TabsList className="w-full justify-start border-b rounded-none h-auto p-0 bg-transparent gap-6">
          <TabsTrigger value="topics" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary bg-transparent py-3 px-1 text-sm font-semibold">
            Мавзӯъҳо
          </TabsTrigger>
          <TabsTrigger value="materials" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary bg-transparent py-3 px-1 text-sm font-semibold">
            Маводҳо
          </TabsTrigger>
          <TabsTrigger value="homework" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary bg-transparent py-3 px-1 text-sm font-semibold">
            Вазифаҳо
          </TabsTrigger>
        </TabsList>

        <TabsContent value="topics" className="mt-6 pt-2">
          {topics.length === 0 ? (
            <div className="py-12 text-center bg-muted/20 rounded-xl border border-dashed">
              <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-3 opacity-20" />
              <p className="text-sm text-muted-foreground">Нақшаи мавзӯъҳо ҳанӯз аз ҷониби омӯзгор илова нашудааст.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {topics.sort((a:any, b:any) => a.week_number - b.week_number).map((topic: any) => (
                <PremiumCard key={topic.id} className="p-0 overflow-hidden group hover:shadow-md transition-all">
                  <div className="flex flex-col sm:flex-row">
                    {/* Week Badge */}
                    <div className="bg-primary/5 p-4 sm:w-28 flex flex-col items-center justify-center border-b sm:border-b-0 sm:border-r border-border shrink-0">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Ҳафтаи</span>
                      <span className="text-3xl font-black text-primary/80">{topic.week_number}</span>
                    </div>
                    
                    {/* Topic Detail */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-foreground text-lg leading-tight">{topic.topic_tg}</h4>
                        {topic.topic_ru && <p className="text-sm text-muted-foreground mt-1">{topic.topic_ru}</p>}
                      </div>
                      
                      <div className="flex flex-wrap gap-2 mt-2">
                        <Badge variant="secondary" className="bg-muted text-foreground font-medium border-none shadow-none">{topic.hours || 2} соат</Badge>
                        {topic.lesson_kind === 'lecture' ? (
                          <Badge variant="outline" className="text-blue-600 bg-blue-50 border-blue-100 shadow-none">Лексия</Badge>
                        ) : topic.lesson_kind === 'seminar' ? (
                          <Badge variant="outline" className="text-emerald-600 bg-emerald-50 border-emerald-100 shadow-none">Семинар</Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </PremiumCard>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="materials" className="mt-6 pt-2">
          {materials.length === 0 ? (
            <div className="py-12 text-center bg-muted/20 rounded-xl border border-dashed">
              <FileIcon className="h-10 w-10 mx-auto text-muted-foreground mb-3 opacity-20" />
              <p className="text-sm text-muted-foreground">Маводҳо ҳанӯз илова нашудаанд.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {materials.map((mat: any) => (
                <PremiumCard key={mat.id} className="p-4 flex items-center justify-between hover:shadow-md transition-all group">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <FileIcon className="h-5 w-5" />
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-sm font-bold truncate group-hover:text-primary transition-colors">{mat.name}</p>
                      {mat.week_number && (
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Ҳафтаи {mat.week_number}</p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 hover:bg-primary/10 hover:text-primary"
                    onClick={() => window.open(mat.url, "_blank")}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </PremiumCard>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="homework" className="mt-6 pt-2">
          {homework.length === 0 ? (
            <div className="py-12 text-center bg-muted/20 rounded-xl border border-dashed">
              <CheckCircle className="h-10 w-10 mx-auto text-muted-foreground mb-3 opacity-20" />
              <p className="text-sm text-muted-foreground">Вазифаи хонагӣ нест. Озод!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {homework.map((hw: any) => {
                const sub = hw.submissions?.[0];
                const isLate = new Date() > new Date(hw.due_date);
                return (
                  <PremiumCard key={hw.id} className="p-5 flex items-center justify-between gap-4 group hover:translate-x-1 transition-all">
                    <div className="flex items-center gap-4">
                      <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${sub ? 'bg-emerald-50 text-emerald-600' : 'bg-primary/10 text-primary'}`}>
                        {sub ? <CheckCircle className="h-6 w-6" /> : <Clock className="h-6 w-6" />}
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-foreground">{hw.title}</p>
                        <div className="flex items-center gap-3 text-xs">
                          <span className={`flex items-center gap-1 ${isLate && !sub ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
                            <Clock className="h-3 w-3" /> Мӯҳлат: {new Date(hw.due_date).toLocaleDateString("tg-TJ")}
                          </span>
                          <span className="text-muted-foreground font-medium">• Макс. {hw.max_score} бал</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      {sub ? (
                        <div className="space-y-1">
                          <Badge className="bg-emerald-600">Супорида шуд</Badge>
                          {sub.score !== null && <p className="text-xs font-bold text-emerald-700">{sub.score} бал</p>}
                        </div>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => navigate('/homework')}>
                          Супоридан <ExternalLink className="h-3 w-3 ml-2" />
                        </Button>
                      )}
                    </div>
                  </PremiumCard>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
