import React from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { SmartCard, type SmartCardTone } from "@/components/smart/SmartCard";
import { SmartBadge } from "@/components/smart/SmartBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Network, Shield, Users, BookOpen, Clock, BrainCircuit, Activity,
  Database, Lock, Layers, Building2, CheckCircle2, GraduationCap,
  Sparkles, MonitorPlay, ChevronRight, ChevronDown, Workflow, ArrowRight,
  FileText, ClipboardCheck, Bell, BarChart3, Home, Landmark, UserCog,
  Mic, MessageSquareText, Wand2, Target, ShieldCheck, TrendingUp, Map,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────
// Real data — every entry here is grounded in the actual repo (routes,
// roles, edge functions, migrations). See AUDITS/ and the /about rebuild
// plan for how each claim was verified. Nothing below is aspirational
// copy — status labels are deliberately conservative.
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
  responsibility: string;
  modules: string[];
  actions: string[];
  tone: SmartCardTone;
};

const ROLES: Role[] = [
  { key: "super_admin", name: "Super Admin", group: "lead", tone: "indigo", responsibility: "Идоракунии пурраи система, нақшҳо ва танзимоти AI.", modules: ["Корбарон", "Нақшҳо ва иҷозатҳо", "Маркази амалиёти AI", "Маркази идораи система"], actions: ["Танзими нақшҳо", "Назорати Audit Log"] },
  { key: "rector", name: "Ректор", group: "lead", tone: "violet", responsibility: "Назорати стратегии донишгоҳ дар сатҳи болоӣ.", modules: ["Факултетҳо", "Кадрҳо", "Гузоришҳои стратегӣ", "Протоколи натиҷаҳо"], actions: ["Тасдиқи фармонҳо", "Таҳлили натиҷабахшӣ"] },
  { key: "academic_council", name: "Шӯрои илмӣ", group: "lead", tone: "cyan", responsibility: "Тасдиқи нақшаву силлабусҳо ва сиёсати таълимӣ.", modules: ["Нақшаҳои таълимӣ", "Силлабусҳо", "Натиҷаҳои донишгоҳ"], actions: ["Тасдиқи имтиҳонот"] },
  { key: "dean", name: "Декан", group: "lead", tone: "blue", responsibility: "Идораи як факултет — кадр, гурӯҳ, натиҷа.", modules: ["Кафедраҳо", "Гурӯҳҳо", "Кураторҳо", "Донишҷӯёни дар хатар"], actions: ["Тасдиқи фармонҳо", "Назорати иштирок"] },
  { key: "vice_dean", name: "Муовини декан", group: "lead", tone: "indigo", responsibility: "Ҷадвали дарсӣ ва оптимизатсияи он бо алгоритми AI.", modules: ["AI Генератори ҷадвал", "Сарбории омӯзгорон", "Тақвим"], actions: ["Нашри ҷадвал", "Ҳалли ихтилофҳо"] },
  { key: "head_of_department", name: "Мудири кафедра", group: "lead", tone: "violet", responsibility: "Идораи кафедра — сарбор ва силлабус.", modules: ["Омӯзгорон", "Сарбор", "Силлабусҳои кафедра"], actions: ["Тақсими сарбор"] },
  { key: "teacher", name: "Омӯзгор", group: "academic", tone: "green", responsibility: "Дарсдиҳӣ, журнали электронӣ ва арзёбӣ.", modules: ["Журнали электронӣ", "Силлабус", "AI Тестсоз", "Рейтинг"], actions: ["Гузоштани баҳо", "Тавлиди тест бо AI"] },
  { key: "curator", name: "Куратор", group: "academic", tone: "emerald", responsibility: "Роҳбарии як гурӯҳи донишҷӯён.", modules: ["Донишҷӯёни ман", "Иштирок", "Журнал"], actions: ["Назорати иштирок"] },
  { key: "student", name: "Донишҷӯ", group: "academic", tone: "amber", responsibility: "Иштироки таҳсилӣ ва хидматрасониҳои шахсӣ.", modules: ["Курсҳои ман", "AI Тестҳо", "Транскрипт", "Хобгоҳ"], actions: ["Иҷрои тест", "Дархости хобгоҳ"] },
  { key: "parent", name: "Волидайн", group: "academic", tone: "orange", responsibility: "Назорати таҳсили фарзанд.", modules: ["Натиҷаҳо", "Иштирок", "Шартнома"], actions: ["Дидани транскрипт"] },
  { key: "registrar", name: "Котиботи қабул", group: "service", tone: "rose", responsibility: "Қабул ва бақайдгирии донишҷӯён.", modules: ["Қабули донишҷӯ (QR)", "Довталабон", "Гурӯҳҳо", "Бойгонӣ"], actions: ["Тасдиқи дархости QR", "Бастани шартнома"] },
  { key: "librarian", name: "Китобдор", group: "service", tone: "cyan", responsibility: "Идораи китобхона ва чат бо AI (RAG).", modules: ["Каталоги китобҳо", "Китобҳои AI", "Фиристодаҳо"], actions: ["Тасдиқи китоб"] },
  { key: "dormitory_manager", name: "Мудири хобгоҳ", group: "service", tone: "blue", responsibility: "Идораи хобгоҳ ва тахсиси ҳуҷра.", modules: ["Биноҳо", "Дархостҳо", "Рӯйхати интизорӣ"], actions: ["Тасдиқи дархост", "Тахсиси ҳуҷра"] },
  { key: "exam_manager", name: "Мудири имтиҳонот", group: "service", tone: "amber", responsibility: "Ташкили сесияҳои имтиҳонот.", modules: ["Сесияҳо", "Иҷозат", "Такрорӣ", "Назоратчиён"], actions: ["Тасдиқи иштирок"] },
  { key: "test_center_admin", name: "Маркази тестгирӣ", group: "service", tone: "violet", responsibility: "Маркази тестгирии AI барои ҳамаи фанҳо.", modules: ["AI Quiz Builder", "Сесияҳо", "Таҳлилҳо"], actions: ["Сохтани тест"] },
];

