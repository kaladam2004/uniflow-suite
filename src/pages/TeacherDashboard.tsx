import { Link } from "react-router-dom";
import {
  BookOpen,
  Users,
  Calendar,
  Star,
  CheckCircle2,
  AlertCircle,
  FileText,
  ArrowRight,
  Eye,
  Edit2,
  TrendingUp,
  BookMarked,
  ClipboardList,
  BarChart2,
  Library,
  Receipt,
  Info,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

// ── mock data ─────────────────────────────────────────────────────────────────

const TODAY_SCHEDULE = [
  { time: "08:00 – 09:30", subject: "Базаҳои додаҳо",      group: "ИТ-21-1", room: "201" },
  { time: "09:45 – 11:15", subject: "Алгоритмҳо",          group: "ИТ-21-2", room: "201" },
  { time: "11:30 – 13:00", subject: "Барномасозй (Java)",   group: "ИТ-22-1", room: "202" },
  { time: "14:00 – 15:30", subject: "Базаҳои додаҳо",      group: "ИТ-21-1", room: "201" },
];

const NOTIFICATIONS = [
  {
    icon: "alert",
    color: "bg-red-100 text-red-500",
    text: "Рейтинги даври 2 барои фани Базаҳои додаҳо фаъол аст",
    date: "20.05.2025", time: "09:10",
  },
  {
    icon: "file",
    color: "bg-orange-100 text-orange-500",
    text: 'Силлабуси фанни "Алгоритмҳо" бояд то 25.05 тасдиқ карда шавад',
    date: "19.05.2025", time: "16:45",
  },
  {
    icon: "info",
    color: "bg-blue-100 text-blue-500",
    text: 'Санҷиши фанни "Барномасозй (Java)" ба маркази тест ирсол шуд',
    date: "19.05.2025", time: "14:30",
  },
  {
    icon: "check",
    color: "bg-green-100 text-green-500",
    text: "Журнали дарси 19.05.2025 захира шуд",
    date: "19.05.2025", time: "11:20",
  },
];

const ATTENDANCE = [
  { label: "Ҳузур доранд", value: 85, pct: "87.2%", color: "#22c55e" },
  { label: "Ғайри ҳузур",  value: 10, pct: "10.3%", color: "#ef4444" },
  { label: "Дер омаданд",  value: 3,  pct: "3.1%",  color: "#eab308" },
];

const RATINGS = [
  { subject: "Базаҳои додаҳо",   group: "ИТ-21-1", active: true,  deadline: "30.05.2025" },
  { subject: "Алгоритмҳо",        group: "ИТ-21-2", active: true,  deadline: "31.05.2025" },
  { subject: "Барномасозй (Java)", group: "ИТ-22-1", active: true,  deadline: "28.05.2025" },
  { subject: "Базаҳои додаҳо",   group: "ИТ-21-1", active: false, deadline: "—" },
];

const TESTS = [
  { name: "Тест 1 – Базаҳои додаҳо", group: "ИТ-21-1", status: "sent"     },
  { name: "Тест 2 – Алгоритмҳо",      group: "ИТ-21-2", status: "draft"    },
  { name: "Тест 1 – Java",             group: "ИТ-22-1", status: "approved" },
];

const STUDENTS = [
  { n: 1, name: "Аҳмадзода Сомон",  group: "ИТ-21-1", att: 92, avg: 82.5, grade: "Хуб"   },
  { n: 2, name: "Мирзоев Фаридун",  group: "ИТ-21-1", att: 78, avg: 68.0, grade: "Миёна" },
  { n: 3, name: "Умаров Сардор",    group: "ИТ-21-1", att: 65, avg: 55.0, grade: "Ҳавф"  },
  { n: 4, name: "Қурбонов Иброҳим", group: "ИТ-21-1", att: 88, avg: 75.0, grade: "Хуб"   },
  { n: 5, name: "Назарова Мадина",  group: "ИТ-21-1", att: 91, avg: 89.0, grade: "Аъло"  },
];

const QUICK = [
  { icon: BookMarked,    label: "Электронӣ журнал", to: "/journal",  bg: "bg-blue-50",   color: "text-blue-600"    },
  { icon: BookOpen,      label: "Силлабусҳо",       to: "/syllabus", bg: "bg-emerald-50",color: "text-emerald-600" },
  { icon: Star,          label: "Рейтингҳо",        to: "/ratings",  bg: "bg-amber-50",  color: "text-amber-500"  },
  { icon: ClipboardList, label: "Санҷишҳо",         to: "/exams",    bg: "bg-orange-50", color: "text-orange-500" },
  { icon: FileText,      label: "Ҳомахориҳо",       to: "/homework", bg: "bg-orange-50", color: "text-orange-500" },
  { icon: BarChart2,     label: "Натиҷаҳо",         to: "/results",  bg: "bg-blue-50",   color: "text-blue-500"   },
  { icon: Library,       label: "Китобхона",        to: "/library",  bg: "bg-sky-50",    color: "text-sky-600"    },
  { icon: Receipt,       label: "Ҳисоботҳо",        to: "/reports",  bg: "bg-violet-50", color: "text-violet-600" },
];

// ── helpers ───────────────────────────────────────────────────────────────────

function SectionNum({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#1e3a8a] text-white text-sm font-bold shrink-0">
      {n}
    </span>
  );
}

function CardHead({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-2.5 mb-4">
      <SectionNum n={n} />
      <h2 className="text-[15px] font-bold text-gray-800">{title}</h2>
    </div>
  );
}

function MoreLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="mt-4 flex items-center gap-1 text-[#1e3a8a] text-sm font-medium hover:underline"
    >
      {label} <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}

