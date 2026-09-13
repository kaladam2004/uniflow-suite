import React from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { SmartBadge } from "@/components/smart/SmartBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Network, Shield, Users, BookOpen, Clock, BrainCircuit,
  Layers, Building2, CheckCircle2, GraduationCap,
  Sparkles, MonitorPlay, ChevronRight, Workflow, ArrowRight,
  FileText, Home, Landmark, UserCog, Mic, MessageSquareText, Wand2,
  Target, ShieldCheck, TrendingUp, Map, Cpu, Server, Database as DbIcon,
  GripVertical, Loader2, CalendarDays, UserPlus, UserCheck,
  PenTool, Search, Bell, ClipboardList, QrCode,
  Camera, ScanFace, Lock, Route, FileSpreadsheet, Radar, Eye,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────
// Real data — grounded in the actual repo (App.tsx / src/routes/*, the
// app_role enum, edge functions, migrations). Route paths below are the
// real top-level routes each role's sidebar exposes (dynamic `:id` detail
// routes omitted for scannability, everything else kept).
// ─────────────────────────────────────────────────────────────────────────

type FlowNode = { label: string; to?: string };

const SYSTEM_FLOW: FlowNode[] = [
  { label: "Қабул", to: "/registrar/admission" },
  { label: "Донишҷӯён", to: "/registrar/students" },
  { label: "Факултетҳо", to: "/super-admin/faculties" },
  { label: "Кафедраҳо", to: "/super-admin/departments" },
  { label: "Гурӯҳҳо", to: "/super-admin/groups" },
  { label: "Нақшаи таълим", to: "/super-admin/curriculum" },
  { label: "Силлабус", to: "/teacher/syllabus" },
  { label: "Омӯзгорон", to: "/hod/teachers" },
  { label: "Сарбор", to: "/hod/loads" },
  { label: "Ҷадвал", to: "/vice-dean/ai-schedule" },
  { label: "Журнал", to: "/teacher/journal" },
  { label: "Иштирок", to: "/dean/attendance" },
  { label: "Арзёбӣ", to: "/teacher/quizzes" },
  { label: "Имтиҳонҳо", to: "/exam-manager" },
  { label: "Натиҷаҳо", to: "/dean/results" },
  { label: "Хобгоҳ", to: "/dormitory-manager" },
  { label: "Дархостҳо", to: "/student/complaints" },
  { label: "Огоҳиномаҳо", to: "/student/notifications" },
  { label: "Аналитика/AI", to: "#ai-ml" },
];

const LIVE_EVIDENCE = [
  { label: "Корбарон", value: "950+", note: "Профилҳои фаъол" },
  { label: "Сабти рейтинг", value: "14,218+", note: "Баҳоҳои R1/R2" },
  { label: "Вазифаи хонагӣ", value: "20,720+", note: "Супоридашуда" },
  { label: "Логҳои аудит", value: "2,162+", note: "Амалиёти амниятӣ" },
  { label: "Версияҳои ҷадвал", value: "3+", note: "Лоиҳаҳои AI" },
  { label: "Аризаи хобгоҳ", value: "410+", note: "Коркардшуда" },
];

type Role = {
  key: string;
  name: string;
  group: "lead" | "academic" | "service";
  base: string;
  routes: FlowNode[];
  actions: string[];
};

