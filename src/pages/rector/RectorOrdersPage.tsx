import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartShell, SmartCard, SmartTable, SmartBadge, SmartStatCard } from "@/components/smart";
import { ScrollText, Megaphone, FileCheck, Calendar } from "lucide-react";
import { RECTOR_NAV } from "./_rectorNav";

interface OrderRow {
  id: string;
  title: string;
  body: string | null;
  category: string | null;
  audience_scope: string | null;
  created_at: string;
  is_pinned: boolean | null;
}

export default function RectorOrdersPage() {
  const { profile, user } = useAuth();
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("announcements")
        .select("id, title, body, category, audience_scope, created_at, is_pinned")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(100);
      if (!cancelled) {
        setRows((data as any) ?? []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const pinned = rows.filter(r => r.is_pinned).length;
  const lastWeek = rows.filter(r => {
    const d = new Date(r.created_at);
    return Date.now() - d.getTime() < 7 * 86400 * 1000;
  }).length;

  const userName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user?.email || "Ректор";

  return (
    <SmartShell
      brand="SMART UMS · Ректорат"
      user={{ name: userName, role: "Ректори донишгоҳ", avatarUrl: profile?.avatar_url }}
      items={RECTOR_NAV}
      pageTitle="Фармонҳо ва эълонҳо"
      pageSubtitle="Қарорҳо ва эълонҳои расмии донишгоҳ"
    >
      <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SmartStatCard label="Ҳамаи фармонҳо" value={rows.length} icon={ScrollText} tone="rose" />
        <SmartStatCard label="Сабтшуда (pinned)" value={pinned} icon={FileCheck} tone="amber" />
        <SmartStatCard label="Дар ҳафтаи охир" value={lastWeek} icon={Calendar} tone="cyan" />
        <SmartStatCard label="Фаъол" value={rows.length} icon={Megaphone} tone="blue" />
      </section>

      <SmartCard number={1} title="Рӯйхати фармонҳо" flush>
        <SmartTable
          columns={[
            { key: "n", header: "№", width: "40px", render: (_: any, i: number) => i + 1 },
            {
              key: "title", header: "Унвон", render: (r: OrderRow) => (
                <div>
                  <div className="font-medium">{r.title}</div>
                  {r.body && <div className="mt-0.5 line-clamp-1 text-[11.5px] text-[hsl(var(--sm-text-muted))]">{r.body}</div>}
                </div>
              ),
            },
            { key: "cat", header: "Категория", render: (r: OrderRow) => r.category ? <SmartBadge variant="info">{r.category}</SmartBadge> : <span className="text-[hsl(var(--sm-text-muted))]">—</span> },
            { key: "scope", header: "Доира", render: (r: OrderRow) => <SmartBadge variant="violet">{r.audience_scope ?? "all"}</SmartBadge> },
            { key: "pin", header: "Сабт", render: (r: OrderRow) => r.is_pinned ? <SmartBadge variant="warn">Сабтшуда</SmartBadge> : <span className="text-[hsl(var(--sm-text-muted))]">—</span> },
            { key: "date", header: "Сана", render: (r: OrderRow) => new Date(r.created_at).toLocaleDateString("ru-RU") },
          ]}
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Бор шуда истодааст..." : "Фармон нест"}
        />
      </SmartCard>
    </SmartShell>
  );
}
