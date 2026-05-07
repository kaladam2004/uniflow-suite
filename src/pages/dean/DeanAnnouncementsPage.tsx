import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Megaphone } from "lucide-react";
import { toast } from "sonner";

interface Row {
  id: string;
  title: string;
  body: string;
  audience: string;
  publishedAt: string | null;
}

export default function DeanAnnouncementsPage() {
  const { profile, roles } = useAuth();
  const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
  
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    if (!facultyId) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, body, audience, published_at")
        .eq("faculty_id", facultyId)
        .order("created_at", { ascending: false })
        .limit(50);
      
      if (error) throw error;

      setRows(
        ((data as any[]) ?? []).map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          audience: a.audience,
          publishedAt: a.published_at,
        }))
      );
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми боргузории эълонҳо: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [facultyId]);

  const create = async () => {
    if (!title.trim() || !facultyId || !profile?.id) {
      toast.error("Маълумоти муаллиф ё сарлавҳа нопурра аст");
      return;
    }
    
    setSubmitting(true);
    try {
      // Ensure we have the latest profile ID from the DB to avoid FK issues
      const { data: pData } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", profile.user_id)
        .maybeSingle();

      const authorId = pData?.id || profile.id;

      const { error } = await supabase.from("announcements").insert({
        title: title.trim(),
        body: body.trim() || title.trim(),
        faculty_id: facultyId,
        author_id: authorId,
        audience: "faculty",
        is_published: true,
        published_at: new Date().toISOString(),
      });

      if (error) throw error;

      toast.success("Эълон нашр шуд");
      setTitle("");
      setBody("");
      await load();
    } catch (e: any) {
      toast.error("Хатогӣ ҳангоми нашр: " + e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Оё мехоҳед ин эълонро нест кунед?")) return;
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Эълон нест карда шуд");
    await load();
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-500">
      <SmartCard title="Сохтани эълони нав" number="01" tone="blue" icon={Plus}>
        <div className="space-y-3 p-2">
          <Input 
            placeholder="Сарлавҳаи эълон" 
            value={title} 
            onChange={(e) => setTitle(e.target.value)} 
            className="border-slate-200 focus:ring-primary"
          />
          <Textarea 
            placeholder="Матни пурраи эълон" 
            value={body} 
            onChange={(e) => setBody(e.target.value)} 
            rows={4} 
            className="border-slate-200 focus:ring-primary"
          />
          <div className="flex justify-end">
            <Button 
              size="sm" 
              onClick={create} 
              disabled={submitting || !title.trim()}
              className="bg-primary hover:bg-primary/90 text-white px-6"
            >
              <Plus className="h-4 w-4 mr-1" /> Нашр кардан
            </Button>
          </div>
        </div>
      </SmartCard>

      <SmartCard 
        title="Эълонҳои факултет" 
        number="02" 
        tone="violet" 
        icon={Megaphone}
        action={
          <div className="flex items-center bg-violet-100 text-violet-700 px-3 py-1 rounded-full text-xs font-black shadow-sm border border-violet-200/50">
            {rows.length} эълон
          </div>
        }
      >
        <SmartTable
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Дар ҳоли боргузорӣ..." : "Ҳеҷ эълоне ёфт нашуд"}
          columns={[
            { 
              key: "title", 
              header: "Сарлавҳа ва Матн", 
              render: (r) => (
                <div className="flex flex-col gap-1 py-1">
                  <span className="font-black text-slate-800 text-sm leading-tight">{r.title}</span>
                  <span className="text-xs text-slate-500 line-clamp-2 font-medium leading-relaxed">{r.body}</span>
                </div>
              ) 
            },
            { 
              key: "aud", 
              header: "Аудитория", 
              width: "120px",
              render: (r) => (
                <SmartBadge variant="info" className="uppercase text-[9px] tracking-widest font-bold">
                  {r.audience === "faculty" ? "Факултет" : r.audience === "student" ? "Донишҷӯён" : r.audience === "teacher" ? "Устодон" : r.audience}
                </SmartBadge>
              ) 
            },
            {
              key: "date",
              header: "Санаи нашр",
              width: "130px",
              render: (r) => (
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-600">
                    {r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ", { day: 'numeric', month: 'long', year: 'numeric' }) : "—"}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {r.publishedAt ? new Date(r.publishedAt).toLocaleTimeString("tg-TJ", { hour: '2-digit', minute: '2-digit' }) : ""}
                  </span>
                </div>
              ),
            },
            {
              key: "actions",
              header: "",
              width: "60px",
              render: (r) => (
                <div className="flex justify-end">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-9 w-9 text-rose-500 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition-colors" 
                    onClick={() => remove(r.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )
            }
          ]}
        />
      </SmartCard>
    </div>
  );
}
