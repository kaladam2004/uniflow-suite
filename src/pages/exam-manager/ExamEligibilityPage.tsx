import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  ClipboardCheck, Search, ShieldCheck, ShieldAlert, ShieldQuestion,
  User, ArrowRight, UserCheck, UserX, Layers, Info,
  ChevronLeft, ChevronRight, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { confirmDialog } from "@/lib/confirmDialog";
import { logAudit } from "@/lib/auditLog";
import { toast } from "sonner";
import { initials } from "@/lib/utils";

export default function ExamEligibilityPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [subjectId, setSubjectId] = useState("");
  const [semesterId, setSemesterId] = useState("");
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

  // Subject + semester pickers — nb_records is only meaningful scoped to a
  // subject within a semester, so NB status can't be shown without them.
  const { data: subjects = [] } = useQuery({
    queryKey: ["exam-eligibility-subjects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subjects")
        .select("id, name_tg, code")
        .is("deleted_at", null)
        .order("name_tg");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: semesters = [] } = useQuery({
    queryKey: ["exam-eligibility-semesters"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("semesters")
        .select("id, type, start_date, is_current")
        .order("start_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const effectiveSemesterId = semesterId || (semesters as any[]).find((s) => s.is_current)?.id || "";

  const studentIds = useMemo(() => (students as any[]).map((s) => s.id), [students]);

  const { data: nbRecords = [] } = useQuery({
    queryKey: ["exam-eligibility-nb", subjectId, effectiveSemesterId, studentIds],
    enabled: !!subjectId && !!effectiveSemesterId && studentIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nb_records")
        .select("student_id, is_nb")
        .eq("subject_id", subjectId)
        .eq("semester_id", effectiveSemesterId)
        .in("student_id", studentIds);
      if (error) throw error;
      return data ?? [];
    },
  });

  const nbScoped = !!subjectId && !!effectiveSemesterId;
  const isLoading = studentsLoading || contractsLoading;

  const allRows = useMemo(() => {
    const contractMap = new Map<string, any>();
    for (const c of contracts as any[]) {
      if (!contractMap.has(c.student_id)) contractMap.set(c.student_id, c);
    }
    const nbMap = new Map<string, boolean>((nbRecords as any[]).map((r) => [r.student_id, r.is_nb]));
    return (students as any[]).map((s) => {
      const contract = contractMap.get(s.id);
      const eligible =
        contract &&
        contract.status === "active" &&
        (contract.balance_amount ?? 0) <= 0;
      const isNb = nbScoped ? nbMap.get(s.id) ?? false : null;
      return { ...s, contract, eligible: eligible ?? false, isNb };
    });
  }, [students, contracts, nbRecords, nbScoped]);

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
  const nbCount = allRows.filter((r) => r.isNb === true).length;

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pagedRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);

  const mainStats = [
    { label: "Иҷозат доранд", value: eligibleCount, icon: UserCheck, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Манъ шудаанд", value: notEligibleCount, icon: UserX, color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.12)" },
    { label: "Ҷамъи донишҷӯён", value: allRows.length, icon: Layers, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    ...(nbScoped ? [{ label: "Бо НБ (ин фан/семестр)", value: nbCount, icon: ShieldAlert, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" }] : []),
  ];

  const statusChips: { value: string; label: string; on: { bg: string; color: string; border: string } }[] = [
    { value: "all", label: "Ҳама", on: { bg: "hsl(var(--muted))", color: "hsl(var(--foreground))", border: "hsl(var(--border))" } },
    { value: "eligible", label: "Иҷозатдор", on: { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)", border: "hsl(160 70% 36% / 0.3)" } },
    { value: "blocked", label: "Манъшуда", on: { bg: "hsl(0 78% 52% / 0.12)", color: "hsl(0 72% 44%)", border: "hsl(0 78% 52% / 0.3)" } },
  ];

  const handleAcknowledge = async (row: any) => {
    const reasons: string[] = [];
    if (!row.eligible) reasons.push("молиявӣ (шартнома/қарздорӣ)");
    if (row.isNb) reasons.push("ҳузур (NB — ғоибияти зиёд)");
    const ok = await confirmDialog({
      title: "Донишҷӯ маҳдудият дорад",
      description: `Ин донишҷӯ аз рӯи ${reasons.join(" ва ")} ба имтиҳон маҳдудият дорад. Оё мутмаинед, ки мехоҳед идома диҳед? Ин амал дар журнали аудит қайд карда мешавад.`,
      confirmText: "Ҳа, идома медиҳам",
      cancelText: "Бекор кардан",
    });
    if (!ok) return;
    await logAudit({
      action: "exam_eligibility.override_acknowledged",
      resource_type: "students",
      resource_id: row.id,
      details: {
        subject_id: subjectId || null,
        semester_id: effectiveSemesterId || null,
        is_nb: row.isNb === true,
        contract_eligible: row.eligible,
      },
      user_id: user?.id,
    });
    toast.success("Огоҳӣ дар журнали аудит сабт шуд");
  };

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Санҷиши иҷозат</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати донишҷӯёне, ки ба имтиҳонҳо роҳ дода мешаванд (дар асоси шартнома)</p>
      </div>

      {/* Stats */}
      <div className={`grid grid-cols-1 sm:grid-cols-3 ${nbScoped ? "lg:grid-cols-4" : ""} gap-3`}>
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

      {/* NB (attendance-based) scope pickers */}
      <div className="flex items-center gap-2 flex-wrap p-3 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="flex items-center gap-1.5 text-[11.5px] font-semibold mr-1" style={{ color: "hsl(var(--muted-foreground))" }}>
          <ShieldAlert className="h-3.5 w-3.5" />
          Ҳолати НБ барои:
        </div>
        <Select value={subjectId} onValueChange={(v) => { setSubjectId(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-full sm:w-[220px] rounded-xl text-[12.5px]">
            <SelectValue placeholder="Фанро интихоб кунед" />
          </SelectTrigger>
          <SelectContent className="max-h-[300px]">
            {(subjects as any[]).map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name_tg}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={effectiveSemesterId} onValueChange={(v) => { setSemesterId(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-full sm:w-[190px] rounded-xl text-[12.5px]">
            <SelectValue placeholder="Семестр" />
          </SelectTrigger>
          <SelectContent>
            {(semesters as any[]).map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.type === "autumn" ? "Тирамоҳ" : s.type === "spring" ? "Баҳор" : s.type} {new Date(s.start_date).getFullYear()}{s.is_current ? " · ҷорӣ" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {subjectId && (
          <button
            type="button"
            onClick={() => setSubjectId("")}
            className="flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg hover:bg-[hsl(var(--accent))] transition-colors"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            <X className="h-3 w-3" />
            Пок кардан
          </button>
        )}
        {!nbScoped && (
          <span className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            Барои дидани ҳолати НБ (ғоибияти зиёд), фанро интихоб кунед
          </span>
        )}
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

                <div className="flex items-center gap-2 ml-auto flex-wrap justify-end">
                  {row.isNb === true && (
                    <Badge className="font-semibold rounded-lg text-[10px] border-0 gap-1" style={{ background: "hsl(38 92% 50% / 0.12)", color: "hsl(38 84% 38%)" }}>
                      <ShieldAlert className="h-3 w-3" />
                      Бе иҷозат (NB)
                    </Badge>
                  )}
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
                  {(!row.eligible || row.isNb === true) && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-lg text-[10.5px] gap-1 px-2"
                      style={{ color: "hsl(38 84% 38%)", borderColor: "hsl(38 92% 50% / 0.3)" }}
                      onClick={(e) => { e.stopPropagation(); handleAcknowledge(row); }}
                    >
                      <ShieldQuestion className="h-3 w-3" />
                      Огоҳӣ
                    </Button>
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
