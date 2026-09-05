import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  SlidersHorizontal,
  FlaskConical,
  MoreHorizontal,
  Plus,
  ChevronLeft,
  ChevronRight,
  CalendarIcon,
  Printer,
  Download,
  Settings as SettingsIcon,
  Wand2,
  Construction,
  CalendarDays,
  Users2,
  GraduationCap,
  Presentation,
} from "lucide-react";
import { toast } from "sonner";
import i18n from "@/i18n";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

// ── Mock reference data (Phase 1 — visual only, no backend queries) ────────
const WEEK_LABELS = ["13 – 19 январи 2025", "20 – 26 январи 2025", "27 январ – 2 феврали 2025"];

const DAYS_TG = ["Душанбе", "Сешанбе", "Чоршанбе", "Панҷшанбе", "Ҷумъа", "Шанбе"];
const DAYS_RU = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
const DATE_LABELS = ["13.01", "14.01", "15.01", "16.01", "17.01", "18.01"];

const TIME_SLOTS = [
  "08:00 – 08:50", "09:00 – 09:50", "10:00 – 10:50", "11:00 – 11:50",
  "12:00 – 12:50", "13:00 – 13:50", "14:00 – 14:50", "15:00 – 15:50",
  "16:00 – 16:50", "17:00 – 17:50",
];

interface MockLesson {
  day: number;   // 0..5
  slot: number;  // 0..9
  subject: string;
  group: string;
  room: string;
  teacher: string;
}

const LESSONS: MockLesson[] = [
  { day: 0, slot: 0, subject: "Барномасозӣ", group: "ИТ-21", room: "A-101", teacher: "Н. Каримов" },
  { day: 0, slot: 1, subject: "Математика", group: "ИТ-22", room: "A-201", teacher: "Н. Юнусов" },
  { day: 0, slot: 2, subject: "Базаи маълумот", group: "ИТ-21", room: "Комп-1", teacher: "А. Мирзоев" },
  { day: 0, slot: 3, subject: "Забони англисӣ", group: "ИТ-23", room: "A-103", teacher: "Ш. Холиков" },
  { day: 0, slot: 5, subject: "Сохтори компютер", group: "ИТ-21", room: "A-101", teacher: "Б. Ҳасанов" },
  { day: 0, slot: 6, subject: "Технологияҳои веб", group: "ИТ-21", room: "Комп-1", teacher: "И. Исмоилов" },

  { day: 1, slot: 0, subject: "Физика", group: "ИТ-23", room: "A-202", teacher: "С. Саидов" },
  { day: 1, slot: 1, subject: "Барномасозӣ", group: "ИТ-21", room: "Комп-2", teacher: "Н. Каримов" },
  { day: 1, slot: 2, subject: "Алгоритмҳо", group: "ИТ-22", room: "A-104", teacher: "Ф. Нуров" },
  { day: 1, slot: 3, subject: "Технологияҳои веб", group: "ИТ-23", room: "Комп-1", teacher: "И. Исмоилов" },
  { day: 1, slot: 5, subject: "ИИ ва ML", group: "ИТ-21", room: "A-201", teacher: "Р. Давлатов" },
  { day: 1, slot: 6, subject: "Протоколҳои шабака", group: "ИТ-21", room: "A-104", teacher: "М. Азимов" },

  { day: 2, slot: 0, subject: "Базаи маълумот", group: "ИТ-22", room: "Комп-1", teacher: "А. Мирзоев" },
  { day: 2, slot: 1, subject: "Математика", group: "ИТ-21", room: "A-103", teacher: "Н. Юнусов" },
  { day: 2, slot: 2, subject: "Системаҳои операсионӣ", group: "ИТ-23", room: "A-202", teacher: "Д. Рустамов" },
  { day: 2, slot: 3, subject: "Барномасозӣ", group: "ИТ-22", room: "Комп-2", teacher: "Н. Каримов" },
  { day: 2, slot: 5, subject: "Забони англисӣ", group: "ИТ-23", room: "A-103", teacher: "Ш. Холиков" },
  { day: 2, slot: 6, subject: "Бехатарии иттилоот", group: "ИТ-22", room: "A-202", teacher: "А. Алиев" },

  { day: 3, slot: 0, subject: "Алгоритмҳо", group: "ИТ-21", room: "A-101", teacher: "Ф. Нуров" },
  { day: 3, slot: 1, subject: "Физика", group: "ИТ-22", room: "A-201", teacher: "С. Саидов" },
  { day: 3, slot: 2, subject: "Забони англисӣ", group: "ИТ-23", room: "A-103", teacher: "Ш. Холиков" },
  { day: 3, slot: 3, subject: "Технологияҳои веб", group: "ИТ-21", room: "Комп-1", teacher: "И. Исмоилов" },
  { day: 3, slot: 5, subject: "ИИ ва ML", group: "ИТ-21", room: "A-201", teacher: "Р. Давлатов" },
  { day: 3, slot: 6, subject: "Протоколҳои шабака", group: "ИТ-22", room: "A-104", teacher: "М. Азимов" },

  { day: 4, slot: 0, subject: "Системаҳои операсионӣ", group: "ИТ-21", room: "A-104", teacher: "Д. Рустамов" },
  { day: 4, slot: 1, subject: "Барномасозӣ", group: "ИТ-23", room: "Комп-2", teacher: "Н. Каримов" },
  { day: 4, slot: 2, subject: "Математика", group: "ИТ-22", room: "A-101", teacher: "Н. Юнусов" },
  { day: 4, slot: 3, subject: "Лоиҳаи курсӣ", group: "ИТ-21", room: "Комп-1", teacher: "Т. Собиров" },
  { day: 4, slot: 5, subject: "Базаи маълумот", group: "ИТ-23", room: "A-103", teacher: "А. Мирзоев" },
  { day: 4, slot: 6, subject: "Сохтори компютер", group: "ИТ-22", room: "A-101", teacher: "Б. Ҳасанов" },

  { day: 5, slot: 0, subject: "Протоколҳои шабака", group: "ИТ-22", room: "A-103", teacher: "М. Азимов" },
  { day: 5, slot: 1, subject: "Бехатарии иттилоот", group: "ИТ-23", room: "A-202", teacher: "А. Алиев" },
  { day: 5, slot: 2, subject: "Лоиҳаи курсӣ", group: "ИТ-21", room: "Комп-1", teacher: "Т. Собиров" },
  { day: 5, slot: 3, subject: "ИИ ва ML", group: "ИТ-21", room: "A-201", teacher: "Р. Давлатов" },
  { day: 5, slot: 5, subject: "Физика", group: "ИТ-22", room: "A-201", teacher: "С. Саидов" },
  { day: 5, slot: 6, subject: "Алгоритмҳо", group: "ИТ-22", room: "A-104", teacher: "Ф. Нуров" },
];

