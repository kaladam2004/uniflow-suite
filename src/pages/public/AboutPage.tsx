import React from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { SmartBadge } from "@/components/smart/SmartBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Network, Shield, Users, BookOpen, Clock, BrainCircuit,
  Layers, Building2, CheckCircle2, GraduationCap,
  Sparkles, MonitorPlay, ChevronRight, Workflow, ArrowRight,
  FileText, Home, Landmark, UserCog, Mic, MessageSquareText, Wand2,
  Target, ShieldCheck, TrendingUp, Map, Cpu, Server, Database as DbIcon, Zap,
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

type Role = {
  key: string;
  name: string;
  group: "lead" | "academic" | "service";
  base: string;
  routes: FlowNode[];
  actions: string[];
};

const ROLES: Role[] = [
  { key: "super_admin", name: "Super Admin", group: "lead", base: "/super-admin", actions: ["Танзими нақшҳо", "Audit Log"], routes: [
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
  ] },
  { key: "rector", name: "Ректор", group: "lead", base: "/rector", actions: ["Тасдиқи фармонҳо", "Таҳлили натиҷабахшӣ"], routes: [
    { label: "Дашборд", to: "/rector" }, { label: "Факултетҳо", to: "/rector/faculties" }, { label: "Кафедраҳо", to: "/rector/departments" },
    { label: "Гурӯҳҳо", to: "/rector/groups" }, { label: "Донишҷӯён", to: "/rector/students" }, { label: "Натиҷабахшӣ", to: "/rector/performance" },
    { label: "Кадрҳо", to: "/rector/staff" }, { label: "Фармонҳо", to: "/rector/orders" }, { label: "Нақшаи таълим", to: "/rector/curriculum" },
    { label: "Силлабус", to: "/rector/syllabus" }, { label: "Тақвим", to: "/rector/calendar" }, { label: "Имтиҳонҳо", to: "/rector/exams" },
    { label: "Натиҷаҳо", to: "/rector/results" }, { label: "Эълонҳо", to: "/rector/announcements" }, { label: "Транскрипт", to: "/rector/transcript" },
    { label: "Шартномаҳо", to: "/rector/contracts" }, { label: "Гузоришҳои стратегӣ", to: "/rector/strategic-reports" }, { label: "Аудиторияҳо", to: "/rector/auditoriums" },
    { label: "Хобгоҳ", to: "/rector/dormitory" }, { label: "Китобхона", to: "/rector/library" }, { label: "Шикоятҳо", to: "/rector/complaints" },
    { label: "Танзимот", to: "/rector/settings" }, { label: "Корбарон", to: "/rector/users" }, { label: "Давраи рейтинг", to: "/rector/rating-periods" },
  ] },
  { key: "academic_council", name: "Шӯрои илмӣ", group: "lead", base: "/academic-council", actions: ["Тасдиқи имтиҳонот"], routes: [
    { label: "Дашборд", to: "/academic-council" }, { label: "Нақшаи таълим", to: "/academic-council/curriculum" }, { label: "Силлабусҳо", to: "/academic-council/syllabi" },
    { label: "Фанҳо", to: "/academic-council/subjects" }, { label: "Натиҷаҳо", to: "/academic-council/results" }, { label: "Тақвим", to: "/academic-council/calendar" },
    { label: "Имтиҳонҳо", to: "/academic-council/exams" }, { label: "Эълонҳо", to: "/academic-council/announcements" }, { label: "Огоҳиномаҳо", to: "/academic-council/notifications" },
  ] },
  { key: "dean", name: "Декан", group: "lead", base: "/dean", actions: ["Тасдиқи фармонҳо", "Назорати иштирок"], routes: [
    { label: "Дашборд", to: "/dean" }, { label: "Кафедраҳо", to: "/dean/departments" }, { label: "Гурӯҳҳо", to: "/dean/groups" },
    { label: "Фанҳо", to: "/dean/subjects" }, { label: "Силлабус", to: "/dean/syllabus" }, { label: "Аудиторияҳо", to: "/dean/classrooms" },
    { label: "Журнал", to: "/dean/journal" }, { label: "Натиҷаҳо", to: "/dean/results" }, { label: "Донишҷӯён", to: "/dean/students" },
    { label: "Кадрҳо", to: "/dean/teachers" }, { label: "Кураторҳо", to: "/dean/curators" }, { label: "Иштирок", to: "/dean/attendance" },
    { label: "Ҷадвал", to: "/dean/schedule" }, { label: "Нақшаи таълим", to: "/dean/curriculum" }, { label: "Натиҷабахшӣ", to: "/dean/performance" },
    { label: "Имтиҳонҳо", to: "/dean/exams" }, { label: "Шартномаҳо", to: "/dean/contracts" }, { label: "Дар хатар", to: "/dean/blocked" },
    { label: "Эълонҳо", to: "/dean/announcements" }, { label: "Гузоришҳо", to: "/dean/reports" }, { label: "Фармонҳо", to: "/dean/orders" },
    { label: "AI Ассистент", to: "/dean/ai-assistant" }, { label: "Тақвим", to: "/dean/calendar" }, { label: "Давраи рейтинг", to: "/dean/rating-periods" },
  ] },
  { key: "vice_dean", name: "Муовини декан", group: "lead", base: "/vice-dean", actions: ["Нашри ҷадвал", "Ҳалли ихтилофҳо"], routes: [
    { label: "Дашборд", to: "/vice-dean" }, { label: "Ҷадвал", to: "/vice-dean/schedule" }, { label: "AI Ҷадвалсоз", to: "/vice-dean/ai-schedule" },
    { label: "Шартномаҳо", to: "/vice-dean/contracts" }, { label: "Иштирок", to: "/vice-dean/attendance" }, { label: "Гурӯҳҳо", to: "/vice-dean/groups" },
    { label: "Фанҳо", to: "/vice-dean/subjects" }, { label: "Силлабус", to: "/vice-dean/syllabus" }, { label: "Фармонҳо", to: "/vice-dean/orders" },
    { label: "Донишҷӯён", to: "/vice-dean/students" }, { label: "Дар хатар", to: "/vice-dean/blocked" }, { label: "Натиҷабахшӣ", to: "/vice-dean/performance" },
    { label: "Нақшаи таълим", to: "/vice-dean/curriculum" }, { label: "Кафедраҳо", to: "/vice-dean/departments" }, { label: "Имтиҳонҳо", to: "/vice-dean/exams" },
    { label: "Эълонҳо", to: "/vice-dean/announcements" }, { label: "Кадрҳо", to: "/vice-dean/teachers" }, { label: "Гузоришҳо", to: "/vice-dean/reports" },
    { label: "AI Ассистент", to: "/vice-dean/ai-assistant" }, { label: "Тақвим", to: "/vice-dean/calendar" }, { label: "Давраи рейтинг", to: "/vice-dean/rating-periods" },
  ] },
  { key: "head_of_department", name: "Мудири кафедра", group: "lead", base: "/hod", actions: ["Тақсими сарбор"], routes: [
    { label: "Дашборд", to: "/hod" }, { label: "Омӯзгорон", to: "/hod/teachers" }, { label: "Сарбор", to: "/hod/loads" },
    { label: "Силлабусҳо", to: "/hod/syllabi" }, { label: "Гурӯҳҳо", to: "/hod/groups" }, { label: "Донишҷӯён", to: "/hod/students" },
    { label: "Фанҳо", to: "/hod/subjects" }, { label: "Нақшаи таълим", to: "/hod/curriculum" }, { label: "Натиҷаи омӯзгорон", to: "/hod/performance" },
    { label: "Имтиҳонҳо", to: "/hod/exams" }, { label: "Ҷадвал", to: "/hod/schedule" }, { label: "Журналҳо", to: "/hod/journals" },
    { label: "Гузоришҳо", to: "/hod/reports" }, { label: "Эълонҳо", to: "/hod/announcements" }, { label: "Огоҳиномаҳо", to: "/hod/notifications" },
  ] },
  { key: "teacher", name: "Омӯзгор", group: "academic", base: "/teacher", actions: ["Гузоштани баҳо", "Тавлиди тест бо AI"], routes: [
    { label: "Дашборд", to: "/teacher" }, { label: "Ҷадвали ман", to: "/teacher/schedule" }, { label: "Гурӯҳҳои ман", to: "/teacher/groups" },
    { label: "Журнал", to: "/teacher/journal" }, { label: "Силлабус", to: "/teacher/syllabus" }, { label: "Вазифаи хонагӣ", to: "/teacher/homework" },
    { label: "Рейтингҳо", to: "/teacher/ratings" }, { label: "Имтиҳонҳо", to: "/teacher/exams" }, { label: "Натиҷаҳо", to: "/teacher/results" },
    { label: "AI Тестсоз", to: "/teacher/quizzes" }, { label: "Гузоришҳо", to: "/teacher/reports" }, { label: "Ирсоли китоб", to: "/teacher/library" },
    { label: "Каталоги китоб", to: "/teacher/library/catalog" }, { label: "AI Китобхона", to: "/teacher/library/chat" }, { label: "Курсҳои ман", to: "/teacher/courses" },
    { label: "Эълонҳо", to: "/teacher/announcements" },
  ] },
  { key: "curator", name: "Куратор", group: "academic", base: "/curator", actions: ["Назорати иштирок"], routes: [
    { label: "Дашборд", to: "/curator" }, { label: "Донишҷӯёни ман", to: "/curator/students" }, { label: "Иштирок", to: "/curator/attendance" },
    { label: "Ҷадвали гурӯҳ", to: "/curator/schedule" }, { label: "Рейтингҳо", to: "/curator/performance" }, { label: "Вазифаи хонагӣ", to: "/curator/homework" },
    { label: "Журнал", to: "/curator/journal" }, { label: "Эълонҳо", to: "/curator/announcements" },
  ] },
  { key: "student", name: "Донишҷӯ", group: "academic", base: "/student", actions: ["Иҷрои тест", "Дархости хобгоҳ"], routes: [
    { label: "Кабинет", to: "/student" }, { label: "Курсҳои ман", to: "/student/courses" }, { label: "Ҷадвал", to: "/student/schedule" },
    { label: "Журнал", to: "/student/journal" }, { label: "Вазифаҳо", to: "/student/homework" }, { label: "Имтиҳонҳо", to: "/student/exams" },
    { label: "Рейтинг", to: "/student/ratings" }, { label: "AI Тестҳо", to: "/student/quizzes" }, { label: "Транскрипт", to: "/student/transcript" },
    { label: "Шартнома", to: "/student/contracts" }, { label: "Китобхона", to: "/student/library" }, { label: "AI Китобхона", to: "/student/library/chat" },
    { label: "Хобгоҳ", to: "/student/dormitory" }, { label: "Шикоят", to: "/student/complaints" }, { label: "Дастовардҳо", to: "/student/badges" },
    { label: "Эълонҳо", to: "/student/announcements" }, { label: "Огоҳиномаҳо", to: "/student/notifications" },
  ] },
  { key: "parent", name: "Волидайн", group: "academic", base: "/parent", actions: ["Дидани транскрипт"], routes: [
    { label: "Дашборд", to: "/parent" }, { label: "Фарзандони ман", to: "/parent/children" }, { label: "Натиҷаҳо", to: "/parent/performance" },
    { label: "Иштирок", to: "/parent/attendance" }, { label: "Ҷадвал", to: "/parent/schedule" }, { label: "Шартнома", to: "/parent/contracts" },
    { label: "Транскрипт", to: "/parent/transcript" }, { label: "Эълонҳо", to: "/parent/announcements" }, { label: "Огоҳиномаҳо", to: "/parent/notifications" },
  ] },
  { key: "registrar", name: "Котиботи қабул", group: "service", base: "/registrar", actions: ["Тасдиқи дархости QR", "Бастани шартнома"], routes: [
    { label: "Дашборд", to: "/registrar" }, { label: "Довталабон", to: "/registrar/applicants" }, { label: "Қабули донишҷӯ", to: "/registrar/admission" },
    { label: "Рӯйхати донишҷӯён", to: "/registrar/students" }, { label: "Гурӯҳҳо", to: "/registrar/groups" }, { label: "Ҷадвал", to: "/registrar/schedule" },
    { label: "Нақшаи таълим", to: "/registrar/curriculum" }, { label: "Фармонҳо", to: "/registrar/orders" }, { label: "Транскриптҳо", to: "/registrar/transcripts" },
    { label: "Шартномаҳо", to: "/registrar/contracts" }, { label: "Бойгонӣ", to: "/registrar/archives" }, { label: "Факултетҳо", to: "/registrar/faculties" },
    { label: "Эълонҳо", to: "/registrar/announcements" }, { label: "Огоҳиномаҳо", to: "/registrar/notifications" },
  ] },
  { key: "librarian", name: "Китобдор", group: "service", base: "/librarian", actions: ["Тасдиқи китоб"], routes: [
    { label: "Дашборд", to: "/librarian" }, { label: "Каталог", to: "/librarian/catalog" }, { label: "Китобҳо", to: "/librarian/books" },
    { label: "Фиристодаҳо", to: "/librarian/submissions" }, { label: "Таърихи зеркашӣ", to: "/librarian/loans" }, { label: "Хонандагон", to: "/librarian/readers" },
    { label: "Гузоришҳо", to: "/librarian/reports" }, { label: "Эълонҳо", to: "/librarian/announcements" }, { label: "Огоҳиномаҳо", to: "/librarian/notifications" },
  ] },
  { key: "dormitory_manager", name: "Мудири хобгоҳ", group: "service", base: "/dormitory-manager", actions: ["Тасдиқи дархост", "Тахсиси ҳуҷра"], routes: [
    { label: "Дашборд", to: "/dormitory-manager" }, { label: "Биноҳо", to: "/dormitory-manager/buildings" }, { label: "Ҳуҷраҳо", to: "/dormitory-manager/rooms" },
    { label: "Сокинон", to: "/dormitory-manager/residents" }, { label: "Дархостҳо", to: "/dormitory-manager/applications" }, { label: "Рӯйхати интизорӣ", to: "/dormitory-manager/waiting-list" },
    { label: "Пардохтҳо", to: "/dormitory-manager/payments" }, { label: "Эълонҳо", to: "/dormitory-manager/announcements" }, { label: "Огоҳиномаҳо", to: "/dormitory-manager/notifications" },
  ] },
  { key: "exam_manager", name: "Мудири имтиҳонот", group: "service", base: "/exam-manager", actions: ["Тасдиқи иштирок"], routes: [
    { label: "Дашборд", to: "/exam-manager" }, { label: "Сесияҳо", to: "/exam-manager/sessions" }, { label: "Ҷадвали имтиҳон", to: "/exam-manager/schedule" },
    { label: "Иҷозат", to: "/exam-manager/eligibility" }, { label: "Натиҷаҳо", to: "/exam-manager/results" }, { label: "Такрорӣ", to: "/exam-manager/retakes" },
    { label: "Назоратчиён", to: "/exam-manager/proctors" }, { label: "Толорҳо", to: "/exam-manager/halls" }, { label: "Гузоришҳо", to: "/exam-manager/reports" },
    { label: "Бойгонӣ", to: "/exam-manager/archive" }, { label: "Эълонҳо", to: "/exam-manager/announcements" }, { label: "Огоҳиномаҳо", to: "/exam-manager/notifications" },
  ] },
  { key: "test_center_admin", name: "Маркази тестгирӣ", group: "service", base: "/test-center", actions: ["Сохтани тест бо AI"], routes: [
    { label: "Дашборд", to: "/test-center" }, { label: "Базаи тестҳо", to: "/test-center/quizzes" }, { label: "AI Quiz Builder", to: "/test-center/ai-builder" },
    { label: "Сесияҳо", to: "/test-center/sessions" }, { label: "Иштирокчиён", to: "/test-center/students" }, { label: "Таҳлилҳо", to: "/test-center/analytics" },
    { label: "Эълонҳо", to: "/test-center/announcements" }, { label: "Огоҳиномаҳо", to: "/test-center/notifications" },
  ] },
];