const ROLES: Role[] = [
  {
    key: "super_admin", name: "Super Admin", group: "lead", base: "/super-admin", actions: ["Танзими нақшҳо", "Audit Log"], routes: [
      { label: "Дашборд", to: "/super-admin" }, { label: "Корбарон", to: "/super-admin/users" }, { label: "Нақшҳо", to: "/super-admin/roles" },
      { label: "Факултетҳо", to: "/super-admin/faculties" }, { label: "Кафедраҳо", to: "/super-admin/departments" }, { label: "Гурӯҳҳо", to: "/super-admin/groups" },
      { label: "Донишҷӯён", to: "/super-admin/students" }, { label: "Аудиторияҳо", to: "/super-admin/classrooms" }, { label: "Фанҳо", to: "/super-admin/subjects" },
      { label: "Нақшаи таълим", to: "/super-admin/curriculum" }, { label: "Силлабус", to: "/super-admin/syllabus" }, { label: "Вазифаи хонагӣ", to: "/super-admin/homework" },
      { label: "Ҷадвал", to: "/super-admin/schedule" }, { label: "Журнал", to: "/super-admin/journal" }, { label: "Рейтингҳо", to: "/super-admin/ratings" },
      { label: "Имтиҳонҳо", to: "/super-admin/exams" }, { label: "Натиҷаҳо", to: "/super-admin/results" }, { label: "Давраи рейтинг", to: "/super-admin/rating-periods" },
      { label: "Шартномаҳо", to: "/super-admin/contracts" }, { label: "Китобхона", to: "/super-admin/library" }, { label: "Хобгоҳ", to: "/super-admin/dormitory" },
      { label: "Эълонҳо", to: "/super-admin/announcements" }, { label: "Audit Log", to: "/super-admin/audit-logs" }, { label: "Тақвим", to: "/super-admin/calendar" },
      { label: "Тасдиқҳо", to: "/super-admin/approvals" }, { label: "Мубодилаи маълумот", to: "/super-admin/import-export" }, { label: "Маркази AI", to: "/super-admin/ai-settings" },
      { label: "Танзимоти система", to: "/super-admin/settings" },
    ]
  },
  {
    key: "rector", name: "Ректор", group: "lead", base: "/rector", actions: ["Тасдиқи фармонҳо", "Таҳлили натиҷабахшӣ"], routes: [
      { label: "Дашборд", to: "/rector" }, { label: "Факултетҳо", to: "/rector/faculties" }, { label: "Кафедраҳо", to: "/rector/departments" },
      { label: "Гурӯҳҳо", to: "/rector/groups" }, { label: "Донишҷӯён", to: "/rector/students" }, { label: "Натиҷабахшӣ", to: "/rector/performance" },
      { label: "Кадрҳо", to: "/rector/staff" }, { label: "Фармонҳо", to: "/rector/orders" }, { label: "Нақшаи таълим", to: "/rector/curriculum" },
      { label: "Силлабус", to: "/rector/syllabus" }, { label: "Тақвим", to: "/rector/calendar" }, { label: "Имтиҳонҳо", to: "/rector/exams" },
      { label: "Натиҷаҳо", to: "/rector/results" }, { label: "Эълонҳо", to: "/rector/announcements" }, { label: "Транскрипт", to: "/rector/transcript" },
      { label: "Шартномаҳо", to: "/rector/contracts" }, { label: "Гузоришҳои стратегӣ", to: "/rector/strategic-reports" }, { label: "Аудиторияҳо", to: "/rector/auditoriums" },
      { label: "Хобгоҳ", to: "/rector/dormitory" }, { label: "Китобхона", to: "/rector/library" }, { label: "Шикоятҳо", to: "/rector/complaints" },
      { label: "Танзимот", to: "/rector/settings" }, { label: "Корбарон", to: "/rector/users" }, { label: "Давраи рейтинг", to: "/rector/rating-periods" },
    ]
  },
  {
    key: "academic_council", name: "Шӯрои илмӣ", group: "lead", base: "/academic-council", actions: ["Тасдиқи имтиҳонот"], routes: [
      { label: "Дашборд", to: "/academic-council" }, { label: "Нақшаи таълим", to: "/academic-council/curriculum" }, { label: "Силлабусҳо", to: "/academic-council/syllabi" },
      { label: "Фанҳо", to: "/academic-council/subjects" }, { label: "Натиҷаҳо", to: "/academic-council/results" }, { label: "Тақвим", to: "/academic-council/calendar" },
      { label: "Имтиҳонҳо", to: "/academic-council/exams" }, { label: "Эълонҳо", to: "/academic-council/announcements" }, { label: "Огоҳиномаҳо", to: "/academic-council/notifications" },
    ]
  },
  {
    key: "dean", name: "Декан", group: "lead", base: "/dean", actions: ["Тасдиқи фармонҳо", "Назорати иштирок", "Мубодилаи интеллектуалии маълумот"], routes: [
      { label: "Дашборд", to: "/dean" }, { label: "Кафедраҳо", to: "/dean/departments" }, { label: "Гурӯҳҳо", to: "/dean/groups" },
      { label: "Фанҳо", to: "/dean/subjects" }, { label: "Силлабус", to: "/dean/syllabus" }, { label: "Аудиторияҳо", to: "/dean/classrooms" },
      { label: "Журнал", to: "/dean/journal" }, { label: "Натиҷаҳо", to: "/dean/results" }, { label: "Донишҷӯён", to: "/dean/students" },
      { label: "Кадрҳо", to: "/dean/teachers" }, { label: "Кураторҳо", to: "/dean/curators" }, { label: "Иштирок", to: "/dean/attendance" },
      { label: "Ҷадвал", to: "/dean/schedule" }, { label: "Нақшаи таълим", to: "/dean/curriculum" }, { label: "Натиҷабахшӣ", to: "/dean/performance" },
      { label: "Имтиҳонҳо", to: "/dean/exams" }, { label: "Шартномаҳо", to: "/dean/contracts" }, { label: "Дар хатар", to: "/dean/blocked" },
      { label: "Эълонҳо", to: "/dean/announcements" }, { label: "Мубодилаи маълумот", to: "/dean/reports" }, { label: "Фармонҳо", to: "/dean/orders" },
      { label: "AI Ассистент", to: "/dean/ai-assistant" }, { label: "Тақвим", to: "/dean/calendar" }, { label: "Давраи рейтинг", to: "/dean/rating-periods" },
    ]
  },
  {
    key: "vice_dean", name: "Муовини декан", group: "lead", base: "/vice-dean", actions: ["Нашри ҷадвал", "Ҳалли ихтилофҳо"], routes: [
      { label: "Дашборд", to: "/vice-dean" }, { label: "Ҷадвал", to: "/vice-dean/schedule" }, { label: "AI Ҷадвалсоз", to: "/vice-dean/ai-schedule" },
      { label: "Шартномаҳо", to: "/vice-dean/contracts" }, { label: "Иштирок", to: "/vice-dean/attendance" }, { label: "Гурӯҳҳо", to: "/vice-dean/groups" },
      { label: "Фанҳо", to: "/vice-dean/subjects" }, { label: "Силлабус", to: "/vice-dean/syllabus" }, { label: "Фармонҳо", to: "/vice-dean/orders" },
      { label: "Донишҷӯён", to: "/vice-dean/students" }, { label: "Дар хатар", to: "/vice-dean/blocked" }, { label: "Натиҷабахшӣ", to: "/vice-dean/performance" },
      { label: "Нақшаи таълим", to: "/vice-dean/curriculum" }, { label: "Кафедраҳо", to: "/vice-dean/departments" }, { label: "Имтиҳонҳо", to: "/vice-dean/exams" },
      { label: "Эълонҳо", to: "/vice-dean/announcements" }, { label: "Кадрҳо", to: "/vice-dean/teachers" }, { label: "Гузоришҳо", to: "/vice-dean/reports" },
      { label: "AI Ассистент", to: "/vice-dean/ai-assistant" }, { label: "Тақвим", to: "/vice-dean/calendar" }, { label: "Давраи рейтинг", to: "/vice-dean/rating-periods" },
    ]
  },
  {
    key: "head_of_department", name: "Мудири кафедра", group: "lead", base: "/hod", actions: ["Тақсими сарбор"], routes: [
      { label: "Дашборд", to: "/hod" }, { label: "Омӯзгорон", to: "/hod/teachers" }, { label: "Сарбор", to: "/hod/loads" },
      { label: "Силлабусҳо", to: "/hod/syllabi" }, { label: "Гурӯҳҳо", to: "/hod/groups" }, { label: "Донишҷӯён", to: "/hod/students" },
      { label: "Фанҳо", to: "/hod/subjects" }, { label: "Нақшаи таълим", to: "/hod/curriculum" }, { label: "Натиҷаи омӯзгорон", to: "/hod/performance" },
      { label: "Имтиҳонҳо", to: "/hod/exams" }, { label: "Ҷадвал", to: "/hod/schedule" }, { label: "Журналҳо", to: "/hod/journals" },
      { label: "Гузоришҳо", to: "/hod/reports" }, { label: "Эълонҳо", to: "/hod/announcements" }, { label: "Огоҳиномаҳо", to: "/hod/notifications" },
    ]
  },
  {
    key: "teacher", name: "Омӯзгор", group: "academic", base: "/teacher", actions: ["Гузоштани баҳо", "Тавлиди тест бо AI"], routes: [
      { label: "Дашборд", to: "/teacher" }, { label: "Ҷадвали ман", to: "/teacher/schedule" }, { label: "Гурӯҳҳои ман", to: "/teacher/groups" },
      { label: "Журнал", to: "/teacher/journal" }, { label: "Силлабус", to: "/teacher/syllabus" }, { label: "Вазифаи хонагӣ", to: "/teacher/homework" },
      { label: "Рейтингҳо", to: "/teacher/ratings" }, { label: "Имтиҳонҳо", to: "/teacher/exams" }, { label: "Натиҷаҳо", to: "/teacher/results" },
      { label: "AI Тестсоз", to: "/teacher/quizzes" }, { label: "Гузоришҳо", to: "/teacher/reports" }, { label: "Ирсоли китоб", to: "/teacher/library" },
      { label: "Каталоги китоб", to: "/teacher/library/catalog" }, { label: "AI Китобхона", to: "/teacher/library/chat" }, { label: "Курсҳои ман", to: "/teacher/courses" },
      { label: "Эълонҳо", to: "/teacher/announcements" },
    ]
  },
  {
    key: "curator", name: "Куратор", group: "academic", base: "/curator", actions: ["Назорати иштирок"], routes: [
      { label: "Дашборд", to: "/curator" }, { label: "Донишҷӯёни ман", to: "/curator/students" }, { label: "Иштирок", to: "/curator/attendance" },
      { label: "Ҷадвали гурӯҳ", to: "/curator/schedule" }, { label: "Рейтингҳо", to: "/curator/performance" }, { label: "Вазифаи хонагӣ", to: "/curator/homework" },
      { label: "Журнал", to: "/curator/journal" }, { label: "Эълонҳо", to: "/curator/announcements" },
    ]
  },
  {
    key: "student", name: "Донишҷӯ", group: "academic", base: "/student", actions: ["Иҷрои тест", "Дархости хобгоҳ"], routes: [
      { label: "Кабинет", to: "/student" }, { label: "Курсҳои ман", to: "/student/courses" }, { label: "Ҷадвал", to: "/student/schedule" },
      { label: "Журнал", to: "/student/journal" }, { label: "Вазифаҳо", to: "/student/homework" }, { label: "Имтиҳонҳо", to: "/student/exams" },
      { label: "Рейтинг", to: "/student/ratings" }, { label: "AI Тестҳо", to: "/student/quizzes" }, { label: "Транскрипт", to: "/student/transcript" },
      { label: "Шартнома", to: "/student/contracts" }, { label: "Китобхона", to: "/student/library" }, { label: "AI Китобхона", to: "/student/library/chat" },
      { label: "Хобгоҳ", to: "/student/dormitory" }, { label: "Шикоят", to: "/student/complaints" }, { label: "Дастовардҳо", to: "/student/badges" },
      { label: "Эълонҳо", to: "/student/announcements" }, { label: "Огоҳиномаҳо", to: "/student/notifications" },
    ]
  },
  {
    key: "parent", name: "Волидайн", group: "academic", base: "/parent", actions: ["Дидани транскрипт"], routes: [
      { label: "Дашборд", to: "/parent" }, { label: "Фарзандони ман", to: "/parent/children" }, { label: "Натиҷаҳо", to: "/parent/performance" },
      { label: "Иштирок", to: "/parent/attendance" }, { label: "Ҷадвал", to: "/parent/schedule" }, { label: "Шартнома", to: "/parent/contracts" },
      { label: "Транскрипт", to: "/parent/transcript" }, { label: "Эълонҳо", to: "/parent/announcements" }, { label: "Огоҳиномаҳо", to: "/parent/notifications" },
    ]
  },
  {
    key: "registrar", name: "Котиботи қабул", group: "service", base: "/registrar", actions: ["Тасдиқи дархости QR", "Бастани шартнома"], routes: [
      { label: "Дашборд", to: "/registrar" }, { label: "Довталабон", to: "/registrar/applicants" }, { label: "Қабули донишҷӯ", to: "/registrar/admission" },
      { label: "Рӯйхати донишҷӯён", to: "/registrar/students" }, { label: "Гурӯҳҳо", to: "/registrar/groups" }, { label: "Ҷадвал", to: "/registrar/schedule" },
      { label: "Нақшаи таълим", to: "/registrar/curriculum" }, { label: "Фармонҳо", to: "/registrar/orders" }, { label: "Транскриптҳо", to: "/registrar/transcripts" },
      { label: "Шартномаҳо", to: "/registrar/contracts" }, { label: "Бойгонӣ", to: "/registrar/archives" }, { label: "Факултетҳо", to: "/registrar/faculties" },
      { label: "Эълонҳо", to: "/registrar/announcements" }, { label: "Огоҳиномаҳо", to: "/registrar/notifications" },
    ]
  },
  {
    key: "librarian", name: "Китобдор", group: "service", base: "/librarian", actions: ["Тасдиқи китоб"], routes: [
      { label: "Дашборд", to: "/librarian" }, { label: "Каталог", to: "/librarian/catalog" }, { label: "Китобҳо", to: "/librarian/books" },
      { label: "Фиристодаҳо", to: "/librarian/submissions" }, { label: "Таърихи зеркашӣ", to: "/librarian/loans" }, { label: "Хонандагон", to: "/librarian/readers" },
      { label: "Гузоришҳо", to: "/librarian/reports" }, { label: "Эълонҳо", to: "/librarian/announcements" }, { label: "Огоҳиномаҳо", to: "/librarian/notifications" },
    ]
  },
  {
    key: "dormitory_manager", name: "Мудири хобгоҳ", group: "service", base: "/dormitory-manager", actions: ["Тасдиқи дархост", "Тахсиси ҳуҷра"], routes: [
      { label: "Дашборд", to: "/dormitory-manager" }, { label: "Биноҳо", to: "/dormitory-manager/buildings" }, { label: "Ҳуҷраҳо", to: "/dormitory-manager/rooms" },
      { label: "Сокинон", to: "/dormitory-manager/residents" }, { label: "Дархостҳо", to: "/dormitory-manager/applications" }, { label: "Рӯйхати интизорӣ", to: "/dormitory-manager/waiting-list" },
      { label: "Пардохтҳо", to: "/dormitory-manager/payments" }, { label: "Эълонҳо", to: "/dormitory-manager/announcements" }, { label: "Огоҳиномаҳо", to: "/dormitory-manager/notifications" },
    ]
  },
  {
    key: "exam_manager", name: "Мудири имтиҳонот", group: "service", base: "/exam-manager", actions: ["Тасдиқи иштирок"], routes: [
      { label: "Дашборд", to: "/exam-manager" }, { label: "Сесияҳо", to: "/exam-manager/sessions" }, { label: "Ҷадвали имтиҳон", to: "/exam-manager/schedule" },
      { label: "Иҷозат", to: "/exam-manager/eligibility" }, { label: "Натиҷаҳо", to: "/exam-manager/results" }, { label: "Такрорӣ", to: "/exam-manager/retakes" },
      { label: "Назоратчиён", to: "/exam-manager/proctors" }, { label: "Толорҳо", to: "/exam-manager/halls" }, { label: "Гузоришҳо", to: "/exam-manager/reports" },
      { label: "Бойгонӣ", to: "/exam-manager/archive" }, { label: "Эълонҳо", to: "/exam-manager/announcements" }, { label: "Огоҳиномаҳо", to: "/exam-manager/notifications" },
    ]
  },
  {
    key: "test_center_admin", name: "Маркази тестгирӣ", group: "service", base: "/test-center", actions: ["Сохтани тест бо AI"], routes: [
      { label: "Дашборд", to: "/test-center" }, { label: "Базаи тестҳо", to: "/test-center/quizzes" }, { label: "AI Quiz Builder", to: "/test-center/ai-builder" },
      { label: "Сесияҳо", to: "/test-center/sessions" }, { label: "Иштирокчиён", to: "/test-center/students" }, { label: "Таҳлилҳо", to: "/test-center/analytics" },
      { label: "Эълонҳо", to: "/test-center/announcements" }, { label: "Огоҳиномаҳо", to: "/test-center/notifications" },
    ]
  },
];

