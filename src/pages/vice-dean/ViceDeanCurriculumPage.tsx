import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartBadge } from "@/components/smart";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ExternalLink, Plus } from "lucide-react";

interface SubjectRow {
  id: string;
  semester_number: number | null;
  hours_total: number | null;
  credits: number | null;
  subject: { name_tg: string | null; code: string | null } | null;
}

interface PlanRow {
  id: string;
  programName: string;
  studyForm: string | null;
  course: number | null;
  totalCredits: number | null;
  status: string;
  totalSubjects: number;
  subjects: SubjectRow[];
}

export default function ViceDeanCurriculumPage() {
  const navigate = useNavigate();
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) { setLoading(false); return; }
    (async () => {
      setLoading(true);
      const { data: plans } = await supabase
        .from("curriculum_plans")
        .select("id, name, study_form, course, total_credits, status")
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .limit(50);

      const enriched: PlanRow[] = await Promise.all(
        ((plans as any[]) ?? []).map(async (p) => {
          const { data: subs } = await supabase
            .from("curriculum_subjects" as any)
            .select("id, semester_number, hours_total, credits, subject:subjects(name_tg, code)")
            .eq("curriculum_plan_id", p.id)
            .order("semester_number", { ascending: true });
          const subjects = (subs as any[]) ?? [];
          return {
            id: p.id,
            programName: p.name,
            studyForm: p.study_form,
            course: p.course,
            totalCredits: p.total_credits,
            status: p.status,
            totalSubjects: subjects.length,
            subjects,
          };
        })
      );
      setRows(enriched);
      setLoading(false);
    })();
  }, [facultyId]);

  if (!facultyId) {
    return <SmartCard title="Нақшаҳои таълимӣ" number="01">
      <p className="text-sm text-[hsl(var(--sm-text-muted))]">Шумо ба ягон факултет таъин нашудаед.</p>
    </SmartCard>;
  }

  return (
    <SmartCard
      title="Нақшаҳои таълимии факултет"
      number="01"
      action={
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="h-8" onClick={() => navigate("/vice-dean/curriculum")}>
            <ExternalLink className="h-3.5 w-3.5 mr-1" /> Редактор
          </Button>
          <Button size="sm" className="h-8" onClick={() => navigate("/vice-dean/curriculum")}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Нақша
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[hsl(var(--sm-text-muted))] py-8 text-center">Нақшаи таълимӣ нест</p>
      ) : (
        <Accordion type="multiple" className="space-y-2">
          {rows.map((p) => {
            const bySemester = p.subjects.reduce<Record<string, SubjectRow[]>>((acc, s) => {
              const k = String(s.semester_number ?? "—");
              (acc[k] ||= []).push(s);
              return acc;
            }, {});
            return (
              <AccordionItem key={p.id} value={p.id} className="border rounded-lg px-3">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex flex-1 items-center gap-3">
                    <span className="font-medium text-sm">{p.programName}</span>
                    <SmartBadge variant="info">{p.studyForm ?? "—"}</SmartBadge>
                    <span className="text-xs text-[hsl(var(--sm-text-muted))]">Курс {p.course ?? "—"}</span>
                    <span className="text-xs text-[hsl(var(--sm-text-muted))]">{p.totalSubjects} фан</span>
                    <span className="text-xs text-[hsl(var(--sm-text-muted))]">{p.totalCredits ?? "—"} кредит</span>
                    <SmartBadge variant={p.status === "approved" ? "success" : p.status === "draft" ? "neutral" : "warn"}>{p.status}</SmartBadge>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 pt-2">
                    {Object.keys(bySemester).sort().map((sem) => (
                      <div key={sem}>
                        <div className="text-xs font-semibold text-[hsl(var(--sm-text-muted))] mb-1">Семестр {sem}</div>
                        <div className="rounded border divide-y">
                          {bySemester[sem].map((s) => (
                            <div key={s.id} className="flex items-center justify-between text-xs px-3 py-2">
                              <span className="font-mono text-[hsl(var(--sm-text-muted))]">{s.subject?.code ?? "—"}</span>
                              <span className="flex-1 px-3">{s.subject?.name_tg ?? "—"}</span>
                              <span className="font-mono">{s.hours_total ?? 0} с.</span>
                              <span className="font-mono ml-3">{s.credits ?? 0} кр.</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}
    </SmartCard>
  );
}