const ROLE_GROUPS: { key: Role["group"]; label: string }[] = [
  { key: "lead", label: "Роҳбарият" },
  { key: "academic", label: "Таълим" },
  { key: "service", label: "Хидматрасонӣ" },
];

type ModuleEntry = { name: string; icon: React.ElementType; does: string; who: string; workflow: string; to: string };

const MODULES: ModuleEntry[] = [
  { name: "Қабул (Admissions)", icon: FileText, does: "Бақайдгирии донишҷӯи нав — дастӣ ё тавассути QR (донишҷӯ худаш пур мекунад).", who: "Регистратор", workflow: "QR тавлид → донишҷӯ пур мекунад → регистр тасдиқ → аккаунти воқеӣ", to: "/registrar/admission" },
  { name: "Донишҷӯён", icon: Users, does: "Профили пурраи донишҷӯ: шахсӣ, таҳсилот, оила, ҳуҷҷатҳо.", who: "Super Admin, Декан, Регистратор, Куратор", workflow: "Сабт → таҳрир → назорат аз ҷониби чанд нақш (RLS)", to: "/registrar/students" },
  { name: "Факултетҳо", icon: Landmark, does: "Сохтори факултетҳои донишгоҳ.", who: "Super Admin, Ректор, Регистратор", workflow: "Эҷод → таъини декан → пайвасти кафедраҳо", to: "/super-admin/faculties" },
  { name: "Кафедраҳо", icon: Building2, does: "Сохтори кафедраҳо дар дохили факултет.", who: "Super Admin, Декан", workflow: "Эҷод → таъини мудир → пайвасти омӯзгорон", to: "/super-admin/departments" },
  { name: "Гурӯҳҳо", icon: Users, does: "Гурӯҳҳои таълимӣ ва кураторашон.", who: "Super Admin, Декан, Куратор", workflow: "Эҷод → таъини куратор → пайвасти донишҷӯён", to: "/super-admin/groups" },
  { name: "Нақшаи таълим", icon: BookOpen, does: "Нақшаи таълимии ихтисос — фанҳо аз рӯи семестр.", who: "Шӯрои илмӣ, Декан, Мудири кафедра", workflow: "Лоиҳа → баррасӣ → тасдиқи Шӯрои илмӣ", to: "/super-admin/curriculum" },
  { name: "Силлабус", icon: FileText, does: "Барномаи фанни таълимӣ, аз ҷумла тавлиди AI аз рӯи китобҳо.", who: "Омӯзгор, Мудири кафедра, Шӯрои илмӣ", workflow: "Тавлид (AI/дастӣ) → баррасӣ → тасдиқ", to: "/teacher/syllabus" },
  { name: "Омӯзгорон / Сарбор", icon: UserCog, does: "Рӯйхати омӯзгорон ва тақсими сарбории таълимӣ.", who: "Мудири кафедра, Декан", workflow: "Ҳисоби соатҳо → тақсими сарбор → тасдиқ", to: "/hod/loads" },
  { name: "Ҷадвали дарсӣ", icon: Clock, does: "Тавлиди худкори ҷадвал бо алгоритми CSP + оптимизатсия.", who: "Муовини декан", workflow: "Маълумот → маҳдудиятҳо → тавлид → оптимизатсия → нашр", to: "/vice-dean/ai-schedule" },
  { name: "Журнал", icon: ClipboardCheck, does: "Журнали электронии баҳо ва дарсҳо.", who: "Омӯзгор, Куратор, Донишҷӯ", workflow: "Гузоштани баҳо/иштирок дар вақти воқеӣ", to: "/teacher/journal" },
  { name: "Иштирок (Attendance)", icon: Activity, does: "Назорати иштироки донишҷӯён дар дарсҳо.", who: "Декан, Куратор, Волидайн", workflow: "Сабт дар журнал → ҳисобот → огоҳинома ба волидайн", to: "/dean/attendance" },
  { name: "Арзёбӣ (тестҳои AI)", icon: Wand2, does: "Тавлид ва гузаронидани тест — саволҳо аз AI, баҳодиҳии омехта.", who: "Омӯзгор, Донишҷӯ, Маркази тестгирӣ", workflow: "Боркунии силлабус → тавлиди AI → иҷрои донишҷӯ → баҳодиҳӣ", to: "/teacher/quizzes" },
  { name: "Имтиҳонҳо", icon: GraduationCap, does: "Сесияҳои имтиҳонот, иҷозат, такрорӣ, назоратчиён.", who: "Мудири имтиҳонот, Декан", workflow: "Сохтани сесия → иҷозат → гузаронидан → натиҷа", to: "/exam-manager" },
  { name: "Натиҷаҳо", icon: BarChart3, does: "Натиҷаҳои умумии таҳсилӣ ва GPA.", who: "Декан, Ректор, Шӯрои илмӣ", workflow: "Ҷамъоварии баҳо → ҳисоби GPA → чоп/транскрипт", to: "/dean/results" },
  { name: "Хобгоҳ", icon: Home, does: "Дархост, баррасӣ ва тахсиси ҳуҷраи хобгоҳ бо рутбабандии AI.", who: "Донишҷӯ, Мудири хобгоҳ, Ректор", workflow: "Дархост → балли AI → тасдиқ → тахсис → огоҳинома", to: "/dormitory-manager" },
  { name: "Дархостҳо", icon: FileText, does: "Шикоят ва дархости ҳуҷҷат/фармон — на системаи ягонаи тикет, балки якчанд ҷараёни ҷудогона.", who: "Донишҷӯ, Регистратор, Ректор", workflow: "Дархост → баррасӣ → тасдиқ/рад", to: "/student/complaints" },
  { name: "Огоҳиномаҳо", icon: Bell, does: "Огоҳиномаҳои система дар вақти воқеӣ.", who: "Аксари нақшҳо (на ҳама — дар боло Section 8 бинед)", workflow: "Ҳодиса → сабти audit → огоҳинома дар пойгоҳ", to: "/student/notifications" },
  { name: "Аналитика / AI", icon: BrainCircuit, does: "Маркази назорати AI: провайдерҳо, харҷ, амнияти дархостҳо.", who: "Super Admin", workflow: "Дархости AI → санҷиши амният → сабти audit → ҷавоб", to: "/super-admin/ai-settings" },
];