const ROLE_GROUPS: { key: Role["group"]; label: string }[] = [
  { key: "lead", label: "Роҳбарият" },
  { key: "academic", label: "Таълим" },
  { key: "service", label: "Хидматрасонӣ" },
];

const EDMS_WORKFLOW: FlowNode[] = [
  { label: "Лоиҳа" }, { label: "Баррасӣ" }, { label: "Тасдиқ" }, { label: "Имзо" },
  { label: "Бақайдгирӣ" }, { label: "Иҷро" }, { label: "Бойгонӣ" },
];

type EdmsFeature = { name: string; icon: React.ElementType; desc: string };
const EDMS_FEATURES: EdmsFeature[] = [
  { name: "Гардиши расмии ҳуҷҷат", icon: Workflow, desc: "Ҳар навъи ҳуҷҷат занҷири худро дорад (баррасӣ → тасдиқ → имзо → бақайдгирӣ), ки бо RPC-и транзаксионӣ дар сервер маҷбурӣ иҷро мешавад — на бо тугмаи фронтенд." },
  { name: "Имзои электронии рақамӣ", icon: PenTool, desc: "ECDSA P-256 тавассути WebCrypto дар браузер — калиди хусусӣ ҳеҷ гоҳ аз дастгоҳи корбар содир намешавад." },
  { name: "32+ нақши ташкилӣ", icon: Users, desc: "Аз Ректор ва Муовинони ректор то Декан, Мудири кафедра, Бақайдгир, Архивар, Корманди оддӣ — ҳар нақш танҳо ҳуҷҷатҳои ба худаш тааллуқдоштаро мебинад." },
  { name: "Амнияти сатҳи қатор", icon: Shield, desc: "Row Level Security-и Postgres дар ҳар ҷадвал — дастрасӣ на танҳо аз рӯи нақш, балки аз рӯи воҳиди ташкилӣ ва мансубияти ҳуҷҷат муайян мешавад." },
  { name: "Ҷустуҷӯи пурраи матн", icon: Search, desc: "Ҷустуҷӯи серверии full-text бо филтр аз рӯи навъ, ҳолат ва муҳлат — дар болои ҳуҷҷатҳое, ки корбар воқеан ҳуқуқи дидан дорад." },
  { name: "Огоҳиномаи воқеии вақт", icon: Bell, desc: "Огоҳиномаҳо тавассути Realtime ва почтаи электронӣ — фавран пас аз ҳар қадами гардиши кор." },
  { name: "Аудити пурра", icon: ShieldCheck, desc: "Ҳар амал (сохтан, баррасӣ, имзо, бақайдгирӣ) дар таърихи ҳуҷҷат сабт мешавад — кӣ, кай ва бо кадом натиҷа." },
  { name: "Дархостҳои донишҷӯён", icon: ClipboardList, desc: "Транскрипт, маълумотнома, рухсатӣ — аз дархост то баррасии Декан/Муовини декан дар як ҷараён." },
  { name: "Тасдиқи ҷамъиятӣ бе логин", icon: QrCode, desc: "Ҳар ҳуҷҷати имзошуда линки санҷиши ҷамъиятӣ дорад — тасдиқи ҳаққонияти он бе ворид шудан ба система." },
];

