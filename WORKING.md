# SMART UMS — Working Notes

Ин файл ду вазифа дорад:
1. **Ҳолати кунунии лоиҳа** — кадом role/модул тамом, кадомаш дар ҳоли анҷом.
2. **Сабти тағйирот** — аз 2026-08-22 сар карда, ҳар тағйироте, ки дар код дода мешавад, дар поён бо сана сабт мешавад (навтарин дар боло).

---

## ✅ Тамом шудааст

- **Admin** — 51 файл: Faculties, Departments, Groups, Students, Users, Roles, Classrooms, Curriculum, Dormitory, Academic Calendar, Audit Logs, Subjects + System Control Center (Overview, Health, Audit, Security, Institution, Permissions, Notifications, Data Exchange, Finance, AI).
- **Rector** — 40+ файл: Dashboard, Performance (7 pillar), Contracts, Orders, Staff, Faculties/Departments/Groups (+detail), Curriculum, Announcements, Complaints, Document Center, Dormitory, Auditoriums, Library, Transcript, Communications, Strategic Reports, Rating Monitoring, Governance/Authority Delegations.
- **Super Admin** — Dashboard + Journal мустақил, боқимонда тавассути composition аз Admin/Rector истифода мешавад (33 роут).
- **Admin Document Operations Center** — ApprovalInboxPage-и кӯҳна бо системаи нав (list + viewer, 5 намуди ҳуҷҷат, RLS-и санҷидашуда) иваз шуд.
- **Dean, Vice-Dean, Head of Department** — пурра сохта, real supabase CRUD; Dean инчунин Curators, Attendance ва AI Assistant дорад.
- **Teacher, Student** — Quiz Builder, Badges, homework, ratings, Profile 360 (Hero/ActivityFeed/AIInsightCard/PrintView + PDF export).
- **Exam-manager, Dormitory, Academic-council, Curator, Librarian, Parent, Test-center** — real data-driven, тамом.

## 🟡 Дар ҳоли анҷом / бояд назорат шавад

- **Dean Approvals** — саҳифаи алоҳида надорад (кӯҳна ҳазф шуд, чунки RLS-аш ба сатҳи Super Admin буд, на faculty-scoped). Ниёз ба тасмим: саҳифаи decani-scoped сохта шавад ё не.
- **Registrar** — асосан саҳифаҳои Admin-ро reuse мекунад, 3 файли хоси худ дорад.
- **Supabase generated types** (`src/integrations/supabase/types.ts`) — бояд бо `supabase gen types` мунтазам навсозӣ шавад (қаблан аз схема ақиб монда буд).

## ⚪ Ҳанӯз оғоз нашудааст

- Ягон role пурра сифр нест; вале Forum, Badges, Proctors, Auditoriums ҳоло аз ҷадвалҳои дигар "дериватсия" мешаванд, на ҷадвали хоси худ доранд.

---

## 📝 Сабти тағйирот

### 2026-08-22
- Санҷиши build/typecheck барои тамоми кори uncommitted (Rector rework, Profile 360, Document Center, Rating Periods) — бе хато.
- `DeanCuratorsPage.tsx` (сохта шуда буд, вале routing надошт) ба `DeanRoutes.tsx` ва `_deanNav.ts` пайваст шуд.
- Файлҳои мурда нест шуданд: `RolePlaceholderPage.tsx`, `SmartFeaturePage.tsx`, `HodPlaceholderPage.tsx` + import-и истифоданашуда дар `OtherRoutes.tsx`.
- Commit + push ба `origin/main` (commit `972b13a`).
- Ошкор шуд: `origin/main` 10 commit-и дигар аз абзори дигар (Lovable / `gpt-engineer-app[bot]`) дошт — Dean/Vice-Dean Attendance, AI Assistant, DeanCuratorsPage (дупликат бо кори мо).
- Merge карда шуд (commit `09aa4d1`): 6 конфликт (ClassroomsPage, CurriculumPlansPage, FacultiesPage, UsersPage, `_deanNav.ts`, `DeanRoutes.tsx`) — дар ҳар ҷо, ки ҳарду тараф ислоҳоти воқеӣ доштанд, якҷоя карда шуд (масалан error-handling + audit before/after якҷоя).
- Қасдан аз merge берун монд: route `/dean/approvals` → `ApprovalInboxPage` (саҳифаи ҳазфшуда, RLS-и Super Admin-scale, барои Dean номувофиқ).
- `AIAssistantPage` барои Dean ва Vice-Dean routed ва ба nav (`Sparkles` icon, гурӯҳи "Асосӣ") пайваст шуд (commit `46734bf`).
- Ҳама ба `origin/main` push шуд.
