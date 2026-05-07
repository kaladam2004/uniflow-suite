import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { ScrollText, Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";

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
    <div className="space-y-6 animate-in fade-in duration-700">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner">
          <ScrollText className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Фармонҳо ва эълонҳо</h1>
          <p className="text-sm text-slate-400 font-medium mt-1 uppercase tracking-widest">Faculty Directives</p>
        </div>
      </div>

      <SmartCard 
        title="Фармонҳо ва эълонҳои муҳимми факултет" 
        number="01" 
        tone="indigo" 
        icon={ScrollText}
        className="premium-shadow border-none overflow-hidden"
      >
        <div className="p-2">
          <SmartTable
            rows={rows}
            rowKey={(r) => r.id}
            emptyMessage={loading ? "Дар ҳоли боргузорӣ…" : "Ҳуҷҷат ёфт нашуд"}
            columns={[
              { 
                key: "title", 
                header: "Ҳуҷҷат ва тафсилот", 
                render: (r) => (
                  <div className="flex items-center gap-4 py-2">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                      r.type === "order" ? "bg-indigo-50 text-indigo-500" : "bg-amber-50 text-amber-500"
                    )}>
                      {r.type === "order" ? <ScrollText className="h-5 w-5" /> : <Megaphone className="h-5 w-5" />}
                    </div>
                    <div className="flex flex-col">
                      <span className="font-black text-slate-800 text-sm leading-tight">{r.title}</span>
                      <span className="text-[11px] text-slate-400 font-medium mt-1 line-clamp-1">{r.body}</span>
                    </div>
                  </div>
                ) 
              },
              { 
                key: "aud", 
                header: "Аудитория", 
                width: "140px",
                render: (r) => (
                  <SmartBadge variant={r.isPinned ? "warn" : "violet"} className="text-[9px] font-black uppercase tracking-widest py-1 px-3">
                    {r.audience}
                  </SmartBadge>
                ) 
              },
              {
                key: "date",
                header: "Санаи нашр",
                width: "130px",
                render: (r) => (
                  <div className="flex flex-col">
                    <span className="text-xs font-black text-slate-600 tabular-nums">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Нашршуда</span>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </SmartCard>
    </div>
  );
}