const SURVEILLANCE_PIPELINE: FlowNode[] = [
  { label: "Камера (RTSP/ONVIF)" }, { label: "Ошкорсозии чеҳра" }, { label: "Эмбеддинги 128-D" },
  { label: "Муқоиса" }, { label: "Пайгирии фазоӣ" }, { label: "Сабт ва огоҳинома" },
];

type SurveillanceFeature = { name: string; icon: React.ElementType; desc: string };
const SURVEILLANCE_FEATURES: SurveillanceFeature[] = [
  { name: "Шинохти чеҳра дар вақти воқеӣ", icon: ScanFace, desc: "Ошкорсозии HOG-и dlib + эмбеддинги 128-ченака, муқоиса бо масофаи Евклид — то 6 камера ҳамзамон." },
  { name: "Идоракунии бисёркамера", icon: Camera, desc: "RTSP, ONVIF, HTTP MJPEG, WebRTC — пайвастшавии худкор бо backoff, назорати FPS/латентӣ/сифат барои ҳар камера." },
  { name: "Скани зеҳнии шабака", icon: Radar, desc: "5 марҳила: скани порт (150 воркер параллел) → пробаи ONVIF → фингерпринти бренд (Dahua/Hikvision/Uniview/Axis...) → санҷиши воқеии стрим → сабти худкор." },
  { name: "Рамзгузории биометрӣ", icon: Lock, desc: "AES-256-GCM бо nonce-и тасодуфӣ барои ҳар сабт, калид дар файли дастнорас (600, танҳо соҳиб) — на XOR-и содда." },
  { name: "RBAC ва аудити пурра", icon: Shield, desc: "Рамзи корбар scrypt-ҳешшуда, токени сессия тасодуфӣ (на статикӣ), назорати иҷозат дар ҳар дархост, қулфи ҳисоб пас аз кӯшишҳои нокоми зиёд." },
  { name: "Маркази SOC (Dashboard)", icon: MonitorPlay, desc: "Grid-и видеои зинда тавассути WebSocket (~15 fps), overlay-и HUD, лентаи рӯйдод бо огоҳии садоӣ барои шахси ношинос." },
  { name: "Пайгирии байникамера", icon: Route, desc: "Нақшаи ҳаракати шахс байни камераҳо (transition mapping) — кай ва аз кадом камера ба кадоме гузашт." },
  { name: "Ҳисобот ва экспорт", icon: FileSpreadsheet, desc: "Экспорти Excel-и рӯйдодҳои ошкорсозӣ, гузаришҳо ва журнали аудит барои таҳлили минбаъда." },
  { name: "Ошкорсозии қаллобӣ (Liveness)", icon: Eye, desc: "Санҷиши зиндагии чеҳра дар вақти воқеӣ — акси чоп ё экрани телефон ҳамчун 'SPOOF DETECTED' ишора мешавад, на ҳамчун шахси воқеӣ." },
];

type AiFeature = {
  name: string; icon: React.ElementType; tech: string; purpose: string; input: string; output: string;
  status: "ml" | "algo" | "rag" | "wrapper" | "browser";
};

const STATUS_META: Record<AiFeature["status"], { label: string; variant: "success" | "info" | "warn" | "violet" | "neutral" }> = {
  ml: { label: "Модели омӯзонидашуда (ML)", variant: "success" },
  algo: { label: "Алгоритми воқеӣ", variant: "info" },
  rag: { label: "RAG воқеӣ", variant: "violet" },
  wrapper: { label: "LLM wrapper", variant: "warn" },
  browser: { label: "Браузерӣ (бе сервер)", variant: "neutral" },
};

const AI_FEATURES: AiFeature[] = [
  { name: "AI Ассистент", icon: MessageSquareText, tech: "LLM-и абрӣ (бо fallback) + маълумоти воқеии DB дар prompt (нақш-мушаххас)", purpose: "Ёрии контекстӣ барои ҳар нақш", input: "Савол + маълумоти воқеии корбар", output: "Ҷавоби чат", status: "wrapper" },
  { name: "RAG / Китобхона", icon: BookOpen, tech: "Embedding-и семантикӣ (LLM-и абрӣ) → pgvector HNSW + ҷустуҷӯи калидвожа якҷоя, RRF-fusion → санҷиши иқтибос", purpose: "Ҷустуҷӯи семантикии hybrid бо иқтибоси кафолатнок", input: "Саволи донишҷӯ/омӯзгор (тоҷикӣ/русӣ)", output: "Ҷавоб бо иқтибоси рақамдор [1][2] — рақамҳои сохта = 0", status: "rag" },
  { name: "Тавлиди тест (Quiz Generation)", icon: Wand2, tech: "PDF → матн → LLM prompt (JSON-и сохторёфта)", purpose: "Сохтани тест аз файли силлабус", input: "Файли PDF/матн", output: "Саволҳо (MCQ/TF/кӯтоҳ/drag-drop)", status: "wrapper" },
  { name: "Санҷиши тест (Quiz Grading)", icon: CheckCircle2, tech: "Муқоисаи дақиқи детерминистӣ барои MCQ/TF/drag-drop; AI танҳо барои ҷавоби кӯтоҳи номуайян", purpose: "Баҳодиҳии худкор", input: "Ҷавоби донишҷӯ", output: "Балл (пурра/қисман/сифр)", status: "algo" },
  { name: "Силлабуси AI", icon: FileText, tech: "Ҳамон стеки RAG + тавлиди 2-марҳилавии LLM", purpose: "Тавлиди силлабус аз рӯи китобҳои интихобшуда", input: "Мавзӯъ + китобҳои интихобшуда", output: "Силлабуси сохторёфта", status: "rag" },
  { name: "Таҳлили ҷадвал (AI Schedule)", icon: Clock, tech: "Greedy CSP + Backtracking → Simulated Annealing (функсияи арзиши воқеӣ)", purpose: "Тавлид ва оптимизатсияи ҷадвали дарсӣ бе ихтилоф", input: "Сарбор, маҳдудиятҳо, толорҳо", output: "Ҷадвали беихтилоф", status: "algo" },
  { name: "Муҳаррири interactive-и ҷадвал", icon: GripVertical, tech: "Drag-and-drop (@dnd-kit) + RPC-и транзаксионӣ (SECURITY DEFINER): санҷиши дастрасӣ/сарбор/утоқ/такрор → сабт → огоҳинома → аудит, ҳама дар як транзаксия", purpose: "Ҷобаҷогузории дасти дарс бо санҷиши воқеии вақти воқеӣ", input: "Кашолакунии корт ба рӯз/вақти нав", output: "Auto-save агар дуруст бошад, auto-revert агар ихтилоф бошад", status: "algo" },
  { name: "Хатари таҳсилии донишҷӯ", icon: TrendingUp, tech: "Logistic Regression-и воқеан омӯзонидашуда (852 донишҷӯ, 5-fold CV, ROC-AUC 0.786)", purpose: "Пешгӯии хатари партофтани таҳсил", input: "Иштирок, вазифаи хонагӣ, курс, семестрҳо", output: "Балли хатар + сабаб", status: "ml" },
  { name: "Афзалияти хобгоҳ (Dormitory AI)", icon: Home, tech: "Формулаи вазншудаи детерминистӣ + масофаи geo (haversine) + аудити адолат", purpose: "Рутбабандии шаффофи дархостҳои хобгоҳ", input: "Категорияи иҷтимоӣ, GPA, масофа, вақти дархост", output: "Балли афзалият (шарҳдиҳанда)", status: "algo" },
  { name: "Wake Word (овоз)", icon: Mic, tech: "Browser SpeechRecognition + ҷадвали Кириллик→Лотинӣ + муқоисаи Levenshtein", purpose: "Фаъолсозии ёрдамчии AI бо овоз", input: "Садои микрофон", output: "Фаъолсозии чат", status: "browser" },
  { name: "Тавзеҳи AI (Explanations)", icon: Sparkles, tech: "LLM танҳо натиҷаи сохторёфтаро (move_log) нақл мекунад — ҳеҷ гоҳ худаш ҷобаҷогузорӣ намекунад", purpose: "Фаҳмондани тағйирот ба забони одӣ", input: "Натиҷаи алгоритм (рақамҳо)", output: "2–3 ҷумлаи тоҷикӣ", status: "wrapper" },
];

