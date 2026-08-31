import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  ClipboardCheck, Search, ShieldCheck, ShieldAlert,
  User, ArrowRight, UserCheck, UserX, Layers, Info,
  ChevronLeft, ChevronRight, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/utils";

export default function ExamEligibilityPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ["exam-eligibility-students"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select("id, student_id_number, course, profile:profiles(first_name, last_name, avatar_url), group:groups(name)")
        .is("deleted_at", null)
        .order("student_id_number");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: contracts = [], isLoading: contractsLoading } = useQuery({
    queryKey: ["exam-eligibility-contracts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_contracts")
        .select("student_id, status, balance_amount");
      if (error) throw error;
      return data ?? [];
    },
  });

  const isLoading = studentsLoading || contractsLoading;

  const allRows = useMemo(() => {
    const contractMap = new Map<string, any>();
    for (const c of contracts as any[]) {
      if (!contractMap.has(c.student_id)) contractMap.set(c.student_id, c);
    }
    return (students as any[]).map((s) => {
      const contract = contractMap.get(s.id);
      const eligible =
        contract &&
        contract.status === "active" &&
        (contract.balance_amount ?? 0) <= 0;
      return { ...s, contract, eligible: eligible ?? false };
    });
  }, [students, contracts]);

  const filteredRows = useMemo(() => {
    return allRows.filter(row => {
      const matchesSearch =
        `${(row.profile as any)?.first_name} ${(row.profile as any)?.last_name} ${row.student_id_number}`
        .toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "eligible" && row.eligible) ||
        (statusFilter === "blocked" && !row.eligible);

      return matchesSearch && matchesStatus;
    });
  }, [allRows, search, statusFilter]);

  const eligibleCount = allRows.filter((r) => r.eligible).length;
  const notEligibleCount = allRows.length - eligibleCount;

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pagedRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);

  const mainStats = [
    { label: "Иҷозат доранд", value: eligibleCount, icon: UserCheck, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Манъ шудаанд", value: notEligibleCount, icon: UserX, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.12)" },
    { label: "Ҷамъи донишҷӯён", value: allRows.length, icon: Layers, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
  ];

  const statusChips: { value: string; label: string; on: { bg: string; color: string; border: string } }[] = [
    { value: "all", label: "Ҳама", on: { bg: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "hsl(var(--border))" } },
    { value: "eligible", label: "Иҷозатдор", on: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 70% 36% / 0.3)" } },
    { value: "blocked", label: "Манъшуда", on: { bg: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)", border: "hsl(0 78% 52% / 0.3)" } },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Санҷиши иҷозат</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати донишҷӯёне, ки ба имтиҳонҳо роҳ дода мешаванд (дар асоси шартнома)</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>
                {isLoading ? <Skeleton className="h-5 w-10" /> : s.value}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 p-1.5 rounded-xl flex-1 min-w-[200px]"
          style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none" style={{ color: "hsl(var(--muted-foreground))" }} />
            <input
              type="text"
              placeholder="Ҷустуҷӯ бо ном ё ID..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full h-8 pl-8 pr-3 text-[12.5px] bg-transparent border-0 outline-none"
              style={{ color: "hsl(var(--foreground))" }}
            />
          </div>
          {search && (
            <button type="button" onClick={() => { setSearch(""); setPage(1); }}
              className="flex items-center text-[11px] px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
              style={{ color: "hsl(var(--muted-foreground))" }}>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {statusChips.map((chip) => {
            const isOn = statusFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => { setStatusFilter(chip.value); setPage(1); }}
                className="text-[11.5px] font-semibold px-3 py-1.5 rounded-lg transition-colors"
                style={isOn
                  ? { background: chip.on.bg, color: chip.on.color, border: `1px solid ${chip.on.border}` }
                  : { background: "hsl(var(--card))", color: "hsl(var(--muted-foreground))", border: "1px solid hsl(var(--border))" }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* List */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <ClipboardCheck className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Рӯйхати донишҷӯён
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filteredRows.length}</span>
          </h3>
        </div>

        {isLoading ? (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="px-5 py-3.5">
                <Skeleton className="h-9 w-full rounded-xl" />
              </div>
            ))}
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <ClipboardCheck className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯён ёфт нашуданд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {pagedRows.map((row) => (
              <div
                key={row.id}
                onClick={() => navigate(`/shared/students/${row.id}`)}
                className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors cursor-pointer flex-wrap"
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <Avatar className="h-9 w-9 flex-shrink-0">
                  {(row.profile as any)?.avatar_url && <AvatarImage src={(row.profile as any).avatar_url} alt="" />}
                  <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                    {(row.profile as any)?.first_name || (row.profile as any)?.last_name
                      ? initials((row.profile as any)?.first_name, (row.profile as any)?.last_name)
                      : <User className="h-4 w-4" />}
                  </AvatarFallback>
                </Avatar>

                <div className="min-w-[160px]">
                  <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    {(row.profile as any)?.last_name} {(row.profile as any)?.first_name}
                  </p>
                  <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{row.student_id_number}</p>
                </div>

                <div className="hidden sm:flex items-center px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                  <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{(row.group as any)?.name ?? "—"}</span>
                </div>

                <div className="hidden md:block text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {row.course}-ум курс
                </div>

                <div className="hidden lg:flex items-center gap-2">
                  {row.contract ? (
                    <>
                      <Badge className="font-semibold rounded-lg text-[10px] border-0" style={row.contract.status === "active"
                        ? { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }
                        : { background: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" }}>
                        {row.contract.status === "active" ? "Фаъол" : "Манъ"}
                      </Badge>
                      {row.contract.balance_amount > 0 && (
                        <span className="text-[10.5px] font-bold tabular-nums" style={{ color: "hsl(0 72% 44%)" }}>
                          -{row.contract.balance_amount}
                        </span>
                      )}
                    </>
                  ) : (
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>
                      Шартнома нест
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  {row.eligible ? (
                    <Badge className="font-semibold rounded-lg text-[10px] border-0 gap-1" style={{ background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" }}>
                      <ShieldCheck className="h-3 w-3" />
                      Иҷозат
                    </Badge>
                  ) : (
                    <Badge className="font-semibold rounded-lg text-[10px] border-0 gap-1" style={{ background: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)" }}>
                      <ShieldAlert className="h-3 w-3" />
                      Манъ
                    </Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => { e.stopPropagation(); navigate(`/shared/students/${row.id}`); }}
                  >
                    <ArrowRight className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filteredRows.length} донишҷӯ · Саҳифа {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Help note */}
      <div className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: "hsl(38 92% 50% / 0.08)", border: "1px solid hsl(38 92% 50% / 0.25)" }}>
        <div className="h-8 w-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(38 92% 50% / 0.15)" }}>
          <Info className="h-4 w-4" style={{ color: "hsl(38 92% 40%)" }} />
        </div>
        <div>
          <p className="text-[12.5px] font-bold" style={{ color: "hsl(38 92% 30%)" }}>Маълумот барои мудир</p>
          <p className="text-[12px] mt-0.5 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
            Иҷозат ба имтиҳон ба таври автоматикӣ дар асоси ҳолати шартнома ва қарздории донишҷӯ муайян карда мешавад.
            Агар донишҷӯ дар рӯйхати "Манъ" бошад, ӯ наметавонад дар имтиҳонҳои сессия иштирок кунад.
          </p>
        </div>
      </div>
    </div>
  );
}
