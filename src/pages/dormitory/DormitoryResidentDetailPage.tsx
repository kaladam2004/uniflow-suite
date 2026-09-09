import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { ChevronLeft, MapPin, Receipt, History, AlertCircle, CheckCircle2, User, Phone, Mail, Building2, BedDouble, CalendarDays } from "lucide-react";
import { format } from "date-fns";

function ParentInfoRow({ studentId }: { studentId: string }) {
  const { data: parents, isLoading } = useQuery({
    queryKey: ["student-parents", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("parent_students")
        .select(`
          is_primary,
          parent:parent_profiles(
            relation, phone_alt,
            profile:profiles!parent_profiles_user_id_fkey(first_name, last_name, phone)
          )
        `)
        .eq("student_id", studentId);
      if (error) {
        console.error("Error fetching parents:", error);
        return [];
      }
      return data as any[];
    },
    enabled: !!studentId,
  });

  if (isLoading) return <div className="text-[11px] text-muted-foreground animate-pulse">Боргузории маълумоти волидайн...</div>;
  if (!parents || parents.length === 0) return <div className="text-[12px] text-muted-foreground">Маълумоти волидайн ёфт нашуд</div>;

  return (
    <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-dashed">
      <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Волидайн / Сарпараст</p>
      {parents.map((p, i) => {
        const profile = p.parent?.profile;
        const name = profile ? `${profile.last_name || ""} ${profile.first_name || ""}`.trim() : "Номаълум";
        return (
          <div key={i} className="flex flex-col gap-0.5">
            <span className="text-[12.5px] font-semibold text-foreground">
              {name} <span className="text-[11px] font-normal text-muted-foreground">({p.parent?.relation || "Сарпараст"})</span>
            </span>
            <span className="text-[12px] font-mono text-muted-foreground">
              {profile?.phone || p.parent?.phone_alt || "Телефон нест"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function DormitoryResidentDetailPage() {
  const { allocationId } = useParams<{ allocationId: string }>();
  const navigate = useNavigate();

  const { data: allocation, isLoading, isError } = useQuery({
    queryKey: ["dorm-allocation-detail", allocationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dorm_allocations")
        .select(`
          id, start_date, end_date, is_active, checked_in_at, student_id,
          student:students!dorm_allocations_student_id_fkey(
            student_id_number, course, address,
            profile:profiles!students_profile_fkey(first_name, last_name, avatar_url, phone, email),
            group:groups(name)
          ),
          bed:dorm_beds!dorm_allocations_bed_id_fkey(
            bed_number,
            room:dorm_rooms!dorm_beds_room_id_fkey(
              room_number, floor, capacity, gender,
              dormitory:dormitories!dorm_rooms_dormitory_id_fkey(name, address)
            )
          )
        `)
        .eq("id", allocationId)
        .single();
      
      if (error) throw error;
      return data as any;
    },
    enabled: !!allocationId,
  });

  const { data: paymentLogs = [], isLoading: paymentsLoading } = useQuery({
    queryKey: ["dorm-payment-logs", allocationId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("dorm_payment_logs")
        .select("id, amount, currency, payment_date, method, reference_no, created_at")
        .eq("allocation_id", allocationId)
        .order("payment_date", { ascending: false });
      
      if (error) throw error;
      return (data ?? []) as any[];
    },
    enabled: !!allocationId,
  });

  if (isLoading) {
    return <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>;
  }

  if (isError || !allocation) {
    return (
      <div className="py-16 flex flex-col items-center gap-3">
        <AlertCircle className="h-8 w-8" style={{ color: "hsl(0 72% 44%)" }} />
        <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Маълумот ёфт нашуд ё хатогӣ рух дод</p>
        <Button variant="outline" className="mt-2 rounded-xl" onClick={() => navigate(-1)}>Баргаштан</Button>
      </div>
    );
  }

  const profile = allocation.student?.profile;
  const room = allocation.bed?.room;
  const dorm = room?.dormitory;
  
  const totalPaid = paymentLogs.reduce((sum: number, p: any) => sum + Number(p.amount), 0);

  return (
    <div className="space-y-5 w-full pb-10">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl" onClick={() => navigate(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-[20px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Варақаи сокини хобгоҳ</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Маълумоти муфассал оид ба ҷойгиршавӣ ва пардохтҳо</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column: Profile & Info */}
        <div className="lg:col-span-1 space-y-5">
          {/* Profile Card */}
          <div className="p-5 rounded-2xl flex flex-col items-center text-center space-y-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <Avatar className="h-20 w-20">
              <AvatarImage src={profile?.avatar_url} />
              <AvatarFallback className="text-xl font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                {initials(profile?.first_name, profile?.last_name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-[16px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{profile?.last_name} {profile?.first_name}</h2>
              <p className="text-[13px] font-semibold tracking-wide font-mono mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{allocation.student?.student_id_number}</p>
            </div>
            <div className="flex items-center justify-center gap-2 w-full flex-wrap">
              <Badge className="font-semibold rounded-lg text-[11px] border-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>
                {allocation.student?.group?.name ?? "—"}
              </Badge>
              <Badge className="font-semibold rounded-lg text-[11px] border-0" style={allocation.is_active ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" } : { background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" }}>
                {allocation.is_active ? "Фаъол" : "Ғайрифаъол"}
              </Badge>
            </div>
            <div className="w-full pt-4 space-y-3 text-left" style={{ borderTop: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}>
                  <Phone className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Телефон</p>
                  <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{profile?.phone || "Нишон дода нашудааст"}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <User className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Гурӯҳ ва Курс</p>
                  <p className="text-[13px] font-semibold text-foreground">
                    {allocation.student?.group?.name || "—"} 
                    {allocation.student?.course ? ` (Курси ${allocation.student.course})` : ""}
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div className="w-full">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Ҷои истиқомат</p>
                  <p className="text-[13px] font-semibold text-foreground leading-tight">
                    {allocation.student?.address || "Нишон дода нашудааст"}
                  </p>
                  <ParentInfoRow studentId={allocation.student_id} />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "hsl(var(--muted))" }}>
                  <Mail className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Email</p>
                  <p className="text-[13px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{profile?.email || "Нишон дода нашудааст"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Accommodation & Payments */}
        <div className="lg:col-span-2 space-y-5">
          {/* Accommodation Info */}
          <div className="rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <Building2 className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
              <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Маълумоти ҷойгиршавӣ</h3>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Бино</p>
                  <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dorm?.name}</p>
                  {dorm?.address && <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{dorm.address}</p>}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BedDouble className="h-4 w-4 mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷра ва Кат</p>
                  <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Ҳуҷраи {room?.room_number}, Кати {allocation.bed?.bed_number}</p>
                  <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ошёнаи {room?.floor} · Ғунҷоиш: {room?.capacity}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CalendarDays className="h-4 w-4 mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Санаи ҷойгиршавӣ</p>
                  <p className="text-[13.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{allocation.start_date ? format(new Date(allocation.start_date), "dd.MM.yyyy") : "—"}</p>
                  <p className="text-[12px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Воридшавӣ: {allocation.checked_in_at ? <span style={{ color: "hsl(160 68% 30%)" }}>Қайд шудааст</span> : <span style={{ color: "hsl(0 72% 44%)" }}>Қайд нашудааст</span>}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Payment History */}
          <div className="rounded-2xl flex flex-col" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
                <h3 className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърихи пардохтҳо</h3>
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{paymentLogs.length}</span>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase font-bold tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷамъи пардохтшуда</p>
                <p className="text-[14px] font-black" style={{ color: "hsl(160 68% 30%)" }}>{totalPaid.toLocaleString()} TJS</p>
              </div>
            </div>
            
            <div className="p-0">
              {paymentsLoading ? (
                <div className="py-8 text-center text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
              ) : paymentLogs.length === 0 ? (
                <div className="py-12 flex flex-col items-center gap-3">
                  <History className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Пардохт сабт нашудааст</p>
                </div>
              ) : (
                <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
                  {paymentLogs.map((log: any) => (
                    <div key={log.id} className="flex items-center justify-between p-4 transition-colors hover:bg-muted/40">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(160 70% 36% / 0.1)", color: "hsl(160 68% 30%)" }}>
                          <CheckCircle2 className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-[14px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{Number(log.amount).toLocaleString()} {log.currency || "TJS"}</p>
                          <p className="text-[12px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
                            {format(new Date(log.payment_date), "dd.MM.yyyy")} 
                            {log.method && ` · ${log.method === 'cash' ? 'Нақдӣ' : log.method === 'card' ? 'Карт' : log.method === 'transfer' ? 'Ҳавола' : log.method}`}
                          </p>
                        </div>
                      </div>
                      {log.reference_no && (
                        <div className="text-right">
                          <p className="text-[11px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>Чек №</p>
                          <p className="text-[12px] font-mono font-semibold" style={{ color: "hsl(var(--foreground))" }}>{log.reference_no}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