type TechItem = { name: string; note: string };
type TechGroup = { key: string; label: string; icon: React.ElementType; items: TechItem[] };

const TECH_STACK: TechGroup[] = [
  {
    key: "frontend", label: "Frontend", icon: Layers, items: [
      { name: "React 18 + TypeScript", note: "интерфейс" }, { name: "Vite", note: "bundler" }, { name: "Tailwind CSS + shadcn/ui", note: "услуб" },
      { name: "TanStack Query", note: "кэши маълумот" }, { name: "TanStack Start / Router", note: "маршрутгузорӣ" }, { name: "React Router", note: "маршрутгузорӣ" },
      { name: "TipTap", note: "муҳаррири ҳамкорӣ" }, { name: "react-i18next", note: "тоҷикӣ/русӣ" },
    ]
  },
  {
    key: "backend", label: "Backend / Инфрасохтор", icon: Server, items: [
      { name: "Supabase (PostgreSQL)", note: "маълумотгоҳ" }, { name: "Row Level Security", note: "RLS дар ҳар ҷадвал" }, { name: "Edge Functions", note: "Deno" },
      { name: "PostgREST", note: "REST худкор" }, { name: "Supabase Auth", note: "аутентификатсия" }, { name: "Supabase Storage", note: "нигоҳдории файл" },
      { name: "FastAPI", note: "Python 3.12 · dlib, OpenCV, face_recognition" }, { name: "WebSocket", note: "стриминги зинда" },
      { name: "AES-256-GCM", note: "рамзгузории истироҳат" }, { name: "WebCrypto ECDSA P-256", note: "имзои рақамӣ" },
    ]
  },
  {
    key: "ai", label: "AI / Маълумот", icon: BrainCircuit, items: [
      { name: "LLM API (абрӣ)", note: "бо fallback-и худкор" }, { name: "pgvector (HNSW)", note: "RAG" },
      { name: "scikit-learn", note: "Logistic Regression" }, { name: "Web Speech API", note: "овоз ба матн" },
      { name: "OpenCV", note: "коркарди тасвир" }, { name: "dlib / face_recognition", note: "эмбеддинги 128-D" },
      { name: "RRF-fusion", note: "омезиши ҷустуҷӯ" }, { name: "PostgreSQL full-text search", note: "tsvector" },
      { name: "K-fold cross-validation", note: "санҷиши модел" },
    ]
  },
  {
    key: "algo", label: "Алгоритмҳо", icon: Cpu, items: [
      { name: "CSP (Greedy + Backtracking)", note: "ҷадвалбандӣ" }, { name: "Simulated Annealing", note: "оптимизатсия" }, { name: "Haversine geodistance", note: "масофаи GPS" },
      { name: "Google OR-Tools CP-SAT", note: "иловагӣ, пешфарз хомӯш" }, { name: "IoU spatial tracking", note: "пешгирии такрор" },
      { name: "Euclidean distance", note: "муқоисаи чеҳра" }, { name: "Levenshtein distance", note: "муқоисаи садо" },
      { name: "CLAHE", note: "беҳбудии тасвир" }, { name: "Laplacian variance", note: "ошкорсозии норавшанӣ" },
    ]
  },
];

type Capability = { name: string; status: "verified" | "implemented" | "partial" | "planned"; note: string };
const CAP_META: Record<Capability["status"], { label: string; variant: "success" | "info" | "warn" | "neutral" }> = {
  verified: { label: "Тасдиқшуда", variant: "success" },
  implemented: { label: "Амалисозишуда", variant: "info" },
  partial: { label: "Қисман", variant: "warn" },
  planned: { label: "Дар нақша", variant: "neutral" },
};
const CAPABILITIES: Capability[] = [
  { name: "RBAC + RLS (15 нақш)", status: "verified", note: "Routing + Postgres RLS" },
  { name: "Маркази мубодилаи маълумот", status: "verified", note: "Устоди 6-қадамаи содирот (ExportStepper) бо RLS-и худкор барои Декан ва Super Admin" },
  { name: "ML-и хатари таҳсил", status: "verified", note: "ROC-AUC 0.786, pg_cron ҳаррӯза" },
  { name: "CSP + Simulated Annealing", status: "verified", note: "Дар истеҳсолот" },
  { name: "Муҳаррири interactive-и ҷадвал", status: "verified", note: "Drag-drop + RPC-и транзаксионӣ, санҷида шуд" },
  { name: "RAG-и китобхона", status: "verified", note: "Hybrid (vector+калидвожа), иқтибоси кафолатнок" },
  { name: "Балли AI-и хобгоҳ", status: "verified", note: "Бо аудити адолат" },
  { name: "Санҷиши тест бо AI", status: "partial", note: "Асосан детерминистӣ" },
  { name: "CP-SAT (OR-Tools)", status: "implemented", note: "Пешфарз фаъол нест" },
  { name: "Огоҳиномаҳо (ҳама нақш)", status: "partial", note: "4 нақш надоранд" },
  { name: "Системаи ягонаи дархостҳо", status: "planned", note: "" },
];

const ROADMAP: { now: string[]; next: string[]; future: string[] } = {
  now: [
    "SMART UMS — платформаи ягонаи академӣ",
    "Низоми ягонаи электронии ҳуҷҷатгузорӣ ва гардиши корҳо",
    "Назорати зеҳнӣ — мушоҳида ва шинохти биометрӣ",
    "Меъмории AI-native дар ҳар се маҳсул",
  ],
  next: [
    "Синхронизатсия бо eDonish (маълумоти хонандагон)",
    "API-и бонкӣ — шартнома, пардохт, хизматрасонӣ",
    "Экспорти худкор ба Google Sheets — бухгалтерӣ ва ҳисобот",
  ],
  future: [
    "Барномаҳои native — iOS, Android, Desktop",
    "AI автономӣ — худомӯзии модел ва идоракунии мустақили система",
  ],
};

const JOURNEYS: { title: string; steps: string[] }[] = [
  { title: "Довталаб → Донишҷӯ", steps: ["QR тавлид", "Донишҷӯ пур мекунад", "Регистр тасдиқ", "Аккаунт сохта мешавад"] },
  { title: "Донишҷӯ → Натиҷа", steps: ["Нақша", "Силлабус", "Ҷадвал", "Журнал", "Иштирок", "Арзёбӣ", "Имтиҳон", "Натиҷа"] },
  { title: "Дархости хобгоҳ → Тахсис", steps: ["Дархост", "Балли AI", "Тасдиқ", "Тахсис", "Огоҳинома"] },
  { title: "AI/ML → Қарор → Аудит", steps: ["Таҳлил", "Пешниҳод", "Қарори инсон", "Audit Log"] },
];

const OPTIMIZATION_FLOW: FlowNode[] = [
  { label: "Маълумот" }, { label: "Маҳдудиятҳо" }, { label: "CSP" }, { label: "Оптимизатсия (SA)" },
  { label: "Санҷиш" }, { label: "Пешнамоиш" }, { label: "Тасдиқ" }, { label: "Нашр" },
];
const HARD_CONSTRAINTS = ["Омӯзгор дар ду ҷо не", "Толор дар ду ҷо не", "Гурӯҳ дар ду дарс не", "Навъи толор мувофиқ"];
const SOFT_CONSTRAINTS = ["Дарсҳои пагоҳирӯзӣ", "Сарбории баробар", "Тавозуни рӯзҳо", "Кам кардани холигӣ"];

