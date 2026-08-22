import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useConfirm } from "@/components/smart";
import {
  Home, Plus, Edit, Trash2, Search, Users,
  Loader2, Building2, MapPin,
  LayoutGrid, FileText,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const a = (col: string, o: string) => col.replace(")", ` / ${o})`);

const DORM_COLORS = [
  "hsl(217 91% 60%)", "hsl(258 90% 66%)", "hsl(160 84% 39%)",
  "hsl(38 92% 50%)",  "hsl(347 89% 61%)", "hsl(187 85% 45%)",
];

export default function AdminDormitoryPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { confirm, dialog: confirmEl } = useConfirm();

  const [search, setSearch]           = useState("");
  const [formOpen, setFormOpen]       = useState(false);
  const [editingDorm, setEditingDorm] = useState<any | null>(null);
  const [form, setForm]               = useState({ name:"", address:"", total_rooms:0, is_active:true });
  const [saving, setSaving]           = useState(false);

  /* ── Queries ── */
  const { data: dormitories = [], isLoading } = useQuery({
    queryKey: ["admin-dormitories"],
    queryFn: async () => {
      const { data } = await supabase.from("dormitories").select("*").is("deleted_at", null).order("name");
      return data ?? [];
    },
  });

  const dorms = dormitories as any[];
  const dormIds = dorms.map(d => d.id);

  const { data: globalStats = {} } = useQuery({
    queryKey: ["admin-dorm-stats-v2", dormIds],
    enabled: dormIds.length > 0,
    queryFn: async () => {
      const results: Record<string, any> = {};
      const { data: allAllocations } = await supabase
        .from("dorm_allocations")
        .select("bed:dorm_beds(room:dorm_rooms(dormitory_id))")
        .eq("is_active", true);
      dormIds.forEach((id: string) => {
        const residents = (allAllocations ?? []).filter((a: any) => a.bed?.room?.dormitory_id === id).length;
        results[id] = { residents };
      });
      return results;
    },
  });

  const { data: newApplicationsCount = 0 } = useQuery({
    queryKey: ["admin-dorm-new-applications"],
    queryFn: async () => {
      const { count } = await supabase
        .from("dorm_applications")
        .select("id", { count: "exact", head: true })
        .eq("status", "submitted")
        .is("deleted_at", null);
      return count ?? 0;
    },
  });

  const filtered = useMemo(() => dorms.filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    (d.address ?? "").toLowerCase().includes(search.toLowerCase())
  ), [dorms, search]);

  const totalRooms    = dorms.reduce((s, d) => s + (d.total_rooms || 0), 0);
  const totalResidents = Object.values(globalStats as any).reduce((s: any, v: any) => s + v.residents, 0) as number;

  /* ── Mutations ── */
  const saveDorm = async () => {
    if (!form.name.trim()) return toast.error("Номи хобгоҳро дохил кунед");
    setSaving(true);
    try {
      const payload = { name: form.name, address: form.address || null, total_rooms: form.total_rooms || 0, is_active: form.is_active };
      if (editingDorm) await supabase.from("dormitories").update(payload).eq("id", editingDorm.id);
      else await supabase.from("dormitories").insert([payload]);
      setFormOpen(false);
      qc.invalidateQueries({ queryKey: ["admin-dormitories"] });
      toast.success("Хобгоҳ захира шуд");
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const deleteDorm = async (id: string) => {
    if (!await confirm({ title:"Хобгоҳ нест карда шавад?", description:"Тамоми маълумот нест карда мешавад.", destructive:true })) return;
    await supabase.from("dormitories").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin-dormitories"] });
    // (selectedDormId state removed — dormitory selection uses navigation now)
    toast.success("Хобгоҳ нест карда шуд");
  };

  const openAdd  = () => { setEditingDorm(null); setForm({ name:"", address:"", total_rooms:0, is_active:true }); setFormOpen(true); };
  const openEdit = (d: any) => { setEditingDorm(d); setForm({ name:d.name, address:d.address||"", total_rooms:d.total_rooms||0, is_active:d.is_active }); setFormOpen(true); };

  /* ═══════════════════════════ RENDER ══════════════════════════ */
  return (
    <div className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex flex-col"
      style={{ minHeight:"calc(100vh - 56px)", backgroundColor:"hsl(var(--background))" }}>
      {confirmEl}

      {/* ══ HEADER ══ */}
      <div style={{ padding:"20px 24px 0", flexShrink:0 }}>
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:18 }}>
          <div>
            <p style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.12em", color:"hsl(var(--muted-foreground))", marginBottom:5 }}>Идоракунии манзил</p>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ width:36, height:36, borderRadius:10, background:"hsl(217 91% 60% / 0.12)", display:"flex", alignItems:"center", justifyContent:"center" }}>
                <Building2 style={{ width:16, height:16, color:"hsl(217 91% 60%)" }} />
              </div>
              <h1 style={{ fontSize:20, fontWeight:800, color:"hsl(var(--foreground))", letterSpacing:"-0.02em" }}>Хобгоҳҳо</h1>
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <div style={{ position:"relative" }}>
              <Search style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ҷустуҷӯи хобгоҳ..."
                style={{ height:36, paddingLeft:32, paddingRight:12, width:200, borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--card))", fontSize:12.5, color:"hsl(var(--foreground))", outline:"none" }} />
            </div>
            <button onClick={openAdd}
              style={{ display:"flex", alignItems:"center", gap:6, padding:"8px 14px", borderRadius:9, background:"hsl(217 91% 60%)", color:"#fff", border:"none", cursor:"pointer", fontSize:12, fontWeight:700 }}>
              <Plus style={{ width:13, height:13 }} /> Хобгоҳи нав
            </button>
          </div>
        </div>

        {/* ── KPI strip ── */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10, marginBottom:20 }}>
          {[
            { label:"Хобгоҳҳо",          value:dorms.length,    col:"hsl(217 91% 60%)", icon:Home       },
            { label:"Ҳуҷраҳо",           value:totalRooms,      col:"hsl(38 92% 50%)",  icon:LayoutGrid },
            { label:"Иқоматкунандагон",  value:totalResidents,  col:"hsl(258 90% 66%)", icon:Users      },
            { label:"Дархостҳои нав",    value:newApplicationsCount,  col:"hsl(347 89% 61%)", icon:FileText },
          ].map(s => (
            <div key={s.label} style={{ padding:"12px 14px", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ width:34, height:34, borderRadius:9, flexShrink:0, background:a(s.col,"0.1"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                <s.icon style={{ width:15, height:15, color:s.col }} />
              </div>
              <div>
                <p style={{ fontSize:22, fontWeight:800, color:"hsl(var(--foreground))", lineHeight:1 }}>{s.value}</p>
                <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", marginTop:3, fontWeight:600 }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ══ DORM GRID ══ */}
      <div style={{ flex:1, padding:"0 24px 32px" }}>
        {isLoading ? (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))", gap:10 }}>
            {[1,2,3,4,5,6].map(i => (
              <div key={i} style={{ height:150, borderRadius:12, background:"hsl(var(--muted))" }} className="animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding:"64px", textAlign:"center", borderRadius:14, background:"hsl(var(--card))", border:"2px dashed hsl(var(--border))" }}>
            <Home style={{ width:32, height:32, color:"hsl(var(--border))", margin:"0 auto 10px" }} />
            <p style={{ fontSize:13, color:"hsl(var(--muted-foreground))", fontWeight:600 }}>Хобгоҳе ёфт нашуд</p>
          </div>
        ) : (
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))", gap:10 }}>
            {filtered.map((d: any, idx: number) => {
              const col = DORM_COLORS[idx % DORM_COLORS.length];
              const res = (globalStats as any)[d.id]?.residents ?? 0;
              return (
                <div key={d.id} onClick={() => navigate(`/super-admin/dormitory/${d.id}`)}
                  style={{ borderRadius:12, background:"hsl(var(--card))", border:"1.5px solid hsl(var(--border))",
                    cursor:"pointer", overflow:"hidden", transition:"border-color 0.15s, box-shadow 0.15s" }}
                  onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor=a(col,"0.5"); (e.currentTarget as HTMLDivElement).style.boxShadow=`0 0 0 3px ${a(col,"0.08")}`; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor="hsl(var(--border))"; (e.currentTarget as HTMLDivElement).style.boxShadow="none"; }}>
                  <div style={{ height:4, background:col }} />
                  <div style={{ padding:"14px 16px" }}>
                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
                      <div style={{ width:32, height:32, borderRadius:9, background:a(col,"0.1"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                        <Home style={{ width:14, height:14, color:col }} />
                      </div>
                      <div style={{ display:"flex", alignItems:"center", gap:5 }}>
                        <div style={{ width:5, height:5, borderRadius:"50%", background:d.is_active?"hsl(160 84% 39%)":"hsl(var(--border))" }} />
                        <span style={{ fontSize:10, fontWeight:700, color:d.is_active?"hsl(160 84% 39%)":"hsl(var(--muted-foreground))" }}>
                          {d.is_active ? "Фаъол" : "Бандшуда"}
                        </span>
                      </div>
                    </div>
                    <h3 style={{ fontSize:14, fontWeight:800, color:"hsl(var(--foreground))", marginBottom:4, lineHeight:1.3 }}>{d.name}</h3>
                    {d.address && (
                      <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))", display:"flex", alignItems:"center", gap:4, marginBottom:10 }}>
                        <MapPin style={{ width:10, height:10, flexShrink:0 }} />
                        <span className="truncate">{d.address}</span>
                      </p>
                    )}
                    <div style={{ display:"flex", gap:12, paddingTop:10, borderTop:"1px solid hsl(var(--border)/0.6)" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:5 }}>
                        <LayoutGrid style={{ width:11, height:11, color:col }} />
                        <span style={{ fontSize:11, fontWeight:700, color:"hsl(var(--foreground))" }}>{d.total_rooms||0} ҳуҷра</span>
                      </div>
                      <div style={{ display:"flex", alignItems:"center", gap:5 }}>
                        <Users style={{ width:11, height:11, color:"hsl(258 90% 66%)" }} />
                        <span style={{ fontSize:11, fontWeight:700, color:"hsl(var(--foreground))" }}>{res} нафар</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ══ ADD / EDIT DIALOG ══ */}
      <Dialog open={formOpen} onOpenChange={v => { setFormOpen(v); }}>
        <DialogContent className="max-w-sm p-0 overflow-hidden [&>button]:hidden"
          style={{ borderRadius:14, border:"1px solid hsl(var(--border))" }}>
          <div style={{ backgroundColor:"hsl(222 47% 11%)", padding:"15px 20px", display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ width:30, height:30, borderRadius:8, background:"hsl(217 91% 60% / 0.2)", display:"flex", alignItems:"center", justifyContent:"center" }}>
              {editingDorm ? <Edit style={{ width:13, height:13, color:"hsl(217 91% 80%)" }} /> : <Plus style={{ width:13, height:13, color:"hsl(217 91% 80%)" }} />}
            </div>
            <DialogTitle style={{ color:"#fff", fontSize:14, fontWeight:800, margin:0 }}>
              {editingDorm ? "Таҳрири хобгоҳ" : "Хобгоҳи нав"}
            </DialogTitle>
          </div>
          <div style={{ padding:"18px 20px", display:"flex", flexDirection:"column", gap:13, background:"hsl(var(--card))" }}>
            <div>
              <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>
                Номи хобгоҳ *
              </Label>
              <Input value={form.name} onChange={e => setForm({...form, name:e.target.value})}
                placeholder="Масалан: Хобгоҳи №1"
                style={{ height:38, fontSize:13, fontWeight:600 }} />
            </div>
            <div>
              <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>
                Суроға
              </Label>
              <Input value={form.address} onChange={e => setForm({...form, address:e.target.value})}
                placeholder="Кӯчаи..."
                style={{ height:38, fontSize:13 }} />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
              <div>
                <Label style={{ fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))", display:"block", marginBottom:5 }}>
                  Ҳуҷраҳо
                </Label>
                <Input type="number" value={form.total_rooms} onChange={e => setForm({...form, total_rooms:Number(e.target.value)})}
                  style={{ height:38, fontSize:13, fontWeight:600 }} />
              </div>
              <div style={{ display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
                <button onClick={() => setForm({...form, is_active:!form.is_active})}
                  style={{ height:38, borderRadius:9, fontSize:12, fontWeight:700, cursor:"pointer", border:"none", transition:"all 0.15s",
                    background: form.is_active ? "hsl(160 84% 39%)" : "hsl(var(--muted))",
                    color: form.is_active ? "#fff" : "hsl(var(--muted-foreground))" }}>
                  {form.is_active ? "✓ Фаъол" : "Ғайрифаъол"}
                </button>
              </div>
            </div>
          </div>
          <div style={{ padding:"13px 20px", borderTop:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)", display:"flex", gap:8 }}>
            <button onClick={() => setFormOpen(false)}
              style={{ flex:1, height:38, borderRadius:9, fontSize:13, fontWeight:700, cursor:"pointer", border:"1px solid hsl(var(--border))", background:"hsl(var(--background))", color:"hsl(var(--foreground))" }}>
              Бекор
            </button>
            <button onClick={saveDorm} disabled={saving}
              style={{ flex:2, height:38, borderRadius:9, fontSize:13, fontWeight:800, cursor:"pointer", border:"none", background:"hsl(217 91% 60%)", color:"#fff", display:"inline-flex", alignItems:"center", justifyContent:"center", gap:6, opacity:saving?0.6:1 }}>
              {saving ? <><Loader2 style={{ width:14, height:14 }} className="animate-spin" /> Захира...</> : "Захира кардан"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
