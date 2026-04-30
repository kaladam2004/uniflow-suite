import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  fullName: string;
  groupName: string | null;
  course: number | null;
  status: string | null;
  studentNumber: string | null;
}

export default function ViceDeanStudentsPage() {
  const navigate = useNavigate();
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!facultyId) {
      setLoading(false);
      return;
    }
    (async () => {
      setLoading(true);
      setError(null);
      const { data, error } = await supabase
        .from("students")
        .select(`
          id, user_id, course, status, student_id_number,
          group:groups(name)
        `)
        .eq("faculty_id", facultyId)
        .is("deleted_at", null)
        .order("course")
        .limit(500);

      if (error) {
        console.error("vice-dean students load error", error);
        setError(error.message);
        setRows([]);
      } else {
        const list = (data as any[]) ?? [];
        const userIds = list.map((s) => s.user_id).filter(Boolean);
        const { data: profs } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name, middle_name")
          .in("user_id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"])
          .is("deleted_at", null);
        const pMap = new Map((profs ?? []).map((p: any) => [p.user_id, p]));
        setRows(list.map((s) => {
          const p = pMap.get(s.user_id);
          return {
            id: s.id,
            fullName: p ? [p.last_name, p.first_name, p.middle_name].filter(Boolean).join(" ") : "—",
            groupName: s.group?.name ?? null,
            course: s.course,
            status: s.status,
            studentNumber: s.student_id_number ?? null,
          };
        }));
      }
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title={`Донишҷӯёни факултет (${rows.length})`} number="01">
      {error && (
        <div className="mb-3 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded px-3 py-2">
          Хато: {error}
        </div>
      )}
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : !facultyId ? "Факултет барои нақши шумо муайян нашудааст" : "Донишҷӯ нест"}
        columns={[
          {
            key: "name",
            header: "Ному насаб",
            render: (r) => (
              <button
                onClick={() => navigate(`/shared/students/${r.id}`)}
                className="text-left hover:opacity-80 transition-opacity"
              >
                <div className="font-medium text-[hsl(var(--sm-primary))] hover:underline">{r.fullName}</div>
                {r.studentNumber && (
                  <div className="text-[10px] text-muted-foreground font-mono uppercase">{r.studentNumber}</div>
                )}
              </button>
            ),
          },
          { key: "group", header: "Гурӯҳ", render: (r) => r.groupName ?? "—", width: "120px" },
          { key: "course", header: "Курс", render: (r) => r.course ?? "—", numeric: true, width: "70px" },
          {
            key: "status",
            header: "Ҳолат",
            width: "110px",
            render: (r) => (
              <SmartBadge
                variant={
                  r.status === "active" ? "success"
                  : r.status === "expelled" ? "danger"
                  : r.status === "academic_leave" ? "warn"
                  : "neutral"
                }
              >
                {r.status ?? "—"}
              </SmartBadge>
            ),
          },
        ]}
      />
    </SmartCard>
  );
}