type AiFeature = {
  name: string;
  icon: React.ElementType;
  tech: string;
  purpose: string;
  input: string;
  output: string;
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

type Capability = { name: string; status: "verified" | "implemented" | "partial" | "planned"; note: string };

const CAP_META: Record<Capability["status"], { label: string; variant: "success" | "info" | "warn" | "neutral" }> = {
  verified: { label: "Тасдиқшуда", variant: "success" },
  implemented: { label: "Амалисозишуда", variant: "info" },
  partial: { label: "Қисман", variant: "warn" },
  planned: { label: "Дар нақша", variant: "neutral" },
};

const CAPABILITIES: Capability[] = [
  { name: "RBAC + RLS (15 нақш)", status: "verified", note: "Санҷида шудааст дар сатҳи routing ва дар сатҳи Postgres RLS." },
  { name: "Модели ML-и хатари таҳсил", status: "verified", note: "Омӯзонидашуда, санҷидашуда (ROC-AUC 0.786), pg_cron ҳаррӯза." },
  { name: "Ҷадвалбандии CSP + Simulated Annealing", status: "verified", note: "Дар истеҳсолот истифода мешавад, функсияи арзиши воқеӣ." },
  { name: "RAG-и китобхона (pgvector)", status: "verified", note: "Бо fallback ба ҷустуҷӯи калидвожа агар embedding дастнорас бошад." },
  { name: "Балли AI-и хобгоҳ", status: "verified", note: "Формулаи детерминистӣ бо аудити адолат (bias audit)." },
  { name: "Санҷиши тест бо AI", status: "partial", note: "Асосан детерминистӣ; AI танҳо барои ҷавоби кӯтоҳи номуайян." },
  { name: "CP-SAT (Google OR-Tools)", status: "implemented", note: "Хидмати воқеӣ дар репо мавҷуд аст, вале пешфарз фаъол нест — истеҳсолот Simulated Annealing истифода мебарад." },
  { name: "Огоҳиномаҳо барои ҳамаи нақшҳо", status: "partial", note: "Барои super_admin, rector, teacher, curator ҳанӯз route вуҷуд надорад." },
  { name: "Системаи ягонаи дархостҳо", status: "planned", note: "Ҳозир танҳо шикоят ва фармон ҷудогона мавҷуданд, на як тикет-система." },
];

type Journey = { title: string; steps: string[] };

const JOURNEYS: Journey[] = [
  { title: "Довталаб → Донишҷӯ", steps: ["QR тавлид (регистр)", "Донишҷӯ худаш пур мекунад", "Ҳуҷҷатҳоро бор мекунад", "Регистр баррасӣ ва тасдиқ", "Аккаунти воқеӣ сохта мешавад"] },
  { title: "Донишҷӯ → Натиҷа", steps: ["Нақшаи таълим", "Силлабус", "Ҷадвал", "Журнал", "Иштирок", "Арзёбӣ", "Имтиҳон", "Натиҷа"] },
  { title: "Дархости хобгоҳ → Тахсис", steps: ["Дархост", "Баррасӣ", "Балли AI", "Тасдиқ", "Тахсиси ҳуҷра", "Огоҳинома"] },
  { title: "AI/ML → Қарори инсон → Аудит", steps: ["Маълумоти воқеӣ", "Таҳлили AI/ML", "Пешниҳод (на амали худкор)", "Қарори инсон", "Сабт дар Audit Log"] },
];

const OPTIMIZATION_FLOW: FlowNode[] = [
  { label: "Маълумот" }, { label: "Маҳдудиятҳо" }, { label: "CSP" }, { label: "Оптимизатсия (SA)" },
  { label: "Санҷиш" }, { label: "Пешнамоиш" }, { label: "Тасдиқ" }, { label: "Нашр" },
];

const HARD_CONSTRAINTS = ["Омӯзгор дар ду ҷо ҳамзамон набошад", "Толор дар ду ҷо ҳамзамон истифода нашавад", "Гурӯҳ дар ду дарс ҳамзамон набошад", "Навъ ва ҳаҷми толор ба дарс мувофиқ бошад"];
const SOFT_CONSTRAINTS = ["Афзалияти дарсҳои пагоҳирӯзӣ", "Сарбории баробари омӯзгорон", "Тавозуни рӯзҳо дар ҳафта", "Пароканда набудани фанҳо", "Кам кардани холигиҳо дар ҷадвали донишҷӯ"];

const EVIDENCE_BULLETS = [
  "Модели воқеии ML (Logistic Regression), на формулаи дастӣ — бо санҷиши leakage ва 5-fold cross-validation.",
  "RAG-и воқеӣ: embedding-ҳои 768-ченака дар pgvector бо ҷустуҷӯи HNSW cosine, на танҳо калидвожа.",
  "Ҷадвалбандӣ бо алгоритми воқеии CSP + Simulated Annealing (функсияи арзиши воқеӣ, на тасодуфӣ).",
  "Балли AI-и хобгоҳ шаффоф ва тавзеҳшаванда аст, бо аудити адолат аз рӯи ҷинс.",
  "RBAC + RLS дар ҳар ҷадвали пойгоҳи додаҳо — на танҳо дар сатҳи интерфейс.",
  "Ҳар амали AI дар Audit Log сабт мешавад — қарори ниҳоӣ ҳамеша аз они инсон аст.",
];

type RoadmapItem = { label: string };
const ROADMAP: { now: RoadmapItem[]; next: RoadmapItem[]; future: RoadmapItem[] } = {
  now: [{ label: "15 нақш, 300+ маршрут дар истеҳсолот" }, { label: "ML-и хатари таҳсил бо pg_cron ҳаррӯза" }, { label: "Ҷадвалбандии CSP + Simulated Annealing" }, { label: "RAG-и китобхона бо fallback" }],
  next: [{ label: "Фаъол кардани CP-SAT (OR-Tools) ҳамчун варианти иловагӣ" }, { label: "Иловаи route-и огоҳиномаҳо барои 4 нақши боқимонда" }, { label: "Ислоҳи номгузории /registrar/schedule" }],
  future: [{ label: "Системаи ягонаи дархостҳо (тикет) барои ҳамаи нақшҳо" }, { label: "Васеъ кардани баҳодиҳии AI ба саволҳои мураккабтар" }],
};

type DemoButton = { label: string; email: string; icon: React.ElementType; go: string };
const DEMO_BUTTONS: DemoButton[] = [
  { label: "Explore as Rector", email: "rector@smartums.tj", icon: Landmark, go: "/rector" },
  { label: "Explore as Dean", email: "dean@smartums.tj", icon: Building2, go: "/dean" },
  { label: "Explore as Vice Dean", email: "vicedean@smartums.tj", icon: Clock, go: "/vice-dean" },
  { label: "Explore as Teacher", email: "teacher1@smartums.tj", icon: BookOpen, go: "/teacher" },
  { label: "Explore as Student", email: "student1@smartums.tj", icon: Users, go: "/student" },
  { label: "Explore AI", email: "student1@smartums.tj", icon: BrainCircuit, go: "/student/library/chat" },
  { label: "Explore Schedule", email: "vicedean@smartums.tj", icon: Workflow, go: "/vice-dean/ai-schedule" },
  { label: "Explore Dormitory", email: "dorm@smartums.tj", icon: Home, go: "/dormitory-manager" },
];

// ─────────────────────────────────────────────────────────────────────────
// Small building blocks
// ─────────────────────────────────────────────────────────────────────────

function SectionHeader({ eyebrow, title, desc, icon: Icon }: { eyebrow: string; title: string; desc: string; icon?: React.ElementType }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.4 }}
      className="mb-10"
    >
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary mb-3">
        {Icon && <Icon className="h-4 w-4" />}
        {eyebrow}
      </div>
      <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-3">{title}</h2>
      <p className="text-muted-foreground max-w-3xl leading-relaxed">{desc}</p>
    </motion.div>
  );
}

