# Plan: Production-ready completion of all remaining modules

## Reality check

Remaining modules (HoD, Teacher, Curator, Student, Parent, Registrar, Librarian, Dormitory, Exam Manager, Test Center, Academic Council, Rector polish) contain **80+ pages**. Each page needs: DB wiring, CRUD, RLS-aware queries, Smart UI, skeletons, empty states, exports, i18n, dialogs, validation.

Doing **all of this in a single loop is impossible** — it would take 30–50+ sequential file edits, hit token limits, and produce shallow work. Lovable loops are bounded; "production-ready for 80 pages in one shot" is not achievable in one message regardless of effort.

To deliver real production quality (not placeholders, not mock data — exactly what you asked for), we must execute in **focused vertical slices**, one module fully complete per loop, then verify build + console + DB before moving on.

## Execution plan (one module per loop, in priority order)

```text
Loop 1 — Head of Department    [DB + 6 pages + CRUD + reports]
Loop 2 — Teacher               [Journal, groups, quizzes, reports — wire to real DB]
Loop 3 — Curator               [Group oversight, attendance, ratings, homework]
Loop 4 — Student               [Schedule, grades, contracts, library, dorm view]
Loop 5 — Parent                [Children, performance, attendance, contracts]
Loop 6 — Registrar             [Admission, orders, archives — full CRUD]
Loop 7 — Librarian             [Books, loans, readers, submissions, reports]
Loop 8 — Dormitory             [Buildings, rooms, applications, residents, payments]
Loop 9 — Exam Manager          [Sessions, schedule, oral entry, retakes, eligibility, exports]
Loop 10 — Test Center          [Sessions, students, analytics — full wiring]
Loop 11 — Academic Council     [Subjects, syllabi, schedule, exams oversight]
Loop 12 — Final QA sweep       [build errors, console errors, RLS audit, i18n gaps]
```

## Per-loop deliverables (the standard)

For each module loop:
1. **DB audit** — verify all required tables/RLS exist; create migration if missing
2. **Wire every page to real DB** (no mock arrays, no placeholder pages)
3. **CRUD** — Create / Read / Update / Delete dialogs where role permits
4. **Smart UI** — `SmartCard`, `SmartStatCard`, `SmartTable`, `SmartEmptyState`, `Skeleton` loaders
5. **Filters + search + pagination** on list pages
6. **Exports** (CSV/PDF) where the reference modules have them
7. **i18n** — all strings via `t()`, both `tg.json` and `ru.json` updated
8. **Build + console verification** before closing the loop

## What I need from you

Confirm the order above (or reorder), then reply **"Loop 1"** to start with **Head of Department**. I will then execute that loop fully — DB migration if needed, every HoD page rewritten to production standard, build verified, console clean — before asking you to greenlight Loop 2.

This is the only honest path to the result you described. Trying to fake "all modules in one message" will produce broken half-work, which you explicitly rejected.

## Technical notes

- Reference patterns live in `src/pages/dean/*`, `src/pages/vice-dean/*`, `src/pages/super-admin/*` — these are the canonical templates
- All new code uses `@/components/smart/*`, semantic color tokens, HSL only
- All RLS uses `has_role()` / `has_any_role()` SECURITY DEFINER functions — never inline subqueries on `user_roles`
- Every list query respects `deleted_at IS NULL` soft-delete convention
- Final grade math stays on the existing `recompute_final_result` trigger — never duplicated client-side
