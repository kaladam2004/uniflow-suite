import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollText, CheckCircle, XCircle, FileText, BookOpen, ArrowUpRight, Zap, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { initials } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useNavigate } from "react-router-dom";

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

  const statusTone = (s: string): "success" | "info" | "warn" | "neutral" => {
    if (s === "approved") return "success";
    if (s === "rejected") return "warn";
    if (s === "submitted") return "info";
    return "neutral";
  };

  const renderTable = (rows: any[], status: string) => (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <PremiumCard className="p-0 overflow-hidden border-none shadow-2xl shadow-slate-200/30 bg-white/70 backdrop-blur-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50/50">
              <tr>
                <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodSyllabiPage.colSyllabus')}</th>
                <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400">{t('hodSyllabiPage.colTeacher')}</th>
                <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodSyllabiPage.colSemester')}</th>
                <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-center">{t('hodSyllabiPage.colStatus')}</th>
                <th className="px-6 py-4 font-black text-[9px] uppercase tracking-widest text-slate-400 text-right">{t('hodSyllabiPage.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4"><Skeleton className="h-9 w-48 rounded-xl" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-8 w-32 rounded-lg" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-6 w-16 mx-auto rounded-lg" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-6 w-20 mx-auto rounded-lg" /></td>
                    <td className="px-6 py-4"><Skeleton className="h-8 w-8 ml-auto rounded-lg" /></td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-4 opacity-40">
                      <FileText className="h-12 w-12 text-slate-300" />
                      <p className="text-slate-400 font-bold text-sm">{t('hodSyllabiPage.emptySection')}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((s) => (
                  <tr key={s.id} className="group hover:bg-indigo-50/30 transition-all">
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 text-xs">{s.title ?? "—"}</span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <BookOpen className="h-3 w-3 text-indigo-400" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{s.subject?.name_tg}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-8 w-8 rounded-lg border border-slate-100 shadow-sm shrink-0">
                          {s.teacher?.avatar_url && <AvatarImage src={s.teacher.avatar_url} className="object-cover" />}
                          <AvatarFallback className="bg-indigo-50 text-indigo-600 font-black text-[9px] uppercase">
                            {initials(s.teacher?.last_name, s.teacher?.first_name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                          {s.teacher?.last_name} {s.teacher?.first_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-[10px] font-bold text-slate-500">{s.semester?.academic_year?.name}</span>
                        <SmartBadge variant="info" className="px-1.5 py-0 text-[8px] uppercase">
                          {s.semester?.type === "autumn" ? t('hodSyllabiPage.semAutumn') : t('hodSyllabiPage.semSpring')}
                        </SmartBadge>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <SmartBadge
                        variant={statusTone(s.status)}
                        className="px-2 py-0.5 font-black text-[8px] uppercase tracking-wider"
                      >
                        {statusLabel(s.status)}
                      </SmartBadge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {s.status === "submitted" && (
                          <>
                            <Button
                              size="icon"
                              className="h-8 w-8 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/20"
                              onClick={() => review.mutate({ id: s.id, status: "approved" })}
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-50 border border-rose-100"
                              onClick={() => handleReject(s.id)}
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        <button
                          onClick={() => navigate(`/hod/syllabi/${s.id}`)}
                          className="h-8 w-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 hover:bg-indigo-600 hover:text-white transition-all border border-slate-100/50 shadow-sm"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PremiumCard>
    </motion.div>
  );

  return (
    <div className="premium-page animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="premium-page-narrow space-y-8 pb-20">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="premium-eyebrow">
              <ScrollText className="h-3 w-3 mr-1" />
              Curriculum Review
            </div>
            <h1 className="premium-h1">{t('hodSyllabiPage.title')}</h1>
            <p className="premium-subtitle">{t('hodSyllabiPage.subtitle')}</p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xl shadow-indigo-500/20 shrink-0">
            <Zap className="h-5 w-5" />
          </div>
        </div>

        {!departmentId ? (
          <PremiumCard className="py-20 text-center border-none bg-white/60">
            <FileText className="h-12 w-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold">{t('hodSyllabiPage.noDept')}</p>
          </PremiumCard>
        ) : (
          <Tabs defaultValue="submitted" className="w-full">
            <div className="mb-6 bg-white/40 backdrop-blur-md p-1.5 rounded-2xl border border-white/40 shadow-sm w-fit">
              <TabsList className="bg-transparent h-10 p-0 gap-1">
                {[
                  { id: "submitted", label: t('hodSyllabiPage.tabPending'), count: filterBy("submitted").length },
                  { id: "approved", label: t('hodSyllabiPage.tabApproved'), count: filterBy("approved").length },
                  { id: "rejected", label: t('hodSyllabiPage.tabRejected'), count: filterBy("rejected").length },
                  { id: "draft", label: t('hodSyllabiPage.tabDraft'), count: filterBy("draft").length },
                ].map((tab) => (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="rounded-xl px-5 h-9 font-black text-[9px] uppercase tracking-widest data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-lg transition-all"
                  >
                    {tab.label}
                    {tab.count > 0 && (
                      <span className="ml-2 bg-indigo-100 text-indigo-700 px-1.5 rounded-md text-[8px] font-black">
                        {tab.count}
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <div>
              <TabsContent value="submitted" className="focus-visible:outline-none">{renderTable(filterBy("submitted"), "submitted")}</TabsContent>
              <TabsContent value="approved" className="focus-visible:outline-none">{renderTable(filterBy("approved"), "approved")}</TabsContent>
              <TabsContent value="rejected" className="focus-visible:outline-none">{renderTable(filterBy("rejected"), "rejected")}</TabsContent>
              <TabsContent value="draft" className="focus-visible:outline-none">{renderTable(filterBy("draft"), "draft")}</TabsContent>
            </div>
          </Tabs>
        )}
      </div>
    </div>
  );
}
