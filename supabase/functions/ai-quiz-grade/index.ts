// AI Quiz Auto-Grader
// Inputs: { attempt_id: string }
// Auto-grades MCQ + drag_drop deterministically. Sends short_answer to Gemini for semantic check.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { logAiOperation } from "../_shared/aiLog.ts";
import { getConfiguredModel } from "../_shared/aiConfig.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AI_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-3.7-flash";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE);

    const { data: userData } = await userClient.auth.getUser();
    if (!userData?.user?.id) return json({ error: "Unauthorized" }, 401);

    const { attempt_id } = await req.json();
    if (!attempt_id) return json({ error: "attempt_id required" }, 400);

    const { data: attempt, error: attErr } = await userClient
      .from("quiz_attempts")
      .select("*, quiz_sets!inner(*)")
      .eq("id", attempt_id)
      .maybeSingle();

    if (attErr || !attempt) return json({ error: "Attempt not found" }, 404);

    // Idempotency / re-grade lock: an attempt can only ever be graded once, and only
    // once the student has actually submitted it (RLS already blocks answer edits past
    // that point — this stops the *grading* call itself from being replayed to "re-roll"
    // an AI-judged short-answer score).
    if (attempt.status === "graded") {
      return json({
        ok: true,
        already_graded: true,
        score: attempt.score,
        max_score: attempt.max_score,
        percent: attempt.percent,
        is_passed: attempt.is_passed,
      });
    }
    if (attempt.status !== "submitted") {
      return json({ error: "Attempt is not submitted yet" }, 409);
    }

    // Fetch questions + answers
    const [{ data: questions }, { data: answers }] = await Promise.all([
      adminClient
        .from("quiz_set_questions")
        .select("*")
        .eq("quiz_set_id", attempt.quiz_set_id)
        .order("position"),
      adminClient
        .from("quiz_attempt_answers")
        .select("*")
        .eq("attempt_id", attempt_id),
    ]);

    if (!questions || questions.length === 0) {
      return json({ error: "No questions in this quiz" }, 400);
    }

    const answerByQ = new Map(
      (answers ?? []).map((a) => [a.question_id, a]),
    );

    let totalScore = 0;
    let maxScore = 0;
    const updates: Array<{
      id: string;
      is_correct: boolean;
      awarded_points: number;
      ai_feedback: string | null;
    }> = [];

    // Collect short_answer items for AI batch grading
    const shortBatch: Array<{
      questionId: string;
      answerId: string | null;
      question: string;
      expected: string[];
      caseSensitive: boolean;
      studentAnswer: string;
      points: number;
    }> = [];

    for (const q of questions) {
      const points = Number(q.points ?? 1);
      maxScore += points;
      const ans = answerByQ.get(q.id);
      const studentPayload = (ans?.answer_payload ?? {}) as Record<string, unknown>;

      if (q.question_type === "mcq") {
        const correctIdx = (q.payload as any)?.correct_index;
        const sel = (studentPayload as any)?.selected_index;
        const ok = typeof sel === "number" && sel === correctIdx;
        const awarded = ok ? points : 0;
        if (ok) totalScore += points;
        if (ans) {
          updates.push({ id: ans.id, is_correct: ok, awarded_points: awarded, ai_feedback: null });
        }
      } else if (q.question_type === "true_false") {
        const correctBool = (q.payload as any)?.correct_bool;
        const sel = (studentPayload as any)?.selected_bool;
        const ok = typeof sel === "boolean" && sel === correctBool;
        const awarded = ok ? points : 0;
        if (ok) totalScore += points;
        if (ans) {
          updates.push({ id: ans.id, is_correct: ok, awarded_points: awarded, ai_feedback: null });
        }
      } else if (q.question_type === "drag_drop") {
        const mode = (q.payload as any)?.mode;
        let ok = false;
        if (mode === "matching") {
          const correctPairs = ((q.payload as any)?.pairs ?? []) as Array<{ left: string; right: string }>;
          const sPairs = ((studentPayload as any)?.pairs ?? []) as Array<{ left: string; right: string }>;
          if (correctPairs.length === sPairs.length && correctPairs.length > 0) {
            const map = new Map(sPairs.map((p) => [p.left, p.right]));
            ok = correctPairs.every((p) => map.get(p.left) === p.right);
          }
        } else if (mode === "ordering") {
          const correct = ((q.payload as any)?.correct_order ?? []) as string[];
          const sOrder = ((studentPayload as any)?.order ?? []) as string[];
          ok = correct.length > 0 &&
            correct.length === sOrder.length &&
            correct.every((v, i) => v === sOrder[i]);
        }
        const awarded = ok ? points : 0;
        if (ok) totalScore += points;
        if (ans) {
          updates.push({ id: ans.id, is_correct: ok, awarded_points: awarded, ai_feedback: null });
        }
      } else if (q.question_type === "short_answer") {
        const expected = ((q.payload as any)?.expected_answers ?? []) as string[];
        const cs = !!(q.payload as any)?.case_sensitive;
        const studentText = String((studentPayload as any)?.text ?? "").trim();

        // Quick exact match first
        const norm = (s: string) => (cs ? s : s.toLowerCase()).trim();
        const exactOk = expected.some((e) => norm(e) === norm(studentText)) && studentText.length > 0;
        if (exactOk) {
          totalScore += points;
          if (ans) updates.push({ id: ans.id, is_correct: true, awarded_points: points, ai_feedback: "Exact match" });
        } else if (studentText.length === 0) {
          if (ans) updates.push({ id: ans.id, is_correct: false, awarded_points: 0, ai_feedback: "No answer provided" });
        } else {
          // Defer to AI
          shortBatch.push({
            questionId: q.id,
            answerId: ans?.id ?? null,
            question: q.question_text,
            expected,
            caseSensitive: cs,
            studentAnswer: studentText,
            points,
          });
        }
      }
    }

    // AI grade short answers
    const t0 = Date.now();
    let gradeModel = DEFAULT_MODEL;
    if (shortBatch.length > 0 && LOVABLE_API_KEY) {
      gradeModel = await getConfiguredModel(adminClient, "lovable", DEFAULT_MODEL);
      const aiResp = await fetch(AI_GATEWAY, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: gradeModel,
          messages: [
            {
              role: "system",
              content:
                "You are a strict but fair exam grader. For each item, decide if the student's answer is semantically equivalent to any expected answer. Award full points for correct, partial (0.5) for close-but-incomplete, 0 otherwise. Return JSON via the tool call.",
            },
            {
              role: "user",
              content: JSON.stringify({ items: shortBatch.map((b) => ({
                id: b.questionId,
                question: b.question,
                expected: b.expected,
                student: b.studentAnswer,
              })) }),
            },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "grade_short_answers",
                description: "Grade each short answer",
                parameters: {
                  type: "object",
                  properties: {
                    grades: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string" },
                          score_ratio: { type: "number", description: "0, 0.5, or 1" },
                          feedback: { type: "string" },
                        },
                        required: ["id", "score_ratio", "feedback"],
                      },
                    },
                  },
                  required: ["grades"],
                },
              },
            },
          ],
          tool_choice: { type: "function", function: { name: "grade_short_answers" } },
        }),
      });

      if (aiResp.ok) {
        const aiData = await aiResp.json();
        await logAiOperation(adminClient, {
          userId: userData.user.id, actorEmail: userData.user.email, operation: "ai_quiz_grade",
          entityType: "quiz_attempts", entityId: attempt_id, model: gradeModel,
          tokensUsed: aiData.usage?.total_tokens, status: "success", durationMs: Date.now() - t0,
        });
        const toolCall = aiData?.choices?.[0]?.message?.tool_calls?.[0];
        if (toolCall?.function?.arguments) {
          try {
            const { grades } = JSON.parse(toolCall.function.arguments);
            const gradeMap = new Map<string, { score_ratio: number; feedback: string }>(
              (grades ?? []).map((g: any) => [g.id, g]),
            );
            for (const b of shortBatch) {
              const g = gradeMap.get(b.questionId);
              const ratio = g ? Math.max(0, Math.min(1, g.score_ratio)) : 0;
              const awarded = b.points * ratio;
              totalScore += awarded;
              if (b.answerId) {
                updates.push({
                  id: b.answerId,
                  is_correct: ratio >= 1,
                  awarded_points: awarded,
                  ai_feedback: g?.feedback ?? null,
                });
              }
            }
          } catch (e) {
            console.error("grade parse error", e);
            await logAiOperation(adminClient, {
              userId: userData.user.id, actorEmail: userData.user.email, operation: "ai_quiz_grade",
              entityType: "quiz_attempts", entityId: attempt_id, model: gradeModel,
              status: "failed", errorMsg: "parse_error", durationMs: Date.now() - t0,
            });
            // fail-safe: 0 points
            for (const b of shortBatch) {
              if (b.answerId) {
                updates.push({ id: b.answerId, is_correct: false, awarded_points: 0, ai_feedback: "Auto-grade failed" });
              }
            }
          }
        }
      } else {
        console.error("AI grade failed", aiResp.status);
        await logAiOperation(adminClient, {
          userId: userData.user.id, actorEmail: userData.user.email, operation: "ai_quiz_grade",
          entityType: "quiz_attempts", entityId: attempt_id, model: gradeModel,
          status: "failed", errorMsg: `provider_${aiResp.status}`, durationMs: Date.now() - t0,
        });
        for (const b of shortBatch) {
          if (b.answerId) {
            updates.push({ id: b.answerId, is_correct: false, awarded_points: 0, ai_feedback: "AI unavailable" });
          }
        }
      }
    }

    // Apply per-answer updates
    for (const u of updates) {
      await adminClient
        .from("quiz_attempt_answers")
        .update({
          is_correct: u.is_correct,
          awarded_points: u.awarded_points,
          ai_feedback: u.ai_feedback,
          graded_at: new Date().toISOString(),
        })
        .eq("id", u.id);
    }

    const percent = maxScore > 0 ? Math.round((totalScore / maxScore) * 10000) / 100 : 0;
    const isPassed = percent >= Number(attempt.quiz_sets.passing_score ?? 50);

    await adminClient
      .from("quiz_attempts")
      .update({
        status: "graded",
        score: Math.round(totalScore * 100) / 100,
        max_score: maxScore,
        percent,
        is_passed: isPassed,
        graded_at: new Date().toISOString(),
        submitted_at: attempt.submitted_at ?? new Date().toISOString(),
        ai_grading_meta: {
          ai_short_count: shortBatch.length,
          graded_at: new Date().toISOString(),
        },
      })
      .eq("id", attempt_id);

    return json({ ok: true, score: totalScore, max_score: maxScore, percent, is_passed: isPassed });
  } catch (e) {
    console.error("ai-quiz-grade fatal", e);
    return json({ error: e instanceof Error ? e.message : "Unknown" }, 500);
  }
});

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
