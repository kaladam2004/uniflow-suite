## Ҳадаф
Модулҳои **Dean** ва **Vice Dean**-ро дар се батч ба сатҳи enterprise (Linear/Notion) расонидан. Ҳозир 29 саҳифа (~11,000 сатр) мавҷуданд ва аксарашон бо `faculty_id` scope шудаанд — рад кардани ҳама ва рефактор аз сифр хатари калон дорад. Ба ҷои он — audit + fix + миссии нав (delegation).

## Ҳолати кунунӣ (audit)
- ✅ Ҳамаи 29 саҳифа бо `faculty_id` filter шудаанд
- ✅ Nav-и ҳар ду role бо роутҳо мувофиқат мекунад
- ⚠️ Даш­борди Dean ба 3 роути нобуд link мекунад: `/dean/approvals`, `/dean/settings`, `/dean/ai-assistant`
- ⚠️ Dashboard Vice Dean ба `/vice-dean/ai-assistant` link мекунад — вуҷуд надорад
- ❌ Ҷадвали `authority_delegations` дар DB ҳаст, аммо дар frontend/RLS истифода намешавад — Vice Dean ҳозир ҳамаи ваколатҳои Dean-ро дорад (супоридани ваколат нест)
- ⚠️ Курсорҳо (curators) — саҳифа ҳаст (`DeanCuratorsPage`), аммо route/nav-ро надорад

## Батч 1 — Broken links & routes (ин турн)
1. Роутҳои нав дар `DeanRoutes.tsx`:
   - `/dean/approvals` → `ApprovalInboxPage` (faculty-scoped)
   - `/dean/curators` → `DeanCuratorsPage`
   - `/dean/attendance` → `DeanAttendancePage`
   - `/dean/ai-assistant` ва `/vice-dean/ai-assistant` → саҳифаи AI Assistant (ё модалро дар ҷои он кушодан)
2. Nav-ро иловагӣ кардан: Curators, Attendance, Approvals ба `_deanNav.ts`
3. `/dean/settings` link-ро аз dashboard бардоштан (Dean-ро settings лозим нест)
4. Link-ҳои нав бо icon-ҳои мувофиқ

## Батч 2 — Authority Delegation система (турни навбатӣ)
1. UI дар Dean: `/dean/delegations` — рӯйхати ваколатҳои супоридашуда ба Vice Dean-ҳо, grant/revoke бо scope (`entity_type`, `action`, `expires_at`)
2. Hook `useDelegatedAuthorities()` — feature flag барои vice_dean actions
3. Guard button-ҳои write (contracts approve, orders, announcements) дар vice-dean pages бо `hasDelegation('contracts:approve')`
4. RLS policy update барои vice_dean writes — check active delegation

## Батч 3 — Enterprise polish (турни минбаъда)
1. Ҳама саҳифаҳо: server-side pagination дар `SmartTable` (ҳозир in-memory)
2. Ҳар саҳифа Export → Excel/PDF (SmartExportDialog reuse)
3. Global search дар topbar фаъол шавад барои Dean/Vice Dean scope
4. Dashboard: trend sparklines (ҳозир танҳо сатрҳои static)
5. Loading skeletons ба ҷои spinner
6. Empty states бо CTA
7. Bilingual audit — ҳама string-ҳо тавассути `t()`

## Технико-иҷроӣ (батч 1)
- Файлҳо: `src/routes/DeanRoutes.tsx`, `src/pages/dean/_deanNav.ts`, `src/pages/vice-dean/_viceDeanNav.ts`, `src/pages/dean/DeanDashboardPage.tsx`, `src/pages/vice-dean/ViceDeanDashboardPage.tsx`
- Нав саҳифа: `src/pages/_shared/AIAssistantPage.tsx` (агар лозим шавад — ё танҳо `AIAssistantWidget`-ро embed кардан)
- Migration нест дар батч 1

## Пас аз батч 1
Иҷозати шумо барои гузаштан ба Батч 2 (Delegation) — он миграция ва feature-и нав дорад.
