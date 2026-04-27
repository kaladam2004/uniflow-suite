import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  programName: string;
  studyForm: string | null;
  course: number | null;
  totalCredits: number | null;
  status: string;
  totalSubjects: number;
}

export default function DeanCurriculumPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data: plans } = await supabase
        .from("curriculum_plans")
        .select("id, name, study_form, course, total_credits, status")
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .limit(50);

      const enriched: Row[] = await Promise.all(
        (((plans as any[]) ?? [])).map(async (p) => {
          const { count } = await supabase
            .from("curriculum_subjects" as any)
            .select("*", { count: "exact", head: true })
            .eq("curriculum_plan_id", p.id);
          return {
            id: p.id,
            programName: p.name,
            studyForm: p.study_form,
            course: p.course,
            totalCredits: p.total_credits,
            status: p.status,
            totalSubjects: count ?? 0,
          };
        })
      );
      setRows(enriched);
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title="Нақшаҳои таълимии факултет" number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Нақшаи таълимӣ нест"}
        columns={[
          { key: "name", header: "Нақша", render: (r) => <span className="font-medium">{r.programName}</span> },
          { key: "form", header: "Шакл", render: (r) => <SmartBadge variant="info">{r.studyForm ?? "—"}</SmartBadge>, width: "110px" },
          { key: "course", header: "Курс", render: (r) => r.course ?? "—", numeric: true, width: "70px" },
          { key: "credits", header: "Кредит", render: (r) => r.totalCredits ?? "—", numeric: true, width: "90px" },
          { key: "subj", header: "Фанҳо", render: (r) => r.totalSubjects, numeric: true, width: "90px" },
          {
            key: "status",
            header: "Ҳолат",
            width: "110px",
            render: (r) => <SmartBadge variant={r.status === "approved" ? "success" : r.status === "draft" ? "neutral" : "warn"}>{r.status}</SmartBadge>,
          },
        ]}
      />
    </SmartCard>
  );
}