const ROLE_GROUPS: { key: Role["group"]; label: string }[] = [
  { key: "lead", label: "Роҳбарият" },
  { key: "academic", label: "Таълим" },
  { key: "service", label: "Хидматрасонӣ" },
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
  { name: "AI Ассистент", icon: MessageSquareText, tech: "Gemini / GROQ + маълумоти воқеии DB дар prompt (нақш-мушаххас)", purpose: "Ёрии контекстӣ барои ҳар нақш", input: "Савол + маълумоти воқеии корбар", output: "Ҷавоби чат", status: "wrapper" },
  { name: "RAG / Китобхона", icon: BookOpen, tech: "Gemini embeddings (768-dim) → pgvector HNSW cosine search → fallback ба ҷустуҷӯи калидвожа", purpose: "Ҷустуҷӯи семантикӣ дар китобҳо бо иқтибос", input: "Саволи донишҷӯ/омӯзгор", output: "Ҷавоб бо иқтибоси рақамдор [1][2]", status: "rag" },
  { name: "Тавлиди тест (Quiz Generation)", icon: Wand2, tech: "PDF → матн → Gemini/GROQ prompt (JSON-и сохторёфта)", purpose: "Сохтани тест аз файли силлабус", input: "Файли PDF/матн", output: "Саволҳо (MCQ/TF/кӯтоҳ/drag-drop)", status: "wrapper" },
  { name: "Санҷиши тест (Quiz Grading)", icon: CheckCircle2, tech: "Муқоисаи дақиқи детерминистӣ барои MCQ/TF/drag-drop; AI танҳо барои ҷавоби кӯтоҳи номуайян", purpose: "Баҳодиҳии худкор", input: "Ҷавоби донишҷӯ", output: "Балл (пурра/қисман/сифр)", status: "algo" },
  { name: "Силлабуси AI", icon: FileText, tech: "Ҳамон стеки RAG + тавлиди 2-марҳилавии Gemini", purpose: "Тавлиди силлабус аз рӯи китобҳои интихобшуда", input: "Мавзӯъ + китобҳои интихобшуда", output: "Силлабуси сохторёфта", status: "rag" },
  { name: "Таҳлили ҷадвал (AI Schedule)", icon: Clock, tech: "Greedy CSP + Backtracking → Simulated Annealing (функсияи арзиши воқеӣ)", purpose: "Тавлид ва оптимизатсияи ҷадвали дарсӣ бе ихтилоф", input: "Сарбор, маҳдудиятҳо, толорҳо", output: "Ҷадвали беихтилоф", status: "algo" },
  { name: "Хатари таҳсилии донишҷӯ", icon: TrendingUp, tech: "Logistic Regression-и воқеан омӯзонидашуда (852 донишҷӯ, 5-fold CV, ROC-AUC 0.786)", purpose: "Пешгӯии хатари партофтани таҳсил", input: "Иштирок, вазифаи хонагӣ, курс, семестрҳо", output: "Балли хатар + сабаб", status: "ml" },
  { name: "Афзалияти хобгоҳ (Dormitory AI)", icon: Home, tech: "Формулаи вазншудаи детерминистӣ + масофаи geo (haversine) + аудити адолат", purpose: "Рутбабандии шаффофи дархостҳои хобгоҳ", input: "Категорияи иҷтимоӣ, GPA, масофа, вақти дархост", output: "Балли афзалият (шарҳдиҳанда)", status: "algo" },
  { name: "Wake Word (овоз)", icon: Mic, tech: "Browser SpeechRecognition + ҷадвали Кириллик→Лотинӣ + муқоисаи Levenshtein", purpose: "Фаъолсозии ёрдамчии AI бо овоз", input: "Садои микрофон", output: "Фаъолсозии чат", status: "browser" },
  { name: "Тавзеҳи AI (Explanations)", icon: Sparkles, tech: "LLM танҳо натиҷаи сохторёфтаро (move_log) нақл мекунад — ҳеҷ гоҳ худаш ҷобаҷогузорӣ намекунад", purpose: "Фаҳмондани тағйирот ба забони одӣ", input: "Натиҷаи алгоритм (рақамҳо)", output: "2–3 ҷумлаи тоҷикӣ", status: "wrapper" },
];

