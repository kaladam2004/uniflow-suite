import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollText, CheckCircle, XCircle, FileText, BookOpen, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { initials } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useNavigate } from "react-router-dom";
import { syllabusCompleteness, SYLLABUS_COMPLETENESS_LABEL, SYLLABUS_COMPLETENESS_PAL } from "@/lib/syllabusCompleteness";

const STATUS_META: Record<string, { color: string; bg: string }> = {
  submitted: { color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  approved: { color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
  rejected: { color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)" },
  draft: { color: "hsl(var(--muted-foreground))", bg: "hsl(var(--muted))" },
};

export default function HodSyllabiPage() {
  const { t } = useTranslation();
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const hodRole = roles.find((r) => r.role === "head_of_department");
  const departmentId = hodRole?.department_id ?? null;

  // Fetch teachers IDs in this department
  const { data: teachers = [], isLoading: loadingTeachers } = useQuery({
    queryKey: ["hod-syl-teachers", departmentId],
    enabled: !!departmentId,
    queryFn: async () => {
      const { data } = await supabase
        .from("teacher_profiles")
        .select("user_id")
        .eq("department_id", departmentId!);
      return data ?? [];
    },
  });

  // Fetch ALL syllabi for those teachers regardless of status
  const { data: syllabi = [], isLoading: loadingSyllabi } = useQuery({
    queryKey: ["hod-syllabi-v2", departmentId, teachers.length],
    enabled: teachers.length > 0,
    queryFn: async () => {
      const ids = teachers.map((t) => t.user_id).filter(Boolean);
      if (!ids.length) return [];
      const { data, error } = await supabase
        .from("syllabi")
        .select(`
          id, title, status, created_at, submitted_at,
          objectives, section_iii_description, section_v_content, section_vi_practice,
          section_vii_coursework, section_viii_lab, section_ix_literature,
          subject:subjects(name_tg, code),
          teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name, avatar_url),
          semester:semesters(type, academic_year:academic_years(name))
        `)
        .in("teacher_id", ids)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: topicCountById = {} } = useQuery({
    queryKey: ["hod-syllabi-topic-counts", syllabi.map((s) => s.id).join(",")],
    enabled: syllabi.length > 0,
    queryFn: async () => {
      const ids = syllabi.map((s) => s.id);
      const { data } = await supabase.from("syllabus_topics").select("syllabus_id").in("syllabus_id", ids);
      const counts: Record<string, number> = {};
      (data ?? []).forEach((t: any) => { counts[t.syllabus_id] = (counts[t.syllabus_id] ?? 0) + 1; });
      return counts;
    },
  });

  const isLoading = loadingTeachers || loadingSyllabi;

  const review = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const update: any = {
        status,
        reviewed_by: user!.id,
        reviewed_at: new Date().toISOString(),
      };
      if (notes) update.review_notes = notes;
      if (status === "approved") {
        update.approved_by = user!.id;
        update.approved_at = new Date().toISOString();
      }
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["hod-syllabi-v2"] });
      toast.success(t('hodSyllabiPage.toastSaved'));
    },
    onError: (e: any) => toast.error(e?.message ?? t('hodSyllabiPage.toastError')),
  });

  const handleReject = (id: string) => {
    const notes = window.prompt(t('hodSyllabiPage.rejectPrompt'));
    if (notes === null) return;
    review.mutate({ id, status: "rejected", notes: notes.trim() || t('hodSyllabiPage.rejectDefault') });
  };

  const filterBy = (status: string) => syllabi.filter((s) => s.status === status);

  const statusLabel = (s: string) => {
    if (s === "submitted") return t('hodSyllabiPage.statusPending');
    if (s === "approved") return t('hodSyllabiPage.statusApproved');
    if (s === "rejected") return t('hodSyllabiPage.statusRejected');
    return t('hodSyllabiPage.statusDraft');
  };

  const renderRows = (rows: any[]) => (
    <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
      {isLoading ? (
        <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3.5 px-4 py-3.5">
              <Skeleton className="h-10 w-10 rounded-xl flex-shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-40 rounded-md" />
                <Skeleton className="h-3 w-24 rounded-md" />
              </div>
              <Skeleton className="h-8 w-8 rounded-lg flex-shrink-0" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="py-16 flex flex-col items-center gap-3">
          <FileText className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('hodSyllabiPage.emptySection')}</p>
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
          {rows.map((s) => {
            const meta = STATUS_META[s.status] ?? STATUS_META.draft;
            const comp = syllabusCompleteness(s as any, topicCountById[s.id] ?? 0);
            const cpal = SYLLABUS_COMPLETENESS_PAL[comp.status];
            return (
              <div
                key={s.id}
                onClick={() => navigate(`/hod/syllabi/${s.id}`)}
                className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors cursor-pointer"
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: meta.bg, color: meta.color }}>
                  <BookOpen className="h-4.5 w-4.5" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{s.title ?? "—"}</p>
                  <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.subject?.name_tg}</p>
                </div>

                <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
                  <Avatar className="h-7 w-7 rounded-lg flex-shrink-0" style={{ border: "1px solid hsl(var(--border))" }}>
                    {s.teacher?.avatar_url && <AvatarImage src={s.teacher.avatar_url} className="object-cover" />}
                    <AvatarFallback className="rounded-lg text-[9px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                      {initials(s.teacher?.last_name, s.teacher?.first_name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-[12px] font-medium whitespace-nowrap" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {s.teacher?.last_name} {s.teacher?.first_name}
                  </span>
                </div>

                <div className="hidden md:flex flex-col items-end gap-0.5 flex-shrink-0 min-w-[72px]">
                  <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{s.semester?.academic_year?.name}</span>
                  <span className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {s.semester?.type === "autumn" ? t('hodSyllabiPage.semAutumn') : t('hodSyllabiPage.semSpring')}
                  </span>
                </div>

                <span
                  className="hidden xl:inline-flex text-[9.5px] font-bold px-2 py-1 rounded-lg flex-shrink-0"
                  style={{ background: cpal.bg, color: cpal.color }}
                  title={comp.status === "complete" ? undefined : `Холист: ${comp.missingLabels.join(", ")}`}
                >
                  {SYLLABUS_COMPLETENESS_LABEL[comp.status]} · {comp.filled}/{comp.total}
                </span>

                <span
                  className="hidden lg:inline-flex text-[9.5px] font-bold uppercase tracking-widest px-2 py-1 rounded-lg flex-shrink-0"
                  style={{ background: meta.bg, color: meta.color }}
                >
                  {statusLabel(s.status)}
                </span>

                {s.status === "submitted" && (
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Button
                      size="icon"
                      className="h-8 w-8 rounded-lg"
                      style={{ background: "hsl(160 68% 30%)", color: "hsl(0 0% 100%)" }}
                      onClick={(e) => { e.stopPropagation(); review.mutate({ id: s.id, status: "approved" }); }}
                    >
                      <CheckCircle className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg"
                      style={{ color: "hsl(0 72% 44%)", border: "1px solid hsl(0 72% 44% / 0.25)" }}
                      onClick={(e) => { e.stopPropagation(); handleReject(s.id); }}
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                <ArrowUpRight className="h-4 w-4 flex-shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // Order follows the natural syllabus lifecycle (draft → submitted → decided),
  // with "Ҳама" first and as the default tab so the page never opens onto an
  // empty view just because the "pending review" bucket happens to be empty.
  const stats = [
    { id: "all", label: t('hodSyllabiPage.tabAll'), icon: BookOpen, value: syllabi.length, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { id: "draft", label: t('hodSyllabiPage.tabDraft'), icon: FileText, value: filterBy("draft").length, color: STATUS_META.draft.color, bg: STATUS_META.draft.bg },
    { id: "submitted", label: t('hodSyllabiPage.tabPending'), icon: ScrollText, value: filterBy("submitted").length, color: STATUS_META.submitted.color, bg: STATUS_META.submitted.bg },
    { id: "approved", label: t('hodSyllabiPage.tabApproved'), icon: CheckCircle, value: filterBy("approved").length, color: STATUS_META.approved.color, bg: STATUS_META.approved.bg },
    { id: "rejected", label: t('hodSyllabiPage.tabRejected'), icon: XCircle, value: filterBy("rejected").length, color: STATUS_META.rejected.color, bg: STATUS_META.rejected.bg },
  ];

  return (
    <div className="space-y-5 w-full">

      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>{t('hodSyllabiPage.title')}</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{t('hodSyllabiPage.subtitle')}</p>
      </div>

      {!departmentId ? (
        <div className="py-16 flex flex-col items-center gap-3">
          <FileText className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{t('hodSyllabiPage.noDept')}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stats.filter((s) => s.id !== "all").map((s) => (
              <div key={s.id} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
                <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
                  <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
                </div>
              </div>
            ))}
          </div>

          <Tabs defaultValue="all" className="w-full">
            <TabsList
              className="h-auto p-1.5 gap-1 rounded-xl w-full flex flex-nowrap justify-start overflow-x-auto [&::-webkit-scrollbar]:hidden mb-3"
              style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", scrollbarWidth: "none" }}
            >
              {stats.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id} className="rounded-lg px-4 py-2 text-[12.5px] font-semibold flex-shrink-0 gap-1.5">
                  {tab.label}
                  {tab.value > 0 && (
                    <span className="h-4.5 min-w-[18px] px-1 rounded-full text-[9.5px] font-bold flex items-center justify-center" style={{ background: tab.bg, color: tab.color }}>
                      {tab.value}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="all" className="focus-visible:outline-none">{renderRows(syllabi as any[])}</TabsContent>
            <TabsContent value="submitted" className="focus-visible:outline-none">{renderRows(filterBy("submitted"))}</TabsContent>
            <TabsContent value="approved" className="focus-visible:outline-none">{renderRows(filterBy("approved"))}</TabsContent>
            <TabsContent value="rejected" className="focus-visible:outline-none">{renderRows(filterBy("rejected"))}</TabsContent>
            <TabsContent value="draft" className="focus-visible:outline-none">{renderRows(filterBy("draft"))}</TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
