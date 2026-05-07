import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { ScrollText, Megaphone } from "lucide-react";

interface Row {
  id: string;
  title: string;
  body: string;
  audience: string;
  publishedAt: string | null;
  isPinned: boolean;
  type: "order" | "announcement";
}

export default function DeanOrdersPage() {
  const { roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
  
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facultyId) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("announcements")
        .select("id, title, body, audience, published_at, is_pinned")
        .or(`faculty_id.eq.${facultyId},faculty_id.is.null`)
        .order("is_pinned", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(100);

      setRows(
        ((data as any[]) ?? []).map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          audience: a.audience,
          publishedAt: a.published_at,
          isPinned: a.is_pinned,
          type: a.title.toLowerCase().includes("фармон") ? "order" : "announcement",
        }))
      );
      setLoading(false);
    })();
  }, [facultyId]);

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <SmartCard title="Фармонҳо ва эълонҳои муҳимми факултет" number="01">
        <SmartTable
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Боргузорӣ…" : "Ҳуҷҷат ёфт нашуд"}
          columns={[
            { 
              key: "title", 
              header: "Сарлавҳа", 
              render: (r) => (
                <div className="flex items-center gap-3">
                  {r.type === "order" ? <ScrollText className="h-4 w-4 text-indigo-500" /> : <Megaphone className="h-4 w-4 text-amber-500" />}
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-800">{r.title}</span>
                    <span className="text-[10px] text-slate-400 line-clamp-1">{r.body}</span>
                  </div>
                </div>
              ) 
            },
            { key: "aud", header: "Аудитория", render: (r) => <SmartBadge variant={r.isPinned ? "warn" : "violet"}>{r.audience}</SmartBadge>, width: "110px" },
            {
              key: "date",
              header: "Сана",
              width: "120px",
              render: (r) => <span className="text-xs font-mono">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>,
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
