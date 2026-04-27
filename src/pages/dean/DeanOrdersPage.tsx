import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";

interface Row {
  id: string;
  title: string;
  category: string | null;
  publishedAt: string | null;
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
        .select("id, title, category, published_at, faculty_id")
        .or(`faculty_id.eq.${facultyId},faculty_id.is.null`)
        .in("category", ["order", "decree", "official"])
        .order("published_at", { ascending: false })
        .limit(100);

      setRows(
        (data ?? []).map((a) => ({
          id: a.id,
          title: a.title,
          category: a.category,
          publishedAt: a.published_at,
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <SmartCard title="Фармонҳои факултет ва университет" number="01">
      <SmartTable
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage={loading ? "Боргузорӣ…" : "Фармон нест"}
        columns={[
          { key: "title", header: "Сарлавҳа", render: (r) => <span className="font-medium">{r.title}</span> },
          { key: "cat", header: "Намуд", render: (r) => <SmartBadge variant="violet">{r.category ?? "—"}</SmartBadge>, width: "110px" },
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