type TechItem = { name: string; note: string };
type TechGroup = { key: string; label: string; icon: React.ElementType; items: TechItem[] };

const TECH_STACK: TechGroup[] = [
  { key: "frontend", label: "Frontend Architecture", icon: Layers, items: [
    { name: "React 18 + TypeScript", note: "Strict Typing" }, { name: "Vite", note: "Optimized Build Engine" }, { name: "Tailwind CSS", note: "Utility-first Design System" },
    { name: "TanStack Query", note: "Server-State & Caching" }, { name: "React Router v6", note: "Client-side Routing" }, { name: "i18next", note: "L10N (TJ/RU)" },
  ] },
  { key: "backend", label: "Backend Infrastructure", icon: Server, items: [
    { name: "Supabase", note: "BaaS" }, { name: "PostgreSQL 15", note: "Relational Engine" }, { name: "Row Level Security", note: "Enterprise RBAC" },
    { name: "Edge Functions", note: "Deno Serverless" }, { name: "PostgREST", note: "Auto REST API" }, { name: "Supabase Storage", note: "CDN Assets" },
  ] },
  { key: "ai", label: "Artificial Intelligence", icon: BrainCircuit, items: [
    { name: "Gemini / GROQ API", note: "LLM Engine" }, { name: "pgvector (HNSW)", note: "Vector Database" }, { name: "RAG Pipeline", note: "Semantic Search" },
    { name: "scikit-learn (LR)", note: "Machine Learning" }, { name: "Web Speech API", note: "Voice Wake-word" },
  ] },
  { key: "algo", label: "Advanced Algorithms", icon: Cpu, items: [
    { name: "Constraint Satisfaction (CSP)", note: "Greedy approach" }, { name: "Simulated Annealing", note: "Metaheuristic Opt" }, { name: "Haversine", note: "Geo-distance Math" },
    { name: "OR-Tools CP-SAT", note: "Google Solver" },
  ] },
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
  { name: "ML-и хатари таҳсил", status: "verified", note: "ROC-AUC 0.786, pg_cron ҳаррӯза" },
  { name: "CSP + Simulated Annealing", status: "verified", note: "Дар истеҳсолот" },
  { name: "RAG-и китобхона", status: "verified", note: "Бо fallback калидвожа" },
  { name: "Балли AI-и хобгоҳ", status: "verified", note: "Бо аудити адолат" },
  { name: "Санҷиши тест бо AI", status: "partial", note: "Асосан детерминистӣ" },
  { name: "CP-SAT (OR-Tools)", status: "implemented", note: "Пешфарз фаъол нест" },
  { name: "Огоҳиномаҳо (ҳама нақш)", status: "partial", note: "4 нақш надоранд" },
  { name: "Системаи ягонаи дархостҳо", status: "planned", note: "" },
];

