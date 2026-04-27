import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  title: string;
  audience: string;
  publishedAt: string | null;
  isPinned: boolean;
}

export default function DeanOrdersPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("announcements")
        .select("id, title, audience, published_at, is_pinned, faculty_id")
        .or(`faculty_id.eq.${facultyId},faculty_id.is.null`)
        .eq("is_pinned", true)
        .order("published_at", { ascending: false })
        .limit(100);

      setRows(
        ((data as any[]) ?? []).map((a) => ({
          id: a.id,
          title: a.title,
          audience: a.audience,
          publishedAt: a.published_at,
          isPinned: a.is_pinned,
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title="Фармонҳо ва эълонҳои муҳимми факултет" number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Фармон нест"}
        columns={[
          { key: "title", header: "Сарлавҳа", render: (r) => <span className="font-medium">{r.title}</span> },
          { key: "aud", header: "Аудитория", render: (r) => <SmartBadge variant="violet">{r.audience}</SmartBadge>, width: "110px" },
          {
            key: "date",
            header: "Сана",
            width: "150px",
            render: (r) => <span className="text-xs">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>,
          },
        ]}
      />
    </SmartCard>
  );
}
