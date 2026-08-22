/**
 * RectorTranscriptListPage — /rector/transcript. Рӯйхати пурраи
 * донишҷӯён дар тамоми экран (на панели тарафайн бо preview) — ҷустуҷӯ,
 * филтрҳо (факултет/кафедра/гурӯҳ/курс/соли қабул/ҳолат), sorting,
 * pagination, ва namoyishи responsive (ҷадвал дар desktop, корт дар
 * mobile). Клик ба сатр → /rector/transcript/:studentId (ҳуҷҷати пурраи
 * транскрипт дар саҳифаи алоҳида).
 */
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ScrollText, Search, ChevronRight, ChevronLeft, GraduationCap, GitCompare,
  ArrowUp, ArrowDown, ArrowUpDown, X,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useEnumLabels, STUDENT_STATUSES } from "@/lib/enums";
import {
  useTranscriptRoster, useFacultyOptions, useDepartmentOptions, useGroupOptions, useAdmissionYearOptions,
  fullName, type RosterSortBy, type RosterStudent,
} from "./useTranscriptData";

const PRIMARY = "hsl(243 75% 59%)";
const STATUS_TONE: Record<string, { bg: string; color: string }> = {
  active:         { bg: "hsl(160 84% 39% / 0.12)", color: "hsl(160 84% 30%)" },
  academic_leave: { bg: "hsl(38 92% 50% / 0.12)",  color: "hsl(38 92% 40%)"  },
  expelled:       { bg: "hsl(0 84% 60% / 0.12)",   color: "hsl(0 84% 48%)"   },
  graduated:      { bg: "hsl(243 75% 59% / 0.12)", color: "hsl(243 70% 50%)" },
  transferred:    { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" },
  applicant:      { bg: "hsl(var(--muted))",       color: "hsl(var(--muted-foreground))" },
};
const PAGE_SIZE = 25;
const SORT_COLS: { key: RosterSortBy; label: string }[] = [
  { key: "student_id_number", label: "ID" },
  { key: "course", label: "Курс" },
  { key: "admission_year", label: "Соли қабул" },
  { key: "status", label: "Ҳолат" },
];

function StudentAvatar({ s }: { s: RosterStudent }) {
  return (
    <div className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
      {s.profile?.avatar_url ? <img src={s.profile.avatar_url} className="h-full w-full object-cover" alt="" /> : <span className="text-[12px] font-black" style={{ color: "hsl(var(--muted-foreground))" }}>{(s.profile?.last_name?.[0] ?? "?").toUpperCase()}</span>}
    </div>
  );
}

export default function RectorTranscriptListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { studentStatus } = useEnumLabels();

  const [search, setSearch] = useState("");
  const [facultyId, setFacultyId] = useState("all");
  const [departmentId, setDepartmentId] = useState("all");
  const [groupId, setGroupId] = useState("all");
  const [course, setCourse] = useState("all");
  const [admissionYear, setAdmissionYear] = useState("all");
  const [status, setStatus] = useState("all");
  const [sortBy, setSortBy] = useState<RosterSortBy>("student_id_number");
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(0);

  const compareMode = searchParams.get("mode") === "compare";
  const compareIds = useMemo(() => (searchParams.get("ids") ?? "").split(",").filter(Boolean), [searchParams]);

  const { data: faculties = [] } = useFacultyOptions();
  const { data: departments = [] } = useDepartmentOptions(facultyId);
  const { data: groups = [] } = useGroupOptions(facultyId);
  const { data: admissionYears = [] } = useAdmissionYearOptions();

  const { data, isLoading } = useTranscriptRoster({
    search, facultyId, departmentId, groupId, course, admissionYear, status, sortBy, sortAsc, page, pageSize: PAGE_SIZE,
  });
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const resetPage = () => setPage(0);
  const toggleSort = (col: RosterSortBy) => {
    if (sortBy === col) setSortAsc(a => !a); else { setSortBy(col); setSortAsc(true); }
    resetPage();
  };

  const enterCompareMode = () => setSearchParams(prev => { const p = new URLSearchParams(prev); p.set("mode", "compare"); return p; });
  const exitCompareMode = () => setSearchParams(prev => { const p = new URLSearchParams(prev); p.delete("mode"); p.delete("ids"); return p; });
  const toggleCompareId = (id: string) => setSearchParams(prev => {
    const p = new URLSearchParams(prev);
    const cur = (p.get("ids") ?? "").split(",").filter(Boolean);
    const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id].slice(0, 6);
    p.set("ids", next.join(","));
    return p;
  });
  const openCompare = () => navigate(`/rector/transcript/compare?ids=${compareIds.join(",")}`);

  const SortIcon = ({ col }: { col: RosterSortBy }) =>
    sortBy !== col ? <ArrowUpDown className="h-3 w-3 opacity-40" /> : sortAsc ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;

  return (
    <div className="p-6 max-w-[1600px] mx-auto animate-in fade-in duration-500 pb-24">
      {/* ── Сарлавҳа ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Ректор · Академӣ</p>
          <h1 className="text-[22px] font-bold tracking-tight flex items-center gap-2.5" style={{ color: "hsl(var(--foreground))" }}>
            <ScrollText className="h-5 w-5" style={{ color: PRIMARY }} />Маркази транскрипти академӣ
          </h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: "hsl(var(--muted-foreground))" }}>
            Рӯйхати пурраи донишҷӯён. Барои кушодани транскрипти пурраи академӣ ба сатр клик кунед.
          </p>
        </div>
        {compareMode ? (
          <button onClick={exitCompareMode} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
            <X className="h-3.5 w-3.5" />Аз реҷаи муқоиса баро
          </button>
        ) : (
          <button onClick={enterCompareMode} className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
            <GitCompare className="h-3.5 w-3.5" />Муқоиса кардан
          </button>
        )}
      </div>

      {/* ── Филтрҳо ── */}
      <div className="rounded-2xl p-3.5 mb-4 flex flex-wrap gap-2 items-center" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          <input value={search} onChange={e => { setSearch(e.target.value); resetPage(); }} placeholder="Ном ё рақами донишҷӯӣ..."
            className="h-9 pl-9 pr-3 w-full rounded-xl text-[12.5px]" style={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }} />
        </div>
        <Select value={facultyId} onValueChange={v => { setFacultyId(v); setDepartmentId("all"); setGroupId("all"); resetPage(); }}>
          <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[170px]"><SelectValue placeholder="Факултет" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама факултетҳо</SelectItem>{faculties.map(f => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={departmentId} onValueChange={v => { setDepartmentId(v); resetPage(); }}>
          <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[170px]"><SelectValue placeholder="Кафедра" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама кафедраҳо</SelectItem>{departments.map(d => <SelectItem key={d.id} value={d.id}>{d.name_tg}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={groupId} onValueChange={v => { setGroupId(v); resetPage(); }}>
          <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[140px]"><SelectValue placeholder="Гурӯҳ" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама гурӯҳҳо</SelectItem>{groups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={course} onValueChange={v => { setCourse(v); resetPage(); }}>
          <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[130px] sm:w-[110px]"><SelectValue placeholder="Курс" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама курсҳо</SelectItem>{[1, 2, 3, 4, 5, 6].map(c => <SelectItem key={c} value={String(c)}>Курси {c}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={admissionYear} onValueChange={v => { setAdmissionYear(v); resetPage(); }}>
          <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[150px] sm:w-[130px]"><SelectValue placeholder="Соли қабул" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама солҳо</SelectItem>{admissionYears.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={status} onValueChange={v => { setStatus(v); resetPage(); }}>
          <SelectTrigger className="h-9 rounded-xl text-[11.5px] w-[150px]"><SelectValue placeholder="Ҳолат" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Ҳама ҳолатҳо</SelectItem>{STUDENT_STATUSES.map(s => <SelectItem key={s} value={s}>{studentStatus(s)}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <p className="text-[11.5px] mb-2 px-1" style={{ color: "hsl(var(--muted-foreground))" }}>
        {isLoading ? "Бор карда истодааст..." : `${total} донишҷӯ ёфт шуд`}{compareMode && ` · ${compareIds.length} интихобшуд (то 6)`}
      </p>

      {/* ── Desktop: ҷадвал ── */}
      <div className="hidden md:block rounded-2xl overflow-hidden" style={{ border: "1px solid hsl(var(--border))" }}>
        <table className="w-full">
          <thead>
            <tr style={{ background: "hsl(var(--muted)/0.4)" }}>
              {compareMode && <th className="w-10" />}
              <th className="text-left text-[10.5px] font-semibold uppercase tracking-wide py-2.5 px-4" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ</th>
              {SORT_COLS.map(c => (
                <th key={c.key} onClick={() => toggleSort(c.key)} className="text-left text-[10.5px] font-semibold uppercase tracking-wide py-2.5 px-4 cursor-pointer select-none" style={{ color: "hsl(var(--muted-foreground))" }}>
                  <span className="inline-flex items-center gap-1">{c.label}<SortIcon col={c.key} /></span>
                </th>
              ))}
              <th className="text-left text-[10.5px] font-semibold uppercase tracking-wide py-2.5 px-4" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет · Гурӯҳ</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} style={{ borderTop: "1px solid hsl(var(--border)/0.5)" }}><td colSpan={7} className="px-4 py-3"><Skeleton className="h-8 rounded-lg" /></td></tr>
              ))
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-16 text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</td></tr>
            ) : rows.map(s => {
              const tone = STATUS_TONE[s.status] ?? STATUS_TONE.active;
              const checked = compareIds.includes(s.id);
              return (
                <tr key={s.id} onClick={() => compareMode ? toggleCompareId(s.id) : navigate(`/rector/transcript/${s.id}`)}
                  className="cursor-pointer transition-colors hover:bg-[hsl(var(--accent)/0.3)]" style={{ borderTop: "1px solid hsl(var(--border)/0.5)", background: checked ? "hsl(var(--accent)/0.4)" : undefined }}>
                  {compareMode && <td className="px-4"><input type="checkbox" checked={checked} onChange={() => toggleCompareId(s.id)} onClick={e => e.stopPropagation()} className="h-4 w-4 rounded" style={{ accentColor: PRIMARY }} /></td>}
                  <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><StudentAvatar s={s} /><span className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{fullName(s.profile)}</span></div></td>
                  <td className="px-4 py-2.5 text-[12px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{s.student_id_number}</td>
                  <td className="px-4 py-2.5 text-[12px]" style={{ color: "hsl(var(--foreground))" }}>Курси {s.course}</td>
                  <td className="px-4 py-2.5 text-[12px]" style={{ color: "hsl(var(--foreground))" }}>{s.admission_year}</td>
                  <td className="px-4 py-2.5"><span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: tone.bg, color: tone.color }}>{studentStatus(s.status as never)}</span></td>
                  <td className="px-4 py-2.5 text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.faculty?.name_tg} · {s.group?.name}</td>
                  <td className="px-2">{!compareMode && <ChevronRight className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Mobile: карт ── */}
      <div className="md:hidden space-y-2">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)
        ) : rows.length === 0 ? (
          <p className="text-center py-16 text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
        ) : rows.map(s => {
          const tone = STATUS_TONE[s.status] ?? STATUS_TONE.active;
          const checked = compareIds.includes(s.id);
          return (
            <div key={s.id} onClick={() => compareMode ? toggleCompareId(s.id) : navigate(`/rector/transcript/${s.id}`)}
              className="rounded-xl p-3 flex items-center gap-3 cursor-pointer" style={{ background: checked ? "hsl(var(--accent)/0.4)" : "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              {compareMode && <input type="checkbox" checked={checked} onChange={() => toggleCompareId(s.id)} onClick={e => e.stopPropagation()} className="h-4 w-4 flex-shrink-0 rounded" style={{ accentColor: PRIMARY }} />}
              <StudentAvatar s={s} />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold truncate" style={{ color: "hsl(var(--foreground))" }}>{fullName(s.profile)}</p>
                <p className="text-[10.5px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{s.student_id_number} · {s.faculty?.name_tg} · {s.group?.name} · Курси {s.course}</p>
              </div>
              <span className="flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-md" style={{ background: tone.bg, color: tone.color }}>{studentStatus(s.status as never)}</span>
              {!compareMode && <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />}
            </div>
          );
        })}
      </div>

      {/* ── Pagination ── */}
      {!isLoading && total > 0 && (
        <div className="flex items-center justify-between mt-4 px-1">
          <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Саҳифаи {page + 1} аз {pageCount}</p>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} className="flex items-center gap-1 h-8 px-3 rounded-lg text-[11.5px] font-semibold disabled:opacity-40" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
              <ChevronLeft className="h-3.5 w-3.5" />Пеш
            </button>
            <button onClick={() => setPage(p => Math.min(pageCount - 1, p + 1))} disabled={page >= pageCount - 1} className="flex items-center gap-1 h-8 px-3 rounded-lg text-[11.5px] font-semibold disabled:opacity-40" style={{ border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
              Баъд<ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ── Компоненти шинокунандаи "Empty" агар ягон донишҷӯ дар система набошад ── */}
      {!isLoading && total === 0 && search === "" && facultyId === "all" && status === "all" && (
        <div className="rounded-2xl py-16 flex flex-col items-center gap-3 text-center mt-4" style={{ border: "1.5px dashed hsl(var(--border))" }}>
          <GraduationCap className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
          <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Дар система донишҷӯ сабт нашудааст</p>
        </div>
      )}

      {/* ── Панели шинокунандаи муқоиса ── */}
      {compareMode && compareIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
          <button onClick={openCompare} className="flex items-center gap-2 h-11 px-5 rounded-2xl text-[13px] font-bold shadow-2xl" style={{ background: PRIMARY, color: "white" }}>
            <GitCompare className="h-4 w-4" />Муқоисаи {compareIds.length} донишҷӯ
          </button>
        </div>
      )}
    </div>
  );
}
