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
      <SmartCard 
        title="Сохтани эълони нав" 
        number="01" 
        tone="blue" 
        icon={Plus}
        className="premium-shadow hover:shadow-2xl transition-all duration-300 border-none bg-white/60 backdrop-blur-md"
      >
        <div className="space-y-4 p-4">
          <div className="space-y-1.5">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Сарлавҳа</Label>
            <Input 
              placeholder="Масалан: Ҷадвали имтиҳонҳои сессия" 
              value={title} 
              onChange={(e) => setTitle(e.target.value)} 
              className="h-12 bg-white border-slate-100 rounded-xl font-bold focus:ring-primary/20 shadow-sm"
            />
          </div>
          
          <div className="space-y-1.5">
            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Матни пурра</Label>
            <Textarea 
              placeholder="Тафсилоти эълонро инҷо ворид кунед..." 
              value={body} 
              onChange={(e) => setBody(e.target.value)} 
              rows={4} 
              className="bg-white border-slate-100 rounded-xl font-medium focus:ring-primary/20 shadow-sm resize-none"
            />
          </div>

          <div className="flex items-center justify-between p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100/50">
            <div className="flex items-center gap-3">
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center transition-all", isPinned ? "bg-amber-100 text-amber-600 shadow-lg shadow-amber-500/10" : "bg-slate-100 text-slate-400")}>
                <Pin className={cn("h-5 w-5", isPinned && "rotate-45")} />
              </div>
              <div>
                <span className="text-sm font-black text-slate-700 block">Эълони муҳим</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Дар болои рӯйхат мемонад</span>
              </div>
            </div>
            <Switch checked={isPinned} onCheckedChange={setIsPinned} />
          </div>

          <div className="flex justify-end pt-2">
            <Button 
              size="lg" 
              onClick={create} 
              disabled={submitting || !title.trim()}
              className="bg-primary hover:bg-primary/90 text-white px-10 rounded-2xl font-black text-xs uppercase tracking-widest premium-shadow h-14"
            >
              {submitting ? "Дар ҳоли нашр..." : "Нашр кардан"}
            </Button>
          </div>
        </div>
      </SmartCard>

      <SmartCard 
        title="Эълонҳои факултет" 
        number="02" 
        tone="violet" 
        icon={Megaphone}
        className="premium-shadow border-none overflow-hidden"
        action={
          <div className="flex items-center bg-violet-100 text-violet-700 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest">
            {rows.length} эълон
          </div>
        }
      >
        <div className="p-2">
          <SmartTable
            rows={rows}
            rowKey={(r) => r.id}
            emptyMessage={loading ? "Дар ҳоли боргузорӣ..." : "Эълон ёфт нашуд"}
            columns={[
              { 
                key: "title", 
                header: "Сарлавҳа ва тафсилот", 
                render: (r) => (
                  <div className="flex flex-col py-2 max-w-[400px]">
                    <div className="flex items-center gap-2">
                      {r.isPinned && (
                        <div className="w-5 h-5 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                          <Pin className="h-3 w-3 text-amber-600 fill-amber-600 rotate-45" />
                        </div>
                      )}
                      <span className="font-black text-slate-800 text-sm leading-tight">{r.title}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium mt-1 line-clamp-2 leading-relaxed">{r.body}</span>
                  </div>
                ) 
              },
              { 
                key: "aud", 
                header: "Аудитория", 
                render: (r) => (
                  <SmartBadge variant="info" className="text-[9px] font-black uppercase tracking-widest py-1 px-3">
                    {r.audience === "faculty" ? "ФАКУЛТЕТ" : r.audience}
                  </SmartBadge>
                ), 
                width: "120px" 
              },
              { 
                key: "author", 
                header: "Муаллиф", 
                render: (r) => (
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-700">{r.authorName}</span>
                    <span className="text-[9px] font-bold text-slate-400 uppercase">Администратор</span>
                  </div>
                ), 
                width: "160px" 
              },
              {
                key: "date",
                header: "Сана",
                width: "110px",
                render: (r) => (
                  <div className="flex flex-col">
                    <span className="text-xs font-black text-slate-600 tabular-nums">{r.publishedAt ? new Date(r.publishedAt).toLocaleDateString("tg-TJ") : "—"}</span>
                    <span className="text-[9px] font-medium text-slate-400 uppercase tracking-tighter">Нашршуда</span>
                  </div>
                ),
              },
              {
                key: "actions",
                header: "",
                width: "60px",
                render: (r) => (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-10 w-10 text-rose-500 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition-colors" 
                    onClick={() => remove(r.id)}
                  >
                    <Trash2 className="h-5 w-5" />
                  </Button>
                )
              }
            ]}
          />
        </div>
      </SmartCard>
    </div>
  );
}
