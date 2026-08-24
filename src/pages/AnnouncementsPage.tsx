import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Megaphone, Plus, Pin, Clock, Trash2, Pencil,
  Users, UserCheck, GraduationCap, Users2, Globe,
  Loader2, Search, AlertCircle, X, Mail, MessageSquare,
  Bell, Calendar, FileText, BarChart3, Sparkles, Send,
  CheckCircle2, TrendingUp, Activity, Zap, Layers,
  RefreshCw, ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/smart";
import { initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const a = (col: string, o: string) => col.replace(")", ` / ${o})`);

const BLUE    = "hsl(217 91% 60%)";
const AMBER   = "hsl(38 92% 50%)";
const EMERALD = "hsl(160 84% 39%)";
const VIOLET  = "hsl(258 90% 66%)";
const ROSE    = "hsl(347 89% 61%)";
const CYAN    = "hsl(187 85% 45%)";

const AUDIENCE_ICONS: Record<string, React.ElementType> = {
  all: Globe, students: GraduationCap, teachers: Users2, parents: Users, staff: UserCheck,
};
const AUDIENCE_LABELS: Record<string, string> = {
  all: "Ҳама", students: "Донишҷӯён", teachers: "Устодон", parents: "Волидайн", staff: "Кормандон",
};
const AUDIENCE_COL: Record<string, string> = {
  all: BLUE, students: EMERALD, teachers: VIOLET, parents: AMBER, staff: CYAN,
};

type CommMod = "overview"|"announcements"|"email"|"sms"|"push"|"scheduled"|"drafts"|"templates"|"analytics"|"ai";
interface TabDef { id: CommMod; label: string; icon: React.ElementType; }
const TABS: TabDef[] = [
  { id: "overview",      label: "Шарҳ",        icon: Activity      },
  { id: "announcements", label: "Эълонҳо",      icon: Megaphone     },
  { id: "email",         label: "Email",         icon: Mail          },
  { id: "sms",           label: "SMS",           icon: MessageSquare },
  { id: "push",          label: "Push",          icon: Bell          },
  { id: "scheduled",     label: "Нақшавӣ",       icon: Calendar      },
  { id: "drafts",        label: "Пешнависҳо",    icon: FileText      },
  { id: "templates",     label: "Шаблонҳо",      icon: Layers        },
  { id: "analytics",     label: "Аналитика",     icon: BarChart3     },
  { id: "ai",            label: "AI Ёрдамчӣ",   icon: Sparkles      },
];

type PublishMode = "now" | "schedule" | "draft";
const EMPTY_FORM = { title: "", body: "", audience: "all", is_pinned: false, expires_at: "", mode: "now" as PublishMode, scheduled_at: "" };

const TEMPLATES = [
  { id:"t1", name:"Имтиҳони фаврӣ",    category:"Эълон",     col:ROSE,
    title:"Огоҳинома дар бораи имтиҳон",
    body:"Ҳурматмандон донишҷӯён,\n\nШуморо огоҳ месозем, ки имтиҳони навбатӣ аз фани [фан] [сана] соати [вақт] дар синфхонаи [рақам] барпо мегардад.\n\nЛутфан тайёр бошед ва сари вақт ҳозир шавед.\n\nБа ҳамаи шумо муваффақият." },
  { id:"t2", name:"Рӯзи таътил",       category:"Огоҳинома", col:EMERALD,
    title:"Огоҳинома оид ба таътилот",
    body:"Эҳтиромона ба иттилои шумо мерасонем,\n\nАз [сана] то [сана] донишгоҳ ба муносибати [ҷашн] кор намекунад.\n\nДарсҳо аз [сана] аз нав оғоз мегарданд.\n\nМудирияти донишгоҳ" },
  { id:"t3", name:"Пардохти шартнома", category:"Молиявӣ",   col:AMBER,
    title:"Огоҳинома дар бораи пардохти шартнома",
    body:"Ҳурматмандон,\n\nМӯҳлати пардохти шартномаи таҳсил то [сана] анҷом меёбад.\n\nЛутфан тавассути [усул] пардохт кунед ва нусхаи пардохтро ба шӯъбаи молиявӣ пешниҳод намоед.\n\nБо эҳтиром, Шӯъбаи молиявӣ" },
  { id:"t4", name:"Ҷаласаи кафедра",   category:"Идорӣ",     col:VIOLET,
    title:"Даъватнома ба ҷаласа",
    body:"Ҳурматманд устодон,\n\n[Сана] соати [вақт] ҷаласаи кафедраи [ном] баргузор мегардад.\n\nМасъалаҳо:\n1. [Масъала 1]\n2. [Масъала 2]\n\nИштирок ҳатмӣ аст.\n\nРаиси кафедра" },
  { id:"t5", name:"Натиҷаи имтиҳон",   category:"Академӣ",   col:BLUE,
    title:"Эълони натиҷаҳои имтиҳон",
    body:"Ҳурматмандон донишҷӯён,\n\nНатиҷаҳои имтиҳони [фан] дар системаи электронӣ дастрас аст.\n\nДонишҷӯёне, ки шикоят доранд, то [сана] ба деканат муроҷиат кунанд.\n\nУстоди фан" },
  { id:"t6", name:"Рӯйдоди фарҳангӣ",  category:"Фарҳангӣ",  col:CYAN,
    title:"Даъват ба рӯйдоди фарҳангӣ",
    body:"Ҳурматмандони азиз,\n\nШуморо ба [рӯйдод] даъват менамоем, ки [сана] соати [вақт] дар [макон] баргузор мегардад.\n\nКумитаи фарҳангӣ" },
];

const AI_TONES = ["Расмӣ","Дӯстона","Ҷиддӣ","Мотиватсионӣ","Мухтасар"];
const AI_TYPES = ["Эълон","Огоҳинома","Даъватнома","Хабарнома","Ёдоварӣ"];
const AI_AUDS  = ["Донишҷӯён","Устодон","Ҳама","Волидайн","Кормандон"];

export default function AnnouncementsPage() {
  const { user, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const { confirm, dialog: confirmEl } = useConfirm();
  const canCreate = hasAnyRole(["super_admin","rector","dean","vice_dean","head_of_department","registrar"]);
  // Pure recipients (parent, teacher without create rights, etc.) have no use
  // for the composition/management-only tabs, nor for the KPI/overview
  // dashboard (that's about managing outbound messages) — just the list.
  const visibleTabs = canCreate ? TABS : TABS.filter(t => t.id === "announcements");

  const [mod,        setMod]        = useState<CommMod>(canCreate ? "overview" : "announcements");
  const [search,     setSearch]     = useState("");
  const [filterAud,  setFilterAud]  = useState("all_audiences");
  const [filterStat, setFilterStat] = useState("all_status");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any>(null);
  const [viewTarget, setViewTarget] = useState<any>(null);
  const [form,       setForm]       = useState({ ...EMPTY_FORM });
  const [aiTopic,    setAiTopic]    = useState("");
  const [aiTone,     setAiTone]     = useState("Расмӣ");
  const [aiType,     setAiType]     = useState("Эълон");
  const [aiAud,      setAiAud]      = useState("Ҳама");
  const [aiOutput,   setAiOutput]   = useState("");
  const [aiRunning,  setAiRunning]  = useState(false);

  /* ── Query ── */
  const { data: announcements = [], isLoading, refetch } = useQuery({
    queryKey: ["announcements-v2"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("announcements")
        .select("*, author:profiles!announcements_author_id_fkey(first_name, last_name)")
        .order("is_pinned", { ascending: false })
        .order("created_at",  { ascending: false });
      if (error) {
        const { data: fb } = await supabase.from("announcements").select("*")
          .order("is_pinned", { ascending: false }).order("created_at", { ascending: false });
        return fb ?? [];
      }
      return data ?? [];
    },
  });

  /* ── Derived ── */
  const now       = new Date();
  const published = announcements.filter((x:any) => x.is_published);
  const active    = published.filter((x:any) => !x.expires_at || new Date(x.expires_at) >= now);
  const expired   = published.filter((x:any) => x.expires_at && new Date(x.expires_at) < now);
  const pinned    = published.filter((x:any) => x.is_pinned);
  const recent    = published.slice(0, 9);
  const total     = announcements.length;
  const scheduled = announcements.filter((x:any) => !x.is_published && x.published_at && new Date(x.published_at) > now);
  const drafts    = announcements.filter((x:any) => !x.is_published && !(x.published_at && new Date(x.published_at) > now));

  const audBreakdown = Object.entries(AUDIENCE_LABELS).map(([k, v]) => ({
    key: k, label: v, col: AUDIENCE_COL[k],
    count: published.filter((x:any) => x.audience === k).length,
  }));

  const filtered = useMemo(() => published.filter((ann:any) => {
    const q  = search.toLowerCase();
    const ms = ann.title.toLowerCase().includes(q) || ann.body.toLowerCase().includes(q);
    const ma = filterAud === "all_audiences" || ann.audience === filterAud;
    let mst  = true;
    if (filterStat === "pinned")  mst = ann.is_pinned;
    if (filterStat === "active")  mst = !ann.expires_at || new Date(ann.expires_at) >= now;
    if (filterStat === "expired") mst = !!ann.expires_at && new Date(ann.expires_at) < now;
    return ms && ma && mst;
  }), [published, search, filterAud, filterStat]);

  /* ── Mutations ── */
  const openCreate = () => { setEditTarget(null); setForm({ ...EMPTY_FORM }); setDialogOpen(true); };
  const openEdit   = (ann:any) => {
    setEditTarget(ann);
    const isScheduled = !ann.is_published && ann.published_at && new Date(ann.published_at) > new Date();
    setForm({
      title:ann.title, body:ann.body, audience:ann.audience, is_pinned:ann.is_pinned, expires_at:ann.expires_at?.slice(0,10)??"",
      mode: ann.is_published ? "now" : isScheduled ? "schedule" : "draft",
      scheduled_at: isScheduled ? ann.published_at.slice(0,16) : "",
    });
    setDialogOpen(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!form.title.trim() || !form.body.trim()) throw new Error("Унвон ва матн ҳатмианд");
      if (form.mode === "schedule" && !form.scheduled_at) throw new Error("Санаи нашрро интихоб кунед");
      const base = { title:form.title, body:form.body, audience:form.audience as any, is_pinned:form.is_pinned, expires_at:form.expires_at||null };
      const payload = form.mode === "now"
        ? { ...base, is_published:true, published_at:new Date().toISOString() }
        : form.mode === "schedule"
        ? { ...base, is_published:false, published_at:new Date(form.scheduled_at).toISOString() }
        : { ...base, is_published:false, published_at:null };
      if (editTarget) {
        const { error } = await supabase.from("announcements").update(payload).eq("id", editTarget.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("announcements").insert({ ...payload, author_id:user!.id } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey:["announcements-v2"] }); setDialogOpen(false);
      toast.success(editTarget ? "Хабар навсозӣ шуд" : form.mode==="now" ? "Хабар нашр шуд" : form.mode==="schedule" ? "Хабар ба нақша гирифта шуд" : "Ҳамчун пешнавис захира шуд");
    },
    onError: (e:any) => toast.error(e.message),
  });

  const publishNow = useMutation({
    mutationFn: async (id:string) => {
      const { error } = await supabase.from("announcements").update({ is_published:true, published_at:new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey:["announcements-v2"] }); toast.success("Хабар нашр шуд"); },
    onError: (e:any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id:string) => { const { error } = await supabase.from("announcements").delete().eq("id",id); if(error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey:["announcements-v2"] }); toast.success("Хабар ҳазф шуд"); },
    onError: () => toast.error("Хатогӣ ҳангоми ҳазф"),
  });

  const handleDelete = async (id:string) => {
    if (await confirm({ title:"Ҳазф кардан", description:"Хабар пурра нест карда мешавад.", destructive:true }))
      remove.mutate(id);
  };

  const generateAI = async () => {
    if (!aiTopic.trim()) { toast.error("Мавзӯъро ворид кунед"); return; }
    setAiRunning(true);
    setAiOutput("");
    try {
      const prompt = `Ту дастёри нависандаи эълонҳои расмии донишгоҳ ҳастӣ. Бо забони тоҷикӣ як "${aiType}"-и оҳанги "${aiTone}" барои аудиторияи "${aiAud}" дар бораи мавзӯи зерин бинавис: "${aiTopic}". Танҳо матни эълонро бинавис (бе унвон, бе шарҳи иловагӣ, бе тавзеҳ дар бораи худи фармон).`;
      const { data, error } = await supabase.functions.invoke("ai-assistant", { body: { messages: [{ role: "user", content: prompt }] } });
      if (error) throw error;
      const reply = (data as any)?.reply;
      if (typeof reply === "string" && reply.trim()) setAiOutput(reply.trim());
      else throw new Error("AI ҷавоб надод");
    } catch (e:any) {
      toast.error(e.message || "Хатогии AI");
    } finally {
      setAiRunning(false);
    }
  };

  const applyTemplate = (tpl: typeof TEMPLATES[0]) => {
    setForm({ ...EMPTY_FORM, title:tpl.title, body:tpl.body, audience:"all" });
    setEditTarget(null);
    setDialogOpen(true);
  };

  /* ═══════════════════════════════════════════════════════
     RENDER: OVERVIEW
  ═══════════════════════════════════════════════════════ */
  const renderOverview = () => {
    const kpis = [
      { label:"Фаъол",           value:active.length,    col:EMERALD, icon:CheckCircle2, sub:"нашршуда, муддаташ нагузашт" },
      { label:"Нақшавӣ",         value:scheduled.length,  col:BLUE,    icon:Calendar,     sub:"барои оянда нақша шудааст" },
      { label:"Ҳамагӣ",          value:total,            col:VIOLET,  icon:Megaphone,    sub:"тамоми хабарҳо" },
      { label:"Сабтшуда",        value:pinned.length,    col:AMBER,   icon:Pin,          sub:"дар боло ҷойгир аст" },
      { label:"Мӯҳлаташ гузашт", value:expired.length,   col:ROSE,    icon:AlertCircle,  sub:"дастрас нест" },
      { label:"Пешнавис",        value:drafts.length,    col:CYAN,    icon:FileText,     sub:"ҳанӯз нашр нашудааст" },
    ];
    const maxAud = Math.max(...audBreakdown.map(x => x.count), 1);

    return (
      <div>
        {/* 6-KPI grid */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10, marginBottom:20 }}>
          {kpis.map(k => (
            <div key={k.label} style={{ padding:"14px 16px", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ width:40, height:40, borderRadius:10, background:a(k.col,"0.1"), display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <k.icon style={{ width:16, height:16, color:k.col }} />
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <p style={{ fontSize:28, fontWeight:800, color:"hsl(var(--foreground))", lineHeight:1 }}>{k.value}</p>
                <p style={{ fontSize:11.5, fontWeight:700, color:"hsl(var(--foreground))", marginTop:2 }}>{k.label}</p>
                <p style={{ fontSize:10, color:"hsl(var(--muted-foreground))", marginTop:1 }}>{k.sub}</p>
              </div>
            </div>
          ))}
        </div>

        {/* 2-col layout */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 360px", gap:16 }}>
          {/* LEFT: Recent activity feed */}
          <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
            <div style={{ padding:"13px 18px", borderBottom:"1px solid hsl(var(--border))", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <Activity style={{ width:14, height:14, color:BLUE }} />
                <span style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>Охирин фаъолияти хабардиҳӣ</span>
              </div>
              <button onClick={() => setMod("announcements")}
                style={{ fontSize:11, fontWeight:600, color:BLUE, border:"none", background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", gap:3 }}>
                Ҳамаи эълонҳо <ChevronRight style={{ width:11, height:11 }} />
              </button>
            </div>
            {isLoading ? (
              <div style={{ padding:18 }}>
                {[1,2,3,4].map(i => <div key={i} style={{ height:52, borderRadius:8, background:"hsl(var(--muted))", marginBottom:8 }} className="animate-pulse" />)}
              </div>
            ) : recent.length === 0 ? (
              <div style={{ padding:"48px 18px", textAlign:"center", color:"hsl(var(--muted-foreground))", fontSize:12 }}>Хабаре вуҷуд надорад</div>
            ) : (
              <div>
                {recent.map((ann:any) => {
                  const col = AUDIENCE_COL[ann.audience] ?? BLUE;
                  const exp = ann.expires_at && new Date(ann.expires_at) < now;
                  return (
                    <div key={ann.id} onClick={() => setViewTarget(ann)}
                      style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 18px", borderBottom:"1px solid hsl(var(--border)/0.5)", cursor:"pointer", transition:"background 0.1s" }}
                      onMouseEnter={e => (e.currentTarget.style.background = a(col,"0.04"))}
                      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                      <div style={{ width:3, height:36, borderRadius:2, background:exp?"hsl(var(--border))":col, flexShrink:0 }} />
                      <div style={{ width:30, height:30, borderRadius:8, background:a(col,"0.1"), display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                        {ann.is_pinned ? <Pin style={{ width:11, height:11, color:col }} /> : <Megaphone style={{ width:11, height:11, color:col }} />}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{ann.title}</p>
                        <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", marginTop:2 }}>
                          {AUDIENCE_LABELS[ann.audience]} · {new Date(ann.created_at).toLocaleDateString("ru-RU")}
                        </p>
                      </div>
                      <span style={{ fontSize:9.5, fontWeight:700, padding:"2px 7px", borderRadius:4,
                        color: exp?ROSE:ann.is_pinned?AMBER:EMERALD,
                        background: exp?a(ROSE,"0.1"):ann.is_pinned?a(AMBER,"0.1"):a(EMERALD,"0.1") }}>
                        {exp?"Гузашт":ann.is_pinned?"Сабт":"Фаъол"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT column */}
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            {/* Channel health */}
            <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
              <div style={{ padding:"12px 16px", borderBottom:"1px solid hsl(var(--border))", display:"flex", alignItems:"center", gap:8 }}>
                <Zap style={{ width:13, height:13, color:AMBER }} />
                <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Ҳолати каналҳо</span>
              </div>
              <div style={{ padding:"8px 16px" }}>
                {[
                  { name:"Эълонҳо", live:true,  col:EMERALD, stat:`${active.length} фаъол` },
                  { name:"Email",   live:false, col:BLUE,    stat:"Наздик аст" },
                  { name:"SMS",     live:false, col:VIOLET,  stat:"Наздик аст" },
                  { name:"Push",    live:false, col:AMBER,   stat:"Наздик аст" },
                ].map(ch => (
                  <div key={ch.name} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 0", borderBottom:"1px solid hsl(var(--border)/0.4)" }}>
                    <div style={{ width:7, height:7, borderRadius:"50%", background:ch.live?ch.col:"hsl(var(--border))", boxShadow:ch.live?`0 0 8px ${ch.col}`:"none", flexShrink:0 }} />
                    <span style={{ flex:1, fontSize:12, fontWeight:600, color:"hsl(var(--foreground))" }}>{ch.name}</span>
                    <span style={{ fontSize:11, color:ch.live?EMERALD:"hsl(var(--muted-foreground))", fontWeight:600 }}>{ch.stat}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Audience breakdown */}
            <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
              <div style={{ padding:"12px 16px", borderBottom:"1px solid hsl(var(--border))", display:"flex", alignItems:"center", gap:8 }}>
                <Users style={{ width:13, height:13, color:VIOLET }} />
                <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Тақсимоти аудитория</span>
              </div>
              <div style={{ padding:"12px 16px" }}>
                {audBreakdown.map(seg => (
                  <div key={seg.key} style={{ marginBottom:11 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                      <span style={{ fontSize:11.5, fontWeight:600, color:"hsl(var(--foreground))" }}>{seg.label}</span>
                      <span style={{ fontSize:11, color:seg.col, fontWeight:700 }}>{seg.count}</span>
                    </div>
                    <div style={{ height:5, borderRadius:3, background:"hsl(var(--border))" }}>
                      <div style={{ height:"100%", borderRadius:3, background:seg.col, width:`${(seg.count/maxAud)*100}%`, transition:"width 0.4s" }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick compose */}
            {canCreate && (
              <div style={{ borderRadius:14, background:a(BLUE,"0.05"), border:`1px dashed ${a(BLUE,"0.3")}`, padding:"16px" }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
                  <Send style={{ width:13, height:13, color:BLUE }} />
                  <span style={{ fontSize:12.5, fontWeight:700, color:BLUE }}>Зуд нашр кардан</span>
                </div>
                <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))", marginBottom:12, lineHeight:1.5 }}>Эълони навро тавассути AI ё шаблон тайёр кунед.</p>
                <div style={{ display:"flex", gap:6 }}>
                  <button onClick={() => setMod("ai")}
                    style={{ flex:1, height:32, borderRadius:8, fontSize:11, fontWeight:700, cursor:"pointer", border:"none", background:BLUE, color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", gap:5 }}>
                    <Sparkles style={{ width:11, height:11 }} /> AI матн
                  </button>
                  <button onClick={() => setMod("templates")}
                    style={{ flex:1, height:32, borderRadius:8, fontSize:11, fontWeight:700, cursor:"pointer", border:`1px solid ${a(BLUE,"0.35")}`, background:"transparent", color:BLUE, display:"flex", alignItems:"center", justifyContent:"center", gap:5 }}>
                    <Layers style={{ width:11, height:11 }} /> Шаблон
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════════════════════════════════════════
     RENDER: ANNOUNCEMENTS
  ═══════════════════════════════════════════════════════ */
  const renderAnnouncements = () => (
    <div>
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14, flexWrap:"wrap" }}>
        <div style={{ position:"relative", flex:1, minWidth:180 }}>
          <Search style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯи хабар..."
            style={{ height:36, paddingLeft:32, paddingRight:12, width:"100%", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--card))", fontSize:12.5, color:"hsl(var(--foreground))", outline:"none", boxSizing:"border-box" }} />
        </div>
        <select value={filterAud} onChange={e => setFilterAud(e.target.value)}
          style={{ height:36, padding:"0 10px", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--card))", fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", outline:"none", cursor:"pointer" }}>
          <option value="all_audiences">Ҳамаи аудиторияҳо</option>
          {Object.entries(AUDIENCE_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={filterStat} onChange={e => setFilterStat(e.target.value)}
          style={{ height:36, padding:"0 10px", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--card))", fontSize:12, fontWeight:700, color:"hsl(var(--foreground))", outline:"none", cursor:"pointer" }}>
          <option value="all_status">Ҳамаи ҳолатҳо</option>
          <option value="active">Фаъол</option>
          <option value="pinned">Сабтшуда</option>
          <option value="expired">Мӯҳлаташ гузашт</option>
        </select>
        {canCreate && (
          <button onClick={openCreate}
            style={{ display:"flex", alignItems:"center", gap:6, padding:"0 14px", height:36, borderRadius:9, background:"hsl(var(--foreground))", color:"hsl(var(--background))", border:"none", cursor:"pointer", fontSize:12, fontWeight:700, flexShrink:0 }}>
            <Plus style={{ width:13, height:13 }} /> Хабари нав
          </button>
        )}
      </div>
      <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))", marginBottom:12, fontWeight:600 }}>{filtered.length} хабар</p>
      {isLoading ? (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))", gap:10 }}>
          {[1,2,3,4,5,6].map(i => <div key={i} style={{ height:200, borderRadius:14, background:"hsl(var(--muted))" }} className="animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding:"72px", textAlign:"center", borderRadius:14, background:"hsl(var(--card))", border:"2px dashed hsl(var(--border))" }}>
          <Megaphone style={{ width:32, height:32, color:"hsl(var(--border))", margin:"0 auto 10px" }} />
          <p style={{ fontSize:13, fontWeight:700, color:"hsl(var(--muted-foreground))" }}>Хабаре ёфт нашуд</p>
        </div>
      ) : (
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))", gap:10 }}>
          {filtered.map((ann:any) => (
            <AnnCard key={ann.id} ann={ann} canManage={canCreate}
              onView={() => setViewTarget(ann)} onEdit={() => openEdit(ann)} onDelete={() => handleDelete(ann.id)} />
          ))}
        </div>
      )}
    </div>
  );

  /* ═══════════════════════════════════════════════════════
     RENDER: SCHEDULED
  ═══════════════════════════════════════════════════════ */
  const renderScheduled = () => (
    <div>
      <div style={{ marginBottom:16 }}>
        <p style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.14em", color:"hsl(var(--muted-foreground))", marginBottom:4 }}>Нашри автоматӣ</p>
        <h2 style={{ fontSize:18, fontWeight:800, color:"hsl(var(--foreground))" }}>Хабарҳои нақшавӣ ({scheduled.length})</h2>
        <p style={{ fontSize:12.5, color:"hsl(var(--muted-foreground))", marginTop:4 }}>Хабарҳое, ки барои санаи ояндаи муайян захира шудаанд — то он вақт нашр намешаванд.</p>
      </div>
      {scheduled.length===0 ? (
        <div style={{ padding:"72px", textAlign:"center", borderRadius:14, background:"hsl(var(--card))", border:"2px dashed hsl(var(--border))" }}>
          <Calendar style={{ width:32, height:32, color:"hsl(var(--border))", margin:"0 auto 10px" }} />
          <p style={{ fontSize:13, fontWeight:700, color:"hsl(var(--muted-foreground))" }}>Ягон хабари нақшавӣ нест</p>
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {scheduled.map((ann:any) => {
            const col = AUDIENCE_COL[ann.audience] ?? BLUE;
            return (
              <div key={ann.id} style={{ display:"flex", alignItems:"center", gap:14, padding:"14px 18px", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                <div style={{ width:38, height:38, borderRadius:10, background:a(BLUE,"0.1"), display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                  <Calendar style={{ width:16, height:16, color:BLUE }} />
                </div>
                <div style={{ flex:1, minWidth:0, cursor:"pointer" }} onClick={() => setViewTarget(ann)}>
                  <p style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>{ann.title}</p>
                  <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))", marginTop:2 }}>
                    {AUDIENCE_LABELS[ann.audience]} · Нашр: {new Date(ann.published_at).toLocaleString("tg-TJ", { day:"2-digit", month:"short", hour:"2-digit", minute:"2-digit" })}
                  </p>
                </div>
                {canCreate && (
                  <div style={{ display:"flex", gap:6, flexShrink:0 }}>
                    <button onClick={() => publishNow.mutate(ann.id)} disabled={publishNow.isPending}
                      style={{ height:32, padding:"0 12px", borderRadius:8, border:"none", background:EMERALD, color:"#fff", fontSize:11.5, fontWeight:700, cursor:"pointer" }}>
                      Ҳозир нашр кун
                    </button>
                    <button onClick={() => openEdit(ann)}
                      style={{ width:32, height:32, borderRadius:8, border:"1px solid hsl(var(--border))", background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                      <Pencil style={{ width:13, height:13, color:BLUE }} />
                    </button>
                    <button onClick={() => handleDelete(ann.id)}
                      style={{ width:32, height:32, borderRadius:8, border:"1px solid hsl(var(--border))", background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                      <Trash2 style={{ width:13, height:13, color:ROSE }} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  /* ═══════════════════════════════════════════════════════
     RENDER: DRAFTS
  ═══════════════════════════════════════════════════════ */
  const renderDrafts = () => (
    <div>
      <div style={{ marginBottom:16 }}>
        <p style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.14em", color:"hsl(var(--muted-foreground))", marginBottom:4 }}>Матнҳои нотамом</p>
        <h2 style={{ fontSize:18, fontWeight:800, color:"hsl(var(--foreground))" }}>Пешнависҳо ({drafts.length})</h2>
        <p style={{ fontSize:12.5, color:"hsl(var(--muted-foreground))", marginTop:4 }}>Хабарҳое, ки захира шудаанд, аммо ҳанӯз нашр нашудаанд.</p>
      </div>
      {drafts.length===0 ? (
        <div style={{ padding:"72px", textAlign:"center", borderRadius:14, background:"hsl(var(--card))", border:"2px dashed hsl(var(--border))" }}>
          <FileText style={{ width:32, height:32, color:"hsl(var(--border))", margin:"0 auto 10px" }} />
          <p style={{ fontSize:13, fontWeight:700, color:"hsl(var(--muted-foreground))" }}>Пешнавис нест</p>
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {drafts.map((ann:any) => (
            <div key={ann.id} style={{ display:"flex", alignItems:"center", gap:14, padding:"14px 18px", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
              <div style={{ width:38, height:38, borderRadius:10, background:a(CYAN,"0.1"), display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <FileText style={{ width:16, height:16, color:CYAN }} />
              </div>
              <div style={{ flex:1, minWidth:0, cursor:"pointer" }} onClick={() => openEdit(ann)}>
                <p style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>{ann.title || "(бе унвон)"}</p>
                <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))", marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{ann.body}</p>
              </div>
              {canCreate && (
                <div style={{ display:"flex", gap:6, flexShrink:0 }}>
                  <button onClick={() => openEdit(ann)}
                    style={{ height:32, padding:"0 12px", borderRadius:8, border:"1px solid hsl(var(--border))", background:"transparent", color:"hsl(var(--foreground))", fontSize:11.5, fontWeight:700, cursor:"pointer" }}>
                    Идома додан
                  </button>
                  <button onClick={() => publishNow.mutate(ann.id)} disabled={publishNow.isPending}
                    style={{ height:32, padding:"0 12px", borderRadius:8, border:"none", background:EMERALD, color:"#fff", fontSize:11.5, fontWeight:700, cursor:"pointer" }}>
                    Нашр кардан
                  </button>
                  <button onClick={() => handleDelete(ann.id)}
                    style={{ width:32, height:32, borderRadius:8, border:"1px solid hsl(var(--border))", background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                    <Trash2 style={{ width:13, height:13, color:ROSE }} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  /* ═══════════════════════════════════════════════════════
     RENDER: COMING SOON
  ═══════════════════════════════════════════════════════ */
  const renderComingSoon = (name:string, Icon:React.ElementType, features:string[]) => (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:420 }}>
      <div style={{ maxWidth:460, width:"100%", textAlign:"center" }}>
        <div style={{ width:60, height:60, borderRadius:16, background:a(BLUE,"0.1"), display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 18px" }}>
          <Icon style={{ width:26, height:26, color:BLUE }} />
        </div>
        <p style={{ fontSize:9, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.15em", color:"hsl(var(--muted-foreground))", marginBottom:6 }}>Наздик аст</p>
        <h2 style={{ fontSize:22, fontWeight:800, color:"hsl(var(--foreground))", marginBottom:8 }}>{name}</h2>
        <p style={{ fontSize:12.5, color:"hsl(var(--muted-foreground))", lineHeight:1.7, marginBottom:22 }}>
          Модули {name} дар марҳилаи таҳия аст ва ба зудӣ дастрас хоҳад шуд.
        </p>
        <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", padding:"16px 20px", textAlign:"left" }}>
          <p style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", marginBottom:10 }}>Имкониятҳои оянда</p>
          {features.map(f => (
            <div key={f} style={{ display:"flex", alignItems:"center", gap:8, marginBottom:7 }}>
              <div style={{ width:5, height:5, borderRadius:"50%", background:BLUE, flexShrink:0 }} />
              <span style={{ fontSize:12.5, color:"hsl(var(--foreground))", fontWeight:500 }}>{f}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  /* ═══════════════════════════════════════════════════════
     RENDER: TEMPLATES
  ═══════════════════════════════════════════════════════ */
  const renderTemplates = () => (
    <div>
      <div style={{ marginBottom:20 }}>
        <p style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.14em", color:"hsl(var(--muted-foreground))", marginBottom:4 }}>Китобхонаи шаблонҳо</p>
        <h2 style={{ fontSize:18, fontWeight:800, color:"hsl(var(--foreground))" }}>Шаблонҳои омода</h2>
        <p style={{ fontSize:12.5, color:"hsl(var(--muted-foreground))", marginTop:4 }}>Шаблонро интихоб кунед, матнро тағйир диҳед ва нашр кунед.</p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))", gap:12 }}>
        {TEMPLATES.map(tpl => (
          <div key={tpl.id} style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden", cursor:"pointer", transition:"border-color 0.15s, box-shadow 0.15s" }}
            onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor=a(tpl.col,"0.5"); (e.currentTarget as HTMLDivElement).style.boxShadow=`0 4px 20px ${a(tpl.col,"0.1")}`; }}
            onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor="hsl(var(--border))"; (e.currentTarget as HTMLDivElement).style.boxShadow="none"; }}>
            <div style={{ height:4, background:tpl.col }} />
            <div style={{ padding:"14px 16px" }}>
              <span style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:tpl.col, padding:"2px 8px", borderRadius:4, background:a(tpl.col,"0.1") }}>{tpl.category}</span>
              <h3 style={{ fontSize:13.5, fontWeight:800, color:"hsl(var(--foreground))", margin:"10px 0 8px" }}>{tpl.name}</h3>
              <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))", lineHeight:1.6, marginBottom:14, display:"-webkit-box", WebkitLineClamp:3, WebkitBoxOrient:"vertical" as any, overflow:"hidden" }}>
                {tpl.body}
              </p>
              {canCreate && (
                <button onClick={() => applyTemplate(tpl)}
                  style={{ width:"100%", height:34, borderRadius:8, border:"none", background:tpl.col, color:"#fff", fontSize:12, fontWeight:700, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:5 }}>
                  <Send style={{ width:11, height:11 }} /> Истифода кардан
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  /* ═══════════════════════════════════════════════════════
     RENDER: ANALYTICS
  ═══════════════════════════════════════════════════════ */
  const renderAnalytics = () => {
    const byAud    = audBreakdown.filter(x => x.count > 0);
    const maxAud   = Math.max(...byAud.map(x => x.count), 1);
    const byMonth: Record<string,number> = {};
    announcements.forEach((ann:any) => {
      const m = new Date(ann.created_at).toLocaleDateString("ru-RU", { month:"short", year:"2-digit" });
      byMonth[m] = (byMonth[m]||0)+1;
    });
    const monthEntries = Object.entries(byMonth).slice(-6);
    const maxMonth = Math.max(...monthEntries.map(([,v]) => v), 1);

    return (
      <div>
        <div style={{ marginBottom:20 }}>
          <p style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.14em", color:"hsl(var(--muted-foreground))", marginBottom:4 }}>Маълумоти оморӣ</p>
          <h2 style={{ fontSize:18, fontWeight:800, color:"hsl(var(--foreground))" }}>Аналитика ва Ҳисобот</h2>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          {/* Audience distribution */}
          <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", padding:"18px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
              <Users style={{ width:14, height:14, color:VIOLET }} />
              <span style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>Тақсимоти аудитория</span>
            </div>
            {byAud.length===0
              ? <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center", padding:"20px 0" }}>Маълумот вуҷуд надорад</p>
              : byAud.map(seg => (
                <div key={seg.key} style={{ marginBottom:12 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                    <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))" }}>{seg.label}</span>
                    <span style={{ fontSize:12, fontWeight:700, color:seg.col }}>{seg.count} ({total?Math.round(seg.count/total*100):0}%)</span>
                  </div>
                  <div style={{ height:7, borderRadius:4, background:"hsl(var(--border))" }}>
                    <div style={{ height:"100%", borderRadius:4, background:seg.col, width:`${(seg.count/maxAud)*100}%`, transition:"width 0.5s" }} />
                  </div>
                </div>
              ))
            }
          </div>

          {/* Monthly bar chart */}
          <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", padding:"18px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
              <TrendingUp style={{ width:14, height:14, color:BLUE }} />
              <span style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>Фаъолият аз рӯи моҳ</span>
            </div>
            {monthEntries.length===0
              ? <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center", padding:"20px 0" }}>Маълумот вуҷуд надорад</p>
              : <div style={{ display:"flex", alignItems:"flex-end", gap:6, height:130 }}>
                  {monthEntries.map(([month, count]) => (
                    <div key={month} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:4, height:"100%" }}>
                      <span style={{ fontSize:10, fontWeight:700, color:BLUE }}>{count}</span>
                      <div style={{ flex:1, display:"flex", alignItems:"flex-end", width:"100%" }}>
                        <div style={{ width:"100%", borderRadius:"4px 4px 0 0", background:a(BLUE,"0.65"), height:`${(count/maxMonth)*100}%`, minHeight:4 }} />
                      </div>
                      <span style={{ fontSize:9, color:"hsl(var(--muted-foreground))", textAlign:"center", lineHeight:1.2 }}>{month}</span>
                    </div>
                  ))}
                </div>
            }
          </div>

          {/* Status breakdown */}
          <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", padding:"18px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
              <BarChart3 style={{ width:14, height:14, color:EMERALD }} />
              <span style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>Ҳолати хабарҳо</span>
            </div>
            {[
              { label:"Ҳамагӣ",          count:total,          col:VIOLET  },
              { label:"Фаъол",           count:active.length,  col:EMERALD },
              { label:"Сабтшуда",        count:pinned.length,  col:AMBER   },
              { label:"Мӯҳлаташ гузашт", count:expired.length, col:ROSE    },
            ].map(s => (
              <div key={s.label} style={{ display:"flex", alignItems:"center", gap:12, marginBottom:12 }}>
                <div style={{ width:10, height:10, borderRadius:"50%", background:s.col, flexShrink:0 }} />
                <span style={{ flex:1, fontSize:12.5, color:"hsl(var(--foreground))", fontWeight:600 }}>{s.label}</span>
                <span style={{ fontSize:16, fontWeight:800, color:s.col }}>{s.count}</span>
              </div>
            ))}
          </div>

          {/* Channel reach */}
          <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", padding:"18px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
              <Send style={{ width:14, height:14, color:CYAN }} />
              <span style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>Расоии канал</span>
            </div>
            {[
              { name:"Дар-барнома", live:true,  col:BLUE,   count:active.length },
              { name:"Email",       live:false, col:EMERALD, count:0 },
              { name:"SMS",         live:false, col:VIOLET,  count:0 },
              { name:"Push",        live:false, col:AMBER,   count:0 },
            ].map(ch => (
              <div key={ch.name} style={{ marginBottom:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                    <div style={{ width:6, height:6, borderRadius:"50%", background:ch.live?ch.col:"hsl(var(--border))" }} />
                    <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))" }}>{ch.name}</span>
                  </div>
                  <span style={{ fontSize:11, color:ch.live?ch.col:"hsl(var(--muted-foreground))", fontWeight:600 }}>
                    {ch.live?`${ch.count} хабар`:"Дастрас нест"}
                  </span>
                </div>
                <div style={{ height:5, borderRadius:3, background:"hsl(var(--border))" }}>
                  <div style={{ height:"100%", borderRadius:3, background:ch.live?ch.col:"transparent", width:ch.live&&total?`${(ch.count/total)*100}%`:"0%", transition:"width 0.5s" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════════════════════════════════════════
     RENDER: AI ASSISTANT
  ═══════════════════════════════════════════════════════ */
  const renderAI = () => (
    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
      {/* Controls */}
      <div>
        <div style={{ marginBottom:20 }}>
          <p style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.14em", color:"hsl(var(--muted-foreground))", marginBottom:4 }}>Ёрдамчии зеҳн</p>
          <h2 style={{ fontSize:18, fontWeight:800, color:"hsl(var(--foreground))" }}>AI Нависанда</h2>
          <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", marginTop:4, lineHeight:1.6 }}>Мавзӯъ, оҳанг ва аудиторияро интихоб кунед — AI матн тайёр мекунад.</p>
        </div>
        <div style={{ marginBottom:16 }}>
          <label style={{ display:"block", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", marginBottom:6 }}>Мавзӯъ *</label>
          <input value={aiTopic} onChange={e => setAiTopic(e.target.value)}
            placeholder="Масалан: имтиҳони ниҳоии фасли тирамоҳ..."
            style={{ width:"100%", height:40, padding:"0 12px", borderRadius:10, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--card))", fontSize:13, color:"hsl(var(--foreground))", outline:"none", boxSizing:"border-box" }} />
        </div>
        {[
          { label:"Оҳанг", items:AI_TONES, val:aiTone, set:setAiTone, col:VIOLET },
          { label:"Намуд",  items:AI_TYPES, val:aiType, set:setAiType, col:BLUE   },
          { label:"Аудитория", items:AI_AUDS, val:aiAud,  set:setAiAud,  col:EMERALD },
        ].map(group => (
          <div key={group.label} style={{ marginBottom:16 }}>
            <label style={{ display:"block", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", marginBottom:8 }}>{group.label}</label>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
              {group.items.map(t => (
                <button key={t} onClick={() => group.set(t)}
                  style={{ padding:"5px 12px", borderRadius:20, border:`1.5px solid ${group.val===t?group.col:"hsl(var(--border))"}`, background:group.val===t?a(group.col,"0.1"):"transparent", fontSize:11.5, fontWeight:600, color:group.val===t?group.col:"hsl(var(--muted-foreground))", cursor:"pointer", transition:"all 0.15s" }}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button onClick={generateAI} disabled={aiRunning}
          style={{ width:"100%", height:44, borderRadius:11, border:"none", background:`linear-gradient(135deg,${VIOLET},${BLUE})`, color:"#fff", fontSize:13, fontWeight:800, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8, opacity:aiRunning?0.7:1 }}>
          {aiRunning ? <><Loader2 style={{ width:15, height:15 }} className="animate-spin" /> Тайёр мекунем...</> : <><Sparkles style={{ width:15, height:15 }} /> AI матн тайёр кун</>}
        </button>
      </div>

      {/* Output */}
      <div style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden", display:"flex", flexDirection:"column" }}>
        <div style={{ padding:"12px 18px", borderBottom:"1px solid hsl(var(--border))", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <Sparkles style={{ width:13, height:13, color:VIOLET }} />
            <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Матни тайёршуда</span>
          </div>
          {aiOutput && (
            <div style={{ display:"flex", gap:6 }}>
              <button onClick={() => { navigator.clipboard.writeText(aiOutput); toast.success("Нусха бурда шуд"); }}
                style={{ fontSize:11, fontWeight:600, color:BLUE, border:`1px solid ${a(BLUE,"0.3")}`, background:"transparent", borderRadius:6, padding:"3px 10px", cursor:"pointer" }}>Нусха</button>
              {canCreate && (
                <button onClick={() => {
                  const audMap: Record<string,string> = { "Донишҷӯён":"students","Устодон":"teachers","Волидайн":"parents","Кормандон":"staff" };
                  setForm({ ...EMPTY_FORM, title:`${aiType}: ${aiTopic.slice(0,40)}`, body:aiOutput, audience:audMap[aiAud]??"all" });
                  setEditTarget(null); setDialogOpen(true);
                }}
                  style={{ fontSize:11, fontWeight:700, color:"#fff", border:"none", background:EMERALD, borderRadius:6, padding:"3px 10px", cursor:"pointer" }}>Нашр кардан</button>
              )}
            </div>
          )}
        </div>
        <div style={{ flex:1, padding:"16px 18px", overflowY:"auto", minHeight:300 }}>
          {aiOutput ? (
            <pre style={{ fontSize:12.5, lineHeight:1.9, color:"hsl(var(--foreground))", whiteSpace:"pre-wrap", fontFamily:"inherit", margin:0 }}>{aiOutput}</pre>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", height:"100%", minHeight:260 }}>
              <div style={{ width:48, height:48, borderRadius:12, background:a(VIOLET,"0.1"), display:"flex", alignItems:"center", justifyContent:"center", marginBottom:12 }}>
                <Sparkles style={{ width:20, height:20, color:VIOLET }} />
              </div>
              <p style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))", marginBottom:6 }}>Интизори фармони шумо</p>
              <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))", textAlign:"center", lineHeight:1.6 }}>
                Мавзӯъ, оҳанг ва аудиторияро интихоб кунед,<br />сипас «AI матн тайёр кун»-ро пахш кунед.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  /* ═══════════════════════════════════════════════════════
     MAIN RENDER
  ═══════════════════════════════════════════════════════ */
  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7"
      style={{ minHeight:"calc(100vh - 56px)", background:"hsl(var(--background))", display:"flex", flexDirection:"column" }}>
      {confirmEl}

      {/* ── Dark header ── */}
      <div style={{ background:"hsl(222 47% 11%)", padding:"0 24px", height:56, display:"flex", alignItems:"center", gap:16, borderBottom:"1px solid rgba(255,255,255,0.07)", flexShrink:0 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:34, height:34, borderRadius:10, background:a(BLUE,"0.2"), display:"flex", alignItems:"center", justifyContent:"center" }}>
            <Megaphone style={{ width:15, height:15, color:"hsl(217 91% 75%)" }} />
          </div>
          <div>
            <p style={{ fontSize:13, fontWeight:800, color:"#fff", lineHeight:1 }}>Маркази Иртибот</p>
            <p style={{ fontSize:9.5, color:"rgba(255,255,255,0.4)", marginTop:2 }}>Communication Center</p>
          </div>
        </div>
        <div style={{ flex:1, display:"flex", alignItems:"center", gap:18 }}>
          {[
            { name:"Эълонҳо", live:true,  col:EMERALD },
            { name:"Email",   live:false },
            { name:"SMS",     live:false },
            { name:"Push",    live:false },
          ].map(ch => (
            <div key={ch.name} style={{ display:"flex", alignItems:"center", gap:5 }}>
              <div style={{ width:6, height:6, borderRadius:"50%", background:ch.live?(ch.col??EMERALD):"rgba(255,255,255,0.2)", boxShadow:ch.live?`0 0 6px ${ch.col??EMERALD}`:"none" }} />
              <span style={{ fontSize:11, color:ch.live?"rgba(255,255,255,0.8)":"rgba(255,255,255,0.3)", fontWeight:600 }}>{ch.name}</span>
            </div>
          ))}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <button onClick={() => refetch()}
            style={{ width:32, height:32, borderRadius:8, border:"1px solid rgba(255,255,255,0.1)", background:"rgba(255,255,255,0.05)", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
            <RefreshCw style={{ width:13, height:13, color:"rgba(255,255,255,0.6)" }} />
          </button>
          {canCreate && (
            <button onClick={openCreate}
              style={{ display:"flex", alignItems:"center", gap:6, padding:"0 14px", height:34, borderRadius:9, background:BLUE, border:"none", cursor:"pointer", fontSize:12, fontWeight:700, color:"#fff" }}>
              <Plus style={{ width:13, height:13 }} /> Нашр кардан
            </button>
          )}
        </div>
      </div>

      {/* ── Tab strip — hidden when there's nothing to switch between ── */}
      {visibleTabs.length > 1 && (
        <div style={{ background:"hsl(var(--card))", borderBottom:"1px solid hsl(var(--border))", padding:"0 24px", display:"flex", gap:0, overflowX:"auto", flexShrink:0 }}>
          {visibleTabs.map(tab => {
            const isActive = mod === tab.id;
            const TIcon = tab.icon;
            return (
              <button key={tab.id} onClick={() => setMod(tab.id)}
                style={{ display:"flex", alignItems:"center", gap:6, padding:"0 14px", height:42, border:"none", cursor:"pointer", background:"transparent", fontSize:12, fontWeight:isActive?700:500, color:isActive?BLUE:"hsl(var(--muted-foreground))", borderBottom:isActive?`2px solid ${BLUE}`:"2px solid transparent", whiteSpace:"nowrap", flexShrink:0, transition:"color 0.15s" }}>
                <TIcon style={{ width:13, height:13 }} />
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Content ── */}
      <div style={{ flex:1, overflow:"auto" }}>
        <div style={{ maxWidth:1440, margin:"0 auto", padding:"22px 24px 40px" }}>
          {mod === "overview"      && renderOverview()}
          {mod === "announcements" && renderAnnouncements()}
          {mod === "email"         && renderComingSoon("Email", Mail, ["Шаблонҳои HTML","Пайгирии кушодан","Тасдиқи фиристодан","Гурӯҳбандии гирандагон","Санҷиши пеш аз фиристодан"])}
          {mod === "sms"           && renderComingSoon("SMS", MessageSquare, ["Огоҳиномаҳои фаврӣ","Рамзи тасдиқ (OTP)","Ёдоварии мӯҳлатҳо","Интеграция бо оператор","Гузориши фиристодан"])}
          {mod === "push"          && renderComingSoon("Push Notifications", Bell, ["Ба ҳамаи дастгоҳҳо","Сарлавҳа ва матн","Ҳаракати клик","Нишона (badge)","Гузориши тасдиқ"])}
          {mod === "scheduled"     && renderScheduled()}
          {mod === "drafts"        && renderDrafts()}
          {mod === "templates"     && renderTemplates()}
          {mod === "analytics"     && renderAnalytics()}
          {mod === "ai"            && renderAI()}
        </div>
      </div>

      {/* ════ ADD / EDIT DIALOG ════ */}
      <Dialog open={dialogOpen} onOpenChange={v => setDialogOpen(v)}>
        <DialogContent className="max-w-lg p-0 overflow-hidden [&>button]:hidden"
          style={{ borderRadius:16, border:"1px solid hsl(var(--border))" }}>
          <div style={{ backgroundColor:"hsl(222 47% 11%)", padding:"16px 22px", display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:34, height:34, borderRadius:10, background:a(AMBER,"0.2"), display:"flex", alignItems:"center", justifyContent:"center" }}>
              <Megaphone style={{ width:14, height:14, color:"hsl(38 92% 80%)" }} />
            </div>
            <div style={{ flex:1 }}>
              <DialogTitle style={{ color:"#fff", fontSize:14, fontWeight:800, margin:0 }}>
                {editTarget ? "Таҳрири хабар" : "Нашри хабари нав"}
              </DialogTitle>
              <p style={{ fontSize:10.5, color:"rgba(255,255,255,0.4)", marginTop:2 }}>Система хабардиҳӣ</p>
            </div>
            <button onClick={() => setDialogOpen(false)}
              style={{ width:28, height:28, borderRadius:7, border:"1px solid rgba(255,255,255,0.1)", background:"rgba(255,255,255,0.05)", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <X style={{ width:12, height:12, color:"rgba(255,255,255,0.6)" }} />
            </button>
          </div>
          <div style={{ padding:"20px 22px", display:"flex", flexDirection:"column", gap:14, background:"hsl(var(--card))" }}>
            <div>
              <label style={{ display:"block", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", marginBottom:5 }}>Унвон *</label>
              <input value={form.title} onChange={e => setForm({...form, title:e.target.value})} placeholder="Унвони огоҳинома..."
                style={{ width:"100%", height:38, padding:"0 12px", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--muted)/0.4)", fontSize:13, fontWeight:600, color:"hsl(var(--foreground))", outline:"none", boxSizing:"border-box" }} />
            </div>
            <div>
              <label style={{ display:"block", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", marginBottom:5 }}>Матн *</label>
              <textarea value={form.body} onChange={e => setForm({...form, body:e.target.value})} placeholder="Матни огоҳинома..." rows={5}
                style={{ width:"100%", padding:"10px 12px", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--muted)/0.4)", fontSize:12.5, color:"hsl(var(--foreground))", outline:"none", resize:"vertical", fontFamily:"inherit", boxSizing:"border-box" }} />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
              <div>
                <label style={{ display:"block", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", marginBottom:5 }}>Аудитория</label>
                <select value={form.audience} onChange={e => setForm({...form, audience:e.target.value})}
                  style={{ width:"100%", height:38, padding:"0 10px", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--muted)/0.4)", fontSize:12.5, fontWeight:600, color:"hsl(var(--foreground))", outline:"none", cursor:"pointer" }}>
                  {Object.entries(AUDIENCE_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display:"block", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", marginBottom:5 }}>Мӯҳлат</label>
                <input type="date" value={form.expires_at} onChange={e => setForm({...form, expires_at:e.target.value})}
                  style={{ width:"100%", height:38, padding:"0 10px", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--muted)/0.4)", fontSize:12.5, fontWeight:600, color:"hsl(var(--foreground))", outline:"none", boxSizing:"border-box" }} />
              </div>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 12px", borderRadius:10, background:"hsl(var(--muted)/0.35)", border:"1px solid hsl(var(--border))" }}>
              <Pin style={{ width:13, height:13, color:AMBER, flexShrink:0 }} />
              <div style={{ flex:1 }}>
                <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>Сабт кардан</p>
                <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>Хабарро дар боло нигоҳ доред</p>
              </div>
              <button onClick={() => setForm({...form, is_pinned:!form.is_pinned})}
                style={{ width:44, height:24, borderRadius:12, border:"none", cursor:"pointer", flexShrink:0, position:"relative", transition:"background 0.2s", background:form.is_pinned?AMBER:"hsl(var(--border))" }}>
                <div style={{ position:"absolute", top:3, left:form.is_pinned?22:3, width:18, height:18, borderRadius:"50%", background:"#fff", transition:"left 0.2s", boxShadow:"0 1px 3px rgba(0,0,0,0.2)" }} />
              </button>
            </div>
            <div>
              <label style={{ display:"block", fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", marginBottom:6 }}>Вақти нашр</label>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6 }}>
                {([
                  { id:"now" as PublishMode,      label:"Ҳозир",     icon:Send },
                  { id:"schedule" as PublishMode, label:"Нақша",     icon:Calendar },
                  { id:"draft" as PublishMode,    label:"Пешнавис",  icon:FileText },
                ]).map(m => (
                  <button key={m.id} onClick={() => setForm({...form, mode:m.id})}
                    style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:4, padding:"8px 4px", borderRadius:9, border:`1.5px solid ${form.mode===m.id?BLUE:"hsl(var(--border))"}`, background:form.mode===m.id?a(BLUE,"0.08"):"transparent", cursor:"pointer" }}>
                    <m.icon style={{ width:14, height:14, color:form.mode===m.id?BLUE:"hsl(var(--muted-foreground))" }} />
                    <span style={{ fontSize:11, fontWeight:700, color:form.mode===m.id?BLUE:"hsl(var(--muted-foreground))" }}>{m.label}</span>
                  </button>
                ))}
              </div>
              {form.mode === "schedule" && (
                <input type="datetime-local" value={form.scheduled_at} onChange={e => setForm({...form, scheduled_at:e.target.value})}
                  style={{ width:"100%", height:38, padding:"0 10px", borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--muted)/0.4)", fontSize:12.5, fontWeight:600, color:"hsl(var(--foreground))", outline:"none", boxSizing:"border-box", marginTop:8 }} />
              )}
            </div>
          </div>
          <div style={{ padding:"13px 22px", borderTop:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)", display:"flex", gap:8 }}>
            <button onClick={() => setDialogOpen(false)}
              style={{ flex:1, height:38, borderRadius:9, fontSize:13, fontWeight:700, cursor:"pointer", border:"1px solid hsl(var(--border))", background:"hsl(var(--background))", color:"hsl(var(--foreground))" }}>
              Бекор
            </button>
            <button onClick={() => save.mutate()} disabled={save.isPending}
              style={{ flex:2, height:38, borderRadius:9, fontSize:13, fontWeight:800, cursor:"pointer", border:"none", background:BLUE, color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", gap:6, opacity:save.isPending?0.7:1 }}>
              {save.isPending ? <><Loader2 style={{ width:14, height:14 }} className="animate-spin" /> Сабт...</> : form.mode==="now" ? "Нашр кардан" : form.mode==="schedule" ? "Ба нақша гирифтан" : "Захира ҳамчун пешнавис"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ════ VIEW SHEET — right side, matches the announcement-detail standard used elsewhere ════ */}
      <Sheet open={!!viewTarget} onOpenChange={o => !o && setViewTarget(null)}>
        <SheetContent side="right" className="w-full sm:max-w-[45vw] p-0 flex flex-col gap-0">
          {viewTarget && (() => {
            const col   = AUDIENCE_COL[viewTarget.audience] ?? BLUE;
            const isExp = viewTarget.expires_at && new Date(viewTarget.expires_at) < now;
            const AIcon = AUDIENCE_ICONS[viewTarget.audience] ?? Globe;
            return (
              <>
                <SheetHeader className="px-6 pt-6 pb-5 flex-shrink-0 text-left" style={{ background:"hsl(222 47% 11%)" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12, flexWrap:"wrap" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:6, padding:"4px 10px", borderRadius:20, background:a(col,"0.15"), border:`1px solid ${a(col,"0.3")}` }}>
                      <AIcon style={{ width:11, height:11, color:col }} />
                      <span style={{ fontSize:10.5, fontWeight:700, color:col }}>{AUDIENCE_LABELS[viewTarget.audience]}</span>
                    </div>
                    {viewTarget.is_pinned && (
                      <div style={{ display:"flex", alignItems:"center", gap:5, padding:"4px 10px", borderRadius:20, background:a(AMBER,"0.15"), border:`1px solid ${a(AMBER,"0.3")}` }}>
                        <Pin style={{ width:10, height:10, color:AMBER }} />
                        <span style={{ fontSize:10, fontWeight:700, color:AMBER }}>Сабтшуда</span>
                      </div>
                    )}
                    {isExp && (
                      <div style={{ display:"flex", alignItems:"center", gap:5, padding:"4px 10px", borderRadius:20, background:a(ROSE,"0.15"), border:`1px solid ${a(ROSE,"0.3")}` }}>
                        <AlertCircle style={{ width:10, height:10, color:ROSE }} />
                        <span style={{ fontSize:10, fontWeight:700, color:ROSE }}>Мӯҳлаташ гузашт</span>
                      </div>
                    )}
                    <div style={{ display:"flex", alignItems:"center", gap:5, marginLeft:"auto" }}>
                      <Clock style={{ width:11, height:11, color:"rgba(255,255,255,0.4)" }} />
                      <span style={{ fontSize:11, color:"rgba(255,255,255,0.4)" }}>{new Date(viewTarget.created_at).toLocaleDateString("ru-RU")}</span>
                    </div>
                  </div>
                  <SheetTitle className="text-left" style={{ color:"#fff", fontSize:18, fontWeight:800, margin:0, lineHeight:1.3 }}>
                    {viewTarget.title}
                  </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto" style={{ padding:"20px 22px", background:"hsl(var(--card))" }}>
                  <p style={{ fontSize:13.5, lineHeight:1.9, color:"hsl(var(--foreground))", whiteSpace:"pre-wrap" }}>{viewTarget.body}</p>
                </div>
                <div className="flex-shrink-0" style={{ padding:"12px 22px", borderTop:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)", display:"flex", alignItems:"center", gap:10 }}>
                  <Avatar style={{ width:32, height:32, borderRadius:9 }}>
                    <AvatarFallback style={{ borderRadius:9, background:a(col,"0.1"), fontSize:10, fontWeight:800, color:col }}>
                      {initials(viewTarget.author?.last_name, viewTarget.author?.first_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>{viewTarget.author?.last_name} {viewTarget.author?.first_name}</p>
                    <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>Муаллиф</p>
                  </div>
                </div>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   AnnCard
═══════════════════════════════════════════════════════ */
function AnnCard({ ann, canManage, onView, onEdit, onDelete }: {
  ann:any; canManage:boolean; onView:()=>void; onEdit:()=>void; onDelete:()=>void;
}) {
  const col   = AUDIENCE_COL[ann.audience] ?? BLUE;
  const AIcon = AUDIENCE_ICONS[ann.audience] ?? Globe;
  const isExp = ann.expires_at && new Date(ann.expires_at) < new Date();
  return (
    <div onClick={onView}
      style={{ borderRadius:14, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", cursor:"pointer", overflow:"hidden", display:"flex", flexDirection:"column", opacity:isExp?0.65:1, transition:"border-color 0.15s, box-shadow 0.15s", position:"relative" }}
      onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor=a(col,"0.45"); (e.currentTarget as HTMLDivElement).style.boxShadow=`0 4px 20px ${a(col,"0.1")}`; }}
      onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor="hsl(var(--border))"; (e.currentTarget as HTMLDivElement).style.boxShadow="none"; }}>
      <div style={{ position:"absolute", left:0, top:0, bottom:0, width:3, background:col }} />
      {ann.is_pinned && (
        <div style={{ position:"absolute", top:10, right:10, display:"flex", alignItems:"center", gap:4, padding:"3px 8px", borderRadius:6, background:a(AMBER,"0.12"), border:`1px solid ${a(AMBER,"0.3")}` }}>
          <Pin style={{ width:9, height:9, color:AMBER }} />
          <span style={{ fontSize:9, fontWeight:700, color:AMBER }}>Сабтшуда</span>
        </div>
      )}
      <div style={{ padding:"14px 16px 14px 20px", flex:1, display:"flex", flexDirection:"column" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
          <div style={{ display:"flex", alignItems:"center", gap:5, padding:"3px 9px", borderRadius:20, background:a(col,"0.1"), border:`1px solid ${a(col,"0.2")}` }}>
            <AIcon style={{ width:10, height:10, color:col }} />
            <span style={{ fontSize:10, fontWeight:700, color:col }}>{AUDIENCE_LABELS[ann.audience]}</span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:4 }}>
            <Clock style={{ width:10, height:10, color:"hsl(var(--muted-foreground))" }} />
            <span style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", fontWeight:600 }}>{new Date(ann.created_at).toLocaleDateString("ru-RU")}</span>
          </div>
        </div>
        <h3 style={{ fontSize:14, fontWeight:800, color:"hsl(var(--foreground))", lineHeight:1.35, marginBottom:8 }}>{ann.title}</h3>
        <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", lineHeight:1.65, flex:1, display:"-webkit-box", WebkitLineClamp:3, WebkitBoxOrient:"vertical" as any, overflow:"hidden" }}>
          {ann.body}
        </p>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", paddingTop:12, marginTop:12, borderTop:"1px solid hsl(var(--border)/0.6)" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <Avatar style={{ width:28, height:28, borderRadius:8, flexShrink:0 }}>
              <AvatarFallback style={{ borderRadius:8, background:a(col,"0.1"), fontSize:9, fontWeight:800, color:col }}>
                {initials(ann.author?.last_name, ann.author?.first_name)}
              </AvatarFallback>
            </Avatar>
            <span style={{ fontSize:11.5, fontWeight:700, color:"hsl(var(--foreground))" }}>{ann.author?.last_name} {ann.author?.first_name}</span>
          </div>
          {canManage && (
            <div style={{ display:"flex", gap:4 }} onClick={e => e.stopPropagation()}>
              <button onClick={onEdit}
                style={{ width:28, height:28, borderRadius:7, border:"1px solid hsl(var(--border))", background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                <Pencil style={{ width:11, height:11, color:BLUE }} />
              </button>
              <button onClick={onDelete}
                style={{ width:28, height:28, borderRadius:7, border:"1px solid hsl(var(--border))", background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                <Trash2 style={{ width:11, height:11, color:ROSE }} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
