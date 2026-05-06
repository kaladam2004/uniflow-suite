import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollText, CheckCircle, XCircle, Clock, FileText, User, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export default function HodSyllabiPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: headRole } = useQuery({
    queryKey: ["hod-role-syl", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("department_id").eq("user_id", user!.id).eq("role", "head_of_department").is("revoked_at", null).maybeSingle();
      return data;
    },
  });

  const { data: teachers = [] } = useQuery({
    queryKey: ["hod-teachers-syl", headRole?.department_id],
    enabled: !!headRole?.department_id,
    queryFn: async () => {
      const { data } = await supabase.from("teacher_profiles").select("user_id").eq("department_id", headRole!.department_id!);
      return data ?? [];
    },
  });

  const { data: syllabi = [] } = useQuery({
    queryKey: ["hod-syllabi-all", headRole?.department_id, teachers.length],
    enabled: teachers.length > 0,
    queryFn: async () => {
      const ids = (teachers as any[]).map((t) => t.user_id).filter(Boolean);
      const { data } = await supabase.from("syllabi").select("*, subject:subjects(name_tg), teacher:profiles!syllabi_teacher_id_fkey(first_name, last_name), semester:semesters(type, academic_year:academic_years(name))").in("teacher_id", ids).order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const review = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes?: string }) => {
      const update: any = { status, reviewed_by: user!.id, reviewed_at: new Date().toISOString() };
      if (notes) update.review_notes = notes;
      if (status === "approved") { update.approved_by = user!.id; update.approved_at = new Date().toISOString(); }
      const { error } = await supabase.from("syllabi").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["hod-syllabi-all"] }); toast.success("Сабт шуд"); },
    onError: (e: any) => toast.error(e?.message ?? "Хатогӣ"),
  });

  const handleReject = (id: string) => {
    const notes = window.prompt("Сабаби рад кардан:");
    if (notes === null) return;
    review.mutate({ id, status: "rejected", notes: notes.trim() || "Бе сабаб" });
  };

  const filterBy = (status: string) => (syllabi as any[]).filter((s) => s.status === status);

  const renderTable = (rows: any[], status: string) => (
    <PremiumCard className="p-0 overflow-hidden shadow-sm border-slate-200">
      <div className="overflow-x-auto">
        <table className="smart-table">
          <thead>
            <tr>
              <th>Силлабус</th>
              <th>Омӯзгор</th>
              <th>Фан</th>
              <th>Семестр</th>
              {status === "submitted" && <th className="text-right">Амалҳо</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={status === "submitted" ? 5 : 4} className="text-center py-16 text-muted-foreground font-medium">
                   <div className="flex flex-col items-center gap-2 opacity-40">
                      <FileText className="h-10 w-10" />
                      <p>Маълумот дар ин бахш вуҷуд надорад</p>
                   </div>
                </td>
              </tr>
            ) : (
              rows.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                  <td>
                    <div className="font-bold text-slate-800">{s.title}</div>
                    <div className="text-[10px] text-muted-foreground font-bold flex items-center gap-1 mt-0.5 uppercase tracking-tighter">
                       <Clock className="h-3 w-3" /> {new Date(s.created_at).toLocaleDateString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                       <div className="h-7 w-7 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border border-slate-200">
                          {s.teacher?.last_name?.[0]}{s.teacher?.first_name?.[0]}
                       </div>
                       <div className="text-sm font-medium text-slate-700">
                          {s.teacher?.last_name} {s.teacher?.first_name}
                       </div>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                       <BookOpen className="h-3.5 w-3.5 opacity-40" />
                       {s.subject?.name_tg}
                    </div>
                  </td>
                  <td className="text-xs font-medium text-muted-foreground">
                    {s.semester?.academic_year?.name} <br/> 
                    <span className="text-[10px] uppercase font-black tracking-widest opacity-60">{s.semester?.type === "autumn" ? "Тирамоҳ" : "Баҳор"}</span>
                  </td>
                  {status === "submitted" && (
                    <td className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button 
                          size="sm" 
                          className="h-8 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[11px]" 
                          onClick={() => review.mutate({ id: s.id, status: "approved" })}
                        >
                          <CheckCircle className="h-3.5 w-3.5 mr-1" /> Тасдиқ
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-8 rounded-lg text-rose-600 hover:bg-rose-50 font-bold text-[11px]" 
                          onClick={() => handleReject(s.id)}
                        >
                          <XCircle className="h-3.5 w-3.5 mr-1" /> Рад
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </PremiumCard>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="space-y-1">
        <h1 className="smart-page-h1 text-slate-800">Силлабусҳои кафедра</h1>
        <p className="smart-page-subtitle">Баррасӣ ва тасдиқи нақшаҳои таълимии омӯзгорони кафедра</p>
      </div>

      <Tabs defaultValue="submitted" className="w-full">
        <TabsList className="bg-slate-100 p-1 rounded-xl mb-6">
          <TabsTrigger value="submitted" className="rounded-lg px-4 font-bold text-xs uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:shadow-sm">
            Дар интизор 
            <Badge className="ml-2 bg-blue-500 text-white border-none text-[10px] px-1.5 h-4 min-w-[1.25rem] flex items-center justify-center">
              {filterBy("submitted").length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="approved" className="rounded-lg px-4 font-bold text-xs uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:shadow-sm">
            Тасдиқшуда
          </TabsTrigger>
          <TabsTrigger value="rejected" className="rounded-lg px-4 font-bold text-xs uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:shadow-sm">
            Радшуда
          </TabsTrigger>
          <TabsTrigger value="draft" className="rounded-lg px-4 font-bold text-xs uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:shadow-sm">
            Лоиҳа
          </TabsTrigger>
        </TabsList>
        
        <div className="mt-4">
           <TabsContent value="submitted" className="focus-visible:outline-none">{renderTable(filterBy("submitted"), "submitted")}</TabsContent>
           <TabsContent value="approved" className="focus-visible:outline-none">{renderTable(filterBy("approved"), "approved")}</TabsContent>
           <TabsContent value="rejected" className="focus-visible:outline-none">{renderTable(filterBy("rejected"), "rejected")}</TabsContent>
           <TabsContent value="draft" className="focus-visible:outline-none">{renderTable(filterBy("draft"), "draft")}</TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
