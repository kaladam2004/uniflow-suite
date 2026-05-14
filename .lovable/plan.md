
# Plan: Role-aware AI Assistant + Full RBAC Hardening

This is a large, multi-system rebuild. I will execute it in 5 strict phases, each verifiable independently. No mock data, no placeholders.

## Phase 1 — RBAC & Access Audit (foundation)

Audit and document the canonical access matrix for all 15 roles (super_admin, rector, academic_council, dean, vice_dean, head_of_department, registrar, exam_manager, test_center_admin, dormitory_manager, librarian, curator, teacher, parent, student).

Deliverables:
- `src/lib/access/accessMatrix.ts` — single source of truth: per-role allowed entities (groups, students, subjects, journals, schedules, attendance, exams, dorms, library, finance, analytics) + scope rule (global / faculty / department / group / own / linked-child).
- `src/lib/access/scopeResolver.ts` — server-side helpers that, for a given user, resolve: `allowedGroupIds`, `allowedStudentIds`, `allowedSubjectIds`, `allowedTeacherIds`, `allowedFacultyIds`, `allowedDepartmentIds`. Built on existing SECURITY DEFINER functions (`has_role`, `has_any_role`, `current_user_can_view_curator_group`, `user_can_view_student`, `current_user_faculty_ids`, `current_user_dept_ids`).
- Route-guard audit: every `<Route>` in `src/routes/*` checked against matrix; missing `roles={[...]}` props added to `ProtectedRoute`.

## Phase 2 — Database RLS hardening

Run `supabase--linter` + manual review of RLS on: `journal_entries`/`lesson_instances`, `attendance`, `ratings`, `exam_results`, `final_results`, `teacher_loads`, `homework`, `homework_submissions`, `risk_alerts`, `risk_scores`, `nb_records`, `chat_sessions`, `chat_messages`.

Add missing policies via migration where gaps found. Enforce:
- Teacher: only rows where `teacher_loads.teacher_id = auth.uid()` (subject+group+semester scoped).
- Curator: only rows where `student.group_id = curator.group_id`.
- Student/parent: only own / linked-child rows.
- Dean/vice_dean: faculty-scoped via `current_user_faculty_ids()`.
- HOD: department-scoped via `current_user_dept_ids()`.

Chat tables: add policy so users only read/write their own `chat_sessions` and `chat_messages`.

## Phase 3 — Role-aware AI Assistant rebuild

New edge function `supabase/functions/ai-assistant-v2/index.ts` (replaces ad-hoc `ai-assistant` + `ai-chat`):

```text
[client useChat] -> [edge fn]
   1. validate JWT via getClaims()                    (auth)
   2. load user roles + scope from user_roles         (RBAC)
   3. resolve scope: allowedGroupIds, allowedStudentIds, allowedSubjectIds
   4. build role-specific system prompt + tool set    (context isolation)
   5. streamText via Lovable AI Gateway (gemini-3-flash-preview)
      tools execute through user-scoped Supabase client (anon key + user JWT)
      => RLS enforces every read; AI cannot bypass
   6. log to chat_messages with role + scope snapshot (audit)
```

Tools (Vercel AI SDK `tool()` with zod schemas, all run with user JWT so RLS applies):
- `getMySchedule({ from, to })`
- `getMyJournal({ subjectId, groupId, monthDate })` — teacher/curator/student variants
- `getAttendanceSummary({ studentId?, groupId?, semesterId })`
- `getStudentPerformance({ studentId })` — gated by `user_can_view_student`
- `getGroupAnalytics({ groupId })` — gated by `current_user_can_view_curator_group`
- `getRiskStudents({ groupId? })` — curator/dean/HOD
- `getMyHomework()` / `getAssignmentStatus({ id })`
- `getExamSchedule({ groupId? })`
- `getParentChildSummary({ studentId })` — parent only
- `getLibraryLoans({ readerId? })` — librarian/own
- `getDormApplicationStatus()` — dorm manager / student
- Each tool: zero trust, never accepts `userId` override; resolves identity from JWT.

System prompt (per role) sets behavior boundaries explicitly:
> "You are an academic assistant for {role}. You may ONLY discuss data returned by your tools. Never speculate about other users, other groups, or other faculties. If the user asks for something outside their scope, refuse politely in Tajik."

Refusal path: if a tool returns empty due to RLS, AI states "Шумо ба ин маълумот дастрасӣ надоред" (no leak of existence).

## Phase 4 — Frontend assistant integration

- Refactor `src/components/ai/UnifiedAISystem.tsx` + `MultilingualChat.tsx` to call the new edge function via `supabase.functions.invoke("ai-assistant-v2", ...)` with full conversation history.
- Markdown rendering via `react-markdown` (already a chatbot best practice).
- Show role badge + scope summary in header ("Curator • Гурӯҳи FIT-201") so user sees boundary.
- Remove old `ai-assistant` and `ai-chat` invocations after migration; keep functions deployed but mark deprecated.

## Phase 5 — Verification

- Run `supabase--linter` → fix any new warnings.
- Manual matrix test: log in as teacher, curator, student, parent, dean → ask cross-scope questions → verify refusals.
- Check `src/routes/*` against matrix.
- Update `mem://index.md` with new RBAC + AI rules.

## Out of scope (will not touch)

- `src/integrations/supabase/client.ts`, `types.ts`, `.env`
- Existing journal grid / curator pages refactored in earlier batches (already done)
- UI redesign of non-AI pages

## Risks & approvals needed

- **Migration approval**: Phase 2 RLS hardening + Phase 3 chat-table policies require `supabase--migration` (you'll be asked to approve).
- Token cost: chat history is sent every turn — capped at last 20 messages.
- Backward compat: old `ai-assistant` / `ai-chat` functions stay live for 1 release, then removed.

## Execution order

I will start with **Phase 1** immediately (pure code, no migration), then pause to show you the access matrix + scope resolver before requesting the Phase 2 migration. This keeps each step reviewable.

Shall I proceed with Phase 1 now?
