import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { initials } from "@/lib/utils";
import { Users, Search, ArrowRight, UserCheck, Wallet, GraduationCap, ShieldCheck } from "lucide-react";
import { useState, useMemo } from "react";
import { useCuratorGroup } from "./useCuratorGroup";

export default function CuratorStudentsPage() {
  const { groupId, group, loading } = useCuratorGroup();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["curator-students-full", groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select(`
          id, student_id_number, status, course, funding_type,
          profile:profiles!students_profile_fkey(first_name, last_name, email, phone, avatar_url)
        `)
        .eq("group_id", groupId!)
        .is("deleted_at", null)
        .order("created_at");
      return (data ?? []) as any[];
    },
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return students;
    return students.filter((s) => {
      const name = `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.toLowerCase();
      return name.includes(term) || (s.student_id_number ?? "").toLowerCase().includes(term);
    });
  }, [students, q]);

  const activeCount = students.filter((s: any) => s.status === "active").length;
  const budgetCount = students.filter((s: any) => s.funding_type === "budget").length;

  const statusStyle = (status: string) => {
    if (status === "active") return { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" };
    if (status === "expelled") return { bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" };
    return { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
  };
  const statusLabel = (status: string) => {
    if (status === "active") return "Фаъол";
    if (status === "expelled") return "Хориҷ";
    if (status === "academic_leave") return "Таъхир";
    if (status === "graduated") return "Хатмкарда";
    return status ?? "—";
  };

  const mainStats = [
    { label: "Ҳамаи донишҷӯён", value: students.length, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Фаъол", value: activeCount, icon: UserCheck, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Буҷетӣ", value: budgetCount, icon: Wallet, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Курс", value: group?.course ?? "—", icon: GraduationCap, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  ];

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
      </div>
    );
  }

  if (!groupId) {
    return (
      <div className="max-w-md mx-auto py-32 text-center space-y-5">
        <div className="h-16 w-16 rounded-3xl flex items-center justify-center mx-auto" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
          <ShieldCheck className="h-8 w-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-[18px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Шумо ба ягон гурӯҳ куратор таъин нашудаед</h2>
          <p className="text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>Барои дидани донишҷӯён, шумо бояд ба як гурӯҳ ҳамчун куратор таъин шавед.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Гурӯҳи {group?.name}</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати донишҷӯёни гурӯҳ</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Student List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Users className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Донишҷӯён
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{students.length}</span>
          </h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
            <Input
              placeholder="Ном ё ID..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9 h-9 w-full sm:w-[220px] rounded-xl text-[13px]"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {filtered.map((s: any, i: number) => {
              const status = statusStyle(s.status);
              return (
                <div
                  key={s.id}
                  onClick={() => navigate(`/shared/students/${s.id}`)}
                  className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors cursor-pointer flex-wrap"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <span className="text-[11px] font-semibold w-5 text-right flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>{i + 1}</span>
                  <Avatar className="h-9 w-9 flex-shrink-0">
                    <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                      {initials(s.profile?.first_name, s.profile?.last_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-[140px]">
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                      {s.profile?.last_name} {s.profile?.first_name}
                    </p>
                    <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{s.student_id_number ?? "—"}</p>
                  </div>

                  <div className="hidden md:block text-[12px] flex-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {s.profile?.email && <div className="truncate max-w-[220px]">{s.profile.email}</div>}
                    {s.profile?.phone && <div>{s.profile.phone}</div>}
                  </div>

                  <div className="hidden sm:block text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {s.funding_type === "budget" ? "Буҷетӣ" : s.funding_type === "contract" ? "Шартномавӣ" : "—"}
                  </div>

                  <div className="flex items-center gap-3 ml-auto">
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: status.bg, color: status.color }}>
                      {statusLabel(s.status)}
                    </Badge>
                    <div className="hidden sm:inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color: "hsl(var(--primary))" }}>
                      Дидан <ArrowRight className="h-3 w-3" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