const PALETTE = [
  { bg: "hsl(217 91% 60% / 0.10)", border: "hsl(217 91% 60% / 0.30)", text: "hsl(217 80% 40%)" },
  { bg: "hsl(346 78% 52% / 0.10)", border: "hsl(346 78% 52% / 0.30)", text: "hsl(346 76% 42%)" },
  { bg: "hsl(160 70% 36% / 0.10)", border: "hsl(160 70% 36% / 0.30)", text: "hsl(160 68% 28%)" },
  { bg: "hsl(258 83% 58% / 0.10)", border: "hsl(258 83% 58% / 0.30)", text: "hsl(258 76% 48%)" },
  { bg: "hsl(38 92% 50% / 0.10)",  border: "hsl(38 92% 50% / 0.30)",  text: "hsl(38 84% 36%)" },
  { bg: "hsl(187 75% 40% / 0.10)", border: "hsl(187 75% 40% / 0.30)", text: "hsl(187 72% 30%)" },
  { bg: "hsl(280 70% 55% / 0.10)", border: "hsl(280 70% 55% / 0.30)", text: "hsl(280 65% 44%)" },
];

function colorFor(subject: string) {
  let h = 0;
  for (let i = 0; i < subject.length; i++) h = (h * 31 + subject.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

const ALL = "__all__";

export default function AIScheduleOverviewPage() {
  const navigate = useNavigate();
  const isRu = i18n.language === "ru";
  const days = isRu ? DAYS_RU : DAYS_TG;

  const [weekIdx, setWeekIdx] = useState(0);
  const [groupFilter, setGroupFilter] = useState(ALL);
  const [teacherFilter, setTeacherFilter] = useState(ALL);
  const [subjectFilter, setSubjectFilter] = useState(ALL);
  const [roomFilter, setRoomFilter] = useState(ALL);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [newLessonOpen, setNewLessonOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const groups = useMemo(() => [...new Set(LESSONS.map((l) => l.group))].sort(), []);
  const teachers = useMemo(() => [...new Set(LESSONS.map((l) => l.teacher))].sort(), []);
  const subjects = useMemo(() => [...new Set(LESSONS.map((l) => l.subject))].sort(), []);
  const rooms = useMemo(() => [...new Set(LESSONS.map((l) => l.room))].sort(), []);

  const visibleLessons = useMemo(() => LESSONS.filter((l) =>
    (groupFilter === ALL || l.group === groupFilter) &&
    (teacherFilter === ALL || l.teacher === teacherFilter) &&
    (subjectFilter === ALL || l.subject === subjectFilter) &&
    (roomFilter === ALL || l.room === roomFilter)
  ), [groupFilter, teacherFilter, subjectFilter, roomFilter]);

  const grid = useMemo(() => {
    const map = new Map<string, MockLesson[]>();
    for (const l of visibleLessons) {
      const key = `${l.day}-${l.slot}`;
      map.set(key, [...(map.get(key) ?? []), l]);
    }
    return map;
  }, [visibleLessons]);

  const soon = (label: string) => toast.info(isRu ? `${label} — доступно в Phase 2` : `${label} — дар Марҳилаи 2 дастрас мешавад`);

  return (
    <div className="space-y-5 pb-10">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>
            {isRu ? "Расписание занятий" : "Ҷадвали дарсӣ"}
          </h1>
          <p className="mt-0.5 text-[13px]" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu ? `Неделя: ${WEEK_LABELS[weekIdx]}` : `Ҳафта: ${WEEK_LABELS[weekIdx]}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5 rounded-xl" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {isRu ? "Фильтры" : "Филтрҳо"}
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5 rounded-xl" onClick={() => setSimOpen(true)}>
            <FlaskConical className="h-3.5 w-3.5" />
            {isRu ? "Симуляция" : "Симулятсия"}
          </Button>
          <Button
            size="sm"
            className="gap-1.5 rounded-xl text-white"
            style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}
            onClick={() => setAiOpen(true)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI {isRu ? "Оптимизация" : "Оптимизатсия"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl flex-shrink-0">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl">
              <DropdownMenuItem onClick={() => navigate("/vice-dean/ai-schedule/export")} className="gap-2">
                <Download className="h-3.5 w-3.5" /> {isRu ? "Экспорт" : "Экспорт"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => window.print()} className="gap-2">
                <Printer className="h-3.5 w-3.5" /> {isRu ? "Печать" : "Чоп кардан"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/vice-dean/ai-schedule/settings")} className="gap-2">
                <SettingsIcon className="h-3.5 w-3.5" /> {isRu ? "Настройки" : "Танзимот"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* ── Summary ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: CalendarDays, label: isRu ? "Занятий на неделе" : "Дарсҳои ин ҳафта", value: visibleLessons.length, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
          { icon: Users2,       label: isRu ? "Активные группы" : "Гурӯҳҳои фаъол",   value: groups.length,         color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
          { icon: GraduationCap,label: isRu ? "Преподаватели" : "Омӯзгорони банд",     value: teachers.length,       color: "hsl(38 84% 38%)",  bg: "hsl(38 92% 50% / 0.12)"  },
          { icon: Presentation, label: isRu ? "Аудитории заняты" : "Аудиторияҳои банд", value: rooms.length,         color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold leading-none tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="mt-0.5 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Controls ── */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl p-3" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <Select defaultValue="week" onValueChange={(v) => { if (v === "day") navigate("/vice-dean/ai-schedule/day"); }}>
          <SelectTrigger className="h-9 w-[110px] rounded-xl text-[12.5px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">{isRu ? "Неделя" : "Ҳафта"}</SelectItem>
            <SelectItem value="day">{isRu ? "День" : "Рӯз"}</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl" onClick={() => setWeekIdx((i) => (i - 1 + WEEK_LABELS.length) % WEEK_LABELS.length)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-9 w-9 rounded-xl" onClick={() => setWeekIdx((i) => (i + 1) % WEEK_LABELS.length)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 gap-1.5 rounded-xl text-[12.5px] font-semibold">
              <CalendarIcon className="h-3.5 w-3.5 opacity-60" />
              {WEEK_LABELS[weekIdx]}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto p-0 rounded-xl">
            <Calendar mode="single" onSelect={() => setDatePickerOpen(false)} initialFocus />
          </PopoverContent>
        </Popover>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Select value={groupFilter} onValueChange={setGroupFilter}>
            <SelectTrigger className="h-9 w-[150px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{isRu ? "Все группы" : "Ҳамаи гурӯҳҳо"}</SelectItem>
              {groups.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={teacherFilter} onValueChange={setTeacherFilter}>
            <SelectTrigger className="h-9 w-[170px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{isRu ? "Все преподаватели" : "Ҳамаи омӯзгорон"}</SelectItem>
              {teachers.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={subjectFilter} onValueChange={setSubjectFilter}>
            <SelectTrigger className="h-9 w-[150px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{isRu ? "Все дисциплины" : "Ҳамаи фанҳо"}</SelectItem>
              {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={roomFilter} onValueChange={setRoomFilter}>
            <SelectTrigger className="h-9 w-[160px] rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{isRu ? "Все аудитории" : "Ҳамаи аудиторияҳо"}</SelectItem>
              {rooms.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>

          <Button size="sm" className="h-9 gap-1.5 rounded-xl" onClick={() => setNewLessonOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            {isRu ? "Новый урок" : "Дарси нав"}
          </Button>
        </div>
      </div>

      {/* ── Timetable grid ── */}
      <div className="overflow-x-auto rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead>
            <tr>
              <th className="w-[110px] px-3 py-3 text-[11px] font-black uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>
                {isRu ? "Время" : "Вақт"}
              </th>
              {days.map((d, i) => (
                <th key={d} className="px-3 py-3 align-top" style={{ borderBottom: "1px solid hsl(var(--border))", borderLeft: "1px solid hsl(var(--border))" }}>
                  <p className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{d}</p>
                  <p className="text-[10.5px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>{DATE_LABELS[i]}</p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TIME_SLOTS.map((slotLabel, slotIdx) => (
              <tr key={slotLabel}>
                <td className="px-3 py-2 text-[11.5px] font-semibold" style={{ color: "hsl(var(--muted-foreground))", borderBottom: "1px solid hsl(var(--border))" }}>
                  {slotLabel}
                </td>
                {days.map((_, dayIdx) => {
                  const cell = grid.get(`${dayIdx}-${slotIdx}`) ?? [];
                  return (
                    <td
                      key={dayIdx}
                      className="p-1.5 align-top"
                      style={{ borderBottom: "1px solid hsl(var(--border))", borderLeft: "1px solid hsl(var(--border))", minWidth: 150 }}
                    >
                      {cell.map((l, i) => {
                        const c = colorFor(l.subject);
                        return (
                          <div
                            key={i}
                            className="mb-1 rounded-lg px-2.5 py-1.5 last:mb-0"
                            style={{ background: c.bg, border: `1px solid ${c.border}` }}
                          >
                            <p className="truncate text-[11.5px] font-bold" style={{ color: c.text }}>{l.subject}</p>
                            <p className="truncate text-[10px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>
                              {isRu ? "Гр." : "Гр."} {l.group} | {l.room}
                            </p>
                            <p className="truncate text-[10px] font-medium" style={{ color: "hsl(var(--muted-foreground))" }}>{l.teacher}</p>
                          </div>
                        );
                      })}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Filters sheet (foundation) ── */}
      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="right" className="w-[340px]">
          <SheetHeader>
            <SheetTitle>{isRu ? "Фильтры расписания" : "Филтрҳои ҷадвал"}</SheetTitle>
          </SheetHeader>
          <div className="mt-5 space-y-4">
            <div>
              <Label className="mb-2 block text-[11.5px] font-bold uppercase tracking-wide">{isRu ? "Тип занятия" : "Намуди дарс"}</Label>
              <div className="space-y-2">
                {(isRu ? ["Лекция", "Семинар", "Лаборатория"] : ["Лексия", "Семинар", "Лаборатория"]).map((l) => (
                  <label key={l} className="flex items-center gap-2 text-[13px]">
                    <Checkbox /> {l}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <Label className="mb-2 block text-[11.5px] font-bold uppercase tracking-wide">{isRu ? "Тип аудитории" : "Намуди аудитория"}</Label>
              <div className="space-y-2">
                {(isRu ? ["Компьютерная", "Обычная", "Лаборатория"] : ["Компютерӣ", "Оддӣ", "Лабораторӣ"]).map((l) => (
                  <label key={l} className="flex items-center gap-2 text-[13px]">
                    <Checkbox /> {l}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <SheetFooter className="mt-6">
            <Button className="w-full rounded-xl" onClick={() => { setFiltersOpen(false); soon(isRu ? "Расширенные фильтры" : "Филтрҳои иловагӣ"); }}>
              {isRu ? "Применить" : "Татбиқ кардан"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* ── Simulation dialog (foundation) ── */}
      <Dialog open={simOpen} onOpenChange={setSimOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><FlaskConical className="h-4 w-4" /> {isRu ? "Симуляция расписания" : "Симулятсияи ҷадвал"}</DialogTitle>
            <DialogDescription>
              {isRu
                ? "Проверка изменений расписания «что если» перед публикацией — появится в Phase 2."
                : "Санҷиши тағйироти ҷадвал ба таври «агар...» пеш аз интишор — дар Марҳилаи 2 илова мешавад."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setSimOpen(false)}>{isRu ? "Закрыть" : "Пӯшидан"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── AI optimization dialog (foundation) ── */}
      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-violet-500" /> AI {isRu ? "Оптимизация расписания" : "Оптимизатсияи ҷадвал"}</DialogTitle>
            <DialogDescription>
              {isRu
                ? "AI-движок автоматически перестроит расписание для минимизации конфликтов и простоев аудиторий."
                : "Муҳаррики AI ҷадвалро худкор аз нав месозад барои кам кардани бархӯрдҳо ва вақти холии аудиторияҳо."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(isRu
              ? ["Устранение конфликтов", "Баланс нагрузки", "Свободные окна", "Приоритет по кафедрам"]
              : ["Бартараф кардани бархӯрдҳо", "Тавозуни сарборӣ", "Кам кардани вақти холӣ", "Афзалият аз рӯи кафедра"]
            ).map((b) => (
              <div key={b} className="rounded-xl px-3 py-2.5 text-[11.5px]" style={{ background: "hsl(var(--muted)/0.5)" }}>{b}</div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setAiOpen(false)}>{isRu ? "Закрыть" : "Пӯшидан"}</Button>
            <Button className="gap-1.5 rounded-xl text-white" style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }} onClick={() => { setAiOpen(false); navigate("/vice-dean/ai-schedule/generator"); }}>
              <Wand2 className="h-3.5 w-3.5" /> {isRu ? "Открыть генератор" : "Кушодани генератор"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── New lesson dialog (form foundation, no persistence yet) ── */}
      <Dialog open={newLessonOpen} onOpenChange={setNewLessonOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>{isRu ? "Новый урок" : "Дарси нав"}</DialogTitle>
            <DialogDescription className="flex items-center gap-1.5">
              <Construction className="h-3.5 w-3.5" />
              {isRu
                ? "Форма-заготовка — реальное сохранение появится вместе с реальными данными расписания (Milestone 3)"
                : "Шакли пойгоҳӣ — сабти воқеӣ якҷоя бо маълумоти воқеии ҷадвал меояд (Milestone 3)"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Группа" : "Гурӯҳ"}</Label>
              <Select><SelectTrigger className="h-9 rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб"} /></SelectTrigger>
                <SelectContent>{groups.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Дисциплина" : "Фан"}</Label>
              <Select><SelectTrigger className="h-9 rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб"} /></SelectTrigger>
                <SelectContent>{subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Преподаватель" : "Омӯзгор"}</Label>
              <Select><SelectTrigger className="h-9 rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб"} /></SelectTrigger>
                <SelectContent>{teachers.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Аудитория" : "Аудитория"}</Label>
              <Select><SelectTrigger className="h-9 rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб"} /></SelectTrigger>
                <SelectContent>{rooms.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "День" : "Рӯз"}</Label>
              <Select><SelectTrigger className="h-9 rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб"} /></SelectTrigger>
                <SelectContent>{days.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Время" : "Вақт"}</Label>
              <Select><SelectTrigger className="h-9 rounded-xl"><SelectValue placeholder={isRu ? "Выбрать" : "Интихоб"} /></SelectTrigger>
                <SelectContent>{TIME_SLOTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label className="mb-1.5 block text-[11.5px] font-semibold">{isRu ? "Примечание" : "Қайд"}</Label>
              <Textarea rows={2} placeholder={isRu ? "Необязательно" : "Ихтиёрӣ"} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setNewLessonOpen(false)}>{isRu ? "Отмена" : "Бекор кардан"}</Button>
            <Button className="rounded-xl" onClick={() => { setNewLessonOpen(false); soon(isRu ? "Сохранение урока" : "Сабти дарс"); }}>
              {isRu ? "Сохранить" : "Сабт кардан"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
