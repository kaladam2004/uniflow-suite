// Deterministic per-type quiz grading — single source of truth shared by
// ai-quiz-grade (async practice attempts) and grade-live-answer (Smart
// Live real-time sessions), extracted so the two never drift out of sync
// the way Smart Kids' client/server copies of gradeAnswer() had to be kept
// in sync by hand (an explicit comment in that codebase flagged it as a
// maintenance risk).
//
// Payload shapes (unchanged from quiz_set_questions.payload / the client's
// answer_payload — see the core quiz migration's column comments):
//   mcq:          payload.correct_index (number)      answer.selected_index (number)
//   true_false:   payload.correct_bool (boolean)       answer.selected_bool (boolean)
//   short_answer: payload.expected_answers (string[]), payload.case_sensitive (bool)
//                                                        answer.text (string)
//   drag_drop:    payload.mode 'matching'|'ordering'
//                 matching: payload.pairs [{left,right}]  answer.pairs [{left,right}]
//                 ordering: payload.correct_order (string[])  answer.order (string[])

export interface DeterministicGradeResult {
  /** true/false once graded; null means "not deterministically gradable
   *  (short_answer with no exact match)" — caller decides the fallback. */
  isCorrect: boolean | null;
}

export function gradeDeterministic(
  questionType: string,
  payload: Record<string, unknown>,
  answerPayload: Record<string, unknown>,
): DeterministicGradeResult {
  if (questionType === "mcq") {
    const correctIdx = payload?.correct_index;
    const sel = answerPayload?.selected_index;
    return { isCorrect: typeof sel === "number" && sel === correctIdx };
  }

  if (questionType === "true_false") {
    const correctBool = payload?.correct_bool;
    const sel = answerPayload?.selected_bool;
    return { isCorrect: typeof sel === "boolean" && sel === correctBool };
  }

  if (questionType === "drag_drop") {
    const mode = payload?.mode;
    if (mode === "matching") {
      const correctPairs = (payload?.pairs ?? []) as Array<{ left: string; right: string }>;
      const sPairs = (answerPayload?.pairs ?? []) as Array<{ left: string; right: string }>;
      let ok = false;
      if (correctPairs.length === sPairs.length && correctPairs.length > 0) {
        const map = new Map(sPairs.map((p) => [p.left, p.right]));
        ok = correctPairs.every((p) => map.get(p.left) === p.right);
      }
      return { isCorrect: ok };
    }
    if (mode === "ordering") {
      const correct = (payload?.correct_order ?? []) as string[];
      const sOrder = (answerPayload?.order ?? []) as string[];
      const ok = correct.length > 0 && correct.length === sOrder.length && correct.every((v, i) => v === sOrder[i]);
      return { isCorrect: ok };
    }
    return { isCorrect: false };
  }

  if (questionType === "short_answer") {
    const expected = (payload?.expected_answers ?? []) as string[];
    const cs = !!payload?.case_sensitive;
    const studentText = String(answerPayload?.text ?? "").trim();
    if (!studentText) return { isCorrect: false };
    const norm = (s: string) => (cs ? s : s.toLowerCase()).trim();
    const exactOk = expected.some((e) => norm(e) === norm(studentText));
    // No exact match: this codebase's async grader defers to AI here.
    // Live sessions never do (kept instant) — callers treat null as "wrong".
    return { isCorrect: exactOk ? true : null };
  }

  return { isCorrect: false };
}
