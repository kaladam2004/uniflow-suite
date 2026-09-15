import {
  MessageCircle, Bot, FileQuestion, CheckSquare, CalendarClock,
  CalendarCheck, BookOpen, UploadCloud, GraduationCap,
} from "lucide-react";
import type { AgentConfig, ProviderConfig } from "./types";

// Ин номҳо (UMS-...) ба ҷои номи воқеии провайдер/вендор дар ҳама ҷои
// интерфейс нишон дода мешаванд — "key" (арзиши функсионалӣ, ки edge
// function-ҳо барои интихоби провайдер истифода мебаранд) тағйир намеёбад,
// танҳо чизе, ки ба чашми корбар менамояд.
export const PROVIDERS: ProviderConfig[] = [
  { key: "lovable", label: "UMS-Асосӣ",   envVars: ["LOVABLE_API_KEY"], color: "hsl(258 90% 66%)" },
  { key: "groq",    label: "UMS-Эҳтиётӣ", envVars: ["GROQ_API_KEY"],   color: "hsl(25 95% 53%)" },
  { key: "gemini",  label: "UMS-Мустақим", envVars: ["GEMINI_API_KEY", "GOOGLE_API_KEY"], color: "hsl(217 91% 60%)" },
];

const PROVIDER_DISPLAY_NAME: Record<string, string> = Object.fromEntries(PROVIDERS.map(p => [p.key, p.label]));

/** Branded display name for a provider key (ai_config.api_provider,
 *  ai-ops-status's `secrets[].provider`, etc.) — never the real vendor. */
export function displayProviderName(key: string | null | undefined): string {
  if (!key) return "—";
  return PROVIDER_DISPLAY_NAME[key] ?? `UMS-${key}`;
}

/** Branded display name for a raw model string (ai_logs.model,
 *  ai_config.model_name when just shown as a read-only label) — matched by
 *  vendor substring since the real values vary a lot (gemini-2.5-flash,
 *  llama-3.3-70b-versatile, openai/gpt-oss-120b, ...). */
export function displayModelName(raw: string | null | undefined): string {
  if (!raw) return "—";
  const s = raw.toLowerCase();
  if (s.includes("gemini") || s.includes("google")) return "UMS-Мустақим";
  if (s.includes("llama") || s.includes("groq")) return "UMS-Эҳтиётӣ";
  if (s.includes("gpt") || s.includes("openai")) return "UMS-Иловагӣ";
  return "UMS-Модел";
}

/** Every real AI (and one non-AI, flagged) edge function in the system.
 *  `key` matches the `operation` string each function now logs to ai_logs. */