const ROADMAP: { now: string[]; next: string[]; future: string[] } = {
  now: ["15 нақш, 300+ маршрут", "ML-и хатари таҳсил", "CSP + Simulated Annealing", "RAG-и китобхона"],
  next: ["Фаъол кардани CP-SAT", "Огоҳинома барои 4 нақши боқимонда", "Ислоҳи номи /registrar/schedule"],
  future: ["Системаи ягонаи дархостҳо", "Васеъ кардани баҳодиҳии AI"],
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

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundImage: "var(--gradient-primary)" }}>
              <Network className="h-4 w-4 text-white" />
            </div>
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
        <section className="mb-16 text-center max-w-4xl mx-auto pt-6">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs sm:text-sm font-medium mb-6 uppercase tracking-wider">
              <Sparkles className="h-4 w-4" /> Архитектураи Корпоратсионӣ (Enterprise)
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight mb-6 leading-tight text-balance">
              Smart UMS Architecture
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed mb-10 max-w-3xl mx-auto text-balance">
              Маҷмааи муосири рақамии донишгоҳӣ, ки дар асоси меъмории мустаҳками додаҳо (Data-Driven Architecture), амнияти сатҳи корпоративӣ (Row-Level Security), ва коркарди воқеии зеҳни сунъӣ (Native AI Processing) сохта шудааст. Ин як лоиҳаи одию ҳаваскорона нест — ин системаи пурқудрати саноатӣ мебошад.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button onClick={() => navigate("/login")} className="px-6 py-3 rounded-xl text-primary-foreground font-semibold hover:opacity-90 transition-opacity flex items-center gap-2 shadow-lg hover:-translate-y-0.5 duration-200" style={{ backgroundImage: "var(--gradient-primary)" }}>
                <MonitorPlay className="h-5 w-5" /> Демо-намоиш
              </button>
              <a href="#overview" className="px-6 py-3 rounded-xl bg-card text-card-foreground font-medium hover:bg-accent transition-colors border border-border">Харитаи система</a>
            </div>
          </motion.div>
        </section>

        {/* ENTERPRISE STANDARDS */}
        <section className="mb-16">
          <SectionHeader eyebrow="Стандартҳои саноатӣ" title="Меъмории сатҳи Enterprise" icon={Building2} desc="Smart UMS бо риояи қатъии стандартҳои муосири муҳандисии нармафзор сохта шудааст." />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-3xl bg-card border border-border shadow-sm hover:shadow-md transition-shadow">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5"><Shield className="h-6 w-6 text-primary" /></div>
              <h3 className="text-lg font-bold text-foreground mb-2">Амнияти Мутлақ (Zero-Trust)</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">Системаи 15-нақшаии мо бо истифода аз PostgreSQL Row Level Security (RLS) ҳимоя шудааст. Ҳеҷ як дархости API бе тафтиши қатъии ҳуқуқи дастрасӣ (RBAC) дар сатҳи базаи маълумот иҷро намешавад.</p>
            </div>
            <div className="p-6 rounded-3xl bg-card border border-border shadow-sm hover:shadow-md transition-shadow">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5"><Zap className="h-6 w-6 text-primary" /></div>
              <h3 className="text-lg font-bold text-foreground mb-2">Миқёспазирии Баланд</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">Истифодаи Edge Functions (Deno), кэшкунии оптимизатсияшуда бо TanStack Query ва меъмории Serverless имкон медиҳад, ки система ҳазорон корбарро дар як вақт бе пастшавии суръат хизмат расонад.</p>
            </div>
            <div className="p-6 rounded-3xl bg-card border border-border shadow-sm hover:shadow-md transition-shadow">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-5"><BrainCircuit className="h-6 w-6 text-primary" /></div>
              <h3 className="text-lg font-bold text-foreground mb-2">Интегратсияи Амиқи AI</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">Ин на танҳо як "чатботи оддӣ" аст. Система дорои RAG-и мураккаб (бо pgvector), моделҳои воқеан омӯзонидашудаи ML (scikit-learn) ва алгоритмҳои мураккаби оптимизатсия мебошад.</p>
            </div>
          </div>
        </section>

        {/* SYSTEM OVERVIEW */}
        <section id="overview" className="mb-16">
          <SectionHeader eyebrow="Харита" title="Ҷараёни система" icon={Map} />
          <div className="p-4 sm:p-6 rounded-2xl bg-card border border-border overflow-x-auto">
            <FlowPipeline nodes={SYSTEM_FLOW} />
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
                          <Link key={route.to} to={route.to!} className="px-2 py-1 rounded-md bg-accent/60 text-accent-foreground text-xs hover:bg-primary/10 hover:text-primary transition-colors">
                            {route.label}
                          </Link>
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

        {/* CTA SECTION */}
        <section className="mb-6">
          <div className="p-6 sm:p-10 rounded-3xl border border-border text-center" style={{ backgroundImage: "var(--gradient-hero)" }}>
            <div className="bg-background/90 rounded-2xl p-8 sm:p-12 flex flex-col items-center justify-center">
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">Омодаед, ки системаро худатон санҷед?</h2>
              <p className="text-sm sm:text-base text-muted-foreground mb-8 max-w-2xl mx-auto">Ба система ворид шавед ва бо истифода аз аккаунтҳои мавҷуда имкониятҳои ҳар як нақшро бевосита таҷриба кунед.</p>
              <button
                onClick={() => navigate("/login")}
                className="px-8 py-4 rounded-xl text-primary-foreground font-semibold hover:opacity-90 transition-opacity flex items-center gap-2 text-lg shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 duration-200"
                style={{ backgroundImage: "var(--gradient-primary)" }}
              >
                <MonitorPlay className="h-6 w-6" /> Ба система ворид шавед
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