function attColor(v: number) {
  if (v >= 90) return "text-green-600 font-semibold";
  if (v >= 75) return "text-orange-500 font-semibold";
  return "text-red-500 font-semibold";
}

function gradeColor(g: string) {
  if (g === "Аъло")  return "text-blue-600  font-semibold";
  if (g === "Хуб")   return "text-green-600 font-semibold";
  if (g === "Миёна") return "text-orange-500 font-semibold";
  return "text-red-500 font-semibold";
}

function TestBadge({ s }: { s: string }) {
  if (s === "sent")
    return <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">Ирсол шуд</span>;
  if (s === "approved")
    return <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">Тасдиқ шуд</span>;
  return <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500">Лоиҳа</span>;
}

function NotifIcon({ type, colorCls }: { type: string; colorCls: string }) {
  const cls = `h-4 w-4`;
  return (
    <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${colorCls}`}>
      {type === "alert" && <AlertCircle className={cls} />}
      {type === "file"  && <FileText    className={cls} />}
      {type === "info"  && <Info        className={cls} />}
      {type === "check" && <CheckCircle2 className={cls} />}
    </span>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex flex-col ${className}`}>
      {children}
    </div>
  );
}

// ── main ──────────────────────────────────────────────────────────────────────

export default function TeacherDashboard() {
  return (
    <div className="space-y-5">

      {/* ── Row 1: 3 columns ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* 1 – Имрӯз: Ҷадвали дарсҳо */}
        <Card>
          <CardHead n={1} title="Имрӯз: Ҷадвали дарсҳо" />
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 border-b border-gray-100">
                  <th className="pb-2.5 text-left font-medium">Вақт</th>
                  <th className="pb-2.5 text-left font-medium">Дисциплина</th>
                  <th className="pb-2.5 text-left font-medium">Гурӯҳ</th>
                  <th className="pb-2.5 text-left font-medium">Синфхона</th>
                  <th className="pb-2.5 text-right font-medium">Амалиёт</th>
                </tr>
              </thead>
              <tbody>
                {TODAY_SCHEDULE.map((r, i) => (
                  <tr key={i} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors">
                    <td className="py-2.5 text-gray-500 text-xs whitespace-nowrap">{r.time}</td>
                    <td className="py-2.5 font-medium text-gray-800 text-xs">{r.subject}</td>
                    <td className="py-2.5 text-gray-500 text-xs">{r.group}</td>
                    <td className="py-2.5 text-gray-500 text-xs">{r.room}</td>
                    <td className="py-2.5 text-right">
                      <Link
                        to="/journal"
                        className="inline-flex items-center px-3 py-1 rounded-lg bg-[#1e3a8a] hover:bg-[#1e40af] text-white text-xs font-medium transition-colors"
                      >
                        Журнал
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <MoreLink to="/schedule" label="Намоиш додани ҷадвали пурра" />
        </Card>

        {/* 2 – Омори умумй */}
        <Card>
          <CardHead n={2} title="Омори умумй" />
          <div className="grid grid-cols-2 gap-3 flex-1">
            {[
              { label: "Дарсҳои имрӯза",    val: 4,       icon: Calendar,   color: "text-blue-500"   },
              { label: "Дарсҳои ҳафта",     val: 16,      icon: BookOpen,   color: "text-indigo-500" },
              { label: "Гурӯҳҳо",           val: 4,       icon: Users,      color: "text-emerald-500"},
              { label: "Донишҷӯён",         val: 98,      icon: Users,      color: "text-teal-500"   },
              { label: "Ҳузури миёна",      val: "87.2%", icon: TrendingUp, color: "text-green-500"  },
              { label: "Рейтингҳои фаъол",  val: 2,       icon: Star,       color: "text-amber-500"  },
            ].map((s, i) => (
              <div key={i} className="bg-gray-50 rounded-xl p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] text-gray-400 mb-1 leading-tight">{s.label}</p>
                  <p className="text-2xl font-bold text-gray-800 leading-none">{s.val}</p>
                </div>
                <s.icon className={`h-5 w-5 ${s.color} shrink-0`} />
              </div>
            ))}
          </div>
        </Card>

        {/* 3 – Огоҳи ва хабарҳо */}
        <Card>
          <CardHead n={3} title="Огоҳи ва хабарҳо" />
          <div className="space-y-2.5 flex-1">
            {NOTIFICATIONS.map((n, i) => (
              <div key={i} className="flex items-start gap-2.5 pb-2.5 border-b border-gray-50 last:border-0 last:pb-0">
                <NotifIcon type={n.icon} colorCls={n.color} />
                <p className="flex-1 text-xs text-gray-700 leading-snug">{n.text}</p>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] text-gray-400 leading-tight">{n.date}</p>
                  <p className="text-[10px] text-gray-400 leading-tight">{n.time}</p>
                </div>
              </div>
            ))}
          </div>
          <MoreLink to="/notifications" label="Ҳамаи огоҳиҳоро бинед" />
        </Card>
      </div>

      {/* ── Row 2: 3 columns ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* 4 – Ҳузур (имрӯз) */}
        <Card>
          <CardHead n={4} title="Ҳузур (имрӯз)" />
          <div className="flex items-center gap-4 flex-1">
            <div className="relative shrink-0" style={{ width: 136, height: 136 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={ATTENDANCE}
                    dataKey="value"
                    cx="50%" cy="50%"
                    innerRadius={42} outerRadius={60}
                    startAngle={90} endAngle={-270}
                    strokeWidth={0}
                  >
                    {ATTENDANCE.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[17px] font-extrabold text-gray-800 leading-none">87.2%</span>
                <span className="text-[9px] text-gray-500 text-center mt-0.5 leading-tight">Ҳузури<br/>умумй</span>
              </div>
            </div>
            <div className="space-y-3 flex-1">
              {ATTENDANCE.map((d, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
                  <span className="flex-1 text-xs text-gray-600">{d.label}</span>
                  <span className="font-bold text-gray-800 text-xs">{d.value}</span>
                  <span className="text-gray-400 text-[11px] w-12 text-right">({d.pct})</span>
                </div>
              ))}
            </div>
          </div>
          <MoreLink to="/journal" label="Тафсилоти ҳузур" />
        </Card>

        {/* 5 – Рейтингҳо (даври 2) */}
        <Card>
          <CardHead n={5} title="Рейтингҳо (даври 2)" />
          <table className="w-full text-sm flex-1">
            <thead>
              <tr className="text-xs text-gray-400 border-b border-gray-100">
                <th className="pb-2.5 text-left font-medium">Дисциплина</th>
                <th className="pb-2.5 text-left font-medium">Гурӯҳ</th>
                <th className="pb-2.5 text-left font-medium">Ҳолат</th>
                <th className="pb-2.5 text-right font-medium">Санаи охир</th>
              </tr>
            </thead>
            <tbody>
              {RATINGS.map((r, i) => (
                <tr key={i} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors">
                  <td className="py-2.5 text-xs font-medium text-gray-800">{r.subject}</td>
                  <td className="py-2.5 text-xs text-gray-500">{r.group}</td>
                  <td className="py-2.5">
                    {r.active
                      ? <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-500 text-white">Фаъол</span>
                      : <span className="text-xs text-gray-400">Ҳанӯз нест</span>
                    }
                  </td>
                  <td className="py-2.5 text-xs text-gray-500 text-right">{r.deadline}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <MoreLink to="/ratings" label="Ба саҳифаи рейтингҳо" />
        </Card>

        {/* 6 – Санҷишҳо ва тестҳо */}
        <Card>
          <CardHead n={6} title="Санҷишҳо ва тестҳо" />
          <table className="w-full text-sm flex-1">
            <thead>
              <tr className="text-xs text-gray-400 border-b border-gray-100">
                <th className="pb-2.5 text-left font-medium">Санҷиш / Тест</th>
                <th className="pb-2.5 text-left font-medium">Гурӯҳ</th>
                <th className="pb-2.5 text-left font-medium">Ҳолат</th>
                <th className="pb-2.5 text-right font-medium">Амалиёт</th>
              </tr>
            </thead>
            <tbody>
              {TESTS.map((t, i) => (
                <tr key={i} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors">
                  <td className="py-2.5 text-xs font-medium text-gray-800">{t.name}</td>
                  <td className="py-2.5 text-xs text-gray-500">{t.group}</td>
                  <td className="py-2.5"><TestBadge s={t.status} /></td>
                  <td className="py-2.5 text-right">
                    <button className="text-gray-400 hover:text-[#1e3a8a] transition-colors">
                      {t.status === "draft"
                        ? <Edit2 className="h-4 w-4" />
                        : <Eye className="h-4 w-4" />
                      }
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <MoreLink to="/exams" label="Ҳамаи тестҳо" />
        </Card>
      </div>

      {/* ── Row 3: 3 columns (7 spans 2, 8 spans 1) ──────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* 7 – Донишҷӯёни зери назорати ман */}
        <Card className="lg:col-span-2">
          <CardHead n={7} title="Донишҷӯёни зери назорати ман" />
          <table className="w-full text-sm flex-1">
            <thead>
              <tr className="text-xs text-gray-400 border-b border-gray-100">
                <th className="pb-2.5 text-left font-medium w-6">#</th>
                <th className="pb-2.5 text-left font-medium">Ном ва насаб</th>
                <th className="pb-2.5 text-left font-medium">Гурӯҳ</th>
                <th className="pb-2.5 text-left font-medium">Ҳузур %</th>
                <th className="pb-2.5 text-left font-medium">Рейтинги миёна</th>
                <th className="pb-2.5 text-left font-medium">Эзоҳ</th>
              </tr>
            </thead>
            <tbody>
              {STUDENTS.map((s) => (
                <tr key={s.n} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors">
                  <td className="py-2.5 text-xs text-gray-400">{s.n}</td>
                  <td className="py-2.5 text-xs font-semibold text-gray-800">{s.name}</td>
                  <td className="py-2.5 text-xs text-gray-500">{s.group}</td>
                  <td className={`py-2.5 text-xs ${attColor(s.att)}`}>{s.att}%</td>
                  <td className="py-2.5 text-xs text-gray-700 font-medium">{s.avg}</td>
                  <td className={`py-2.5 text-xs ${gradeColor(s.grade)}`}>{s.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <MoreLink to="/my-courses" label="Ба рӯйхати пурра" />
        </Card>

        {/* 8 – Дастрасии зуд */}
        <Card>
          <CardHead n={8} title="Дастрасии зуд" />
          <div className="grid grid-cols-4 gap-3 flex-1 content-start">
            {QUICK.map((q, i) => (
              <Link
                key={i}
                to={q.to}
                className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all text-center group"
              >
                <span className={`w-10 h-10 rounded-xl ${q.bg} flex items-center justify-center`}>
                  <q.icon className={`h-5 w-5 ${q.color}`} />
                </span>
                <span className="text-[10px] text-gray-600 font-medium leading-tight text-center">{q.label}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