type DemoButton = { label: string; email: string; icon: React.ElementType; go: string };
const DEMO_BUTTONS: DemoButton[] = [
  { label: "Маъмури кулл", email: "superadmin@smartums.tj", icon: ShieldCheck, go: "/super-admin" },
  { label: "Ректор", email: "rector@smartums.tj", icon: Landmark, go: "/rector" },
  { label: "Декан", email: "dean@smartums.tj", icon: Building2, go: "/dean" },
  { label: "Хобгоҳ", email: "dorm@smartums.tj", icon: Home, go: "/dormitory-manager" },
  { label: "Регистратор", email: "registrar@smartums.tj", icon: UserCog, go: "/registrar" },
  { label: "Мудири кафедра", email: "hod@smartums.tj", icon: Network, go: "/hod" },
  { label: "Омӯзгор", email: "teacher1@smartums.tj", icon: BookOpen, go: "/teacher" },
  { label: "Куратор", email: "curator@smartums.tj", icon: UserCheck, go: "/curator" },
];

// ─────────────────────────────────────────────────────────────────────────

function SectionHeader({ eyebrow, title, desc, icon: Icon }: { eyebrow: string; title: string; desc?: string; icon?: React.ElementType }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.4 }} className="mb-6">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary mb-2">
        {Icon && <Icon className="h-4 w-4" />}
        {eyebrow}
      </div>
      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-2">{title}</h2>
      {desc && <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">{desc}</p>}
    </motion.div>
  );
}

