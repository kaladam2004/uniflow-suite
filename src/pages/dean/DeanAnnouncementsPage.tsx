import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SmartCard, SmartTable, SmartBadge } from "@/components/smart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Megaphone, Pin } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface Row {
  id: string;
  title: string;
  body: string;
  audience: string;
  publishedAt: string | null;
  isPinned: boolean;
  authorName: string;
}

export default function DeanAnnouncementsPage() {
  const { roles, user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const deanRole = roles.find((r) => r.role === "dean" || r.role === "vice_dean");
    const facultyId = deanRole?.faculty_id;

    if (!facultyId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("announcements")
        .select(`
          id, title, body, audience, published_at, is_pinned,
          profiles(first_name, last_name)
        `)
        .eq("faculty_id", facultyId)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) {
        // Fallback if profiles join fails
        const { data: simpleData, error: simpleErr } = await supabase
          .from("announcements")
          .select("*")
          .eq("faculty_id", facultyId)
          .order("created_at", { ascending: false });
        
        if (simpleErr) throw simpleErr;
        setRows((simpleData || []).map(a => ({
          id: a.id,
          title: a.title,
          body: a.body,
          audience: a.audience,
          publishedAt: a.published_at,
          isPinned: a.is_pinned,
          authorName: "Деканат"
        })));
      } else {
        setRows((data || []).map((a: any) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          audience: a.audience,
          publishedAt: a.published_at,
          isPinned: a.is_pinned,
          authorName: a.profiles ? `${a.profiles.last_name} ${a.profiles.first_name}` : "Деканат"
        })));
      }
    } catch (e: any) {
      toast.error("Хатогӣ: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (roles.length > 0) void load();
  }, [roles]);

  const create = async () => {
    const facultyId = roles.find((r) => r.role === "dean" || r.role === "vice_dean")?.faculty_id;
    if (!title.trim() || !facultyId || !user?.id) return;
    
    setSubmitting(true);
    try {
      const { error } = await supabase.from("announcements").insert({
        title: title.trim(),
        body: body.trim() || title.trim(),
        faculty_id: facultyId,
        author_id: user.id,
        audience: "faculty",
        is_published: true,
        is_pinned: isPinned,
        published_at: new Date().toISOString(),
      });

      if (error) throw error;
      toast.success("Эълон нашр шуд");
      setTitle("");
      setBody("");
      setIsPinned(false);
      await load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Оё мехоҳед ин эълонро нест кунед?")) return;
    await supabase.from("announcements").delete().eq("id", id);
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
          <div className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-100">
            <div className="flex items-center gap-2">
              <Pin className={cn("h-4 w-4", isPinned ? "text-amber-500" : "text-slate-300")} />
              <span className="text-xs font-bold text-slate-600">Муҳим (Pinned)</span>
            </div>
            <Switch checked={isPinned} onCheckedChange={setIsPinned} />
          </div>
          <div className="flex justify-end">
            <Button 
              size="sm" 
              onClick={create} 
              disabled={submitting || !title.trim()}
              className="bg-primary hover:bg-primary/90 text-white px-6"
            >
              {submitting ? "Нашр..." : "Нашр кардан"}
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
          <div className="flex items-center bg-violet-100 text-violet-700 px-3 py-1 rounded-full text-xs font-black">
            {rows.length} эълон
          </div>
        }
      >
        <SmartTable
          rows={rows}
          rowKey={(r) => r.id}
          emptyMessage={loading ? "Боргузорӣ..." : "Эълон ёфт нашуд"}
          columns={[
            { 
              key: "title", 
              header: "Сарлавҳа", 
              render: (r) => (
                <div className="flex flex-col py-1">
                  <div className="flex items-center gap-2">
                    {r.isPinned && <Pin className="h-3 w-3 text-amber-500 fill-amber-500" />}
                    <span className="font-bold text-slate-800">{r.title}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 line-clamp-1">{r.body}</span>
                </div>
              ) 
            },
            { key: "aud", header: "Аудитория", render: (r) => <SmartBadge variant="info">{r.audience}</SmartBadge>, width: "110px" },
            { key: "author", header: "Муаллиф", render: (r) => <span className="text-xs font-medium text-slate-500">{r.authorName}</span>, width: "140px" },
            {
              key: "date",
              header: "Сана",
              width: "120px",
              render: (r) => <span className="text-xs font-mono">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>,
            },
            {
              key: "actions",
              header: "",
              width: "50px",
              render: (r) => (
                <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 hover:bg-rose-50" onClick={() => remove(r.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )
            }
          ]}
        />
      </SmartCard>
    </div>
  );
}
