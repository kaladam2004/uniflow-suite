import { useMemo, useState } from "react";
import { 
  Save, 
  Printer, 
  Calendar, 
  BookOpen, 
  CheckCircle2, 
  MessageSquare,
  ChevronRight,
  ClipboardCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { toast } from "sonner";
import { useJournal, StudentWithProfile } from "@/hooks/useJournal";
import { ATTENDANCE_STATUSES, GRADE_KINDS, useEnumLabels } from "@/lib/enums";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { cn } from "@/lib/utils";
import { SmartTable, SmartTableColumn } from "@/components/smart/SmartTable";
import { PremiumTableSkeleton } from "@/components/smart/PremiumSkeleton";
import { PremiumEmptyState } from "@/components/smart/PremiumEmptyState";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

const ATT_LABEL: Record<string, string> = { present: "Ҳ", absent: "Й", late: "К", excused: "У" };
const ATT_STYLE: Record<string, string> = {
  present: "bg-emerald-500 text-white border-emerald-500 shadow-sm shadow-emerald-200",
  absent:  "bg-rose-500 text-white border-rose-500 shadow-sm shadow-rose-200",
  late:    "bg-amber-400 text-white border-amber-400 shadow-sm shadow-amber-200",
  excused: "bg-blue-400 text-white border-blue-400 shadow-sm shadow-blue-200",
};

export default function JournalPage() {
  const { t, i18n } = useTranslation();
  const labels = useEnumLabels();
  const { user, roles, primaryRole } = useAuth();
  const journal = useJournal();

  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [selectedLessonId, setSelectedLessonId] = useState("");
  const [topic, setTopic] = useState("");

  // Permissions
  const isTeacher = primaryRole === "teacher";
  const isManager = ["super_admin", "dean", "vice_dean", "head_of_department", "curator"].includes(primaryRole || "");
  const canEdit = isTeacher || isManager;

  // Data Fetching
  const facultyId = roles.find(r => r.role === primaryRole)?.faculty_id;
  const { data: lessons, isLoading: lessonsLoading } = journal.useLessons(primaryRole || "", user?.id || "", facultyId);
  
  const selectedLesson = useMemo(() => lessons?.find(l => l.id === selectedLessonId), [lessons, selectedLessonId]);
  
  const { data: instance, isLoading: instanceLoading, refetch: refetchInstance } = journal.useLessonInstance(selectedLessonId, date);
  const { data: instanceData, isLoading: dataLoading } = journal.useInstanceData(instance?.id);
  const { data: students, isLoading: studentsLoading } = journal.useGroupStudents(selectedLesson?.group_id);

  // Local state for edits
  const [localAttendance, setLocalAttendance] = useState<Record<string, string>>({});
  const [localGrades, setLocalGrades] = useState<Record<string, { grade: string; kind: string }>>({});
  const [localComments, setLocalComments] = useState<Record<string, string>>({});

  // Sync local state when instance data loads
  useMemo(() => {
    if (instanceData) {
      setLocalAttendance(instanceData.attendance);
      setLocalComments(instanceData.notes);
      const gradeMap: Record<string, { grade: string; kind: string }> = {};
      Object.entries(instanceData.grades).forEach(([id, g]) => {
        gradeMap[id] = { grade: String(g.grade), kind: g.kind };
      });
      setLocalGrades(gradeMap);
    }
    if (instance) {
      setTopic(instance.topic || "");
    }
  }, [instanceData, instance]);

  // Syllabi topics for auto-completion
  const { data: syllabusTopics } = useQuery({
    queryKey: ["syllabi", "topics", selectedLesson?.id],
    queryFn: async () => {
      if (!selectedLesson) return [];
      const { data: loadData } = await supabase
        .from("teacher_loads")
        .select("id")
        .eq("teacher_id", selectedLesson.teacher_id)
        .eq("subject_id", selectedLesson.subject_id)
        .eq("group_id", selectedLesson.group_id)
        .maybeSingle();
      
      if (!loadData) return [];
      
      const { data: syllData } = await supabase
        .from("syllabi")
        .select("id")
        .eq("teacher_load_id", loadData.id)
        .eq("status", "approved")
        .maybeSingle();
        
      if (!syllData) return [];

      const { data: topics } = await supabase
        .from("syllabus_topics")
        .select("id, topic_tg, week_number")
        .eq("syllabus_id", syllData.id)
        .order("week_number");
      
      return topics || [];
    },
    enabled: !!selectedLesson
  });

  const handleCreateInstance = async () => {
    if (!selectedLessonId || !date) return;
    try {
      await journal.createInstance.mutateAsync({ lessonId: selectedLessonId, date });
      toast.success("Журнал барои ин сана кушода шуд");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleSave = async () => {
    if (!instance || !students) return;
    
    const attendanceRows = students.filter(s => localAttendance[s.id] || localComments[s.id]).map(s => ({
      lesson_instance_id: instance.id,
      student_id: s.id,
      status: localAttendance[s.id] || "present",
      notes: localComments[s.id] || null,
      recorded_by: user?.id
    }));

    const gradeRows = students.filter(s => localGrades[s.id]?.grade).map(s => ({
      lesson_instance_id: instance.id,
      student_id: s.id,
      grade: Number(localGrades[s.id].grade),
      kind: localGrades[s.id].kind || "oral",
      recorded_by: user?.id
    }));

    await journal.saveJournalData.mutateAsync({
      instanceId: instance.id,
      topic,
      attendanceRows,
      gradeRows
    });
  };

  // Table Columns
  const columns: SmartTableColumn<StudentWithProfile>[] = [
    {
      key: "index",
      label: "№",
      className: "w-12 text-center font-mono text-xs text-muted-foreground",
      render: (_, __, idx) => (idx ?? 0) + 1
    },
    {
      key: "name",
      label: "Донишҷӯ",
      className: "min-w-[200px]",
      sortable: true,
      render: (_, s) => (
        <div className="flex flex-col">
          <span className="font-bold text-sm">{s.last_name} {s.first_name}</span>
          <span className="text-[10px] text-muted-foreground font-mono">{s.student_id_number}</span>
        </div>
      )
    },
    {
      key: "attendance",
      label: "Иштирок",
      className: "w-48",
      render: (_, s) => (
        <div className="flex gap-1.5">
          {ATTENDANCE_STATUSES.map(st => (
            <button
              key={st}
              disabled={!canEdit}
              onClick={() => setLocalAttendance(prev => ({ ...prev, [s.id]: st }))}
              className={cn(
                "h-8 w-8 rounded-lg border text-[10px] font-bold transition-all duration-200 active:scale-95 flex items-center justify-center",
                localAttendance[s.id] === st ? ATT_STYLE[st] : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
            >
              {ATT_LABEL[st]}
            </button>
          ))}
        </div>
      )
    },
    {
      key: "grade",
      label: "Баҳо",
      className: "w-24 text-center",
      render: (_, s) => (
        <Input
          type="number"
          min="0" max="100"
          value={localGrades[s.id]?.grade ?? ""}
          onChange={e => setLocalGrades(prev => ({ ...prev, [s.id]: { ...prev[s.id], grade: e.target.value } }))}
          readOnly={!canEdit}
          className="h-9 w-16 mx-auto text-center font-bold bg-background focus:ring-primary/20"
          placeholder="0"
        />
      )
    },
    {
      key: "kind",
      label: "Навъ",
      className: "w-40",
      render: (_, s) => (
        <Select 
          disabled={!canEdit}
          value={localGrades[s.id]?.kind ?? "oral"} 
          onValueChange={v => setLocalGrades(prev => ({ ...prev, [s.id]: { ...prev[s.id], kind: v } }))}
        >
          <SelectTrigger className="h-9 bg-background text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {GRADE_KINDS.map(k => <SelectItem key={k} value={k} className="text-xs">{labels.gradeKind(k as any)}</SelectItem>)}
          </SelectContent>
        </Select>
      )
    },
    {
      key: "notes",
      label: "Шарҳ",
      render: (_, s) => (
        <div className="relative flex items-center group">
          <MessageSquare className="absolute left-3 h-3.5 w-3.5 text-muted-foreground/40 group-focus-within:text-primary transition-colors" />
          <Input
            value={localComments[s.id] ?? ""}
            onChange={e => setLocalComments(prev => ({ ...prev, [s.id]: e.target.value }))}
            readOnly={!canEdit}
            placeholder="Шарҳи муаллим..."
            className="h-9 bg-background pl-9 text-xs"
          />
        </div>
      )
    }
  ];

  if (lessonsLoading) return <PremiumTableSkeleton rows={10} />;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h1 className="premium-h1 flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-2xl">
              <BookOpen className="h-7 w-7 text-primary" />
            </div>
            Журнали электронӣ
          </h1>
          <p className="premium-subtitle">Идоракунии мутамаркази давомот ва баҳогузории донишҷӯён</p>
        </div>
        <div className="flex items-center gap-3">
          {instance && canEdit && (
            <Button 
              className="premium-btn-primary" 
              onClick={handleSave} 
              disabled={journal.saveJournalData.isPending}
            >
              <Save className="h-4 w-4 mr-2" /> 
              {journal.saveJournalData.isPending ? "Дар ҳоли сабт..." : "Захира кардан"}
            </Button>
          )}
          <Button variant="outline" className="h-10 rounded-xl px-5" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" /> Чоп
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <PremiumCard gradient glass className="border-primary/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-3 space-y-2">
            <label className="premium-eyebrow flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5" /> Санаи дарс
            </label>
            <Input 
              type="date" 
              value={date} 
              onChange={e => setDate(e.target.value)} 
              className="h-11 bg-background/50 border-primary/10 rounded-xl focus:ring-primary/20" 
            />
          </div>
          <div className="lg:col-span-9 space-y-2">
            <label className="premium-eyebrow flex items-center gap-2">
              <ClipboardCheck className="h-3.5 w-3.5" /> Интихоби фан ва гурӯҳ
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <Select value={selectedLessonId} onValueChange={setSelectedLessonId}>
                <SelectTrigger className="h-11 bg-background/50 border-primary/10 rounded-xl flex-1">
                  <SelectValue placeholder="Дарсро аз рӯи ҷадвал интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="max-w-[500px]">
                  {lessons?.map(l => (
                    <SelectItem key={l.id} value={l.id}>
                       <span className="font-semibold text-primary">{l.group?.name}</span> • {i18n.language === "ru" ? l.subject?.name_ru : l.subject?.name_tg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button 
                className="premium-btn-primary h-11 px-8 min-w-[140px]" 
                onClick={handleCreateInstance} 
                disabled={!selectedLessonId || instanceLoading}
              >
                {instanceLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    ...
                  </span>
                ) : (instance ? "Кушода шуд" : "Кушодани журнал")}
              </Button>
            </div>
          </div>
        </div>

        {instance && (
          <div className="mt-6 pt-6 border-t border-primary/5 flex flex-col md:flex-row md:items-center gap-4 animate-in slide-in-from-top-2">
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-2 whitespace-nowrap">
              <ChevronRight className="h-4 w-4 text-primary" /> Мавзӯи дарсӣ:
            </label>
            {syllabusTopics && syllabusTopics.length > 0 && canEdit ? (
              <Select value={topic} onValueChange={setTopic}>
                <SelectTrigger className="h-10 bg-primary/5 border-primary/20 flex-1 rounded-xl">
                  <SelectValue placeholder="Мавзӯи силлабусро интихоб кунед" />
                </SelectTrigger>
                <SelectContent className="max-w-3xl">
                  {syllabusTopics.map((t) => (
                    <SelectItem key={t.id} value={t.topic_tg}>
                      <span className="font-bold text-primary mr-2">Ҳафтаи {t.week_number}:</span> {t.topic_tg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input 
                value={topic} 
                onChange={(e) => setTopic(e.target.value)} 
                readOnly={!canEdit} 
                placeholder="Мавзӯро дастӣ ворид кунед ё аз силлабус интихоб кунед" 
                className="h-10 bg-background/50 border-primary/10 rounded-xl flex-1" 
              />
            )}
          </div>
        )}
      </PremiumCard>

      {/* Main Table Section */}
      {instance ? (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
           {studentsLoading || dataLoading ? (
             <PremiumTableSkeleton rows={8} />
           ) : (
             <SmartTable
               data={students || []}
               columns={columns}
               title="Рӯйхати донишҷӯён"
               subtitle={`Гурӯҳи ${selectedLesson?.group_id.slice(0, 8)}...`}
               actions={
                 canEdit && (
                   <Button 
                     variant="outline" 
                     size="sm" 
                     className="h-10 rounded-xl border-emerald-500/20 text-emerald-600 hover:bg-emerald-50"
                     onClick={() => {
                        const all: Record<string, string> = {};
                        students?.forEach(s => all[s.id] = "present");
                        setLocalAttendance(all);
                        toast.success("Ҳама донишҷӯён ҳозир қайд шуданд");
                     }}
                   >
                     <CheckCircle2 className="h-4 w-4 mr-2" /> Ҳамаро ҳозир кун
                   </Button>
                 )
               }
             />
           )}
        </div>
      ) : (
        <PremiumCard className="py-24">
          <PremiumEmptyState 
            title="Журнал интихоб нашудааст"
            subtitle="Барои дидан ё сабти баҳогузорӣ, лутфан сана ва дарсро аз панелӣ болоӣ интихоб кунед."
            icon={<BookOpen className="h-12 w-12 text-primary/20" />}
          />
        </PremiumCard>
      )}
    </div>
  );
}