function FlowPipeline({ nodes, vertical = false }: { nodes: FlowNode[]; vertical?: boolean }) {
  return (
    <div className={vertical ? "flex flex-wrap items-center gap-1.5" : "flex flex-wrap items-center gap-1.5"}>
      {nodes.map((n, i) => (
        <React.Fragment key={n.label}>
          {n.to ? (
            <Link to={n.to} className="px-2.5 py-1.5 rounded-md border border-border bg-card text-card-foreground text-xs md:text-sm font-medium hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-colors">
              {n.label}
            </Link>
          ) : (
            <span className="px-2.5 py-1.5 rounded-md border border-border bg-card text-card-foreground text-xs md:text-sm font-medium">{n.label}</span>
          )}
          {i < nodes.length - 1 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 flex-shrink-0" />}
        </React.Fragment>
      ))}
    </div>
  );
}

const AboutPage = () => {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [loadingEmail, setLoadingEmail] = React.useState<string | null>(null);

  const quickLogin = async (demo: DemoButton) => {
    setLoadingEmail(demo.email);
    const { error } = await signIn(demo.email, "Smart2026");
    setLoadingEmail(null);
    if (error) {
      toast.error(`Хато: ${error.message}`);
    } else {
      toast.success("Хуш омадед");
      navigate(demo.go);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <img src="/logoUMS.jpg" alt="SMART UMS" className="h-8 w-8 rounded-lg object-cover flex-shrink-0 ring-1 ring-border" />
            <span className="font-bold tracking-tight">Smart UMS</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <button onClick={() => navigate("/login")} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Вуруд</button>
            <button onClick={() => navigate("/login")} className="px-3 sm:px-4 py-2 text-sm font-medium rounded-full text-primary-foreground hover:opacity-90 transition-opacity" style={{ backgroundImage: "var(--gradient-primary)" }}>
              Дастрасӣ
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 sm:px-6 py-12 max-w-7xl">
        {/* HERO */}
        <section className="relative mb-12 pt-0 pb-8 overflow-visible mt-2 md:-mt-4">
          {/* Background glow effects */}
          <div className="absolute top-[40%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[900px] h-[400px] bg-primary/15 blur-[120px] rounded-full pointer-events-none" />
          
          <div className="text-center max-w-5xl mx-auto relative z-10">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/5 border border-primary/20 text-primary text-xs sm:text-sm font-medium mb-5 shadow-sm backdrop-blur-md">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span className="opacity-90">Системаи ягонаи идоракунии донишгоҳ</span>
              </div>

              <h1 className="text-6xl sm:text-7xl md:text-[6.5rem] font-black tracking-tight mb-3 leading-[0.95]" style={{ perspective: "800px" }}>
                <span
                  className="inline-block text-transparent bg-clip-text bg-[length:250%_100%]"
                  style={{
                    backgroundImage: "linear-gradient(100deg, hsl(var(--primary)) 0%, hsl(var(--primary)) 38%, hsl(var(--secondary)) 47%, white 50%, hsl(var(--secondary)) 53%, hsl(230 80% 55%) 62%, hsl(var(--primary)) 100%)",
                    animation: "premium-shimmer 3.5s ease-in-out infinite",
                    filter: "drop-shadow(2px 3px 0 hsl(var(--primary) / 0.22)) drop-shadow(4px 7px 0 hsl(var(--primary) / 0.14)) drop-shadow(0 18px 32px hsl(var(--primary) / 0.35))",
                    transform: "rotateX(6deg)",
                    transformStyle: "preserve-3d",
                  }}
                >
                  SMART UMS
                </span>
              </h1>
              <p className="text-xl sm:text-2xl font-bold text-foreground/85 mb-5 tracking-tight">Ояндаи таълим ҳамин ҷост</p>

              <p className="text-lg sm:text-xl text-muted-foreground/90 leading-relaxed mb-8 max-w-2xl mx-auto font-medium">
                SMART UMS маҷмӯи сеганаи маҳсулоти воқеист: низоми идоракунии академии донишгоҳ, Низоми ягонаи электронии ҳуҷҷатгузорӣ ва гардиши корҳо, ва низоми зеҳнии назорати амниятӣ — ҳама дар як платформаи ягона, бо 15 нақш, 300+ маршрут ва моделҳои воқеии AI/ML дар истифодаи ҳаррӯза.
              </p>

            </motion.div>
          </div>

          {/* HERO VIDEO SHOWCASE */}
          <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
            className="relative mt-8 md:mt-12 mx-auto w-full z-20">
              
              {/* Decorative glow behind video */}
              <div className="absolute inset-0 bg-gradient-to-b from-primary/30 to-transparent blur-3xl opacity-40 -z-10 rounded-[100px] pointer-events-none" />
              
              <div className="relative rounded-t-2xl md:rounded-t-3xl border-t border-x border-border/50 bg-card/30 backdrop-blur-md pt-3 sm:pt-4 px-3 sm:px-4 shadow-[0_-10px_50px_-12px_rgba(0,0,0,0.2)] overflow-hidden border-b-0">
                {/* Mac OS like window controls just for aesthetics */}
                <div className="flex items-center gap-1.5 px-2 pb-3 pt-1 opacity-80">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
                </div>
                
                <div className="relative rounded-t-xl md:rounded-t-2xl overflow-hidden bg-black border-t border-x border-border/30 shadow-inner border-b-0">
                  <video 
                    src="/hero-demo.mp4" 
                    autoPlay 
                    loop 
                    muted 
                    playsInline 
                    controls
                    className="w-full h-auto block opacity-90 transition-opacity hover:opacity-100"
                    style={{ marginTop: "-5.8%" }}
                  />
                </div>
              </div>
            </motion.div>
        </section>

        {/* INTELLIGENT SYSTEM MAP */}
        <section id="overview" className="mb-20">
          <SectionHeader eyebrow="Харитаи Интеллектуалӣ" title="Экосистемаи Smart UMS" icon={Map} desc="Харитаи пурраи ҷараёни таълим, идоракунӣ ва AI дар дохили як системаи ягона." />
          
          <div className="relative mt-8">
            {/* Desktop connecting line */}
            <div className="hidden lg:block absolute top-[100px] left-0 right-0 h-1 bg-border z-0" style={{ background: "linear-gradient(90deg, transparent 0%, hsl(var(--border)) 10%, hsl(var(--border)) 90%, transparent 100%)" }} />
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
              {[
                {
                  id: "01", title: "Вуруд ва Бақайдгирӣ", desc: "Дарвозаи асосии донишгоҳ барои довталабон ва донишҷӯён", icon: Users, color: "hsl(220 70% 50%)",
                  modules: [{ l: "Қабул", t: "/registrar/admission" }, { l: "Донишҷӯён", t: "/registrar/students" }, { l: "Шартномаҳо", t: "/registrar/contracts" }]
                },
                {
                  id: "02", title: "Инфрасохтори Академӣ", desc: "Пояи асосии сохтори таълимӣ ва маъмурӣ", icon: Building2, color: "hsl(280 70% 50%)",
                  modules: [{ l: "Факултетҳо", t: "/super-admin/faculties" }, { l: "Кафедраҳо", t: "/super-admin/departments" }, { l: "Гурӯҳҳо", t: "/super-admin/groups" }]
                },
                {
                  id: "03", title: "Банақшагирии Таълим", desc: "Таҳияи нақшаҳо ва ҷадвалҳои зеҳнӣ", icon: CalendarDays, color: "hsl(340 70% 50%)",
                  modules: [{ l: "Нақшаи таълим", t: "/super-admin/curriculum" }, { l: "Силлабус", t: "/teacher/syllabus" }, { l: "AI Ҷадвалсоз", t: "/vice-dean/ai-schedule" }]
                },
                {
                  id: "04", title: "Ҷараёни Дарс ва Назорат", desc: "Идоракунии ҳаррӯзаи таълим ва иштирок", icon: BookOpen, color: "hsl(160 70% 40%)",
                  modules: [{ l: "Журнали электронӣ", t: "/teacher/journal" }, { l: "Давомот", t: "/dean/attendance" }, { l: "AI Тестҳо", t: "/teacher/quizzes" }]
                },
                {
                  id: "05", title: "Арзёбӣ ва Натиҷаҳо", desc: "Имтиҳонҳо, баҳогузорӣ ва ҷамъбасти академикӣ", icon: GraduationCap, color: "hsl(30 90% 50%)",
                  modules: [{ l: "Имтиҳонҳо", t: "/exam-manager" }, { l: "Рейтингҳо", t: "/teacher/ratings" }, { l: "Натиҷаҳо", t: "/dean/results" }]
                },
                {
                  id: "06", title: "Хидматрасонӣ ва AI", desc: "Экосистемаи ёрирасон ва таҳлилгари зеҳнӣ", icon: BrainCircuit, color: "hsl(190 90% 40%)",
                  modules: [{ l: "AI Китобхона", t: "/student/library/chat" }, { l: "Хатари таҳсил (ML)", t: "/dean/blocked" }, { l: "Мубодилаи маълумот", t: "/dean/reports" }]
                }
              ].map((phase, i) => (
                <motion.div key={phase.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.4, delay: i * 0.1 }}
                  className="relative group rounded-2xl bg-card border border-border p-5 sm:p-6 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 overflow-hidden">
                  
                  {/* Glowing Top Border */}
                  <div className="absolute top-0 left-0 right-0 h-1" style={{ background: phase.color }} />
                  {/* Background Glow on Hover */}
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-[0.03] transition-opacity duration-300 pointer-events-none" style={{ background: phase.color }} />

                  <div className="flex items-start justify-between mb-4 relative z-10 bg-card rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm" style={{ background: phase.color }}>
                        <phase.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-[10px] font-black tracking-widest uppercase mb-0.5" style={{ color: phase.color }}>Фазаи {phase.id}</div>
                        <h3 className="font-bold text-foreground text-sm sm:text-base leading-tight">{phase.title}</h3>
                      </div>
                    </div>
                  </div>
                  
                  <p className="text-xs sm:text-sm text-muted-foreground mb-5 leading-relaxed relative z-10 bg-card">{phase.desc}</p>
                  
                  <div className="relative pl-4 mt-6 z-10">
                    {/* Vertical connecting line */}
                    <div className="absolute top-2 bottom-2 left-[3.5px] w-[2px] rounded-full opacity-30" style={{ background: phase.color }} />
                    
                    <div className="space-y-3.5">
                      {phase.modules.map(mod => (
                        <div key={mod.l} className="relative flex items-center gap-3">
                          <div className="absolute -left-[14.5px] w-2.5 h-2.5 rounded-full border-2 border-card shadow-sm z-10" style={{ background: phase.color }} />
                          <span className="text-sm font-bold text-foreground/90">{mod.l}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* LIVE EVIDENCE */}
        <section className="mb-16">
          <SectionHeader eyebrow="Фактҳо" title="Далелҳои зиндаи DB" icon={CheckCircle2} desc="Ин система Mock нест. Оморҳои зерин аз базаи воқеӣ гирифта шудаанд." />
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {LIVE_EVIDENCE.map((e) => (
              <div key={e.label} className="p-4 rounded-2xl bg-card border border-border text-center flex flex-col items-center justify-center">
                <span className="text-3xl font-extrabold tracking-tight text-primary mb-1">{e.value}</span>
                <span className="text-sm font-semibold text-foreground">{e.label}</span>
                <span className="text-xs text-muted-foreground mt-0.5">{e.note}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ROLES + ALL ROUTES */}
        <section className="mb-16">
          <SectionHeader eyebrow="RBAC" title="15 нақш ва тамоми маршрутҳояшон" icon={Shield} />
          <Tabs defaultValue="lead">
            <TabsList className="flex-wrap h-auto">
              {ROLE_GROUPS.map((g) => <TabsTrigger key={g.key} value={g.key}>{g.label}</TabsTrigger>)}
            </TabsList>
            {ROLE_GROUPS.map((g) => (
              <TabsContent key={g.key} value={g.key} className="mt-5">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {ROLES.filter((r) => r.group === g.key).map((r) => (
                    <div key={r.key} className="p-4 rounded-2xl bg-card border border-border">
                      <div className="flex items-center justify-between gap-3 mb-2.5">
                        <h3 className="font-bold text-foreground">{r.name}</h3>
                        <code className="text-[11px] text-muted-foreground">{r.base}</code>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mb-2.5">
                        {r.routes.map((route) => (
                          <span key={route.to} className="px-2 py-1 rounded-md bg-accent/60 text-accent-foreground text-xs">
                            {route.label}
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {r.actions.map((a) => <SmartBadge key={a} variant="neutral">{a}</SmartBadge>)}
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </section>

        {/* EDMS MODULE */}
        <section className="mb-16">
          <SectionHeader eyebrow="Модули нав · SMART UMS" title="Низоми ягонаи электронии ҳуҷҷатгузорӣ ва гардиши корҳо" icon={FileText}
            desc="Бахши идоракунии расмии ҳуҷҷатҳо дар дохили экосистемаи SMART UMS — аз таҳияи лоиҳа то бойгонигардонӣ, бо имзои электронии рақамӣ, аудити пурра ва занҷири тасдиқ мутобиқи сохтори ташкилии донишгоҳ." />
          <div className="p-4 sm:p-6 rounded-2xl bg-card border border-border mb-4 overflow-x-auto">
            <FlowPipeline nodes={EDMS_WORKFLOW} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {EDMS_FEATURES.map((f) => (
              <div key={f.name} className="p-4 rounded-2xl bg-card border border-border">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="p-1.5 rounded-lg bg-primary/10 text-primary flex-shrink-0"><f.icon className="h-4 w-4" /></div>
                  <h3 className="font-bold text-foreground text-sm">{f.name}</h3>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SURVEILLANCE MODULE */}
        <section className="mb-16">
          <SectionHeader eyebrow="Модули нав · SMART UMS" title="Низоми зеҳнии назорати амниятӣ" icon={ScanFace}
            desc="Бахши мушоҳидаи видеоӣ ва шинохти чеҳра дар дохили экосистемаи SMART UMS — назорати воридшавӣ, ошкорсозии шахси ношинос ва пайгирии ҳаракат дар байни камераҳо, бо рамзгузории AES-256-GCM ва аудити пурра." />
          <div className="p-4 sm:p-6 rounded-2xl bg-card border border-border mb-4 overflow-x-auto">
            <FlowPipeline nodes={SURVEILLANCE_PIPELINE} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SURVEILLANCE_FEATURES.map((f) => (
              <div key={f.name} className="p-4 rounded-2xl bg-card border border-border">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="p-1.5 rounded-lg bg-primary/10 text-primary flex-shrink-0"><f.icon className="h-4 w-4" /></div>
                  <h3 className="font-bold text-foreground text-sm">{f.name}</h3>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* AI/ML CENTER */}
        <section id="ai-ml" className="mb-16">
          <SectionHeader eyebrow="AI / ML" title="Маркази AI ва ML" icon={BrainCircuit}
            desc="Барчаспи «AI» маънои қобилияти AI надорад — ҳар қатор аниқ мегӯяд, ки кадоме модели воқеан омӯзонидашуда аст, кадоме алгоритми воқеӣ ва кадоме танҳо wrapper-и LLM." />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {AI_FEATURES.map((f) => {
              const meta = STATUS_META[f.status];
              return (
                <div key={f.name} className="p-4 rounded-2xl bg-card border border-border">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-1.5 rounded-lg bg-primary/10 text-primary flex-shrink-0"><f.icon className="h-4 w-4" /></div>
                      <h3 className="font-bold text-foreground text-sm">{f.name}</h3>
                    </div>
                    <SmartBadge variant={meta.variant}>{meta.label}</SmartBadge>
                  </div>
                  <p className="text-[11px] font-mono text-primary/80 mb-1.5 leading-relaxed">{f.tech}</p>
                  <p className="text-xs text-muted-foreground mb-1.5">{f.purpose}</p>
                  <div className="text-[11px] text-foreground/70 flex flex-col gap-0.5">
                    <span><span className="font-semibold">Вуруд:</span> {f.input}</span>
                    <span><span className="font-semibold">Барориш:</span> {f.output}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* TECHNOLOGY STACK */}
        <section className="mb-16">
          <SectionHeader eyebrow="Технология" title="Технологияҳои калидӣ" icon={DbIcon} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TECH_STACK.map((g) => (
              <div key={g.key} className="p-4 rounded-2xl bg-card border border-border">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-1.5 rounded-lg bg-primary/10 text-primary"><g.icon className="h-4 w-4" /></div>
                  <h3 className="font-bold text-foreground text-sm">{g.label}</h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {g.items.map((t) => (
                    <span key={t.name} className="px-2.5 py-1 rounded-md bg-accent/60 text-accent-foreground text-xs" title={t.note}>
                      {t.name}{t.note && <span className="text-muted-foreground"> · {t.note}</span>}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* MATH / OPTIMIZATION */}
        <section className="mb-16">
          <SectionHeader eyebrow="Математика" title="Оптимизатсияи ҷадвал" icon={Target} />
          <div className="p-4 sm:p-6 rounded-2xl bg-card border border-border mb-4 overflow-x-auto">
            <FlowPipeline nodes={OPTIMIZATION_FLOW} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-card border border-border">
              <h3 className="font-bold text-foreground text-sm mb-2">Маҳдудиятҳои сахт (Hard)</h3>
              <div className="flex flex-wrap gap-1.5">{HARD_CONSTRAINTS.map((c) => <SmartBadge key={c} variant="info">{c}</SmartBadge>)}</div>
            </div>
            <div className="p-4 rounded-2xl bg-card border border-border">
              <h3 className="font-bold text-foreground text-sm mb-2">Маҳдудиятҳои нарм (Soft)</h3>
              <div className="flex flex-wrap gap-1.5">{SOFT_CONSTRAINTS.map((c) => <SmartBadge key={c} variant="neutral">{c}</SmartBadge>)}</div>
            </div>
          </div>
        </section>

        {/* WORKFLOWS */}
        <section className="mb-16">
          <SectionHeader eyebrow="Ҷараён" title="Ҷараёнҳои сарусар" icon={Workflow} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {JOURNEYS.map((j) => (
              <div key={j.title} className="p-4 rounded-2xl bg-card border border-border overflow-x-auto">
                <h3 className="font-bold text-foreground text-sm mb-2.5">{j.title}</h3>
                <FlowPipeline nodes={j.steps.map((s) => ({ label: s }))} />
              </div>
            ))}
          </div>
        </section>

        {/* CAPABILITIES */}
        <section className="mb-16">
          <SectionHeader eyebrow="Ҳолат" title="Ҷадвали санҷиш" icon={ShieldCheck} />
          <div className="rounded-2xl bg-card border border-border divide-y divide-border overflow-x-auto">
            {CAPABILITIES.map((c) => {
              const meta = CAP_META[c.status];
              return (
                <div key={c.name} className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <div className="sm:w-56 flex-shrink-0 font-semibold text-foreground text-sm">{c.name}</div>
                  <SmartBadge variant={meta.variant}>{meta.label}</SmartBadge>
                  {c.note && <div className="text-xs text-muted-foreground">{c.note}</div>}
                </div>
              );
            })}
          </div>
        </section>

        {/* ROADMAP */}
        <section className="mb-16">
          <SectionHeader eyebrow="Роҳхарита" title="Ҳозира → Баъдӣ → Оянда" icon={TrendingUp} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {([["Ҳозира", ROADMAP.now, "success"], ["Баъдӣ", ROADMAP.next, "warn"], ["Оянда", ROADMAP.future, "neutral"]] as const).map(([label, items, variant]) => (
              <div key={label} className="p-4 rounded-2xl bg-card border border-border">
                <SmartBadge variant={variant}>{label}</SmartBadge>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {items.map((it) => <span key={it} className="px-2.5 py-1 rounded-md bg-accent/60 text-accent-foreground text-xs">{it}</span>)}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* DEMO / QUICK ACCESS */}
        <section className="mb-6">
          <div
            className="relative p-6 sm:p-10 rounded-3xl overflow-hidden text-center"
            style={{ backgroundImage: "linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--secondary)) 100%)" }}
          >
            <div
              className="absolute inset-0 opacity-25 pointer-events-none"
              style={{ backgroundImage: "radial-gradient(circle at 25% 15%, white 0%, transparent 55%)" }}
            />
            <div className="relative bg-background/95 rounded-2xl p-6 sm:p-8 shadow-xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
                <Sparkles className="h-3.5 w-3.5" style={{ color: "hsl(var(--secondary))" }} />
                Демо
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">Системаро худатон санҷед</h2>
              <p className="text-sm sm:text-base text-muted-foreground mb-8 max-w-2xl mx-auto">Бо як пахш ба ҳар нақш ворид шавед — интерфейс мутобиқи иҷозати ҳамон нақш тағйир меёбад.</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-4xl mx-auto">
                {DEMO_BUTTONS.map((d) => (
                  <button
                    key={d.label}
                    disabled={loadingEmail !== null}
                    onClick={() => void quickLogin(d)}
                    className="group flex flex-col items-center justify-center gap-2.5 p-5 rounded-2xl bg-card border border-border hover:border-primary/40 hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none"
                  >
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      {loadingEmail === d.email ? <Loader2 className="h-5 w-5 animate-spin" /> : <d.icon className="h-5 w-5" />}
                    </div>
                    <span className="text-xs font-semibold text-center leading-tight text-foreground/90">{d.label}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => navigate("/login")}
                className="mt-6 text-sm font-medium text-primary hover:underline"
              >
                ё бо аккаунти худ ворид шавед →
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-muted-foreground text-sm">© {new Date().getFullYear()} Smart UMS</footer>
    </div>
  );
};

export default AboutPage;
