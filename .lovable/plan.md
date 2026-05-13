# Journal Standardization & Curator Module Rebuild

## Goals
1. Make `/teacher/journal` the canonical journal implementation; refactor all other journal-using pages to share the same components, data hooks, UI/UX, and behavior.
2. Rebuild the Curator module end-to-end as a professional, production-grade surface comparable to Dean and Teacher modules — no placeholders, no mock data.

## Scope

### In scope
- Journal pages for: teacher (reference), curator, head_of_department, dean, vice_dean, registrar (read-only views).
- Curator module: dashboard, group monitoring, students list, full student profile, attendance, performance analytics, parent/student activity, warnings/reports.
- Shared design system components, loading/error/empty states, responsive layout, i18n via `t()`.

### Out of scope
- Dean/HOD non-journal pages (already shipped).
- Auth/role changes.
- AI chat module.
- New global design tokens (reuse existing semantic tokens).

## Architecture

### 1. Shared journal core (`src/components/journal/`)
Extract from `TeacherJournalPage.tsx` into reusable units:
- `JournalShell.tsx` — page chrome (header, group/subject/period selectors, legend, stats strip).
- `JournalGrid.tsx` (already exists — stabilize and adopt) — students × dates matrix with attendance + grade cells, edit/view modes.
- `AttendanceCell.tsx`, `GradeCell.tsx`, `AttendanceLegend.tsx` — atomic cells.
- `useJournalView.ts` — React Query hook: load students, lessons, attendance, grades, topics for `(group, subject, semester, month)`.
- `useJournalEdit.ts` — mutation hook for cycling attendance, setting grades, saving topics/comments (teacher only).
- `journal.types.ts` — shared types.

### 2. Page refactors
- `TeacherJournalPage` — consume the shared components in `edit` mode (behavior unchanged).
- `CuratorJournalPage`, `HodJournalPage`, `DeanJournalPage`, `ViceDeanJournalPage`, `RegistrarJournalPage` — `view` mode of the shared shell.
- All pages: skeletons during load, error card with retry, empty state when no lessons.

### 3. Curator module rebuild (`src/pages/curator/`)
New/rewritten pages, all gated by `current_user_can_view_curator_group()` and `user_can_view_student()`:
- `CuratorDashboardPage` — group KPIs (size, avg attendance, avg grade, at-risk count), recent warnings, upcoming exams.
- `CuratorGroupPage` — group monitoring table with drill-down.
- `CuratorStudentsPage` — sortable/filterable students list, status chips.
- `CuratorStudentProfilePage` (`/curator/students/:id`) — header card, bio, contacts, parents, schedule, attendance history, grade timeline, exam results, warnings.
- `CuratorAttendancePage` — group attendance heatmap by month + per-student %.
- `CuratorPerformancePage` — analytics: subject averages, distribution, trend charts.
- `CuratorParentsPage` — parent contacts and last activity.
- `CuratorWarningsPage` — issue/list/resolve warnings.
- `CuratorReportsPage` — exportable summary reports.
- Shared: `useCuratorGroup.ts`, `useCuratorStudent.ts`, `StudentProfileDrawer.tsx`.

### 4. Database
- Existing tables sufficient for read paths.
- One new table `curator_warnings` for warning/report management:
  - fields: `student_id`, `group_id`, `curator_id`, `severity` (info/warning/critical), `category`, `title`, `body`, `status` (open/acknowledged/resolved), `resolved_at`, `resolved_by`, soft delete.
  - RLS: curator of the group + student's hierarchy (HOD, dean, registrar, super_admin) can read; curator can insert/update on their group.
- Use existing `current_user_can_view_curator_group()` helper in policies.

## Quality bar
- TypeScript strict, no `any` in shared components.
- React Query with stable `queryKey`s, no waterfalls.
- All UI uses existing semantic tokens (no raw colors).
- Responsive 320px → 1440px+; tables get horizontal scroll on small screens.
- Every async surface has skeleton + error + empty states.
- No mock data anywhere.

## Execution order (iterative — request approval before each batch)
1. Build shared journal core + refactor `TeacherJournalPage` to consume it (verify parity).
2. Migrate `CuratorJournalPage`, `HodJournalPage`, `DeanJournalPage`, `ViceDeanJournalPage`, `RegistrarJournalPage` to view mode.
3. Add `curator_warnings` table + RLS migration.
4. Build Curator dashboard, group, students list, student profile.
5. Build Curator attendance, performance, parents, warnings, reports pages.
6. Final QA pass: load each page as a curator/teacher test user, fix regressions.

## Risks / notes
- Refactoring the working `/teacher/journal` is the highest-risk step — will keep behavior identical and verify before moving on.
- Curator scope is large (9 pages); will deliver in 2 batches to keep PRs reviewable.
- Existing pages may reference removed exports — will grep + fix in the same batch as each refactor.