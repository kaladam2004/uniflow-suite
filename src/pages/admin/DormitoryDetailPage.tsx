import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft, Building2, Home, Users, BedDouble,
  FileText, ChevronRight, ArrowUpRight, X,
  CheckCircle, Clock, Search, AlertCircle, Activity,
  CreditCard, MapPin,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { initials } from "@/lib/utils";
import { calcOccupancyRate } from "@/lib/dormitory";

const DORM_COLORS = [
  "hsl(217 91% 60%)", "hsl(258 90% 66%)", "hsl(160 84% 39%)",
  "hsl(38 92% 50%)",  "hsl(347 89% 61%)", "hsl(187 85% 45%)",
];
const a = (col: string, o: string) => col.replace(")", ` / ${o})`);

type DormTab = "dashboard" | "floors" | "rooms" | "beds" | "residents" | "applications" | "payments";

const TABS: { id: DormTab; label: string; icon: React.ElementType }[] = [
  { id: "dashboard",    label: "Dashboard",  icon: Activity   },
  { id: "floors",       label: "Ошёнаҳо",    icon: Building2  },
  { id: "rooms",        label: "Ҳуҷраҳо",    icon: Home       },
  { id: "beds",         label: "Катҳо",       icon: BedDouble  },
  { id: "residents",    label: "Сокинон",     icon: Users      },
  { id: "applications", label: "Дархостҳо",  icon: FileText   },
  { id: "payments",     label: "Пардохтҳо",  icon: CreditCard },
];

