// Smart Live — grades one answer during a real-time session.
// Service-role only writer of is_correct/points_earned: the client never
// reports correctness itself, matching this codebase's ai-quiz-grade
// convention and the hardened (P1) design the sibling Smart Kids project
// converged on after shipping client-trusted grading first.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { gradeDeterministic } from "../_shared/quizGrading.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Ported verbatim from Smart Kids' calcPoints — a well-tested time+streak
// formula, not something that project got wrong. Speed bonus decays over
// 2x the time limit; streak is recomputed from answer history below, never
// trusted from the client (the exact thing that formula can be gamed by
// if a caller could just send its own streak).
function calcPoints(isCorrect: boolean, responseTimeMs: number, timeLimitSec: number, streak: number, pointsMultiplier: number): number {
  if (!isCorrect) return 0;
  const timeLimitMs = Math.max(1000, (timeLimitSec || 20) * 1000);
  const timeFraction = Math.min(1, Math.max(0, responseTimeMs / (timeLimitMs * 2)));
  const basePoints = Math.round(1000 * (1 - timeFraction));
  const streakMultiplier = streak >= 3 ? 1.5 : streak >= 2 ? 1.2 : 1;
  return Math.round(basePoints * streakMultiplier * (pointsMultiplier || 1));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON, { global: { headers: { Authorization: authHeader } } });
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE);

    const { data: userData } = await userClient.auth.getUser();
    if (!userData?.user?.id) return json({ error: "Unauthorized" }, 401);

    const { session_id, question_id, answer_payload, response_time_ms } = await req.json();
    if (!session_id || !question_id) return json({ error: "session_id and question_id required" }, 400);

    const { data: session } = await admin.from("live_sessions").select("*").eq("id", session_id).maybeSingle();
    if (!session) return json({ error: "Session not found" }, 404);
    if (session.status === "finished") return json({ error: "Session already finished" }, 409);

    const { data: student } = await admin.from("students").select("id").eq("user_id", userData.user.id).maybeSingle();
    if (!student) return json({ error: "Student profile not found" }, 404);

    const { data: participant } = await admin
      .from("live_session_participants")
      .select("*")
      .eq("session_id", session_id)
      .eq("student_id", student.id)
      .maybeSingle();
    if (!participant) return json({ error: "You have not joined this session" }, 403);
    if (participant.kicked) return json({ error: "Removed from this session" }, 403);

    const { data: question } = await admin.from("quiz_set_questions").select("*").eq("id", question_id).maybeSingle();
    if (!question || question.quiz_set_id !== session.quiz_set_id) return json({ error: "Question not part of this session" }, 400);

    // Reject duplicate submissions rather than re-scoring (the unique
    // constraint is the real backstop; this check just gives a clean 409).
    const { data: existing } = await admin
      .from("live_session_answers")
      .select("id")
      .eq("session_id", session_id)
      .eq("participant_id", participant.id)
      .eq("question_id", question_id)
      .maybeSingle();
    if (existing) return json({ error: "Already answered" }, 409);

    const { isCorrect } = gradeDeterministic(question.question_type, question.payload ?? {}, answer_payload ?? {});
    const ok = isCorrect === true;

    // Streak recomputed from this participant's real answer history —
    // never trusted from the client (the exact gap that would let someone
    // forge the 1.2x/1.5x multiplier by just claiming a streak).
    const { data: history } = await admin
      .from("live_session_answers")
      .select("is_correct")
      .eq("session_id", session_id)
      .eq("participant_id", participant.id)
      .order("question_index", { ascending: false });
    let streak = 0;
    for (const h of history ?? []) {
      if (h.is_correct) streak++;
      else break;
    }
    if (ok) streak += 1; // this answer extends the streak for its own bonus

    const points = calcPoints(
      ok,
      Number(response_time_ms) || 0,
      session.time_per_question_sec,
      streak,
      Number(question.points) || 1,
    );

    const { error: insErr } = await admin.from("live_session_answers").insert({
      session_id,
      participant_id: participant.id,
      question_id,
      question_index: session.current_question_index,
      answer_payload: answer_payload ?? {},
      is_correct: ok,
      points_earned: points,
      response_time_ms: response_time_ms ?? null,
    });
    if (insErr) {
      if (insErr.code === "23505") return json({ error: "Already answered" }, 409);
      throw insErr;
    }

    await admin.rpc("increment_live_participant_score", {
      p_participant_id: participant.id,
      p_points: points,
      p_correct: ok,
    });

    return json({ is_correct: ok, points_earned: points });
  } catch (e) {
    console.error("grade-live-answer error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