export const AGENTS: AgentConfig[] = [
  {
    key: "ai_chat", functionName: "ai-chat", label: "AI Чат (умумӣ)",
    desc: "Ёрдамчии чат барои ҳамаи 15 нақш — заминаи маълумот аз БД, муҳофизати ҳувият ва prompt-injection",
    icon: MessageCircle, color: "hsl(217 91% 60%)", isAi: true,
    providers: ["lovable", "groq"], models: ["google/gemini-2.5-flash", "llama-3.3-70b-versatile"],
    roles: ["ҳамаи нақшҳо"], tables: ["user_roles", "students", "groups", "ratings", "attendance", "final_results", "…40+ дигар"],
    hasRateLimit: true, hasModerationLog: true, hasCache: false, persistsMeta: null,
  },
  {
    key: "ai_assistant", functionName: "ai-assistant", label: "AI Ёрдамчии сохторӣ",
    desc: "19 tool-и function-calling бо маҳдудияти нақш — Supabase RLS сарҳади асосии амниятӣ",
    icon: Bot, color: "hsl(258 90% 66%)", isAi: true,
    providers: ["lovable"], models: ["google/gemini-3-flash-preview"],
    roles: ["ҳамаи нақшҳо"], tables: ["user_roles", "profiles", "+ ҳар ҷадвале, ки tool-ҳо мехонанд"],
    hasRateLimit: true, hasModerationLog: false, hasCache: false, persistsMeta: null,
  },
  {
    key: "ai_quiz_generate", functionName: "ai-quiz-generate", label: "Тавлиди тест аз PDF",
    desc: "PDF → матн → саволҳои MCQ/true-false/short-answer/drag-drop",
    icon: FileQuestion, color: "hsl(38 92% 50%)", isAi: true,
    providers: ["lovable", "gemini"], models: ["google/gemini-2.5-flash", "gemini-2.0-flash"],
    roles: ["teacher", "test_center", "super_admin", "head_of_department", "academic_council"],
    tables: ["quiz_sets", "quiz_set_questions"],
    hasRateLimit: false, hasModerationLog: false, hasCache: false, persistsMeta: "quiz_sets.ai_generation_meta",
  },
  {
    key: "ai_quiz_grade", functionName: "ai-quiz-grade", label: "Санҷиши тести AI",
    desc: "MCQ/true-false/drag-drop бо код, short-answer бо AI (semantic grading)",
    icon: CheckSquare, color: "hsl(160 84% 39%)", isAi: true,
    providers: ["lovable"], models: ["google/gemini-2.5-flash"],
    roles: ["donishjū (own attempt)"], tables: ["quiz_attempts", "quiz_attempt_answers", "quiz_set_questions"],
    hasRateLimit: false, hasModerationLog: false, hasCache: false, persistsMeta: "quiz_attempts.ai_grading_meta",
  },
  {
    key: "ai_schedule_conflict_summary", functionName: "ai-schedule-generate", label: "Ҷадвалбандии CSP (+AI-шарҳ)",
    desc: "Сохтани ҷадвал — алгоритми детерминистӣ; AI танҳо ихтиёрӣ барои шарҳи низоъҳо",
    icon: CalendarClock, color: "hsl(187 85% 45%)", isAi: true,
    providers: ["lovable"], models: ["google/gemini-2.5-flash-lite"],
    roles: ["super_admin", "vice_dean", "dean", "head_of_department", "academic_council", "registrar"],
    tables: ["time_slots", "classrooms", "teacher_loads", "schedule_lessons"],
    hasRateLimit: false, hasModerationLog: false, hasCache: false, persistsMeta: null,
  },
  {
    key: "ai_schedule_validate", functionName: "ai-schedule-validate", label: "Санҷиши ҷадвал (на AI)",
    desc: "Санҷиши холиси низоъҳо (муаллим/аудитория/гурӯҳ) — новобаста аз номаш, AI истифода намекунад",
    icon: CalendarCheck, color: "hsl(var(--muted-foreground))", isAi: false,
    providers: [], models: [], roles: ["ҳама корбарони воридшуда"],
    tables: ["schedule_lessons", "subjects", "profiles", "teacher_profiles"],
    hasRateLimit: false, hasModerationLog: false, hasCache: false, persistsMeta: null,
  },
  {
    key: "library_chat", functionName: "library-chat", label: "Чат бо китобхона (RAG)",
    desc: "Ҷавоб танҳо аз китобҳои интихобшуда, бо иқтибос — pgvector + full-text fallback",
    icon: BookOpen, color: "hsl(292 84% 61%)", isAi: true,
    providers: ["groq", "lovable"], models: ["llama-3.3-70b-versatile", "google/gemini-2.5-flash"],
    roles: ["ҳамаи корбарони воридшуда"], tables: ["book_chunks (RPC)"],
    hasRateLimit: true, hasModerationLog: false, hasCache: true, persistsMeta: null,
  },
  {
    key: "library_ingest", functionName: "library-ingest", label: "Коркарди китоб (chunking + embedding)",
    desc: "PDF/DOCX → матн → chunk-ҳо → embedding (RAG барои library-chat ва syllabus-generate)",
    icon: UploadCloud, color: "hsl(199 89% 48%)", isAi: true,
    providers: ["lovable"], models: ["google/gemini-embedding-001 (embedding)"],
    roles: ["librarian", "super_admin"], tables: ["book_ingestion_jobs", "book_chunks", "books"],
    hasRateLimit: false, hasModerationLog: false, hasCache: false, persistsMeta: "book_ingestion_jobs.status",
  },
  {
    key: "syllabus_generate", functionName: "syllabus-generate", label: "Тавлиди силлабус (2-марҳила)",
    desc: "Марҳилаи A: меъмории барнома → Марҳилаи B: мазмуни пурра, бо санҷиш ва 1 такрор",
    icon: GraduationCap, color: "hsl(330 81% 60%)", isAi: true,
    providers: ["lovable", "groq"], models: ["google/gemini-2.5-pro → google/gemini-2.5-flash", "llama-3.3-70b-versatile"],
    roles: ["teacher", "head_of_department", "academic_council", "dean", "vice_dean", "super_admin", "rector"],
    tables: ["syllabus_ai_runs", "syllabi", "book_chunks (RPC)"],
    hasRateLimit: false, hasModerationLog: false, hasCache: false, persistsMeta: "syllabus_ai_runs.ai_output",
  },
];

export function findAgent(key: string): AgentConfig | undefined {
  return AGENTS.find(a => a.key === key);
}
export function findAgentByFunction(fn: string): AgentConfig | undefined {
  return AGENTS.find(a => a.functionName === fn);
}
