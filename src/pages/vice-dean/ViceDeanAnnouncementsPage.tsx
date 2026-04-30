import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge, useConfirm } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/auditLog";

interface Row {
  id: string;
  title: string;
  body: string;
  audience: string;
  publishedAt: string | null;
}

export default function ViceDeanAnnouncementsPage() {
  const { profile, roles, user } = useAuth();
  const facultyId = roles.find((r) => r.role === "vice_dean")?.faculty_id;
  const { confirm, dialog } = useConfirm();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!facultyId) { setLoading(false); return; }
    setLoading(true);
    const { data } = await supabase
      .from("announcements")
      .select("id, title, body, audience, published_at")
      .eq("faculty_id", facultyId)
      .order("created_at", { ascending: false })
      .limit(100);
    setRows(((data as any[]) ?? []).map((a) => ({
      id: a.id, title: a.title, body: a.body, audience: a.audience, publishedAt: a.published_at,
    })));
    setLoading(false);
  };

  useEffect(() => { void load(); }, [facultyId]);

  const create = async () => {
    if (!title.trim() || !facultyId || !profile?.id) return;
    setSubmitting(true);
    const { data, error } = await supabase.from("announcements").insert({
      title: title.trim(),
      body: body.trim() || title.trim(),
      faculty_id: facultyId,
      author_id: profile.id,
      audience: "faculty",
      is_published: true,
      published_at: new Date().toISOString(),
    }).select("id").single();
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }
    await logAudit({
      action: "announcement.created",
      resource_type: "announcements",
      resource_id: data?.id,
      details: { title: title.trim(), faculty_id: facultyId, by_role: "vice_dean" },
      user_id: user?.id,
    });
    toast.success("Эълон нашр шуд");
    setTitle(""); setBody("");
    await load();
  };

  const remove = async (r: Row) => {
    if (!(await confirm({
      title: "Эълонро ҳазф кардан?",
      description: r.title,
      destructive: true,
    }))) return;
    const { error } = await supabase.from("announcements").delete().eq("id", r.id);
    if (error) { toast.error(error.message); return; }
    await logAudit({
      action: "announcement.deleted",
      resource_type: "announcements",
      resource_id: r.id,
      details: { title: r.title },
      user_id: user?.id,
    });
    toast.success("Ҳазф шуд");
    await load();
  };

  if (!facultyId) {
    return <SmartCard title="Эълонҳо" number="01">
      <p className="text-sm text-[hsl(var(--sm-text-muted))]">Шумо ба ягон факултет таъин нашудаед.</p>
    </SmartCard>;
  }

  return (
    <div className="space-y-4">
      {dialog}
      <SmartCard title="Сохтани эълони нав (Муовини декан)" number="01">
        <div className="space-y-3">
          <Input placeholder="Сарлавҳа" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Textarea placeholder="Матни эълон" value={body} onChange={(e) => setBody(e.target.value)} rows={4} />
          <div className="flex justify-end">
            <Button size="sm" onClick={create} disabled={submitting || !title.trim()}>
              <Plus className="h-3 w-3 mr-1" /> Нашр
            </Button>
          </div>
        </div>
      </SmartCard>

      <SmartCard title={`Эълонҳои факултет (${rows.length})`} number="02">
        {loading ? (
          <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : (
          <SmartTable
            rows={rows}
            rowKey={(r) => r.id}
            emptyMessage="Эълон нест"
            columns={[
              { key: "title", header: "Сарлавҳа", render: (r) => <span className="font-medium">{r.title}</span> },
              { key: "body", header: "Матн", render: (r) => <span className="text-xs text-[hsl(var(--sm-text-muted))] line-clamp-1">{r.body}</span> },
              { key: "aud", header: "Аудитория", render: (r) => <SmartBadge variant="info">{r.audience}</SmartBadge>, width: "110px" },
              {
                key: "date", header: "Сана", width: "120px",
                render: (r) => <span className="text-xs">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>,
              },
              {
                key: "act", header: "", width: "60px",
                render: (r) => (
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => remove(r)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ),
              },
            ]}
          />
        )}
      </SmartCard>
    </div>
  );
}