function FlowPipeline({ nodes, vertical = false }: { nodes: FlowNode[]; vertical?: boolean }) {
  return (
    <div className={vertical ? "flex flex-col gap-1" : "flex flex-wrap items-center gap-2"}>
      {nodes.map((n, i) => (
        <React.Fragment key={n.label}>
          {n.to ? (
            <Link
              to={n.to}
              className="px-3.5 py-2 rounded-lg border border-border bg-card text-card-foreground text-sm font-medium hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-colors"
            >
              {n.label}
            </Link>
          ) : (
            <span className="px-3.5 py-2 rounded-lg border border-border bg-card text-card-foreground text-sm font-medium">
              {n.label}
            </span>
          )}
          {i < nodes.length - 1 && (
            vertical
              ? <ChevronDown className="h-4 w-4 text-muted-foreground/50 ml-4" />
              : <ChevronRight className="h-4 w-4 text-muted-foreground/50 flex-shrink-0" />
          )}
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
      toast.success(`Хуш омадед`);
      navigate(demo.go);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ backgroundImage: "var(--gradient-primary)" }}>
              <Network className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold tracking-tight">Smart UMS</span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => navigate("/login")} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Вуруд
            </button>
            <button
              onClick={() => navigate("/login")}
              className="px-4 py-2 text-sm font-medium rounded-full text-primary-foreground hover:opacity-90 transition-opacity"
              style={{ backgroundImage: "var(--gradient-primary)" }}
            >
              Дастрасии система
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-16 max-w-7xl">
        {/* 1. HERO */}
        <section className="mb-28 text-center max-w-4xl mx-auto pt-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-8">
              <Sparkles className="h-4 w-4" /> Системаи ягонаи идоракунии донишгоҳ
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-6 leading-tight">
              Smart UMS
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed mb-4 max-w-2xl mx-auto">
              Донишгоҳҳо ҳанӯз бо коғаз, Excel ва даҳҳо системаи ҷудогона кор мекунанд — қабул, ҷадвал, журнал, имтиҳон ва хобгоҳ ба ҳам пайваст нестанд.
            </p>
            <p className="text-lg font-medium mb-10 max-w-2xl mx-auto">
              Smart UMS ҳамаи инро дар як система бо 15 нақши RBAC-и ҷудошуда, алгоритмҳои воқеии оптимизатсия ва модели омӯзонидашудаи ML муттаҳид мекунад.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                onClick={() => navigate("/login")}
                className="px-7 py-3.5 rounded-xl text-primary-foreground font-semibold hover:opacity-90 transition-opacity flex items-center gap-2"
                style={{ backgroundImage: "var(--gradient-primary)" }}
              >
                <MonitorPlay className="h-5 w-5" /> Демо-намоиш
              </button>
              <a href="#overview" className="px-7 py-3.5 rounded-xl bg-card text-card-foreground font-medium hover:bg-accent transition-colors border border-border">
                Харитаи система
              </a>
            </div>
          </motion.div>
        </section>

        {/* 2. SYSTEM OVERVIEW */}
        <section id="overview" className="mb-28">
          <SectionHeader eyebrow="Харитаи система" title="Ҷараёни умумии система" icon={Map}
            desc="Ҳар гиреҳ ба маршрути воқеии система пайваст аст — пахш карда ба он бахш гузаред (пас аз вуруд)." />
          <div className="p-6 md:p-8 rounded-2xl bg-card border border-border">
            <FlowPipeline nodes={SYSTEM_FLOW} />
          </div>
        </section>

        {/* 3. ALL ROLES */}
        <section className="mb-28">
          <SectionHeader eyebrow="RBAC" title="15 нақши система" icon={Shield}
            desc="Ҳар нақш дастрасии худро дорад — санҷидашуда ҳам дар сатҳи маршрутизатсия ва ҳам дар сатҳи Row Level Security-и Postgres." />
          <Tabs defaultValue="lead">
            <TabsList>
              {ROLE_GROUPS.map((g) => (
                <TabsTrigger key={g.key} value={g.key}>{g.label}</TabsTrigger>
              ))}
            </TabsList>
            {ROLE_GROUPS.map((g) => (
              <TabsContent key={g.key} value={g.key} className="mt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {ROLES.filter((r) => r.group === g.key).map((r) => (
                    <SmartCard key={r.key} title={r.name} tone={r.tone}>
                      <div className="px-5 pb-5 pt-1 space-y-3">
                        <p className="text-sm text-muted-foreground leading-relaxed">{r.responsibility}</p>
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Модулҳои асосӣ</div>
                          <div className="flex flex-wrap gap-1.5">
                            {r.modules.map((m) => <SmartBadge key={m} variant="neutral">{m}</SmartBadge>)}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Амалҳои калидӣ</div>
                          <ul className="text-sm text-foreground/80 space-y-0.5">
                            {r.actions.map((a) => <li key={a} className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 text-primary flex-shrink-0" />{a}</li>)}
                          </ul>
                        </div>
                      </div>
                    </SmartCard>
                  ))}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </section>

        {/* 4. KEY MODULES */}
        <section className="mb-28">
          <SectionHeader eyebrow="Модулҳо" title="Модулҳои калидӣ" icon={Layers}
            desc="Ҳар модул воқеан амалисозӣ шудааст ва бо маршрути мушаххас дар система дастрас аст." />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {MODULES.map((m) => (
              <Link key={m.name} to={m.to} className="group block">
                <div className="h-full p-5 rounded-2xl bg-card border border-border hover:border-primary/40 transition-colors">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary"><m.icon className="h-5 w-5" /></div>
                    <h3 className="font-bold text-foreground group-hover:text-primary transition-colors">{m.name}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-2 leading-relaxed">{m.does}</p>
                  <p className="text-xs text-foreground/70 mb-1"><span className="font-semibold">Истифодабарандагон:</span> {m.who}</p>
                  <p className="text-xs text-foreground/70">{m.workflow}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 5. AI/ML CENTER */}
        <section id="ai-ml" className="mb-28">
          <SectionHeader eyebrow="AI / ML" title="Маркази AI ва ML" icon={BrainCircuit}
            desc="Барчаспи «AI» маънои қобилияти AI надорад — ҳар қатор дар поён аниқ мегӯяд, ки кадоме модели воқеан омӯзонидашуда аст, кадоме алгоритми воқеӣ ва кадоме танҳо wrapper-и LLM." />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {AI_FEATURES.map((f) => {
              const meta = STATUS_META[f.status];
              return (
                <div key={f.name} className="p-5 rounded-2xl bg-card border border-border">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary"><f.icon className="h-5 w-5" /></div>
                      <h3 className="font-bold text-foreground">{f.name}</h3>
                    </div>
                    <SmartBadge variant={meta.variant}>{meta.label}</SmartBadge>
                  </div>
                  <p className="text-xs font-mono text-primary/80 mb-2 leading-relaxed">{f.tech}</p>
                  <p className="text-sm text-muted-foreground mb-2">{f.purpose}</p>
                  <div className="text-xs text-foreground/70 grid grid-cols-1 gap-0.5">
                    <span><span className="font-semibold">Вуруд:</span> {f.input}</span>
                    <span><span className="font-semibold">Барориш:</span> {f.output}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. MATH / OPTIMIZATION */}
        <section className="mb-28">
          <SectionHeader eyebrow="Математика" title="Оптимизатсияи ҷадвали дарсӣ" icon={Target}
            desc="Тавлиди ҷадвал алгоритми воқеии CSP (Greedy + Backtracking) аст, ки бо Simulated Annealing такмил меёбад — на тахминии AI." />
          <div className="p-6 md:p-8 rounded-2xl bg-card border border-border mb-6 overflow-x-auto">
            <FlowPipeline nodes={OPTIMIZATION_FLOW} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-card border border-border">
              <h3 className="font-bold text-foreground mb-3">Маҳдудиятҳои сахт (Hard)</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {HARD_CONSTRAINTS.map((c) => <li key={c} className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />{c}</li>)}
              </ul>
            </div>
            <div className="p-6 rounded-2xl bg-card border border-border">
              <h3 className="font-bold text-foreground mb-3">Маҳдудиятҳои нарм (Soft)</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {SOFT_CONSTRAINTS.map((c) => <li key={c} className="flex gap-2"><ArrowRight className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />{c}</li>)}
              </ul>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Хидмати воқеии CP-SAT (Google OR-Tools) низ дар репо мавҷуд аст — вале пешфарз фаъол нест; истеҳсолот ҳамеша аз алгоритми дохилии Simulated Annealing истифода мебарад.
          </p>
        </section>

        {/* 7. END-TO-END WORKFLOWS */}
        <section className="mb-28">
          <SectionHeader eyebrow="Ҷараёнҳо" title="Ҷараёнҳои сарусар" icon={Workflow}
            desc="Ҳар қарори AI/ML дар система тавсиявӣ аст — амали ниҳоиро ҳамеша инсон қабул мекунад ва он дар Audit Log сабт мешавад." />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {JOURNEYS.map((j) => (
              <div key={j.title} className="p-6 rounded-2xl bg-card border border-border">
                <h3 className="font-bold text-foreground mb-4">{j.title}</h3>
                <FlowPipeline nodes={j.steps.map((s) => ({ label: s }))} vertical />
              </div>
            ))}
          </div>
        </section>

        {/* 8. REAL CAPABILITIES */}
        <section className="mb-28">
          <SectionHeader eyebrow="Ҳолати воқеӣ" title="Ҷадвали санҷиши имкониятҳо" icon={ShieldCheck}
            desc="Мо чизеро, ки насохтаем, даъво намекунем. Дар поён ҳолати воқеии ҳар қисм оварда шудааст, аз ҷумла камбудиҳо." />
          <div className="rounded-2xl bg-card border border-border divide-y divide-border">
            {CAPABILITIES.map((c) => {
              const meta = CAP_META[c.status];
              return (
                <div key={c.name} className="p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
                  <div className="md:w-64 flex-shrink-0 font-semibold text-foreground text-sm">{c.name}</div>
                  <SmartBadge variant={meta.variant}>{meta.label}</SmartBadge>
                  <div className="text-sm text-muted-foreground">{c.note}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 9. COMPETITION / RESEARCH VALUE */}
        <section className="mb-28">
          <SectionHeader eyebrow="Арзиши илмӣ" title="Далелҳо барои довар" icon={Sparkles}
            desc="Ҳар банди зерин бо рақами воқеӣ ё файли санҷидашуда тасдиқ карда мешавад — на шиори маркетингӣ." />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {EVIDENCE_BULLETS.map((e) => (
              <div key={e} className="p-4 rounded-xl bg-card border border-border flex gap-3">
                <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <span className="text-sm text-foreground/90 leading-relaxed">{e}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 10. ROADMAP */}
        <section className="mb-28">
          <SectionHeader eyebrow="Роҳхарита" title="Ҳозира → Баъдӣ → Оянда" icon={TrendingUp}
            desc="Қадамҳои минбаъда танҳо аз камбудиҳои воқеии система гирифта шудаанд." />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {([["Ҳозира", ROADMAP.now, "success"], ["Баъдӣ", ROADMAP.next, "warn"], ["Оянда", ROADMAP.future, "neutral"]] as const).map(([label, items, variant]) => (
              <div key={label} className="p-5 rounded-2xl bg-card border border-border">
                <SmartBadge variant={variant}>{label}</SmartBadge>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {items.map((it) => <li key={it.label} className="flex gap-2"><ArrowRight className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />{it.label}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 11. DEMO / QUICK ACCESS */}
        <section className="mb-16">
          <div className="p-8 md:p-12 rounded-3xl border border-border text-center" style={{ backgroundImage: "var(--gradient-hero)", opacity: 1 }}>
            <div className="bg-background/90 rounded-2xl p-6 md:p-8 -m-2">
              <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-3">Системаро худатон санҷед</h2>
              <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
                Бо як пахш ба ҳар нақш ворид шавед — интерфейс мутобиқи иҷозати ҳамон нақш тағйир меёбад.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto">
                {DEMO_BUTTONS.map((d) => (
                  <button
                    key={d.label}
                    disabled={loadingEmail !== null}
                    onClick={() => quickLogin(d)}
                    className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-card border border-border hover:border-primary/50 hover:bg-accent transition-all text-foreground/80 hover:text-foreground disabled:opacity-50"
                  >
                    {loadingEmail === d.email
                      ? <div className="h-5 w-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      : <d.icon className="h-5 w-5" />}
                    <span className="text-xs font-semibold text-center">{d.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-muted-foreground text-sm">
        © {new Date().getFullYear()} Smart UMS
      </footer>
    </div>
  );
};

export default AboutPage;
