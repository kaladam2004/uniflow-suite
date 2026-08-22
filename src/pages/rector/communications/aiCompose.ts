import { supabase } from "@/integrations/supabase/client";

/**
 * aiCompose — даъвати воқеии ҳамон edge function-и "ai-assistant", ки
 * дар RectorDashboard.tsx/RectorPerformancePage.tsx истифода мешавад
 * (на setTimeout-и сохта). Ду роҳ: тавлид аз мавзӯъ, ва баррасии
 * пешнависи дастӣ. Ноком шудан бехатар аст — ҳеҷ гоҳ намепартояд,
 * танҳо null бармегардонад.
 */

export interface AiDraft { title: string; body: string; category: string; priority: string }

async function callAi(prompt: string, timeoutMs = 12000): Promise<string | null> {
  const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), timeoutMs));
  try {
    const reply = await Promise.race([
      supabase.functions.invoke("ai-assistant", { body: { messages: [{ role: "user", content: prompt }] } }).then(r => r.data?.reply ?? null),
      timeout,
    ]);
    return typeof reply === "string" && reply.trim() ? reply.trim() : null;
  } catch { return null; }
}

function extractJson(text: string): Record<string, unknown> | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try { return JSON.parse(match[0]); } catch { return null; }
}

export async function aiGenerateAnnouncement(topic: string, goal: string): Promise<AiDraft | null> {
  const prompt = `Ту котиби расмии Раёсати як донишгоҳ ҳастӣ. Дар асоси мавзӯъ ва ҳадафи зерин як эълони расмии тоҷикӣ тайёр кун.

Мавзӯъ: ${topic}
Ҳадаф: ${goal || "огоҳ кардани ҷомеаи донишгоҳ"}

Ҷавобро ТАНҲО ҳамчун JSON-и эътибордор бидеҳ, бе ягон матни иловагӣ, бо сохтори дақиқи зерин:
{"title": "унвони кӯтоҳи расмӣ", "body": "матни пурраи эълон бо забони расмии тоҷикӣ, 3-6 ҷумла", "category": "яке аз: announcement, news, event, urgent, system", "priority": "яке аз: low, normal, high, urgent"}`;
  const reply = await callAi(prompt);
  if (!reply) return null;
  const json = extractJson(reply);
  if (!json || typeof json.title !== "string" || typeof json.body !== "string") return null;
  return {
    title: json.title, body: json.body,
    category: typeof json.category === "string" ? json.category : "announcement",
    priority: typeof json.priority === "string" ? json.priority : "normal",
  };
}

export interface AiReview { correctedBody: string; note: string }

export async function aiReviewDraft(title: string, body: string, audience: string): Promise<AiReview | null> {
  const prompt = `Ту муҳаррири расмии як донишгоҳ ҳастӣ. Матни зеринро аз рӯи услуби расмӣ, имло ва равшанӣ барои аудиторияи "${audience}" тафтиш ва ислоҳ кун. Агар мазмун хатари эҳтимолӣ дошта бошад (масалан баёноти хеле шахсӣ, тунд ё номуносиб), онро дар "note" қайд кун.

Унвон: ${title}
Матн: ${body}

Ҷавобро ТАНҲО ҳамчун JSON бидеҳ:
{"correctedBody": "матни ислоҳшуда бо забони расмии тоҷикӣ", "note": "як ҷумлаи кӯтоҳ дар бораи он чӣ ислоҳ шуд, ё хатарҳои эҳтимолӣ; агар ҳама хуб бошад — «Матн барои нашр омода аст»"}`;
  const reply = await callAi(prompt);
  if (!reply) return null;
  const json = extractJson(reply);
  if (!json || typeof json.correctedBody !== "string") return null;
  return { correctedBody: json.correctedBody, note: typeof json.note === "string" ? json.note : "" };
}
