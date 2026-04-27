import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus } from "lucide-react";
import { toast } from "sonner";

interface Row {
  id: string;
  title: string;
  body: string | null;
  category: string | null;
  publishedAt: string | null;
}

export default function DeanAnnouncementsPage() {
  const { profile, roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean")?.faculty_id;
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!facultyId) return;
    setLoading(true);
    const { data } = await supabase
      .from("announcements")
      .select("id, title, body, category, published_at")
      .eq("faculty_id", facultyId)
      .order("created_at", { ascending: false })
      .limit(50);
    setRows(
      (data ?? []).map((a) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        category: a.category,
        publishedAt: a.published_at,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [facultyId]);

  const create = async () => {
    if (!title.trim() || !facultyId || !profile?.id) return;
    setSubmitting(true);
    const { error } = await supabase.from("announcements").insert({
      title: title.trim(),
      body: body.trim() || null,
      faculty_id: facultyId,
      author_id: profile.id,
      category: "faculty",
      published_at: new Date().toISOString(),
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Эълон нашр шуд");
    setTitle("");
    setBody("");
    await load();
  };

  return (
    <div className="space-y-4">
      <SmartCard title="Сохтани эълони нав" number="01">
        <div className="space-y-3">
          <Input placeholder="Сарлавҳа" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Textarea placeholder="Матни эълон" value={body} onChange={(e) => setBody(e.target.value)} rows={3} />
          <div className="flex justify-end">
            <Button size="sm" onClick={create} disabled={submitting || !title.trim()}>
              <Plus className="h-3 w-3 mr-1" /> Нашр
            </Button>
          </div>
        </div>
      </SmartCard>

      <SmartCard title={`Эълонҳои факултет (${rows.length})`} number="02">
        <SmartTable
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Боргузорӣ…" : "Эълон нест"}
          columns={[
            { key: "title", header: "Сарлавҳа", render: (r) => <span className="font-medium">{r.title}</span> },
            { key: "body", header: "Матн", render: (r) => <span className="text-xs text-[hsl(var(--sm-text-muted))] line-clamp-1">{r.body ?? "—"}</span> },
            { key: "cat", header: "Гурӯҳ", render: (r) => <SmartBadge variant="info">{r.category ?? "—"}</SmartBadge>, width: "110px" },
            {
              key: "date",
              header: "Сана",
              width: "120px",
              render: (r) => <span className="text-xs">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>,
            },
          ]}
        />
      </SmartCard>
    </div>
  );
}