export default function DormitoryDetailPage() {
  const { id }   = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [dorm,         setDorm]         = useState<any>(null);
  const [dormIdx,      setDormIdx]      = useState(0);
  const [rooms,        setRooms]        = useState<any[]>([]);
  const [beds,         setBeds]         = useState<any[]>([]);
  const [residents,    setResidents]    = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [tab,          setTab]          = useState<DormTab>("dashboard");
  const [roomSearch,   setRoomSearch]   = useState("");
  const [resSearch,    setResSearch]    = useState("");
  const [selectedRoom, setSelectedRoom] = useState<any>(null);

  const col = DORM_COLORS[dormIdx % DORM_COLORS.length];

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      /* 1. Dorm info — fetch by ID only, no deleted_at filter to avoid false redirect */
      const [{ data: dormData }, { data: allDorms }] = await Promise.all([
        supabase.from("dormitories").select("*").eq("id", id).maybeSingle(),
        supabase.from("dormitories").select("id").order("name"),
      ]);
      if (!dormData) { navigate("/super-admin/dormitory"); return; }
      setDorm(dormData);
      const idx = (allDorms ?? []).findIndex((d: any) => d.id === id);
      setDormIdx(idx >= 0 ? idx : 0);

      /* 2. Rooms — dorm_rooms has no deleted_at column */
      const { data: roomData } = await supabase
        .from("dorm_rooms")
        .select("*, dorm_beds(id, bed_number, status)")
        .eq("dormitory_id", id)
        .order("floor")
        .order("room_number");
      setRooms(roomData ?? []);

      const roomIds = (roomData ?? []).map((r: any) => r.id);

      if (roomIds.length > 0) {
        /* 3. Beds flat list with room info */
        const { data: bedData } = await supabase
          .from("dorm_beds")
          .select("*, room:dorm_rooms(room_number, floor, dormitory_id)")
          .in("room_id", roomIds)
          .order("bed_number");
        setBeds(bedData ?? []);

        const bedIds = (bedData ?? []).map((b: any) => b.id);

        /* 4. Active allocations — FK-hint joins for reliable profile fetch */
        if (bedIds.length > 0) {
          const { data: allocData } = await supabase
            .from("dorm_allocations")
            .select(`
              id, bed_id, student_id, is_active, start_date,
              student:students!dorm_allocations_student_id_fkey(
                id, student_id_number, user_id,
                profile:profiles!students_profile_fkey(first_name, last_name)
              ),
              bed:dorm_beds!dorm_allocations_bed_id_fkey(
                id, bed_number,
                room:dorm_rooms!dorm_beds_room_id_fkey(room_number, floor)
              )
            `)
            .in("bed_id", bedIds)
            .eq("is_active", true);
          setResidents(allocData ?? []);
        }
      }

      /* 5. Applications — has deleted_at, FK-hint join */
      const { data: appData } = await supabase
        .from("dorm_applications")
        .select(`
          id, status, created_at, preferred_dormitory_id,
          student:students!dorm_applications_student_id_fkey(
            id, student_id_number, user_id,
            profile:profiles!students_profile_fkey(first_name, last_name)
          )
        `)
        .eq("status", "submitted")
        .is("deleted_at", null);
      setApplications((appData ?? []).filter(
        (ap: any) => !ap.preferred_dormitory_id || ap.preferred_dormitory_id === id
      ));

    } catch (e: any) {
      toast.error(e.message || "Хато ҳангоми боргузорӣ");
    } finally { setLoading(false); }
  }, [id, navigate]);

  useEffect(() => { void load(); }, [load]);

  /* ── Derived ── */
  const floors       = useMemo(() => [...new Set(rooms.map(r => r.floor))].sort((x, y) => Number(x) - Number(y)), [rooms]);
  const totalBeds    = beds.length;
  const occupiedBeds = beds.filter(b => b.status === "occupied").length;
  const freeBeds     = beds.filter(b => b.status === "free").length;
  const occupancy    = calcOccupancyRate(occupiedBeds, totalBeds);
  const occCol       = occupancy >= 80 ? "hsl(347 89% 61%)" : occupancy >= 50 ? "hsl(38 92% 50%)" : "hsl(160 84% 39%)";

  const filteredRooms = useMemo(() => {
    if (!roomSearch.trim()) return rooms;
    const q = roomSearch.toLowerCase();
    return rooms.filter(r => String(r.room_number).includes(q) || String(r.floor).includes(q));
  }, [rooms, roomSearch]);

  const filteredRes = useMemo(() => {
    if (!resSearch.trim()) return residents;
    const q = resSearch.toLowerCase();
    return residents.filter(r => {
      const p    = r.student?.profile;
      const name = `${p?.last_name ?? ""} ${p?.first_name ?? ""}`.toLowerCase();
      return name.includes(q) || (r.student?.student_id_number ?? "").toLowerCase().includes(q);
    });
  }, [residents, resSearch]);

  const roomBeds    = useMemo(() => selectedRoom ? beds.filter(b => b.room_id === selectedRoom.id) : [], [beds, selectedRoom]);
  const getResident = (bedId: string) => residents.find(r => r.bed_id === bedId);

  const residentName = (r: any): string | null => {
    const p = r?.student?.profile;
    return p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() || null : null;
  };
  const goToStudent = (r: any) => {
    const sid = r?.student?.id ?? r?.student_id;
    if (sid) navigate(`/super-admin/students/${sid}`);
  };

  /* ── Loading ── */
  if (loading) return (
    <div className="w-full space-y-4">
      {[36, 90, 200].map(h => (
        <div key={h} style={{ height:h, borderRadius:12, background:"hsl(var(--muted))" }} className="animate-pulse" />
      ))}
    </div>
  );
  if (!dorm) return null;

  /* ═══════════════════════════ RENDER ════════════════════════ */
  return (
    <div className="w-full space-y-5">

      {/* Breadcrumb */}
      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
        <button onClick={() => navigate("/super-admin/dormitory")}
          style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 10px", borderRadius:9, border:"none", background:"transparent", cursor:"pointer", fontSize:12.5, fontWeight:600, color:"hsl(var(--muted-foreground))" }}
          onMouseEnter={e => (e.currentTarget as HTMLButtonElement).style.background="hsl(var(--muted)/0.4)"}
          onMouseLeave={e => (e.currentTarget as HTMLButtonElement).style.background="transparent"}>
          <ArrowLeft style={{ width:14, height:14 }} /> Хобгоҳҳо
        </button>
        <ChevronRight style={{ width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
        <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>{dorm.name}</span>
      </div>

      {/* Dorm Header */}
      <div style={{ padding:"18px 22px", borderRadius:16, background:"hsl(var(--card))", border:`1px solid ${a(col,"0.35")}`, boxShadow:`0 2px 24px ${a(col,"0.07")}` }}>
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:16, flexWrap:"wrap" }}>
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            <div style={{ width:52, height:52, borderRadius:15, background:a(col,"0.12"), display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, border:`1px solid ${a(col,"0.2")}` }}>
              <Building2 style={{ width:22, height:22, color:col }} />
            </div>
            <div>
              <h1 style={{ fontSize:21, fontWeight:800, color:"hsl(var(--foreground))", letterSpacing:"-0.02em" }}>{dorm.name}</h1>
              {dorm.address && (
                <p style={{ fontSize:12.5, color:"hsl(var(--muted-foreground))", marginTop:4, display:"flex", alignItems:"center", gap:4 }}>
                  <MapPin style={{ width:11, height:11 }} /> {dorm.address}
                </p>
              )}
              <div style={{ display:"flex", alignItems:"center", gap:10, marginTop:7, flexWrap:"wrap" }}>
                <div style={{ display:"flex", alignItems:"center", gap:5 }}>
                  <div style={{ width:6, height:6, borderRadius:"50%", background:dorm.is_active?"hsl(160 84% 39%)":"hsl(var(--border))" }} />
                  <span style={{ fontSize:11, fontWeight:700, color:dorm.is_active?"hsl(160 84% 39%)":"hsl(var(--muted-foreground))" }}>
                    {dorm.is_active ? "Фаъол" : "Бандшуда"}
                  </span>
                </div>
                {[`${floors.length} ошёна`, `${rooms.length} ҳуҷра`, `${totalBeds} кат`, `${residents.length} сокин`].map(s => (
                  <span key={s} style={{ fontSize:11, color:"hsl(var(--muted-foreground))", display:"flex", alignItems:"center", gap:4 }}>
                    <span style={{ color:"hsl(var(--border))" }}>·</span> {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div style={{ textAlign:"right", flexShrink:0 }}>
            <p style={{ fontSize:32, fontWeight:800, color:occCol, lineHeight:1 }}>{occupancy}%</p>
            <p style={{ fontSize:11, fontWeight:600, color:"hsl(var(--muted-foreground))", marginTop:3 }}>Машғулӣ</p>
            <div style={{ height:5, width:80, borderRadius:3, background:"hsl(var(--muted)/0.5)", marginTop:6, marginLeft:"auto" }}>
              <div style={{ height:"100%", borderRadius:3, background:occCol, width:`${occupancy}%`, minWidth:occupancy>0?5:0 }} />
            </div>
          </div>
        </div>
      </div>

      {/* Stats strip */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10 }}>
        {[
          { label:"Ошёнаҳо", value:floors.length,   col:"hsl(217 91% 60%)", icon:Building2 },
          { label:"Ҳуҷраҳо", value:rooms.length,    col:"hsl(258 90% 66%)", icon:Home      },
          { label:"Катҳо",    value:totalBeds,        col:"hsl(38 92% 50%)",  icon:BedDouble },
          { label:"Сокинон",  value:residents.length, col:"hsl(160 84% 39%)", icon:Users     },
        ].map(s => (
          <div key={s.label} style={{ padding:"12px 16px", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:34, height:34, borderRadius:9, background:a(s.col,"0.1"), display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              <s.icon style={{ width:14, height:14, color:s.col }} />
            </div>
            <div>
              <p style={{ fontSize:22, fontWeight:800, color:"hsl(var(--foreground))", lineHeight:1 }}>{s.value}</p>
              <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", fontWeight:600, marginTop:3 }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tab Bar */}
      <div style={{ display:"flex", alignItems:"center", background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", borderRadius:12, padding:5, gap:2, overflowX:"auto" }}>
        {TABS.map(t => {
          const active = tab === t.id;
          const TIcon  = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ display:"flex", alignItems:"center", gap:6, padding:"7px 13px", borderRadius:8, border:"none", cursor:"pointer", flexShrink:0,
                background: active ? a(col,"0.1") : "transparent", color: active ? col : "hsl(var(--muted-foreground))", transition:"background 0.12s" }}>
              <TIcon style={{ width:13, height:13 }} />
              <span style={{ fontSize:12.5, fontWeight:700, whiteSpace:"nowrap" }}>{t.label}</span>
              {t.id === "applications" && applications.length > 0 && (
                <span style={{ fontSize:9.5, fontWeight:800, padding:"1px 5px", borderRadius:4, background:a("hsl(347 89% 61%)","0.15"), color:"hsl(347 89% 61%)" }}>
                  {applications.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ════ DASHBOARD ════ */}
      {tab === "dashboard" && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
            <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.25)" }}>
              <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Машғулияти ошёна</span>
            </div>
            <div style={{ padding:"14px 16px", display:"flex", flexDirection:"column", gap:11 }}>
              {floors.length === 0 ? (
                <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))", textAlign:"center" }}>Ошёна мавҷуд нест</p>
              ) : floors.map(floor => {
                const fRooms = rooms.filter(r => r.floor === floor);
                const fBeds  = beds.filter(b => fRooms.some(r => r.id === b.room_id));
                const occ    = fBeds.filter(b => b.status === "occupied").length;
                const pct    = Math.round(occ / Math.max(fBeds.length, 1) * 100);
                const fc     = pct >= 80 ? "hsl(347 89% 61%)" : pct >= 50 ? "hsl(38 92% 50%)" : "hsl(160 84% 39%)";
                return (
                  <div key={floor}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                        <div style={{ width:20, height:20, borderRadius:6, background:a(col,"0.1"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                          <span style={{ fontSize:10, fontWeight:800, color:col }}>{floor}</span>
                        </div>
                        <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))" }}>{floor}-ошёна</span>
                        <span style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>({fRooms.length} ҳуҷра)</span>
                      </div>
                      <span style={{ fontSize:11, fontWeight:700, color:fc }}>{occ}/{fBeds.length} · {pct}%</span>
                    </div>
                    <div style={{ height:6, borderRadius:3, background:"hsl(var(--muted)/0.5)" }}>
                      <div style={{ height:"100%", borderRadius:3, width:`${pct}%`, minWidth:pct>0?6:0, background:fc }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
            <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.25)", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
              <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Сокинони охирин</span>
              <button onClick={() => setTab("residents")} style={{ fontSize:11, fontWeight:700, color:col, border:"none", background:"none", cursor:"pointer" }}>
                Ҳама {residents.length}
              </button>
            </div>
            {residents.length === 0 ? (
              <div style={{ padding:"32px", textAlign:"center" }}>
                <Users style={{ width:24, height:24, color:"hsl(var(--border))", margin:"0 auto 8px" }} />
                <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))" }}>Сокин мавҷуд нест</p>
              </div>
            ) : residents.slice(0, 6).map((r, idx) => {
              const name = residentName(r) ?? "—";
              const p    = r.student?.profile;
              return (
                <div key={r.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 16px", borderBottom:idx<5?"1px solid hsl(var(--border)/0.5)":"none" }}>
                  <Avatar style={{ width:30, height:30, borderRadius:8, flexShrink:0 }}>
                    <AvatarFallback style={{ borderRadius:8, background:a(col,"0.1"), fontSize:10, fontWeight:800, color:col }}>
                      {initials(p?.last_name, p?.first_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div style={{ flex:1, minWidth:0 }}>
                    <p className="truncate" style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>{name}</p>
                    <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>Ҳ-{r.bed?.room?.room_number ?? "—"}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {applications.length > 0 && (
            <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(38 92% 50% / 0.4)", overflow:"hidden", gridColumn:"1/-1" }}>
              <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(38 92% 50% / 0.05)", display:"flex", alignItems:"center", gap:7 }}>
                <AlertCircle style={{ width:13, height:13, color:"hsl(38 92% 50%)" }} />
                <span style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>Дархостҳои кушода — {applications.length}</span>
                <button onClick={() => setTab("applications")} style={{ marginLeft:"auto", fontSize:11, fontWeight:700, color:col, border:"none", background:"none", cursor:"pointer" }}>
                  Дидан →
                </button>
              </div>
              <div style={{ padding:"10px 16px", display:"flex", flexDirection:"column", gap:6 }}>
                {applications.slice(0, 3).map(ap => {
                  const p    = ap.student?.profile;
                  const name = p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() : "—";
                  return (
                    <div key={ap.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px", borderRadius:9, background:"hsl(var(--muted)/0.3)" }}>
                      <Clock style={{ width:12, height:12, color:"hsl(38 92% 50%)", flexShrink:0 }} />
                      <span style={{ fontSize:12.5, fontWeight:600, color:"hsl(var(--foreground))", flex:1 }}>{name}</span>
                      <span style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>{new Date(ap.created_at).toLocaleDateString("ru-RU")}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════ FLOORS ════ */}
      {tab === "floors" && (
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          {floors.length === 0 ? (
            <div style={{ padding:"56px", textAlign:"center", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
              <Building2 style={{ width:28, height:28, color:"hsl(var(--border))", margin:"0 auto 8px" }} />
              <p style={{ fontSize:13, color:"hsl(var(--muted-foreground))" }}>Ошёна мавҷуд нест</p>
            </div>
          ) : floors.map(floor => {
            const floorRooms = rooms.filter(r => r.floor === floor);
            return (
              <div key={floor} style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
                <div style={{ padding:"10px 16px", borderBottom:"1px solid hsl(var(--border))", background:a(col,"0.05"), display:"flex", alignItems:"center", gap:10 }}>
                  <div style={{ width:28, height:28, borderRadius:8, background:a(col,"0.12"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                    <span style={{ fontSize:12, fontWeight:800, color:col }}>{floor}</span>
                  </div>
                  <span style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))" }}>{floor}-ошёна</span>
                  <span style={{ fontSize:11, color:"hsl(var(--muted-foreground))" }}>— {floorRooms.length} ҳуҷра</span>
                </div>
                <div style={{ padding:"12px 16px", display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(120px,1fr))", gap:8 }}>
                  {floorRooms.map(room => {
                    const rb  = (room.dorm_beds ?? []) as any[];
                    const occ = rb.filter((b: any) => b.status === "occupied").length;
                    const pct = Math.round(occ / Math.max(rb.length, 1) * 100);
                    const rc  = pct === 100 ? "hsl(347 89% 61%)" : pct >= 50 ? "hsl(38 92% 50%)" : "hsl(160 84% 39%)";
                    return (
                      <div key={room.id} onClick={() => setSelectedRoom(room)}
                        style={{ padding:"10px 12px", borderRadius:10, background:"hsl(var(--background))", border:"1px solid hsl(var(--border))", cursor:"pointer", transition:"border-color 0.12s" }}
                        onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor=a(col,"0.4")}
                        onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor="hsl(var(--border))"}>
                        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                          <span style={{ fontSize:14, fontWeight:800, color:"hsl(var(--foreground))" }}>{room.room_number}</span>
                          <div style={{ width:6, height:6, borderRadius:"50%", background:rc, marginTop:4 }} />
                        </div>
                        <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", marginBottom:6 }}>{occ}/{rb.length} кат</p>
                        <div style={{ height:3, borderRadius:2, background:"hsl(var(--muted)/0.5)" }}>
                          <div style={{ height:"100%", borderRadius:2, background:rc, width:`${pct}%`, minWidth:pct>0?3:0 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ════ ROOMS ════ */}
      {tab === "rooms" && (
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ position:"relative", flex:1, maxWidth:280 }}>
              <Search style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
              <input value={roomSearch} onChange={e => setRoomSearch(e.target.value)} placeholder="Рақами ҳуҷра ё ошёна..."
                style={{ width:"100%", height:34, paddingLeft:32, paddingRight:10, borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)", fontSize:12.5, color:"hsl(var(--foreground))", outline:"none" }} />
            </div>
            <span style={{ fontSize:12, color:"hsl(var(--muted-foreground))", fontWeight:600 }}>{filteredRooms.length} ҳуҷра</span>
          </div>
          {filteredRooms.length === 0 ? (
            <div style={{ padding:"40px", textAlign:"center", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
              <Home style={{ width:28, height:28, color:"hsl(var(--border))", margin:"0 auto 8px" }} />
              <p style={{ fontSize:13, color:"hsl(var(--muted-foreground))" }}>Ҳуҷра ёфт нашуд</p>
            </div>
          ) : (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(170px,1fr))", gap:9 }}>
              {filteredRooms.map(room => {
                const rb  = (room.dorm_beds ?? []) as any[];
                const occ = rb.filter((b: any) => b.status === "occupied").length;
                const fr  = rb.filter((b: any) => b.status === "free").length;
                const pct = Math.round(occ / Math.max(rb.length, 1) * 100);
                const rc  = pct === 100 ? "hsl(347 89% 61%)" : pct >= 50 ? "hsl(38 92% 50%)" : "hsl(160 84% 39%)";
                return (
                  <div key={room.id} onClick={() => setSelectedRoom(room)}
                    style={{ padding:"14px", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", cursor:"pointer", transition:"border-color 0.15s" }}
                    onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor=a(col,"0.45")}
                    onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor="hsl(var(--border))"}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:9 }}>
                      <div style={{ width:32, height:32, borderRadius:9, background:a(col,"0.1"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                        <span style={{ fontSize:13, fontWeight:800, color:col }}>{room.room_number}</span>
                      </div>
                      <span style={{ fontSize:10, fontWeight:700, padding:"2px 7px", borderRadius:5, background:a(rc,"0.1"), color:rc, alignSelf:"flex-start" }}>{pct}%</span>
                    </div>
                    <p style={{ fontSize:11, fontWeight:600, color:"hsl(var(--muted-foreground))", marginBottom:5 }}>{room.floor}-ошёна</p>
                    <div style={{ display:"flex", gap:8, marginBottom:8 }}>
                      <span style={{ fontSize:11, fontWeight:700, color:"hsl(347 89% 61%)" }}>{occ} банд</span>
                      <span style={{ fontSize:11, fontWeight:700, color:"hsl(160 84% 39%)" }}>{fr} холӣ</span>
                    </div>
                    <div style={{ height:4, borderRadius:2, background:"hsl(var(--muted)/0.5)" }}>
                      <div style={{ height:"100%", borderRadius:2, background:rc, width:`${pct}%`, minWidth:pct>0?4:0 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ════ BEDS ════ */}
      {tab === "beds" && (
        <div style={{ borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", overflow:"hidden" }}>
          <div style={{ display:"grid", gridTemplateColumns:"70px 80px 80px 1fr 90px", padding:"8px 16px", borderBottom:"1px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)" }}>
            {["Кат","Ҳуҷра","Ошёна","Сокин","Ҳолат"].map(h => (
              <span key={h} style={{ fontSize:9.5, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em", color:"hsl(var(--muted-foreground))" }}>{h}</span>
            ))}
          </div>
          {beds.length === 0 ? (
            <div style={{ padding:"36px", textAlign:"center" }}>
              <BedDouble style={{ width:24, height:24, color:"hsl(var(--border))", margin:"0 auto 8px" }} />
              <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))" }}>Катҳо мавҷуд нестанд</p>
            </div>
          ) : beds.map((bed, idx) => {
            const res  = getResident(bed.id);
            const name = residentName(res) ?? null;
            const sc   = bed.status === "occupied" ? "hsl(347 89% 61%)" : bed.status === "free" ? "hsl(160 84% 39%)" : "hsl(38 92% 50%)";
            const sl   = bed.status === "occupied" ? "Банд" : bed.status === "free" ? "Холӣ" : "Захира";
            return (
              <div key={bed.id} style={{ display:"grid", gridTemplateColumns:"70px 80px 80px 1fr 90px", padding:"9px 16px",
                borderBottom:idx<beds.length-1?"1px solid hsl(var(--border)/0.5)":"none", alignItems:"center" }}>
                <span style={{ fontSize:13, fontWeight:800, color:col }}>#{bed.bed_number ?? idx+1}</span>
                <span style={{ fontSize:12, fontWeight:600, color:"hsl(var(--foreground))" }}>{bed.room?.room_number ?? "—"}</span>
                <span style={{ fontSize:12, color:"hsl(var(--muted-foreground))" }}>{bed.room?.floor ?? "—"}</span>
                <span style={{ fontSize:12.5, fontWeight:name?700:400, color:name?"hsl(var(--foreground))":"hsl(var(--muted-foreground))" }}>
                  {name ?? "Холӣ"}
                </span>
                <span style={{ fontSize:10.5, fontWeight:700, padding:"3px 8px", borderRadius:6, background:a(sc,"0.1"), color:sc, display:"inline-block" }}>{sl}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* ════ RESIDENTS ════ */}
      {tab === "residents" && (
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ position:"relative", flex:1, maxWidth:300 }}>
              <Search style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", width:13, height:13, color:"hsl(var(--muted-foreground))" }} />
              <input value={resSearch} onChange={e => setResSearch(e.target.value)} placeholder="Ном ё рақами донишҷӯ..."
                style={{ width:"100%", height:34, paddingLeft:32, paddingRight:10, borderRadius:9, border:"1.5px solid hsl(var(--border))", background:"hsl(var(--muted)/0.3)", fontSize:12.5, color:"hsl(var(--foreground))", outline:"none" }} />
            </div>
            <span style={{ fontSize:12, color:"hsl(var(--muted-foreground))", fontWeight:600 }}>{filteredRes.length} / {residents.length}</span>
          </div>
          {filteredRes.length === 0 ? (
            <div style={{ padding:"40px", textAlign:"center", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
              <Users style={{ width:28, height:28, color:"hsl(var(--border))", margin:"0 auto 8px" }} />
              <p style={{ fontSize:13, color:"hsl(var(--muted-foreground))" }}>Сокин мавҷуд нест</p>
            </div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {filteredRes.map(r => {
                const p    = r.student?.profile;
                const name = residentName(r) ?? "—";
                const room = r.bed?.room;
                return (
                  <div key={r.id}
                    style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 14px", borderRadius:11, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))", cursor:"pointer", transition:"border-color 0.12s" }}
                    onClick={() => goToStudent(r)}
                    onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor=a(col,"0.4")}
                    onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor="hsl(var(--border))"}>
                    <Avatar style={{ width:36, height:36, borderRadius:10, flexShrink:0 }}>
                      <AvatarFallback style={{ borderRadius:10, background:a(col,"0.1"), fontSize:11, fontWeight:800, color:col }}>
                        {initials(p?.last_name, p?.first_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div style={{ flex:1, minWidth:0 }}>
                      <p className="truncate" style={{ fontSize:13.5, fontWeight:700, color:"hsl(var(--foreground))" }}>{name}</p>
                      <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))", marginTop:2 }}>{r.student?.student_id_number ?? ""}</p>
                    </div>
                    <div style={{ textAlign:"right", flexShrink:0 }}>
                      <p style={{ fontSize:12, fontWeight:700, color:"hsl(var(--foreground))" }}>Ҳ-{room?.room_number ?? "—"}</p>
                      <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))" }}>{room?.floor ?? "—"}-ошёна</p>
                    </div>
                    <ArrowUpRight style={{ width:13, height:13, color:"hsl(var(--muted-foreground))", flexShrink:0 }} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ════ APPLICATIONS ════ */}
      {tab === "applications" && (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {applications.length === 0 ? (
            <div style={{ padding:"48px", textAlign:"center", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
              <FileText style={{ width:28, height:28, color:"hsl(var(--border))", margin:"0 auto 8px" }} />
              <p style={{ fontSize:13, color:"hsl(var(--muted-foreground))" }}>Дархости кушода мавҷуд нест</p>
            </div>
          ) : applications.map(ap => {
            const p    = ap.student?.profile;
            const name = p ? `${p.last_name ?? ""} ${p.first_name ?? ""}`.trim() : "—";
            return (
              <div key={ap.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"11px 14px", borderRadius:11, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
                <Avatar style={{ width:36, height:36, borderRadius:10, flexShrink:0 }}>
                  <AvatarFallback style={{ borderRadius:10, background:"hsl(38 92% 50% / 0.1)", fontSize:11, fontWeight:800, color:"hsl(38 92% 50%)" }}>
                    {initials(p?.last_name, p?.first_name)}
                  </AvatarFallback>
                </Avatar>
                <div style={{ flex:1, minWidth:0 }}>
                  <p className="truncate" style={{ fontSize:13.5, fontWeight:700, color:"hsl(var(--foreground))" }}>{name}</p>
                  <p style={{ fontSize:11, color:"hsl(var(--muted-foreground))", marginTop:2 }}>
                    {new Date(ap.created_at).toLocaleDateString("ru-RU")} · {ap.student?.student_id_number}
                  </p>
                </div>
                <span style={{ fontSize:10.5, fontWeight:700, padding:"3px 9px", borderRadius:6, background:"hsl(38 92% 50% / 0.1)", color:"hsl(38 92% 50%)", flexShrink:0 }}>
                  Дар интизор
                </span>
                <div style={{ display:"flex", gap:6 }}>
                  <button style={{ padding:"5px 10px", borderRadius:7, border:"1px solid hsl(var(--border))", background:"transparent", cursor:"pointer", fontSize:11, fontWeight:700, color:"hsl(var(--muted-foreground))" }}>
                    Дидан
                  </button>
                  <button style={{ padding:"5px 10px", borderRadius:7, border:"none", background:"hsl(160 84% 39%)", cursor:"pointer", fontSize:11, fontWeight:700, color:"#fff", display:"flex", alignItems:"center", gap:4 }}>
                    <CheckCircle style={{ width:11, height:11 }} /> Тасдиқ
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ════ PAYMENTS ════ */}
      {tab === "payments" && (
        <div style={{ padding:"56px", textAlign:"center", borderRadius:12, background:"hsl(var(--card))", border:"1px solid hsl(var(--border))" }}>
          <CreditCard style={{ width:32, height:32, color:"hsl(var(--border))", margin:"0 auto 10px" }} />
          <p style={{ fontSize:13, fontWeight:700, color:"hsl(var(--foreground))", marginBottom:4 }}>Пардохтҳо</p>
          <p style={{ fontSize:12, color:"hsl(var(--muted-foreground))" }}>Ин раванд дар ояндаи наздик дастрас мешавад</p>
        </div>
      )}

      {/* ════ ROOM DETAIL DIALOG ════ */}
      <Dialog open={!!selectedRoom} onOpenChange={o => !o && setSelectedRoom(null)}>
        <DialogContent className="max-w-lg p-0 overflow-hidden [&>button]:hidden"
          style={{ borderRadius:14, border:"1px solid hsl(var(--border))" }}>
          {selectedRoom && (
            <>
              <div style={{ backgroundColor:"hsl(222 47% 11%)", padding:"14px 18px", display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ width:30, height:30, borderRadius:8, background:a(col,"0.2"), display:"flex", alignItems:"center", justifyContent:"center" }}>
                  <Home style={{ width:13, height:13, color:col }} />
                </div>
                <div style={{ flex:1 }}>
                  <DialogTitle style={{ color:"#fff", fontSize:14, fontWeight:800, margin:0 }}>
                    Ҳуҷраи {selectedRoom.room_number}
                  </DialogTitle>
                  <p style={{ fontSize:11, color:"rgba(255,255,255,0.45)", marginTop:2 }}>
                    {selectedRoom.floor}-ошёна · {roomBeds.length} кат
                  </p>
                </div>
                <button onClick={() => setSelectedRoom(null)}
                  style={{ width:28, height:28, borderRadius:7, border:"1px solid rgba(255,255,255,0.1)", background:"rgba(255,255,255,0.05)", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
                  <X style={{ width:12, height:12, color:"rgba(255,255,255,0.6)" }} />
                </button>
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", borderBottom:"1px solid hsl(var(--border))" }}>
                {[
                  { label:"Катҳо", value:roomBeds.length,                                  col:"hsl(217 91% 60%)" },
                  { label:"Банд",  value:roomBeds.filter(b=>b.status==="occupied").length, col:"hsl(347 89% 61%)" },
                  { label:"Холӣ", value:roomBeds.filter(b=>b.status==="free").length,     col:"hsl(160 84% 39%)" },
                ].map((s, i, arr) => (
                  <div key={s.label} style={{ padding:"12px 16px", textAlign:"center", borderRight:i<arr.length-1?"1px solid hsl(var(--border))":"none", background:"hsl(var(--muted)/0.2)" }}>
                    <p style={{ fontSize:22, fontWeight:800, color:s.col }}>{s.value}</p>
                    <p style={{ fontSize:10.5, fontWeight:600, color:"hsl(var(--muted-foreground))", marginTop:2 }}>{s.label}</p>
                  </div>
                ))}
              </div>

              <div style={{ padding:"14px 18px", maxHeight:340, overflowY:"auto" }}>
                {roomBeds.length === 0 ? (
                  <p style={{ fontSize:13, color:"hsl(var(--muted-foreground))", textAlign:"center", padding:"24px" }}>Катҳо мавҷуд нестанд</p>
                ) : (
                  <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
                    {roomBeds.map((bed, idx) => {
                      const res   = getResident(bed.id);
                      const rName = residentName(res) ?? null;
                      const p     = res?.student?.profile;
                      const isOcc = bed.status === "occupied";
                      const bc    = isOcc ? "hsl(347 89% 61%)" : "hsl(160 84% 39%)";
                      return (
                        <div key={bed.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px", borderRadius:10, background:"hsl(var(--muted)/0.25)", border:`1px solid ${isOcc?a("hsl(347 89% 61%)","0.2"):"hsl(var(--border))"}` }}>
                          <div style={{ width:28, height:28, borderRadius:8, background:a(bc,"0.1"), display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                            <BedDouble style={{ width:12, height:12, color:bc }} />
                          </div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <p style={{ fontSize:12.5, fontWeight:700, color:"hsl(var(--foreground))" }}>
                              {rName ?? <span style={{ color:"hsl(var(--muted-foreground))", fontWeight:400 }}>Холӣ</span>}
                            </p>
                            {res?.student?.student_id_number && (
                              <p style={{ fontSize:10.5, color:"hsl(var(--muted-foreground))", fontFamily:"monospace", marginTop:1 }}>
                                {res.student.student_id_number}
                              </p>
                            )}
                          </div>
                          <span style={{ fontSize:10, fontWeight:700, padding:"2px 7px", borderRadius:5, background:a(bc,"0.1"), color:bc, flexShrink:0 }}>
                            Кат #{bed.bed_number ?? idx+1}
                          </span>
                          {isOcc && res && (
                            <button onClick={() => { setSelectedRoom(null); goToStudent(res); }}
                              style={{ width:26, height:26, borderRadius:7, background:"hsl(217 91% 60%)", border:"none", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                              <ArrowUpRight style={{ width:11, height:11, color:"#fff" }} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {selectedRoom.notes && (
                  <div style={{ marginTop:10, padding:"10px 12px", borderRadius:9, background:"hsl(var(--muted)/0.3)", border:"1px solid hsl(var(--border))" }}>
                    <p style={{ fontSize:11.5, color:"hsl(var(--muted-foreground))" }}>📝 {selectedRoom.notes}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
