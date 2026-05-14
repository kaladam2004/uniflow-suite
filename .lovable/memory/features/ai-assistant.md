---
name: AI Assistant RBAC Architecture
description: Role-aware ai-assistant edge function with 16 scoped tools, RLS-enforced via userClient
type: feature
---
# AI Assistant — Role-Aware Architecture

`supabase/functions/ai-assistant/index.ts` is the single AI assistant entry point.
Frontend invokes via `supabase.functions.invoke("ai-assistant", { body: { question, history } })`
or `{ messages }`. Returns `{ answer, reply, tool_calls, role, role_label, language }`.

## Security boundary
- JWT validated via `userClient.auth.getUser()`.
- ALL DB queries run through userClient (anon key + user JWT) → Postgres RLS enforces every row.
- LLM cannot bypass RLS. If a tool returns empty due to RLS, AI says
  "Шумо ба ин маълумот дастрасӣ надоред" (no existence leak).
- Tools are gated per role via `ROLE_TOOLS` map; LLM only sees its allowed set.
- `userId` always comes from JWT, never from request body or tool args.

## Tools (16)
Personal (own scope): get_my_schedule, get_my_homework, get_my_exams, get_my_grades.
Teacher/Curator: get_attendance_summary, get_group_journal, get_group_analytics,
get_risk_students, get_student_profile.
Leadership: list_failing_students, faculty_performance_summary, count_students_by_status.
Finance/Ops: list_student_debtors, get_library_loans, get_dorm_status, get_exam_schedule.

## Role → tool mapping
super_admin/rector get ALL. dean/vice_dean/HOD get analytics + group tools. curator gets
group-scoped tools (RLS auto-restricts to their assigned group). teacher gets teaching-load
scope. student/parent get personal tools only. registrar/exam_manager/dorm/librarian get
domain-specific tools.

## Provider
Lovable AI Gateway → `google/gemini-2.5-flash`. Up to 4 tool-call rounds. Handles 429/402.

## Reference matrix
`src/lib/access/accessMatrix.ts` is the canonical frontend reference for role × entity scope.
Use it for route guards and UI gating, but the database (RLS + SECURITY DEFINER helpers
`has_role`, `has_any_role`, `current_user_can_view_curator_group`, `user_can_view_student`,
`current_user_faculty_ids`, `current_user_dept_ids`) is the enforcement boundary.
