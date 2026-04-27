import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  programName: string;
  studyForm: string | null;
  studyBasis: string | null;
  totalCredits: number | null;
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
        .select("id, name, study_form, study_basis, total_credits")
        .eq("faculty_id", facultyId)
        .limit(50);

      const enriched: Row[] = await Promise.all(
        (plans ?? []).map(async (p: any) => {
          const { count } = await supabase
            .from("curriculum_plan_subjects")
            .select("*", { count: "exact", head: true })
            .eq("plan_id", p.id);
          return {
            id: p.id,
            programName: p.name,
            studyForm: p.study_form,
            studyBasis: p.study_basis,
            totalCredits: p.total_credits,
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
          { key: "basis", header: "Асос", render: (r) => <SmartBadge variant="violet">{r.studyBasis ?? "—"}</SmartBadge>, width: "110px" },
          { key: "credits", header: "Кредит", render: (r) => r.totalCredits ?? "—", numeric: true, width: "90px" },
          { key: "subj", header: "Фанҳо", render: (r) => r.totalSubjects, numeric: true, width: "90px" },
        ]}
      />
    </SmartCard>
  );
}
