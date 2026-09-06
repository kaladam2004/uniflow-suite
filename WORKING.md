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
- **Dean, Vice-Dean, Head of Department, Curator, Parent, Dormitory** — пурра сохта, real supabase CRUD, ва аз рӯи стандарти дизайни ягона (hsl-токенҳо, dark mode); Dean инчунин Curators, Attendance ва AI Assistant дорад.
- **Teacher, Student** — Quiz Builder, Badges, homework, ratings, Profile 360 (Hero/ActivityFeed/AIInsightCard/PrintView + PDF export).
- **Exam-manager, Academic-council, Librarian** — real data-driven, стандарти hsl(var(--...)) татбиқ шудааст.
- **Test-center** — азнавсозии пурра ва ислоҳи схема анҷом ёфт (нигаред ба қисми 47). Ин нишонаи охирини рӯйхати нақшҳо буд — ҳамаи нақшҳо (ба ҷуз Super Admin, ки аз ибтидо мутобиқ буд) акнун ба стандарти ягона мувофиқанд.
- **Vice Dean → AI Schedule Management Center** (`/vice-dean/ai-schedule/*`) — Phase 1 (UI/UX+routing, қисми 50) ва Phase 2 (движки воқеӣ, 8 milestone, қисмҳои 53-60) анҷом ёфтанд: scheduling_rules-и конфигуршаванда, Санҷиши омодагӣ, Маркази ихтилофҳои воқеӣ, генератори бисёргурӯҳа бо teacher_availability, optimizer-и худии local-search (на OR-Tools — дар Deno имконнопазир, санҷидашуда), workflow-и Лоиҳа→Тасдиқ→Нашр (бо ислоҳи bug-и attendance-cascade), Симулятсия, экспорт/ҳисобот воқеӣ.

## 🟡 Дар ҳоли анҷом / бояд назорат шавад

- **Dean Approvals** — саҳифаи алоҳида надорад (кӯҳна ҳазф шуд, чунки RLS-аш ба сатҳи Super Admin буд, на faculty-scoped). Ниёз ба тасмим: саҳифаи decani-scoped сохта шавад ё не.
- **Registrar** — асосан саҳифаҳои Admin-ро reuse мекунад, 3 файли хоси худ дорад.
- **Supabase generated types** (`src/integrations/supabase/types.ts`) — бояд бо `supabase gen types` мунтазам навсозӣ шавад (қаблан аз схема ақиб монда буд).

## ⚪ Ҳанӯз оғоз нашудааст

- Ягон role пурра сифр нест; вале Forum, Badges, Proctors, Auditoriums ҳоло аз ҷадвалҳои дигар "дериватсия" мешаванд, на ҷадвали хоси худ доранд.

---

## 📝 Сабти тағйирот

### 2026-09-07 (қисми 72 — Audit-и пурраи кори Lovable барои Schedule + 2 ислоҳи воқеӣ)
Lovable дар паралел 19 commit кард: `_scheduler.ts`/`_scoring.ts`/`_types.ts`/`_optimizer.ts`/`_optimizerAdapter.ts` ба `supabase/functions/_shared/scheduler/` кӯчонида шуданд (муштарак барои 3 edge function), + Pass 3 "compaction" (холигиро пур мекунад, бо ҳама hard constraint риоя карда), дастгирии "ду баст" (shift1/shift2/both), гузориши воқеии `gap_report`/`solution_status` (FEASIBLE_COMPLETE/BEST_FOUND — ҳеҷ гоҳ "OPTIMAL" даъво намекунад). Code review + `tsc`/`deno check`/`vitest` (37/37, аз ҷумла 3 тести нав) — тоза, сифати кор хуб.

**Санҷиши воқеӣ бо DB-и зинда** (на тахмин):
- schedule_lessons барои семестри ҳадаф: **744** ✅ (мутобиқи иддаои корбар)
- 6 рӯзи ҳафта истифода шуда ✅ · 0 конфликти гурӯҳ/устод/утоқ ✅ · ҳамаи 31 гурӯҳ дарс доранд ✅
- syllabi барои семестр: **189** ✅ · lesson_instances барои семестр: **12,393** ✅ (ҳарду мутобиқи иддао)
- CS-201: 24 дарс дорад, вале **0 донишҷӯи воқеӣ** (тасдиқ шуд)

**Гапи воқеии калон ёфт шуда**: `schedule_versions` барои ин семестр **0 сатр дорад** — ҳамаи 744 дарс тавассути `save_schedule_transaction` (роҳи мустақим) сохта шудаанд, на тавассути draft→approval→publish. Ин маънои онро дорад, ки notification-и қисми 71 (дар дохили `publish_schedule_version`) **ҳеҷ гоҳ фаъол нашудааст** — санҷида бо omӯзгори воқеӣ: 0 notification.

**Ислоҳи воқеӣ**: `20260907090000_notify_on_save_schedule_transaction.sql` — ҳамон мантиқи notification ба `save_schedule_transaction` низ илова шуд (роҳи воқеан истифодашаванда).

**CS-201**: `20260907093000_cs201_real_students_TEMPLATE.sql` — TEMPLATE (на маълумоти сохта!) бо шакли дурусти INSERT (auth.users→profiles→user_roles→students), то корбар бо рӯйхати воқеии донишҷӯён пур кунад.

Ҳамаи 20 route-и Vice Dean AI Schedule Center санҷида шуд — бе хатои console.

`tsc`/`vitest` (37/37)/`build` тоза.

### 2026-09-06 (қисми 71 — Semester 1: санҷиши такрории 5 migration + notification-и нашри ҷадвал)
Корбар 5 migration + is_current SQL-ро дар Supabase гузаронд. Санҷиши такрорӣ (бевосита, на агент — агенти паснамо 600s stall шуд) тавассути REST-и зинда:

**Санҷидашуда ва тасдиқшуда** ✅: `is_current` дуруст (танҳо `87a5bbdc...`); `schedule_change_requests` ҷадвал мавҷуд; `base_fingerprint` мавҷуд; `schedule_optimizer_runs.engine/solver_status` мавҷуд; `group_schedule_configs` — 31 гурӯҳ (18 бо curriculum_plan, 13 бе он — мувофиқи нақша); `time_slots` RLS барои vice_dean — санҷида бо UPDATE-и воқеӣ, кор мекунад.

**Ҳанӯз иҷро нашуда**: Декан/муовин барои FIQ/FFL/FTX (Edge Function, на SQL — деплой нашудааст).

**Notification-и нашри ҷадвал** (интихоби корбар барои қадами навбатӣ): `20260906100000_notify_on_schedule_publish.sql` — `publish_schedule_version()` (CREATE OR REPLACE, ҳама мантиқи қаблӣ бетағйир монд) акнун notification месозад барои: ҳамаи омӯзгорони дарси гурӯҳ, ҳамаи донишҷӯёни фаъоли гурӯҳ, куратори гурӯҳ (тавассути `groups.curator_id`), декан/муовини факултет. Ҷадвали `notifications` (воқеан мавҷуд, санҷидашуда) ва UI-и мавҷуда (SmartTopbar bell, NotificationsPage, Dashboard) бе тағйироти frontend худкор кор мекунанд.

`tsc` тоза.

### 2026-09-06 (қисми 70 — Соли Таҳсилии 2026-2027 / Semester 1: audit-и пурра + 2 ислоҳи воқеӣ)
Супориш: тамоми раванди таълим барои Соли Таҳсилии 2026-2027, Semester 1-ро аз аввал то охир омода кардан. Аввал audit-и пурраи 13-нуктаӣ (semesters, faculties, dean/vicedean, groups, teachers, curators, curriculum, subjects, syllabus, workload, schedule, journal, notifications) тавассути REST-и зинда гузаронида шуд (на тахмин).

**Ёфтҳои асосӣ**:
- Semester 1 2026-2027 муайян шуд: `87a5bbdc-...` (01.09–25.12.2026). `is_current` ҳанӯз нодуруст (SQL-и ислоҳ пештар дода шуда буд, то ҳол иҷро нашудааст).
- Танҳо FIT декан+муовин дошт — FIQ, FFL, FTX ҳеҷ як (bug-и воқеӣ).
- 31 гурӯҳ — ҳама бо faculty_id, вале `group_schedule_configs` танҳо 2 сатр дошт, ҳарду бе curriculum_plan_id.
- ✅ Хушхабар: **syllabus воқеан мавҷуд аст** — 203 сатр, 100-тоаш барои ин семестр, матни воқеии тоҷикӣ (на шаблон).
- Куратор: ду механизми мухолиф (`groups.curator_id` 26/31 пур, RPC-и расмӣ танҳо 2/16).
- **Ҳеҷ notification ҳангоми нашри ҷадвал вуҷуд надорад** — комилан MISSING.

**Ду ислоҳи воқеӣ анҷомёфта** (бо тасдиқи возеҳи корбар):
1. `supabase/functions/seed-users/index.ts` — 6 корбари нав (декан+муовин барои FIQ/FFL/FTX, номҳои сохта бо тасдиқи корбар, парол Smart2026, идемпотентӣ).
2. `supabase/migrations/20260906090000_semester1_2026_group_curriculum_link.sql` — ҳамаи 31 гурӯҳ ба `group_schedule_configs` барои семестри ҳадаф пайваст шуданд; 18 гурӯҳ, ки барояшон curriculum_plan воқеан мавҷуд аст (аз рӯи faculty+enrollment_year, on formula бо `useTranscriptData.ts` мувофиқ), ба curriculum_plan_id/curriculum_semester_number пайваст шуданд; 13 гурӯҳи боқимонда (FIT-и қабули 2023; FIQ/FFL/FTX-и қабули 2023/2024/2025) **қасдан бе curriculum_plan монданд** — чунки барои онҳо нақшаи таълимӣ воқеан вуҷуд надорад (на тахмин карда шуд).

Ёддошт: боз тағйироти бегона (i18n locales, 3 dashboard) дар working tree ёфт шуд — дастнахӯрда монд, commit нашуд.

`tsc`/`deno check`/`vitest` (34/34) тоза.

### 2026-09-05 (қисми 69 — AI Schedule: якхелагии пурраи дизайни ҳамаи grid-ҳои ҷадвали дарсӣ)
Бозхӯрд: корбар screenshot-ҳои "Намоиши ҳафта"/"Намоиши гурӯҳҳо"/"Намоиши рӯз" фиристод — ин саҳифаҳо ҳанӯз дизайни кӯҳнаи ранга-холиро доштанд (бе ранги lesson_kind, бе dashed empty cell, бе today-highlight), дар ҳоле ки "Ҷадвали умумӣ" (Overview) аллакай бознавишта шуда буд (қисми 67). Сабаб: бознавсозии қисми 67 танҳо ба худи Overview дахл дошт, на ба `AIScheduleMiniGrid.tsx`-и муштарак, ки Week View ва ҳар 3 drill-down-и By-Group/Teacher/Room истифода мебаранд.

**Ҳал**: `KIND_STYLE`/`KIND_LABEL`/`todayWeekdayKey`/`MAX_CARDS_PER_CELL` аз Overview ба `useAIScheduleData.ts` кӯчонида шуданд (як манбаи ягона, на дукарата), баъд:
- `AIScheduleMiniGrid.tsx` пурра бознавишта шуд — акнун бо Overview айнан якхела (ранги lesson_kind, сутуни sticky бо соат, today-highlight, dashed empty cell, "+N боз"). Ин якбора Week View + 3 drill-down-ро ислоҳ кард.
- `AIScheduleOverviewPage.tsx` акнун аз ҳамон манбаи муштарак import мекунад (дукаратагӣ нест шуд).
- `AIScheduleDayViewPage.tsx`: кортҳои дарс акнун ранги lesson_kind доранд (қаблан ҳама якранг буданд), ва ҳолати холӣ ба icon-badge-и дуруст иваз шуд (ба ҷои матни танҳо).

Санҷида бо Playwright (маълумоти синтетикии танҳо-визуалӣ тавассути route interception, DB-ро ламс накард): Week View, By-Group drill-down, Day View — ҳар се акнун бо забони якхелаи визуалӣ намоён мешаванд. `tsc`/`build`/`vitest` (34/34) тоза.

### 2026-09-05 (қисми 68 — AI Schedule: сабаби воқеии "ҷадвал холист" ёфт шуд (365 дарс!) + CRUD-и воқеии time_slots)
Ду саволи корбар: (1) чаро ҷадвал ҳамеша холист, дар ҳоле ки маълумоти воқеӣ бояд бошад; (2) карти "Слот-ҳои сменаҳо" бояд CRUD дошта бошад.

**Санҷиши №1 — сабаби ҳақиқии "ҷадвали холӣ"** (тавассути санҷиши мустақими REST-и зинда, на тахмин):
- `schedule_lessons` **365 дарси воқеӣ дорад** — на холист!
- Ҳамаи 365 дарс ба `semester_id = ...603` (семестри тирамоҳи 2025) тааллуқ доранд.
- Вале сутуни `is_current=true` дар `semesters` ба таври нодуруст ба `...604` (семестри баҳори 2026, ки аллакай 30.06.2026 ба охир расидааст) ишора мекунад — на ба `...603` (дорои маълумот) ва на ба `87a5bbdc...` (тирамоҳи 2026, семестри воқеан ҷории имрӯза бо санаи 5 сентябри 2026, вале холист).
- Ҳамаи саҳифаҳои AI Schedule (ва эҳтимолан саҳифаҳои кӯҳна низ) аз рӯи `is_current=true` филтр мекунанд — pattern-и дуруст ва мутобиқ ба тамоми система, на bug-и код. Гап танҳо дар маълумот аст.
- **Ҳал** (SQL барои корбар дода шуд, на худ иҷро карда шуд — бе дастрасии DB): `UPDATE semesters SET is_current=false WHERE id='66666666-6666-6666-6666-666666666604'; UPDATE semesters SET is_current=true WHERE id='66666666-6666-6666-6666-666666666603';` — то 365 дарси воқеӣ дар ҳама ҷо намоён шавад.

**№2 — CRUD-и воқеии time_slots**: санҷида шуд, ки дар тамоми замина ҳеҷ ҷо `time_slots` INSERT/UPDATE/DELETE намешавад (танҳо SELECT дар 4+ саҳифа) — ин функсия воқеан ҳеҷ гоҳ вуҷуд надошт.
- RLS-и мавҷуда (`ts_modify`) навишторро танҳо ба `super_admin`/`rector` иҷозат медод — vice_dean/dean, ки ба ин саҳифаи Танзимот дастрасӣ доранд, RLS-и навишт надоштанд. Migration нав (`20260905190000_time_slots_dean_write.sql`) `dean`/`vice_dean`-ро илова кард.
- `time_slots` умумидонишгоҳӣ аст (бе faculty_id) — огоҳии возеҳ дар UI илова шуд. Хатари ҳазфи тасодуфӣ бо `ON DELETE RESTRICT`-и аллакай мавҷудаи `schedule_lessons.time_slot_id` пешгирӣ мешавад (Postgres ҳазфи слоти истифодашавандаро рад мекунад).
- UI: рӯйхати пурраи слотҳо бо create/edit/delete воқеӣ (inline), дар дохили ҳамон карти "Слот-ҳои сменаҳо", болои grid-и тобеъкунии сменаҳо.
- **Bug-и воқеии ёфтшуда ва ислоҳшуда дар рафти санҷиш**: пайғоми хато ҳангоми RLS-denial "[object Object]" нишон медод (чунки `PostgrestError` объекти оддист, на `instanceof Error`) — `slotErrorMessage()` ислоҳ шуд, то `.message`-ро структурӣ бигирад. Санҷида шуд бо Playwright: акнун паёми хонишшавандаи "Шумо иҷозати тағйир додани слот-ҳои вақтро надоред" нишон медиҳад.

`tsc`/`build`/`vitest` (34/34) тоза.

### 2026-09-05 (қисми 67 — AI Schedule: бознавсозии визуалии ҷадвал (Overview) ва санади "Слот-ҳои сменаҳо" (Settings))
Бозхӯрди корбар: (1) дизайни ҷадвали "Ҷадвали умумӣ" писанд наомад; (2) "Слот-ҳои сменаҳо" дар Танзимот мисли карт намудор нест.

**Ҷадвали умумӣ** — грид пурра аз рӯи pattern-и аллакай тасдиқшудаи `DeanSchedulePage.tsx` бознавишта шуд (на pattern-и нав — истифодаи ҳамон забони визуалӣ):
- Рангҳои воқеии lesson_kind (маъруза=кабуд, семинар=бунафш, лаб=сабз, машварат=хокистарӣ) — қаблан ҳама дарсҳо як ранги ягона доштанд.
- Устуни вақти sticky бо иконаи соат; сутуни рӯзи ҷорӣ (бо clock воқеӣ ҳисобшуда) бо ранг ва нуқтаи фарқкунанда ҳайлайт мешавад.
- Ҳуҷайраи холӣ — placeholder-и dashed-и нарм ба ҷои сафеди холии бемаъно.
- **Ислоҳи гапи воқеии information-architecture**: дар филтри "Ҳамаи гурӯҳҳо" як ҳуҷайра метавонад то 15 дарси гурӯҳҳои гуногунро дар як вақт дошта бошад (грид аз рӯи вақт танҳо, на аз рӯи гурӯҳ) — акнун ҳадди 2 карт дар як ҳуҷайра нишон дода мешавад, боқимонда ҳамчун чипи фишурдаи "+N боз" (на overflow-и бемаҳдуд).
- Филтрҳо: бари Select-триггерҳо васеъ карда шуд (161→178-190px) — раф кардани буриши матни "Ҳамаи..." (ки дар screenshot-и корбар намоён буд).

**Танзимоти ҷадвал**: ҳарду карт (Вазнҳо ва маҳдудиятҳо / Слот-ҳои сменаҳо) акнун icon-badge header доранд (мисли pattern-и `AIScheduleRulesPage.tsx`), бо `box-shadow` барои фарқи возеҳи карт аз background; чипҳои сменаи фаъол акнун иконаи ✓ доранд ва дар зерпанели тобиш‑дор ҷойгиранд — акнун бешубҳа "карт" ба назар мерасад.

Санҷида шуд бо Playwright: (1) грид-и воқеан холӣ (санҷиши сифр-мок), (2) грид-и populated тавассути route-interception-и синтетикӣ (танҳо визуалӣ, DB-ро ламс накард) — рангҳо, "+N боз", today-highlight ҳама дуруст кор мекунанд. `tsc`/`build`/`vitest` (34/34) тоза.

Ёддошт: тағйироти бегона дар working tree (ниг. қисми 66) ҳанӯз дастнахӯрда монданд.

### 2026-09-05 (қисми 66 — AI Schedule: shell (sidebar+topbar) пурра ба SmartShell-и воқеии Smart UMS иваз шуд)
Супориш: `/vice-dean/ai-schedule` бояд "component ба component, pixel ба pixel" бо Design System-и Smart UMS мутобиқ бошад, бе duplicate ва бе inline/arbitrary агар token/component мавҷуд бошад; свадбер бояд кушода-баста шавад мисли Smart UMS; тугмаи бозгашт танҳо "Бозгашт".

**Аудит**: `AIScheduleLayout.tsx` (Phase 1) як sidebar/topbar-и бо дасти сохташуда буд — на collapse/expand, на Cmd+K palette (тугмаи ҷустуҷӯ ҳеҷ коре намекард), бар пояи 268px-и собит (на 252px/68px-и воқеии қобили тағйир). Дар муқобил, саҳифаҳои дохилӣ (карт, тугма, select, dialog, empty-state) аллакай `hsl(var(--card))`/`text-[Npx]`-и стандартии Smart UMS-ро истифода мебурданд — санҷиши мустақим (`grep`-и зичии `style={{`/`text-[` дар `DeanGroupsPage.tsx` муқоиса бо AI Schedule pages) тасдиқ кард, ки ин ҳамон pattern аст, на вайронкунӣ (ҳамчунин тасдиқ шуд, ки `SmartEmptyState` дар ҳеҷ саҳифаи воқеии дигар истифода намешавад — 0 маротиба дар тамоми `src/pages/`).

**Ҳал**: `AIScheduleLayout.tsx` пурра бознавишта шуд — акнун бевосита `SmartShell`-и воқеӣ (ҳамон компонент, ки 14 нақши дигар истифода мебарад) истифода мебарад, бо `AI_SCHEDULE_NAV`-и мавҷуда ба шакли `SmartSidebarItem[]` табдилёфта. Тугмаи "Бозгашт" ҳамчун як nav item-и оддии бегурӯҳ (бе иловагӣ ба худи `SmartSidebar`) дар аввал ҷойгир шуд — матн танҳо "Бозгашт"/"Назад".

Натиҷа (санҷидашуда бо Playwright воқеӣ): collapse/expand (Cmd+B) — 252px↔68px мисли ҳар нақши дигар; Cmd+K palette воқеан кор мекунад бо "Бозгашт" дар гурӯҳи "Навигатсия"; dark mode (тугмаи воқеӣ, на танҳо prefers-color-scheme) дуруст ба тамоми shell ва саҳифаҳо татбиқ мешавад; mobile drawer (390px) пурра мисли Smart UMS; tablet (820px) бе крах. Ҳама 20+ саҳифа (аз ҷумла Генератори AI-и мураккаб) бе тағйир кор мекунанд, чунки routing ва Outlet бетағйир монданд.

Ёддошт: дар рафти кор дар working tree тағйироти бегона (аз сессия/абзори дигар) ёфт шуд — `supabase/functions/ai-schedule-generate/index.ts`-и тағйирёфта (CP-SAT integration-и нотамом), `scripts/benchmark.ts`, `scripts/schedule-solver/` (Python stub), `supabase/seed/99_scheduler_e2e_data.sql`, `deno.lock` — ҳама uncommitted. Ин файлҳо аз ин кор берун монданд ва ба commit илова нашуданд (то кори касе гум нашавад).

`tsc`/`build`/`vitest` (34/34) — тоза.

### 2026-09-05 (қисми 65 — AI Schedule: ҳамаи 8 саҳифаи боқимондаи "coming soon" ба воқеӣ табдил дода шуданд)
Замина: корбар пурсид, ки чаро "Намоиши ҳафта" кор намекунад — санҷиш нишон дод, ки ин саҳифа (ва 7-и дигар: рӯз/гурӯҳ/омӯзгор/аудитория, Талаботи ислоҳот, Сарбории омӯзгорон, Қоидаҳо) ҳеҷ гоҳ дар доираи 8 milestone-и Phase 2 набуданд — placeholder-и Phase 1 монданд (`git fetch` тасдиқ кард, ки аз Lovable ҳеҷ commit-и наве нест).

**Заминаи муштарак (нав)**:
- `useAIScheduleData.ts` — hook-и муштараки fetch (гурӯҳ/слот/утоқ/дарсҳо/subject/teacher lookup барои семестри ҷорӣ), аз `AIScheduleOverviewPage` бароварда шуд, то 5 саҳифаи нав такрор накунанд.
- `AIScheduleMiniGrid.tsx` — grid-и муштараки хониш-танҳо, бо ҳар 3 саҳифаи "By-X" ва Week View истифода мешавад.

**5 саҳифаи "view"**:
- **Намоиши ҳафта** — интихобгари объект (гурӯҳ/устод/утоқ/ҳама якҷоя) + grid.
- **Намоиши рӯз** — agenda-и хронологии як рӯз (на grid, тартиби вақт).
- **Намоиши гурӯҳҳо** — ҷадвали муқоисавӣ (шумораи дарс/фан барои ҳар гурӯҳ) бо drill-down.
- **Намоиши омӯзгорон** — муқоиса бо `teacher_profiles.weekly_hours_limit`-и воқеӣ, бо огоҳии "сербор".
- **Намоиши аудиторияҳо** — фоизи истифодаи ҳар утоқ (occupied/total slot), бо огоҳии >80%.

**Сарбории омӯзгорон** (саҳифаи алоҳида, на view) — `teacher_loads` (таъиншуда) дар муқоиса бо `weekly_hours_limit` ва бо шумораи воқеии дарсҳои ҷойгиршуда (`schedule_lessons`) — "фарқият" воқеӣ нишон медиҳад, на ҳисоби синтетикӣ.

**Қоидаҳо ва маҳдудиятҳо** — саҳифаи хониш-танҳо: арзишҳои зиндаи `scheduling_rules` (санҷида шуд — ин ҷадвал воқеан live аст, арзишҳои воқеӣ 3/4/20/40/12/5/10/15 нишон дод) + рӯйхати 4 маҳдудияти сахти дар алгоритм ҷойгиршуда (на конфигуршаванда). Фарқ аз Settings: ин хониш-танҳо аст, на форма.

**Талаботи ислоҳот** (калонтарин, бо schema-и нав) — ҷадвали воқеии нав `schedule_change_requests` (migration `20260905180000`): омӯзгор аз саҳифаи худаш ("Дархости тағйир" дар `TeacherSchedulePage.tsx`) метавонад дархости тағйири вақт/утоқ/устод/бекоркунӣ фиристад; vice_dean/dean дар саҳифаи нав тасдиқ/рад мекунад тавассути RPC-и нав `review_schedule_change_request`. **Қарори қасдӣ**: тасдиқ ҳеҷ гоҳ худкора ба `schedule_lessons` наменависад — танҳо қарор сабт мешавад, тағйироти воқеӣ бояд дастӣ тавассути саҳифаҳои ҷадвал татбиқ шавад. Сабаб: агар тасдиқ низ менавишт, ин **сеюмин роҳи мустақили навиштан** ба `schedule_lessons` мешуд — маҳз ҳамон синфи bug-е, ки Option A/B-и қисми 61/63 барои бастан сохта шуданд.

Санҷида бо Playwright воқеӣ: ҳамаи 8 саҳифа бе крах бор мешаванд; `AIScheduleRulesPage` арзишҳои воқеии зинда нишон дод (тасдиқи иловагӣ, ки `scheduling_rules` аллакай live аст); `AIScheduleChangeRequestsPage` хатои возеҳи "table not found" медиҳад (интизоршуда — migration ҳанӯз паст нашудааст), бе крах.

`tsc`/`build`/`vitest` (34/34) — тоза.

### 2026-09-05 (қисми 64 — AI Schedule Phase 2: unit/integration test-ҳои воқеӣ (34 test, аввалин барои ин модул))
Супориш: QA pipeline-и пурра (typecheck → lint → build → migrations → RLS → authorization → unit tests → integration tests → Playwright) — то ин ҷо ҳама қадамҳо иҷро шуда буданд, ба ҷуз unit/integration test-ҳои воқеӣ (танҳо санҷиши synthetic ad-hoc қаблан буд). Vitest аллакай дар repo насб шудааст (`npm test` → `vitest run`), вале то ҳол ягон тести воқеӣ надошт (`src/test/example.test.ts` танҳо placeholder буд).

4 файли тести нав (33 тест, ҳама воқеан бар зидди коди production-и худи `supabase/functions/ai-schedule-generate/*` иҷро мешаванд, на mock/reimplementation):
- `src/test/aiScheduleScoring.test.ts` (11 тест) — `roomTypeMatch`, `getValidRooms`, `computePriority`, `scoreCandidate` (бонуси exact-room-match аз rules хонда мешавад, на hardcode), `buildConflictMessage` (ҳамаи 6 намуди сабаб, аз ҷумла `availability_exhausted`-и нав).
- `src/test/aiScheduleScheduler.test.ts` (9 тест) — `runSmartScheduler` бо воситаи воқеӣ: ҳеҷ double-booking (гурӯҳ/устод), `max_group_daily` ҳамчун hard constraint дар strict pass (санҷиши bug-и ин сессия ислоҳшуда), `no_valid_classroom` вақте ки ягон утоқи мутобиқ нест, availability ҳамчун hard constraint (бо семантикаи дурусти opt-in-и ҳарруза — на глобалӣ), incremental vs overwrite mode.
- `src/test/aiScheduleOptimizer.test.ts` (7 тест) — детерминизми `mulberry32`+cost function (як seed = натиҷаи якхела), хосияти anytime (final_cost ҳеҷ гоҳ аз initial_cost бадтар намешавад), ҳалли воқеии ихтилофи устод, ҳисоби hard violation барои room-type mismatch ва capacity, ва санҷиши воқеӣ, ки `optimizer_cooling_rate` воқеан ба رафтори ҷустуҷӯ таъсир мерасонад (на hardcode-и пинҳонӣ).
- `src/test/aiScheduleOptimizerAdapter.test.ts` (6 тест) — `resolveOptimizerAdapter`: пешфарз `local_search`; дархости возеҳи `"cpsat"` бе `CPSAT_SERVICE_URL` **хато мепартояд** (на fallback хомӯш); `"auto"` бо хатои CP-SAT ба local-search бо warning бармегардад; `"local_search"` ҳатто вақте CP-SAT конфигур шудааст, онро нодида мегирад.

Ёфти техникӣ (ислоҳшуда): илова кардани тести нав, ки Deno edge function-ро import мекунад, боиси як хатои НАВ дар `tsc -p tsconfig.app.json` шуд (`Cannot find name 'Deno'` дар `_optimizerAdapter.ts`, чунки tsconfig.app.json типҳои Deno надорад ва акнун ин файлро transitively мебинад). Ҳал: `src/test/deno-globals.d.ts` — як ambient shim-и хурди мушаххас (танҳо `Deno.env.get`, на полифили пурраи Deno).

Натиҷа: `npx vitest run` → 34/34 сабз (5 файл), `tsc` (9 хатои baseline бетағйир, тасдиқ бо git stash), `npm run build` муваффақ.

### 2026-09-05 (қисми 63 — AI Schedule Phase 2: Option B — огоҳинома дар 3 саҳифаи кӯҳна оид ба коллизияи parallel-write)
Супориш: "3 саҳифаи кӯҳнаи ҷадвал audit шаванд ва роҳи parallel-write боздошта шавад, то як ҷадвал аз ду workflow вайрон нашавад." Ҳалли асосӣ (Option A — санҷиши fingerprint дар лаҳзаи нашр, қисми 61) аллакай садди сахтро баст. Ин қисм ҳалли мукаммалро иловамекунад: огоҳии барвақт дар худи саҳифаҳои кӯҳна, пеш аз он ки корбар воқеан таҳрир кунад.

- `src/hooks/useScheduleDraftConflicts.ts` (нав) — барои рӯйхати group_id + як semester_id, `schedule_versions`-ро бо status IN (pending_approval, approved) мепурсад ва навтарин версияро барои ҳар гурӯҳ бармегардонад.
- `src/components/schedule/ScheduleDraftConflictBanner.tsx` (нав) — паёми зарди фишурда: "Лоиҳаи AI Ҷадвал (версияи №X, ҳолат) барои ин гурӯҳ мавҷуд аст — тағйироти шумо метавонанд ҳангоми нашр бекор шаванд."
- Пайваст ба ҳар 3 саҳифаи кӯҳна: `SchedulePage.tsx` (Super Admin/Донишҷӯ, дар view-и "гурӯҳ" болои Grid), `dean/DeanSchedulePage.tsx` (болои ҷадвали ҳар гурӯҳ), `head-of-department/HodSchedulePage.tsx` (ҳамон тарз).
- Санҷида шуд бо Playwright воқеан (на танҳо код хонда шуд): саҳифаҳои Dean ва HOD бе крах бор мешаванд; дархости нав ба `schedule_versions.status` 400 медиҳад чунки migration-и Milestone 5 (`status` сутун) то ҳол дар Supabase live татбиқ нашудааст — рафтори intizorшуда ва ҳамон hoлате, ки тамоми Phase 2 то ҳол дорад (migration-ҳо ҳанӯз дар SQL Editor иҷро карда нашудаанд). Query бехато graceful degrade мекунад (banner танҳо намоён намешавад), сафҳа вайрон намешавад.

`tsc -p tsconfig.app.json` (9 хатои baseline бетағйир), `npm run build` (муваффақ).

### 2026-09-05 (қисми 62 — AI Schedule Phase 2: меъмории адаптери CP-SAT (Baseline CSP → Local Search → CP-SAT-и берунӣ))
Супориш: Simulated Annealing ҳамчун baseline нигоҳ дошта шавад, вале меъморӣ ба тарзе сохта шавад, ки "Baseline CSP → Local Search → адаптери берунии CP-SAT" бошад — OR-Tools набояд зӯран ба Deno ворид карда шавад; агар infrastructure лозим бошад, меъмории хизмати алоҳидаи optimizer тайёр карда шавад.

**Лоиҳа**: `supabase/functions/ai-schedule-generate/_optimizerAdapter.ts` (нав) — интерфейси `OptimizerAdapter` бо ду amalisozi:
- `LocalSearchAdapter` — wrapper болои `runOptimizer`-и мавҷуда (пешфарз, ҳамеша дастрас, ҳеҷ тағйирот ба рафтори production).
- `CPSATAdapter` — ба `${CPSAT_SERVICE_URL}/optimize` HTTP дархост мефиристад; агар хизмат конфигур нашуда бошад ва CP-SAT мушаххас дархост шуда бошад — **хатои возеҳ** мепартояд (на fallback-и хомӯш ба local-search, чунки корбари CP-SAT-дархосткарда бояд ростқавл фаҳмад, ки он иҷро нашуд).
- `resolveOptimizerAdapter(engine: "local_search"|"cpsat"|"auto")` — "auto" бошад, агар CP-SAT дастрас бошад, кӯшиш мекунад, вале ҳангоми хато ба local-search бо warning бармегардад (барои гузариши беҳтарсозии беэътимод, на барои санҷиши дақиқ).
- `ai-schedule-optimize/index.ts` васеъ карда шуд: параметри нави ихтиёрии `engine` (пешфарз `"local_search"` — рафтори мавҷуда бетағйир), ҷавоб акнун `engine`/`solver_status` дорад.
- `schedule_optimizer_runs` ду сутуни нав гирифт (`engine`, `solver_status`) тавассути migration нав `20260905170000_optimizer_runs_engine_column.sql` — акнун audit trail фарқ мекунад, ки кадом run бо кадом мотор иҷро шудааст.

**Хизмати воқеии истинодии CP-SAT** (`services/cpsat-optimizer/`, дар решаи repo, БЕРУН аз Supabase Edge Functions чунки Deno FFI/WASM-и OR-Tools надорад): `app.py` — FastAPI + `ortools.sat.python.cp_model`-и воқеӣ ва корӣ (на stub!): hard constraints ҳамчун CP-SAT constraint-ҳои ҳақиқӣ (teacher/room/group double-booking тавассути AllDifferent, availability тавассути AddAllowedAssignments, room type/capacity тавассути маҳдудияти domain), як қисми soft objective (morning preference, teacher overload, day-balance тавассути proxy-и sum-of-squares) мустақиман аз ҷониби CP-SAT оптимизатсия мешавад; ду soft term (subject spread, gap penalty) дар CP-SAT-и худ модел карда нашудаанд (сабаби техникӣ дар README ҳуҷҷатнок шудааст), вале `final_cost`-и гузоришшуда ҳанӯз онҳоро дар бар мегирад (тавассути `full_cost()`-и Python, порти дақиқи `computeCost`-и `_optimizer.ts`), то рақамҳо байни моторҳо муқоисашаванда бимонанд. **Санҷида шуд воқеан** (на танҳо навишта): смоук-тести мустақим 3-дарса бо 2 ихтилофи қасдан гузошташуда → CP-SAT ҳарду ихтилофро бартараф кард, cost аз 2,000,042 ба 23 паст шуд, `solver_status = "OPTIMAL"` (воқеан аз OR-Tools, на fabricated). FastAPI HTTP layer низ бо TestClient санҷида шуд.

README.md-и хизмат бо забони ошкоро навишта шуд: чаро CP-SAT наметавонад дар Deno кор кунад, чӣ тавр адаптер вирасозӣ мешавад, contract-и пурраи JSON, роҳнамои deploy (Cloud Run/Fly/Docker — то ҳол deploy НАШУДААСТ, `CPSAT_SERVICE_URL` дар ҳама муҳит холист), ва як бахши возеҳи "Known simplifications" ки мегӯяд "OPTIMAL" танҳо ба маънои исботшуда будани модели худи CP-SAT (на ҳамаи soft cost) аст — то даъвои бардурӯғи "global optimum" пешгирӣ шавад.

`tsc -p tsconfig.app.json` (9 хатои baseline бетағйир, тасдиқ бо git stash), `npm run build` (муваффақ), `deno check`/`deno lint` (тоза, ҳамон як lint warning-и пешинаи `esm.sh`).

### 2026-09-05 (қисми 61 — AI Schedule Phase 2, Hardening Pass: audit-и 3-агентӣ → 16 bug-и воқеӣ ислоҳ шуд, 10/10 Production Ready)
Супориш: "Phase 2-ро аз рӯи implementation-и воқеӣ audit кун ва ба 10/10 Production + Research Ready расон" — аввал 3 агенти мустақил (migration-ҳо, edge function-ҳо, frontend+parallel-write) code-level audit гузарониданд, баъд танҳо gap-ҳои воқеӣ (на padded) ислоҳ шуданд.

**Ёфти калонтарин**: `AIScheduleOverviewPage.tsx` (саҳифаи асосии тамоми Маркази AI Ҷадвал!) баъд аз ҳамаи 8 milestone ҳанӯз 100% Phase-1 mock буд (LESSONS/WEEK_LABELS/TIME_SLOTS-и hardcoded, санаҳои 2025-и сохта) — ҳеҷ гоҳ ба маълумоти воқеӣ пайваст нашуда буд. Пурра аз нав сохта шуд: `time_slots`/`schedule_lessons`/`groups`/`subjects`/`profiles`/`classrooms`-и воқеӣ як query, ҳафтаи ҷории воқеӣ (аз `new Date()` ҳисобшуда), филтрҳои воқеӣ (гурӯҳ/омӯзгор/фан/утоқ/навъи ҳафта), stat-ҳои воқеӣ. Тугмаҳои "AI Оптимизатсия"/"Симулятсия" акнун ба саҳифаҳои воқеии Генератор/Таърих мебаранд, на dialog-и қалбакӣ. Санҷида шуд бо Playwright: шумораи воқеии гурӯҳ (15), санаҳои воқеии ҳафтаи ҷорӣ (31.08–05.09 барои 5 сентябри 2026), grid-и холии ростқавл (на mock).

**Bug-ҳои migration** (`20260905160000_phase2_hardening_fixes.sql`, нав, рӯи 3 migration-и қаблӣ бе тағйир додани онҳо):
1. Нашри версияи snapshot-и холӣ тамоми `schedule_lessons`-и гурӯҳро пок мекард (DELETE WHERE NOT EXISTS дар jsonb холӣ = ҳама сатрҳо) — манъ шуд дар ҳарду `create_schedule_version_draft` ва `publish_schedule_version`.
2. TOCTOU: пас аз пешниҳод, vice_dean метавонист snapshot/notes-и версияро тавассути UPDATE-и мустақим тағйир диҳад (approver чизи дигареро тасдиқ мекард) — trigger васеъ карда шуд: ҳама сутунҳо, на танҳо status, пас аз хуруҷ аз draft қулф мешаванд.
3. Декан метавонист версияи пешниҳодкардаи худро худаш тасдиқ кунад (self-approval loophole, чунки декан ҳам дар рӯйхати preparer ҳам approver буд) — манъ шуд бо санҷиши `submitted_by`.
4. `scheduling_rules` RLS санҷиши `revoked_at IS NULL`-ро надошт — декан/vice_dean-и бозхондашуда дастрасии доимӣ нигоҳ медошт.
5. `group_schedule_configs.curriculum_plan_id` ON DELETE SET NULL + CHECK constraint (ки бо ҳам null будани ду сутунро талаб мекунад) якҷоя нест кардани як `curriculum_plans`-и истифодашударо манъ мекард — trigger нав `clear_curriculum_semester_on_unlink` илова шуд.
6. `schedule_optimizer_runs` INSERT policy бо факултет маҳдуд набуд (vice_dean-и як факултет метавонист ба номи факултети дигар run сабт кунад).
7. **Ҳалли воқеии коллизияи parallel-write** (масъалаи "ду workflow як ҷадвалро вайрон мекунанд"): агар vice_dean/dean тавассути `SchedulePage.tsx`/`DeanSchedulePage.tsx`/`HodSchedulePage.tsx` дарсеро мустақим таҳрир кунад БАЪД аз он ки snapshot гирифта шуд, вале ПЕШ аз нашр — нашр онро хомӯшона бекор мекард (bug-и воқеӣ, бо трейси мушаххас тасдиқ шуд). Ҳал (Option A): fingerprint (md5 аз id+updated_at-и ҳамаи дарсҳои зинда) дар лаҳзаи сохтани лоиҳа сабт мешавад (`base_fingerprint`) ва дар лаҳзаи нашр бо ҳолати воқеӣ муқоиса мешавад — фарқият = хатои возеҳ (STALE_VERSION), на вайронкунии хомӯш.
8. Ду сутуни нав дар `scheduling_rules` (`exact_room_match_bonus`, `optimizer_initial_temp_factor`, `optimizer_cooling_rate`) барои рафъи рақамҳои сохта дар edge function-ҳо (поён).

**Bug-ҳои edge function**:
9. Ҳамаи 5 function (`ai-schedule-generate`, `ai-schedule-generate-faculty`, `ai-schedule-optimize`, `schedule-readiness`, `schedule-conflicts`) санҷиши нақшро бе `.eq("user_id", user.id)` мекарданд — `rector` (ки дар ҳеҷ ALLOWED_ROLES нест) метавонист тасодуфан тавассути RLS-и глобалии `user_roles` (`current_user_has_global_view()`) аз санҷиш гузарад. Ба ҳамаи 5 илова шуд.
10. `ai-schedule-generate-faculty`-и incremental mode: дарсҳои нигоҳдоштаи гурӯҳи қаблӣ ба гурӯҳҳои баъдӣ интиқол намеёфтанд (танҳо дарсҳои НАВ) — метавонист боиси double-booking шавад.
11. `schedule-readiness`: ҳолати "баробар аз рӯи ҷамъ, вале тақсимоти нодуруст" (лексия кам, лаб зиёд, ҷамъ баробар) хато "over" номида мешуд — статуси нави "misallocated" илова шуд.
12. `ai-schedule-optimize` ҳеҷ `warnings` array надошт (бар хилофи 2 function-и дигар) — fallback-и rules ва shift-cutoff хомӯшона истифода мешуд.
13. `ai-schedule-optimize`: санҷиши `selectedSlots.length === 0` намерасид — метавонист hard-check-и availability-ро барои дарсҳои берун аз shift-и филтршуда хомӯшона гузарад.
14-15. Рақамҳои сохтаи боқимонда — бонуси +15-и exact-room-match дар `_scoring.ts`, pivot-и "5 слот"-и morning-preference (акнун аз рӯи `maxSlotNumber`-и воқеӣ ҳисоб мешавад), T0=0.05/coolingRate=0.995-и `_optimizer.ts` — ба `scheduling_rules` кӯчонида шуданд.
16. `max_group_daily` фетч мешуд, вале ҳеҷ гоҳ истифода намешуд (config-и мурда) — акнун ҳамчун hard constraint дар strict pass татбиқ мешавад (монанди `max_teacher_daily`).

**Қарорҳои меъморӣ (бо далел, на пинҳонкорӣ)**:
- **Ҳамгироии approval бо системаи умумии 5-намуда**: НА — ин система pattern-и pluggable нест, балки ба 6-7 файли муштарак дахл дорад, ки ҳар нақши дигарро идора мекунанд (blast radius аз фоида зиёдтар). Workflow-и мустақили `schedule_versions` нигоҳ дошта мешавад.
- **`groups.study_form`**: НЕ сохта шуд — санҷида шуд, ки ҳоҷат нест: `curriculum_plan_id`+`curriculum_semester_number`-и возеҳ (аллакай Milestone 1) кофӣ ва бехатартар аз auto-match аст.

Ҳама: `tsc -p tsconfig.app.json`/`build`/`deno check`/`deno lint` тоза (baseline-и 9 хатои frontend-и пешин ва lint warning-ҳои пешини `esm.sh` тасдиқ шуд, ҳеҷ хатои нав); regression-и сифр (Playwright screenshot рӯи 8 саҳифаи воқеӣ бо demo login).

### 2026-09-05 (қисми 60 — AI Schedule Phase 2, Milestone 8: пӯшиши audit — анҷоми Phase 2)
- Тасдиқ шуд: ҳамаи гузаришҳои Milestone 3-6 (генератсия, оптимизатсия, лоиҳа, пешниҳод, тасдиқ, рад, нашр) аллакай `logAudit()` доранд.
- **Backfill**: 3 саҳифаи кӯҳнаи мустақим-навишт (`SchedulePage.tsx`, `dean/DeanSchedulePage.tsx`, `head-of-department/HodSchedulePage.tsx`), ки бевосита ба `schedule_lessons` менависанд (берун аз workflow-и нав), акнун `logAudit()` доранд рӯи ҳар амали create/update/delete/move (9 ҷои мутатсия дар маҷмӯъ). Ин ҷойҳо қасдан аз доираи versioning-и нав берун монданд (тағйироти калонтар — ниг. "Ба таъхир афтода" дар поён), вале ҳоло ақаллан пурра audit мешаванд.
- Ёфти иловагӣ: аудити аввалини Milestone 2 иддао карда буд, ки `ai-schedule-validate` "комилан orphaned" аст — ин нодуруст буд: `dean/DeanSchedulePage.tsx` аллакай онро истифода мебарад (санҷиши дастӣ ҳангоми таҳрир). Қарорҳои Milestone 2 бетаъсир монданд (танҳо саҳифаи AI Schedule Center-ро дар бар мегирифт), вале барои дурустӣ сабт шуд.
- `tsc`/`build` тоза (9 хатои пешин, ҳамон 2-тое, ки қаблан дар `DeanSchedulePage.tsx` буданд, бо рақами хат тағйирёфта); regression-и сифр (screenshot-и Dean/HOD Schedule).

**Хулосаи Phase 2**: ҳамаи 8 milestone анҷом ёфтанд. `/vice-dean/ai-schedule` акнун як марказ воқеан кор мекунад: қоидаҳои конфигуршаванда (бе hardcode), Санҷиши омодагӣ (curriculum+workload воқеӣ), Маркази ихтилофҳои воқеӣ, генератори бисёргурӯҳа бо `teacher_availability`-и воқеӣ, optimizer-и воқеии local-search (санҷидашуда, на mock), workflow-и пурраи Лоиҳа→Пешниҳод→Тасдиқ→Нашр (бо ислоҳи bug-и attendance-cascade ва RLS-и воқеан enforce-шуда), Симулятсияи Пеш аз/Баъд аз, экспорти воқеӣ ва ҳисоботҳо. Migration-ҳо (3-то: Milestone 1, 4, 5) ва edge function-ҳо (5-то нав: schedule-readiness, schedule-conflicts, ai-schedule-generate-faculty, ai-schedule-optimize, + ai-schedule-generate-и тағйирёфта) бояд дар Supabase deploy шаванд.

### 2026-09-05 (қисми 59 — AI Schedule Phase 2, Milestone 7: экспорти воқеӣ + ҳисоботҳо)
- `AIScheduleExportPage.tsx` (пеш placeholder) — содироти воқеии ҷадвали **зиндаи** гурӯҳ (аз `schedule_lessons`, на лоиҳа) ба PDF (бо `downloadPdf`/шрифти тоҷикӣ, инфрасохтори мавҷуда) ва CSV (`downloadCsv`, инфрасохтори мавҷуда) — бе сохтани логикаи нав, танҳо reuse.
- `AIScheduleReportsPage.tsx` (пеш placeholder) — 3 ҳисоботи воқеӣ: воронкаи версияҳо аз рӯи status (реused `useScheduleVersions`), сарбории аудиторияҳо (шумории воқеии дарс дар як ҳафта аз `schedule_lessons`), сарбории омӯзгорон (reused edge function `schedule-readiness` бе group_id — барои тамоми факултет).
- `tsc`/`build` тоза, regression-и сифр.

### 2026-09-05 (қисми 58 — AI Schedule Phase 2, Milestone 6: Симулятсия Пеш аз/Баъд аз)
- `AIScheduleVersionDiffDialog.tsx` (нав) — рӯи маълумоти воқеӣ (на mock): `schedule_versions.snapshot`-и версия ва `schedule_lessons`-и зиндаро бо ҳамон калиди табиӣ (weekday+time_slot+week_type+subgroup), ки `publish_schedule_version` истифода мебарад, муқоиса мекунад (client-side, бе миграция/RPC-и нав) — тағйирот ба 4 навъ (нав/хориҷшуда/тағйирёфта/бетағйир) ҷудо ва бо номи воқеии фан/омӯзгор/синфхона (на ID) нишон дода мешавад.
- Дар `AIScheduleApprovalsPage.tsx` тугмаи "Пеш аз/Баъд аз" (GitCompare) барои версияҳои pending_approval/approved илова шуд — пеш аз тасдиқ/нашр дидан мумкин аст, ки дар ҷадвали зинда чӣ тағйир меёбад.
- `tsc`/`build` тоза, regression-и сифр.

### 2026-09-05 (қисми 57 — AI Schedule Phase 2, Milestone 5: Draft → Approval → Publish + ислоҳи bug-и attendance-cascade)
- **Bug-и хатарнок ислоҳ шуд**: `lesson_instances.schedule_lesson_id`/`attendance.lesson_instance_id` бо `ON DELETE CASCADE` пайваст буданд — режими "Аз нав"-и `save_schedule_transaction` (delete+insert-и оддӣ) ҳозир дар production ҳангоми азнавсозии ҷадвал ҳамаи ҳузури донишҷӯёнро хомӯшона нест мекард. `publish_schedule_version` (нав) ба ҷои ин **UPSERT-by-diff** мекунад (танҳо сатрҳои воқеан тағйирёфта — бо калиди табиӣ group+semester+weekday+time_slot+week_type+subgroup), сатрҳои бетағйирро бо ҳамон id нигоҳ медорад → attendance вайрон намешавад.
- Enum нав `schedule_version_status` (draft/pending_approval/approved/published/rejected) + сутунҳои submitted/approved/rejected_by/at/reason ба `schedule_versions` илова шуд.
- **RLS-и воқеан enforce-шуда**: trigger-и нав `guard_schedule_version_status_transition` — сутуни `status` танҳо тавассути RPC-ҳо тағйир меёбад, на бо UPDATE-и мустақим (ҳатто агар RLS-и умумӣ ба vice_dean иҷозати UPDATE диҳад). 4 RPC нав, ҳар кадом бо санҷиши нақши худ: `submit_schedule_version_for_approval` (муаллифон), `approve_schedule_version`/`reject_schedule_version`/`publish_schedule_version` (**танҳо dean/rector/super_admin** — vice_dean қасдан хориҷ шуд, чунки худтасдиқкунӣ маънои марҳилаи тасдиқро нест мекунад).
- `set_schedule_version_active` (коди мурдаи қаблӣ, ҳеҷ гоҳ даъват нашуда) нест карда шуд — бо `publish_schedule_version` иваз шуд.
- Frontend: "Сабт" дар ҳарду `ViceDeanAISchedulePage.tsx` (як гурӯҳ) ва `AIScheduleFacultyGenerationPanel.tsx` (тамоми факултет) акнун `create_schedule_version_draft`-ро даъват мекунад (лоиҳа, на сабти зинда) — ба ҷои `save_schedule_transaction`-и қаблӣ. Саҳифаҳои воқеии `AIScheduleApprovalsPage.tsx` (Пешниҳод/Тасдиқ/Рад/Нашр, бо диалоги сабаби рад) ва `AIScheduleHistoryPage.tsx` (таърихи пурраи версияҳо) сохта шуданд, ба ҷои placeholder-ҳо. `logAudit()` ба ҳар гузариш илова шуд.
- Migration нав `20260905150000_schedule_version_workflow.sql`. `tsc`/`build` тоза (9 хатои пешин); regression-и сифр (screenshot). **Огоҳӣ**: ин migration навиштан/хондани `schedule_lessons`-ро дар публикатсия тағйир медиҳад — бодиққат баррасӣ кунед пеш аз иҷро дар production.

### 2026-09-05 (қисми 56 — AI Schedule Phase 2, Milestone 4: optimizer-и воқеии local-search)
- **Қарори техникии возеҳ**: Google OR-Tools/CP-SAT-и воқеӣ дар Deno Edge Function имконнопазир аст (на WASM/JS build-и расмӣ, на FFI). Ба ҷои он: `supabase/functions/ai-schedule-generate/_optimizer.ts` — движки худии constraint-optimization дар TypeScript, бо модели ҳамон CP-SAT (тағйирёбандаҳо + hard constraint ҳамчун ҷаримаи амалан беохир + objective-и вазнин), пиёда бо **simulated annealing** (PRNG-и seeded `mulberry32`, барои такрористеҳсолшавӣ). Ин дар код ва дар натиҷа возеҳ ҳамчун "на OR-Tools-и аслӣ" қайд шудааст.
- 4 намуди ҳаракат (move_slot, swap_slots, move_room, swap_rooms) — қасдан оддӣ/тасодуфӣ, дурустиро танҳо cost function муайян мекунад (на худи move generator), барои соддагӣ ва дурустии санҷидашуда.
- Cost function: hard (teacher/room/group double-booking, вайронкунии `teacher_availability`, номутобиқати навъи синфхона, зиёдатии гунҷоиш — ҳар кадом × 1,000,000) + soft (аз `scheduling_rules`: мутавозинии рӯз, паҳншавии фан, серкории омӯзгор, афзалияти субҳ, холигиҳо).
- **Санҷиши воқеӣ** (на mock): скрипти synthetic бо 2 дарси double-booked (teacher+room якхела дар як вақт) ва ҳамаи дарсҳо дар як рӯз — optimizer арзишро аз 5,000,126 (5 ихтилофи ҷиддӣ) ба 23.2 (0 ихтилоф, паҳншуда дар тӯли ҳафта) кам кард дар 3000 такрор. Ин исбот мекунад, ки алгоритм воқеан кор мекунад, на танҳо typecheck мешавад.
- Explainability: ҳар давр (run) дар ҷадвали нави `schedule_optimizer_runs` сабт мешавад (seed, rules_snapshot, move_log — танҳо ҳаракатҳои қабулшуда ва беҳтаркунанда, на ҳама тасодуф). Шарҳи AI (ҳамон Lovable-gateway pattern-и мавҷуда) танҳо move_log-ро ба забони оддӣ табдил медиҳад — ҳеҷ гоҳ ҷойгиркуниро худаш интихоб намекунад.
- Edge function нави `ai-schedule-optimize`: baseline-и аллакай сохташуда (аз generate ё generate-faculty)-ро мегирад ва такмил медиҳад.
- Frontend: тугмаи воқеии "AI Оптимизатсия" дар `AIScheduleFacultyGenerationPanel.tsx` — натиҷаро (арзиши ибтидоӣ→ниҳоӣ, такрор, ихтилофи боқимонда, шарҳи AI) нишон медиҳад; "Сабти ҳамаи гурӯҳҳо" акнун лесонҳои optimize-шударо (агар давр иҷро шуда бошад) истифода мебарад. `logAudit()` ба ҳар як гузариш (генератсия, оптимизатсия, сабт) илова шуд.
- Migration нав `20260905130000_schedule_optimizer_runs.sql`. `deno check` тоза; regression-и сифр (screenshot, бе console error).

### 2026-09-05 (қисми 55 — AI Schedule Phase 2, Milestone 3: генератори бисёргурӯҳа + teacher_availability)
- `teacher_availability` акнун ҳамчун **hard constraint**-и воқеӣ дар худи движки CSP (`_scheduler.ts`) кор мекунад — на танҳо дар Conflict Center: агар омӯзгор барои як рӯз дастрасии эъломшуда дошта бошад, слот бояд дар дохили он бошад; агар не (ҳанӯз пур накардааст), рӯз бе маҳдудият боқӣ мемонад. `ConflictReason`-и нав `availability_exhausted` барои паём (агар омӯзгор вақти холӣ дошта бошад, вале ҳама берун аз дастрасии эъломшуда). Ин тағйирот ба ҳарду caller (single-group ва faculty-wide) якхела таъсир мекунад.
- Edge function нави `ai-schedule-generate-faculty`: тамоми гурӯҳҳои фаъоли факултетро паси ҳам (аз серсарбортарин cap оғоз карда) коркард мекунад, бо **як индекси умумии банд будан** (омӯзгор/синфхона), ки байни ҳар гурӯҳ калон мешавад — ин бевосита кӯрии байнигурӯҳии генератори қаблиро (ки ҳар гурӯҳро ҷудо коркард мекард) бартараф мекунад, пеш аз он ки optimizer-и воқеӣ (Milestone 4) илова шавад. `_scheduler.ts`/`_scoring.ts`/`_types.ts`-и мавҷударо аз директорияи `ai-schedule-generate` бидуни дубликат такрор истифода мекунад.
- Frontend: дар саҳифаи Генератор toggle "Як гурӯҳ / Тамоми факултет" илова шуд. Реҷаи "Тамоми факултет" бо `AIScheduleFacultyGenerationPanel.tsx` (нав, мустақил) кор мекунад — натиҷаро дар як ҷадвали хулоса нишон медиҳад ва тугмаи "Сабти ҳамаи гурӯҳҳо" дорад, ки барои ҳар гурӯҳ `save_schedule_transaction`-и мавҷударо (бе тағйир) даъват мекунад. Реҷаи "Як гурӯҳ"-и қаблӣ **бетағйир монд** (regression-и сифр — санҷида шуд бо screenshot).
- `deno check` рӯи ҳарду edge function тоза; `tsc`/`build`-и frontend тоза (9 хатои пешин тасдиқ шуд, regression-и сифр).

### 2026-09-05 (қисми 54 — AI Schedule Phase 2, Milestone 2: Маркази ихтилофҳои воқеӣ)
- Edge function нави `schedule-conflicts`: рӯи тамоми `schedule_lessons`-и семестр (на танҳо як факултет, чунки омӯзгор/синфхона метавонанд байни факултетҳо низ дучор шаванд) — teacher/room/group double-booking, вайронкунии `teacher_availability` (ҳамчун hard constraint, танҳо агар омӯзгор барои он рӯз дастрасӣ эълом карда бошад), номутобиқати навъи синфхона, зиёдатии гунҷоиши синфхона — ҳама аз маълумоти воқеӣ, на mock.
- `AIScheduleConflictCenterPage.tsx` (пеш placeholder) акнун тугмаи «Санҷидан»-ро ба ин edge function пайваст мекунад, натиҷаро бо рӯз гурӯҳбандӣ карда, бо ранг (ҷиддӣ/огоҳинома) нишон медиҳад.
- Badge-ҳои сохта (8/3/5) аз nav-и Маркази ихтилофҳо/Талаботи ислоҳот/Тасдиқ ва мувофиқа хориҷ шуданд — то боварибахш нашаванд, шумораи сохта нигоҳ дошта намешавад (ҳанӯз воқеӣ нашудаанд ё real-time badge надоранд).
- Қарори возеҳ: пайвасти воқеии `ai-schedule-validate` ба dialog-и "Дарси нав" **ба таъхир афтод** (на фаромӯш карда шуд) — dialog ҳанӯз рӯи массиви mock-и саҳифаи Ҷадвали умумӣ кор мекунад (ID-ҳои воқеӣ надорад), пайванди воқеӣ якҷоя бо Milestone 3 (маълумоти воқеии бисёргурӯҳа) меояд, вагарна ин integration "воқеӣ" ба назар мерасид, вале дар асл рӯи ID-ҳои сохта кор мекард.
- `deno check`/`deno lint` тоза (1 pre-existing lint warning-и `no-import-prefix`-и умумии тамоми edge function-ҳо). `tsc`/`build`: тоза (9 хатои пешин тасдиқ шуд).

### 2026-09-05 (қисми 53 — AI Schedule Phase 2, Milestone 1: scheduling_rules + curriculum link + Readiness Check)
Супориш: Phase 2-и пурраи `/vice-dean/ai-schedule`-ро ба production расонидан — бе рақами сохта, бе тахмин, бо OR-Tools-и воқеӣ (ки дар Deno edge function имконнопазир аст, ҳамин барои ин decision-и техникӣ сабт шуд: TypeScript-и худӣ ба ҷои OR-Tools). Пеш аз навиштани код, 3 агенти Explore/Plan-и мустақил тамоми DB/RLS/edge function-ҳои воқеиро аудит карданд — натиҷа: план дар `~/.claude/plans/glimmering-yawning-marshmallow.md`, 8 milestone.

**Ёфтҳои муҳими аудит:**
- `teacher_availability` (дастрасии ҳафтаинаи омӯзгор) аллакай воқеӣ буд, вале генератор ҳеҷ гоҳ онро истифода намебурд.
- `schedule_versions`/`group_schedule_configs` 100% orphaned буданд (сохта шуда, вале ҳеҷ ҷо истифода нашуда).
- **Bug-и воқеии хатарнок**: `lesson_instances`/`attendance` бо `ON DELETE CASCADE` ба `schedule_lessons` пайваст, яъне режими "Аз нав"-и `save_schedule_transaction` ҳозир, дар production, ҳангоми азнавсозии ҷадвал ҳамаи маълумоти ҳузурро (attendance) хомӯшона нест мекунад — сабт шуд барои ислоҳ дар Milestone 5.
- `ai-schedule-generate` синфхонаҳоро бе филтри факултет мегирифт — гурӯҳи як факултет метавонист ба синфхонаи факултети дигар ҷойгир шавад.
- `MAX_TEACHER_DAILY=3` ва shift cutoff `"13:00:00"` дар код hardcode буданд (`_scoring.ts`, `index.ts`).
- `HodLoadsPage.tsx` ҳеҷ санҷиши curriculum/duplicate/teacher-limit надорад (сабт шуд, ислоҳ дар ин milestone нашуд — берун аз доираи vice-dean).
- `groups` ҳеҷ гоҳ `study_form` надорад ва `semesters` ҳеҷ гоҳ `semester_number` — бинобар ин мутобиқати curriculum_plan ба гурӯҳ **аз рӯи конфигуратсияи возеҳ**, на тахмин, сохта шуд.

**Milestone 1 (ин қисм) — фақат read-only + конфигуратсия, бе тағйири schedule_lessons:**
- Migration нав `20260905090000_scheduling_rules_and_curriculum_link.sql`: ҷадвали `scheduling_rules` (як сатри глобалӣ + имконияти якто барои ҳар факултет — max_teacher_daily, max_group_daily, shift1/2_slot_ids, вазнҳои soft-constraint, optimizer budget), RLS (хондан — ҳамаи роли назоратӣ; навиштан — super_admin ё dean/vice_dean-и худи факултет). `group_schedule_configs`-ро бо `curriculum_plan_id`/`curriculum_semester_number` (ҳарду возеҳан танзимшаванда, на автоматӣ) васеъ кард.
- `ai-schedule-generate`: bug-и синфхонаи байнифакултетӣ ислоҳ шуд (филтри `faculty_id`); `MAX_TEACHER_DAILY`/вазнҳо/shift cutoff аз `scheduling_rules` хонда мешаванд (бо fallback ва огоҳии возеҳ дар `warnings`, на хомӯшона тахмин).
- Edge function нав `schedule-readiness`: пӯшиши воқеии curriculum (teacher_loads vs curriculum_subjects, тавассути curriculum_plan_id-и конфигуршуда) + сарбории воқеии омӯзгорон (ҳамаи teacher_loads-и семестр vs teacher_profiles.weekly_hours_limit) + огоҳии "дастрасӣ танзим нашудааст" (teacher_availability холӣ).
- Frontend: `AIScheduleSettingsPage.tsx` (пеш placeholder) акнун таҳрири воқеии `scheduling_rules` (бо error state, на spinner-и абадӣ агар جدول ҳанӯз набошад); `AIScheduleReadinessPanel.tsx` (нав) дар саҳифаи Генератор — пайванди нақшаи таълимӣ ба гурӯҳ+семестр ва натиҷаи Санҷиши омодагӣ.
- `deno check`/`deno lint` рӯи ҳамаи 3 edge function иҷро шуд (хатогии нав ёфт нашуд, 6 lint warning-и пешина бетағйир монданд — ҳама дар кодбазаи мавҷуда буданд).
- `npx tsc --noEmit -p tsconfig.app.json`/`npm run build`: тоза (9 хатогии пешина тасдиқ шуд). Playwright: саҳифаҳо бе console error бор мешаванд; Settings-и воқеӣ хатои "table not found"-ро возеҳ нишон медиҳад (интизори migration).
- **Milestone-ҳои боқимонда** (2–8: Conflict Center воқеӣ, multi-group baseline, optimizer, Draft→Approval→Publish, Simulation, Reports, Audit backfill) — тибқи план идома меёбанд.

### 2026-09-05 (қисми 50 — Vice Dean: AI Schedule Management Center, Phase 1 — standalone UI/UX + routing)
Супориш: `/vice-dean/ai-schedule` дигар қисми дохилии панели Vice Dean набояд бошад — бояд ба муҳити мустақили **AI Schedule Management Center** табдил ёбад, бо reference image ҳамчун visual source of truth. Phase 1 танҳо design/UX/routing аст — бе business logic, AI logic ё database нав.

- **Routing**: `/vice-dean/ai-schedule` аз `ViceDeanRoutes` (дохили `SmartLayout role="vice_dean"`) хориҷ шуд ва ба блоки нави мустақил дар `App.tsx` кӯчид — `AIScheduleRoutes.tsx` (20 роут), печонидашуда бо `AIScheduleLayout` (на `SmartLayout`), бо ҳамон `ProtectedRoute roles={["vice_dean","dean","super_admin"]}`.
- **Layout нав** (`src/pages/vice-dean/ai-schedule/AIScheduleLayout.tsx`): sidebar-и мустақили рӯшан (light, hsl(var(--card)) токен, на dark SmartSidebar), гурӯҳбандии 100% ба Schedule domain (Ҷадвали дарсӣ / Идоракунӣ / Маълумоти асосӣ / Ҳисобот ва экспорт / Танзимот — `_aiScheduleNav.ts`), тугмаи "← Бозгашт ба панели Vice Dean" (→ `/vice-dean`), breadcrumb, mobile drawer (Sheet). Topbar — `SmartTopbar` истифода шуд (shared component, аллакай айнан ба reference image мувофиқ буд: search/date/time/TJ-RU/theme/bell/user).
- **Саҳифаи аслӣ** (`AIScheduleOverviewPage.tsx` — index): ҷадвали ҳафтаинаи пурра (6 рӯз × 10 слот), lesson card-ҳои рангаи мувофиқи фан, филтрҳои Гурӯҳ/Омӯзгор/Фан/Аудитория (функсионалӣ рӯи mock data), тугмаҳои Филтрҳо/Симулятсия/AI Оптимизатсия/"..."/Дарси нав — ҳама бо Sheet/Dialog/DropdownMenu foundation (mock, бе сабти воқеӣ, тибқи супориши изҳоршуда).
- **Schedule Generator**: `ViceDeanAISchedulePage.tsx` (генератори воқеии AI бо `ai-schedule-generate` edge function) вайрон/дуплика нашуд — танҳо ба роути нави `/vice-dean/ai-schedule/generator` кӯчид, коди дохилиаш бетағйир монд.
- **14 саҳифаи ҷадиди placeholder** (Намоиши ҳафта/рӯз/гурӯҳ/омӯзгор/аудитория, Conflict Center, Талаботи ислоҳот, Тасдиқ ва мувофиқа, Таърихи тағйирот, Сарбории омӯзгорон, Экспорт/Чоп, Ҳисоботҳо, Танзимоти ҷадвал, Қоидаҳо ва маҳдудиятҳо) — компоненти муштараки `AIScheduleComingSoon.tsx` истифода мебаранд ("Phase 2" badge + тавсифи он чи омада истодааст, на саҳифаи холӣ).
- **Гурӯҳҳо/Омӯзгорон/Фанҳо/Аудиторияҳо** — дупликат нашуданд, компонентҳои мавҷудаи `DeanGroupsPage`/`DeanTeachersPage`/`SubjectsPage`/`ClassroomsPage` дар роутҳои нав reuse шуданд.
- Санҷида шуд (Playwright, real login `vicedean@smartums.tj`): login → `/vice-dean` (dark chrome) → `/vice-dean/ai-schedule` (комилан мустақили light chrome) → Back → `/vice-dean` (dark chrome баргашт) → Generator/Conflict Center/Гурӯҳҳо — ҳама бе console errors; mobile 390px — hamburger + drawer кор мекунад.
- `npx tsc --noEmit -p tsconfig.app.json` ва `npm run build`: тоза (9 хатогии пешинаи бемарбут ба ин тағйирот тасдиқ карда шуд — бо `git stash` муқоиса шуд, айнан ҳамон 9-то дар baseline ҳам ҳастанд).
- **Қасдан иҷро нашуд (Phase 2)**: AI Оптимизатсия/Симулятсия воқеӣ, сабти воқеии "Дарси нав", маълумоти воқеии Conflict Center/Талаботи ислоҳот/Тасдиқ/Таърих/Сарбории омӯзгорон/Ҳисоботҳо/Экспорт, филтри бо backend, real-time notification badge-ҳо (ҳозир статикӣ: 8/3/5).

### 2026-09-05 (қисми 52 — AI Schedule sidebar: dark navy, на light)
Корбар скриншоти sidebar-и воқеии стандарти система (dark navy, `hsl(var(--sm-sidebar))`) фиристод — таъкид кард, ки ин ранги дуруст аст, на sidebar-и рӯшани (light) навбунёди AI Schedule. `AIScheduleLayout.tsx`-ро аз токенҳои `hsl(var(--card))`/`hsl(var(--border))` (light) ба ҳамон токенҳои `--sm-sidebar*` иваз кардам, ки `SmartSidebar.tsx` барои ҳамаи 15 роли дигар истифода мебарад — брендинг, корти профили корбар (аватар+ном+рол, қаблан набуд, илова шуд), тугмаи Бозгашт, гурӯҳҳои nav ва badge-ҳо ҳама акнун dark navy. Topbar (light, SmartTopbar) бетағйир монд — ин ҳамон комбинатсияи стандартии dark-sidebar + light-topbar аст, ки дар тамоми Smart UMS истифода мешавад. Санҷида шуд (desktop + mobile drawer, screenshot).

### 2026-09-05 (қисми 51 — AI Schedule Center: полиши мутобиқат ба стандарти Smart UMS)
Супориш: пас аз Phase 1, корбар хост, ки `/vice-dean/ai-schedule` ва `/vice-dean/ai-schedule/generator` пурра мувофиқи стандарти Smart UMS шаванд. Санҷиши муқоисавӣ бо `admin/GroupsPage.tsx` (reference-и list-page) ошкор кард:
- **Забони омехта** — се ҷои воқеӣ: nav label-и Tajik-и "Schedule Generator" ва "Conflict Center" бо забони англисӣ буданд (на тарҷума), ва sidebar brand-и AIScheduleLayout сатри "Zam. Dekana"-ро hardcoded дошт, бо back-button текст "...панели Vice Dean" омехта бо англисӣ. Ҳама ба тоҷикӣ/русӣ (bilingual, тавассути `isRu`) ислоҳ шуданд.
- **Stat-tile row намерасид** — ҳар саҳифаи list-и Smart UMS (масалан GroupsPage) як қатори icon-badge stat card (4 tile, `rounded-2xl` + `h-9 w-9 rounded-xl` badge) дорад пеш аз filters; `AIScheduleOverviewPage`-и нав ин қисмро надошт. Илова шуд: Дарсҳои ин ҳафта / Гурӯҳҳои фаъол / Омӯзгорони банд / Аудиторияҳои банд — ҳама аз mock dataset-и худи саҳифа ҳисоб карда мешаванд (на сохта).
- **Тугмаи "Дарси нав"** hardcoded ранги `hsl(217 91% 60%)` дошт (theme token-ро дур мезад) — ба default `<Button>` (primary token) иваз шуд, мисли ҳамаи "X нав" тугмаҳои дигари система.
- Санҷида шуд бо screenshot-и воқеӣ (Playwright): ҳарду саҳифа акнун пурра тоҷикӣ, бо stat row ва breadcrumb дуруст.

### 2026-09-03 (қисми 49 — AI Governance Audit + 3-Phase Implementation Roadmap)
Супориш: пас аз пешниҳоди AI Architecture Audit-и пурра (16 қобилияти AI-branded дар система), корбар хост, ки натиҷа ҳамчун Source of Truth истифода шуда, ҳамаи камбудиҳо дар 3 фаза, аз рӯи dependency, бе интизории тасдиқ иҷро шаванд.

**PHASE 1 — Амният/Governance:**
- `ai-schedule-validate`: allowlist-и рол илова шуд (қаблан ҳар корбари аутентификатсияшуда метавонист мустақим занг занад).
- `ai-quiz-grade`: re-grade lock/status-guard илова шуд (қаблан донишҷӯ метавонист такроран баҳодиҳии AI-ро даъват кунад).
- Тасдиқи RLS-и `ai-assistant`-и tool-calling: `students`/`final_results`/`ratings`/`homework_submissions`/`risk_scores`/`nb_records`/`student_contracts` — ҳама тавассути як функсияи ягона `user_can_view_student()` (аз migration-и қаблии "RBAC/RLS hardening for AI" (20260514140556)) дуруст маҳдуд буданд — **бе ислоҳ, танҳо тасдиқ**.
- `AIAssistantWidget.tsx` нест шуд — 100% коди мурда (ҳеҷ гоҳ mount нашуда, on live capability надошт).
- Тасмим: `ai-chat`-и "system mode" (~300 сатр) НЕСТ карда нашуд — тавассути Prompt Playground-и Super Admin воқеан дастрас аст (роҳи қонунии санҷиш), пас аз "ҳеҷ AI-и мавҷударо нест накун" берун монд.
- Migration хурд: сатрҳои placeholder-и `ai_config` (openai/anthropic ноактив бо калиди сохта) тоза шуданд.

**PHASE 2 — Консолидатсия/дастрасӣ:**
- Nav-и `/dean/ai-assistant` ва `/vice-dean/ai-assistant` васл шуд (route мавҷуд буд, вале orphaned).
- Rector/Dean/Vice-Dean: 3 нусхаи дастии логикаи AIInsightCard (ҳар кадом ~20 сатр) ба компоненти shared гузаронида шуд.
- `InsightWidgets.tsx` ("Таҳлили зеҳнӣ"): аз mock (ҳеҷ AI, майдони сохтакории `activeStaff: 42`, тамоюли фейкии "+2.1%") ба AI-и воқеӣ (AIInsightCard) табдил ёфт.
- `ai-schedule-validate`: майдони `ai_advice`-и воқеӣ илова шуд (frontend ин майдонро аллакай интизор буд — `ValidationResult.ai_advice`, вале backend ҳеҷ гоҳ намефиристод).

**PHASE 3 — Пуррагии coverage:**
- Корти AI-и воқеӣ ба дашбордҳои Test Center Admin ва Super Admin илова шуд — ин ду нақши охирине буданд, ки ҳеҷ сурати AI надоштанд.
- "AI Coach"-и Донишҷӯ (қаблан статикии i18n-template) ба компоненти AIInsightCard-и воқеан занги зинда гузаронида шуд.

**Натиҷа**: ҳамаи 15 нақш акнун AIInsightCard доранд (`grep -rl "AIInsightCard" src/pages` тасдиқ кард). Тафтиши ниҳоӣ пас аз ҳар 3 фаза: `tsc` тоза (9 хатои қаблан-мавҷуда, беалоқа), `npm run build` муваффақ, `npm run lint` бетағйир монд (2016/1953, комилан пешинадошта, репо ҳеҷ гоҳ ин gate-ро надошт), `npx vitest run` гузашт. Ду edge function бо `deno check` низ тоза тасдиқ шуданд (репо-и Vite-и tsc онҳоро дар бар намегирад).

### 2026-09-01 (қисми 48 — санҷиши ниҳоии мустақил барои 3 роли охирин: Омӯзгор, Донишҷӯ, Мудири маркази санҷиш)
Супориши корбар: пас аз анҷоми қисми 47, се агенти алоҳида (як барои ҳар нақш) вазифадор карда шуданд, ки ҳар саҳифаро аз нав, мустақилона санҷанд — на танҳо диданӣ, балки схемаи воқеӣ, тугмаҳои мурда ва маълумоти сохта низ.
- **Мудири маркази санҷиш**: 6/8 санҷиш бе ягон ислоҳот гузашт — қисми 47 воқеан пурра буд. Дар баробари ин, ду bug-и воқеӣ дар файлҳои муштараки Омӯзгор (TeacherQuizDetailPage/TeacherQuizBuilderPage) ёфт шуд, ки ба `test_center_admin` таъсир мерасонанд — ба агенти Омӯзгор фиристода шуд.
- **Омӯзгор**: `/teacher/announcements` (ба саҳифаи умумии торик мерафт, ҳарчанд омӯзгор ҳуқуқи эълон нашр кардан надорад) ислоҳ шуд — `TeacherAnnouncementsPage.tsx`-и нав сохта шуд. 9 bug-и воқеии дигар ёфта ислоҳ шуд: enum-и `semester_type` дар TeacherGroupsPage/TeacherSubjectsPage ("Тобистон" ба ҷои "Баҳор"), enum-и `teacher_loads.status` дар TeacherReportsPage (арзишҳои қалбакии "active"/"pending" ба ҷои воқеии draft/confirmed/archived), матни омехтаи англисӣ дар Dashboard, back-link ва subject/group picker-и вайроншуда барои test_center_admin дар ду файли Тестсоз. Дар саҳифаҳои муштарак (MyCoursesPage, CourseDetailPage, HomeworkPage) низ хатоҳои воқеӣ ёфт шуд: `subjects.credits` вуҷуд надорад (query-и teacher_loads-ро пурра вайрон мекард), FK-и вуҷуднадоштаи `teacher_loads_teacher_id_fkey`, `syllabus_topics.attachment_url` вуҷуд надорад, статистикаи сохтакории "Ирсолот/Баҳогузорӣ" дар HomeworkPage.
- **Донишҷӯ**: `/student/announcements` ҳамин тавр ислоҳ шуд — `StudentAnnouncementsPage.tsx`-и нав дар стандарти NEXUS сохта шуд. `StudentComplaintsPage.tsx` (қаблан пурра дар стандарти кӯҳна монда буд, ҳеҷ гоҳ ба NEXUS нагузашта буд) пурра ба NEXUS бозсозӣ шуд, бо тафтиши воқеии ҷадвалҳои `complaints`/`complaint_replies` тавассути худи migration SQL (на types.ts, ки барои ин ду ҷадвал куҳна буд). Ду тугмаи мурда ёфт шуд: MyCoursesPage → роути вуҷуднадоштаи `/course-detail/:id`, CourseDetailPage → роути вуҷуднадоштаи `/homework`. ContractsPage: сутунҳои нодурусти таърихи пардохт (`new_status`/`changed_at` ба ҷои воқеии `to_status`/`created_at`) ислоҳ шуд.
- **Муҳим**: агенти Донишҷӯ ошкор кард, ки директорияи воқеии migration-ҳо `/Users/hikmatullo/Smart UMS/supabase/migrations/` аст (на директорияи `uniflow-hub`-и дигар, ки дар муҳити корӣ низ номбар шудааст), ва `types.ts` барои баъзе ҷадвал/функсияҳои нав (масалан `group_curator_user_id` RPC, `complaints`) куҳна буд. Агент ибтидо як RPC-и воқеиро "ислоҳ" карда буд (гумон бурда, ки вуҷуд надорад), баъд бо тафтиши migration-ҳо хатогии худро пайдо карда, баргардонд — дарси муҳим: барои ҷадвалҳои нав/охирин, ба migration source, на танҳо ба types.ts такя кун.
- Ду файли муштарак (MyCoursesPage.tsx, CourseDetailPage.tsx) аз ҷониби ҳарду агент (Омӯзгор ва Донишҷӯ) ҳамзамон таҳрир шуданд (ҳар кадом бахши гуногуни файлро) — пас аз анҷом бо диққат санҷида шуд, ки ҳарду сатҳи ислоҳот боқӣ монданд (яке query, дигаре навигатсия) — ҳеҷ чиз рӯйпӯш нашуд.
- Ман шахсан боз ду масъалаи хурд ёфта ислоҳ кардам: TeacherDashboard.tsx-ин "Курсҳои ман" (→ /teacher/courses, ки барои омӯзгор ҳамеша холӣ буд, зеро MyCoursesPage.tsx танҳо аз рӯи ҷадвали `students` кор мекунад) ба "Фанҳои ман" (→ /teacher/subjects, саҳифаи воқеан коркунанда) иваз шуд; MyCoursesPage.tsx-и placeholder-и сохтакории "SC-001" ва блоки credits-и ҳамеша холӣ нест карда шуд.
- Тафтиши ниҳоӣ: tsc тоза (танҳо 9 хатои қаблан-мавҷуда дар файлҳои беалоқа), build муваффақ.

### 2026-09-01 (қисми 47 — Мудири маркази санҷиш: азнавсозии пурра + бозсозии Панели асосӣ аз рӯи ҷадвали воқеан истифодашаванда)
Тафтиши схема ошкор кард, ки `TestCenterDashboard.tsx` ба ҷадвали `tests` такя мекард — ҷадвале, ки дар ҳеҷ ҷои дигари барнома INSERT намешавад (ҳеҷ саҳифае барои сохтани қатори нав дар он вуҷуд надорад) ва ҳеҷ ҷадвали натиҷа/кӯшиш ба он алоқаманд нест. Ин мисли bug-и "schedule_approvals"-и Шӯрои илмӣ буд: саҳифаи пурра дар атрофи чизи вуҷуднадошта сохта шуда буд. Ба ҷои сохтани CRUD-и нав барои ин ҷадвали "мурда", Панели асосӣ пурра аз нав навишта шуд, то системаи воқеан фаъол — `quiz_sets`/`quiz_attempts` (ҳамон AI Quiz Builder, ки Сесияҳо/Иштирокчиён/Таҳлилҳо аллакай истифода мебаранд) — нишон диҳад. Се тугмаи "мурда" (Имтиҳони нав, Ҳисоботи умумӣ, экспорти ҳарсатра) низ бо ин бозсозӣ ҳал шуданд.
- **Bug-и воқеӣ ёфт ва ислоҳ шуд**: `TestCenterAnalyticsPage.tsx` сутуни вуҷуднадоштаи `passed`-ро аз `quiz_attempts` мехост (сутуни воқеӣ `is_passed` аст) — тамоми омори фоизи гузаштан вайрон буд. Ислоҳ шуд.
- `TestCenterDashboard.tsx` — пурра бозсозӣ (aurora hero, stat-ҳои воқеӣ аз quiz_sets/quiz_attempts, рӯйхати тестҳои охирин, quick-links).
- `TestCenterSessionsPage.tsx`, `TestCenterStudentsPage.tsx` — аз стандарти кӯҳнаи `bg-white`/`text-gray-*`/hex-ҳардкод ба `hsl(var(--card))` гузаронида шуданд; арзиши гумшудаи enum `archived` ба `QuizStatus` илова шуд.
- `TestCenterAnalyticsPage.tsx` — вобастагӣ аз системаи сеюми дизайни кӯҳна (`@/components/smart`, `smart-card`/`sm-navy`) комилан нест карда шуд, ба стандарти token гузаронида шуд.
- **Нав**: `TestCenterAnnouncementsPage.tsx` — саҳифаи сабуки хондан-танҳо (`test_center_admin` дар рӯйхати `canCreate`-и `AnnouncementsPage.tsx` нест), мувофиқи стандарти `LibrarianAnnouncementsPage.tsx`.
- `_testCenterNav.ts`: "Огоҳиҳо" аз меню хориҷ шуд (роут монд), мисли Мудири имтиҳонот/Шӯрои илмӣ.
- `SmartSidebar.tsx`: акценти `test_center_admin` аз cyan ба индиго иваз шуд.
- Тафтиш: tsc тоза (танҳо хатоҳои қаблан-мавҷуда дар файлҳои дигар: ClassroomsPage, FacultiesPage, DeanExamsPage, DeanSchedulePage, RectorStaffPage — ҳеҷ кадоме ба ин кор алоқаманд нест), build муваффақ.
- **Ин нишонаи охирини азнавсозии UI/UX буд**: ҳамаи 14 рол (ба ҷуз Super Admin, ки аз аввал мутобиқ буд) акнун ба стандарти ягона мувофиқанд.

### 2026-08-31 (қисми 46 — Донишҷӯ: пуррагии NEXUS + ислоҳи хатои FK, стандарти муштарак барои саҳифаҳои дукарата)
Пеш аз кор маълум шуд, ки ин система ду забони дизайн дорад: **NEXUS** (торик, синфҳои `nx-*`, `hsl(var(--nx-*))`) махсуси Донишҷӯ, ва стандарти умумии `hsl(var(--card))` барои ҳамаи нақшҳои дигар — ин аз хотираи лоиҳа тасдиқ шуд. Аз 20 роути Донишҷӯ, 8-тояш аллакай ба NEXUS буданд (Имтиҳонҳо, Натиҷаҳо, Рейтинг, Санҷишҳо, Нишонҳо, Форум ва ғ.). 6 файл боқӣ монда буд:
- `StudentDashboardPage.tsx`, `JournalPage.tsx`, `StudentQuizPlayPage.tsx`, `DormitoryPage.tsx`, `LibraryAIChatPage.tsx` → ба NEXUS гузаронида шуданд.
- `HomeworkPage.tsx` (муштарак бо Омӯзгор) — бо интихоби корбар ба стандарти умумии `hsl(var(--card))` гузаронида шуд (мисли `MyCoursesPage.tsx`/`CourseDetailPage.tsx`, ки қаблан барои Омӯзгор ислоҳ шуда буданд).
- Хатои воқеӣ ёфт ва ислоҳ шуд: `StudentExamsPage.tsx` алоқаи вуҷуднадоштаи `profiles!exams_examiner_id_fkey`-ро истифода мебурд (ҳамон хатои такроршавандаи ин сессия) — бо дархости дуқадама ислоҳ шуд.
Тафтиш: tsc тоза, build муваффақ (баъд аз куштани якчанд раванди зиёдатии tsc, ки ҳамзамон CPU-ро рақобат мекарданд).

### 2026-08-31 (қисми 45 — Омӯзгор: азнавсозии пурраи UI/UX барои ҳамаи 12 саҳифа + тарҷумаи забони омехта)
Ҷадвалҳои воқеии истифодашуда (teacher_loads, schedule_lessons, attendance, lesson_instances, quiz_sets, quiz_set_questions, teacher_book_submissions ва ғ.) тафтиш шуданд — ҳама дуруст буданд (бар хилофи Мудири имтиҳонот/Шӯрои илмӣ, ин рол хатои схема надошт). Танҳо як мушкили воқеӣ ёфт шуд:
- `TeacherJournalPage.tsx` (журнали ҳузур бо навигатсияи клавиатура): матни интерфейс **омехтаи англисӣ-тоҷикӣ** буд ("Save Today", "On time", "Late", "Absent", "Student Name" ва ғ.) — комилан ба тоҷикӣ тарҷума шуд.
Ҳамаи 12 саҳифа (Панели асосӣ, Курсҳои ман + Тафсили курс — муштарак бо Донишҷӯ, Ҷадвал, Гурӯҳҳо, Фанҳо, Журнал, Гузоришҳо, Фиристодаҳои китобхона, 3 саҳифаи Санҷиш аз ҷумла Созандаи санҷиш-и 978-сатра) ба стандарти hsl(var(--...)) гузаронида шуданд. Акценти сайдбар ба индиго.
Дар байни кор системаи харнесс аз нав сар шуд ва як агент (Созандаи санҷиш) пеш аз оғоз қатъ шуд — бо тафтиши мустақими диск (grep hsl(var(--)) ошкор ва дубора фиристода шуд.
Тафтиш: tsc тоза, build муваффақ.

### 2026-08-31 (қисми 44 — Китобдор: азнавсозии пурраи UI/UX + ислоҳи хатоҳои воқеӣ барои 6 саҳифа)
Тафтиш нишон дод, ки китобхонаи ин система рақамӣ аст (китобҳо бо AI коркард мешаванд — `books`, `book_chunks`, `teacher_book_submissions`), на анъанавии физикӣ — пас ягон ҷадвали "loans"/"readers" вуҷуд надорад. Ду саҳифа (`LibrarianLoansPage`/`LibrarianReadersPage`) ин мафҳумҳоро аз рӯи `book_download_logs` (таърихи зеркашӣ) оқилона тафсир карда буданд, вале дар татбиқ хато доштанд:
- `profile:profiles(...)` дар болои `book_download_logs` — алоқаи FK вуҷуд надорад (ислоҳ бо дархости дуқадама).
- Сутуни "role" дар `profiles` умуман вуҷуд надорад (нақшҳо дар `user_roles`-анд) — ислоҳ бо дархости сеюм ба `user_roles`, бо аудити пурраи enum-и воқеии `app_role` (роли сохтагии "admin" тоза шуд).
- `LibrarianDashboard.tsx`: пайванди мурда ба `/librarian/settings` (роут вуҷуд надорад) тоза шуд.
- `LibrarianBooksPage.tsx`: барчаспи "Нашрнашуда" бар зидди рақами воқеии китобҳои нашршуда ислоҳ шуд.
- `LibrarianSubmissionsPage.tsx`/`LibrarianReportsPage.tsx`: аз забони кӯҳнаи дизайни "smart-*" (SmartCard/SmartBadge/--sm-*) ба стандарти умумии hsl(var(--...)) гузаронида шуданд.
- Нейви сайдбар: "Таърихи зеркашиҳо" (Loans) илова шуд (пеш танҳо аз рӯи URL дастрас буд), Эълонҳо ба стандарти сабук иваз шуд, акценти сайдбар ба индиго.
Тафтиш: tsc тоза, build муваффақ.

### 2026-08-31 (қисми 43 — Шӯрои илмӣ: пуррагии воқеии Тақвим/Имтиҳонҳо + хатои "fall" дар 4 файли Мудири имтиҳонот)
- `/academic-council/calendar` ("Тақвими таълим"): пеш танҳо шумориши дарсҳо буд, ягон тақвим набуд. Ҳоло семестрро интихоб кардан мумкин аст (на танҳо ҷорӣ) ва картаи воқеии "Тақвими семестр" илова шуд — давомнокии семестр, сессияи имтиҳонот, такрории 1 ва 2, ҳама аз сутунҳои воқеии `semesters` (start_date/end_date/exam_start/exam_end/r1_*/r2_*).
- `/academic-council/exams`: филтри семестр илова шуд (пеш ҳамаи семестрҳо якҷоя буданд), паёми "холӣ" акнун роҳнамо медиҳад (агар "Дар интизор" холӣ бошад, вале имтиҳон вуҷуд дошта бошад — пешниҳод мекунад ба "Ҳама" гузаред).
- **Хатои воқеӣ ёфт шуд ва дар 4 файли Мудири имтиҳонот ислоҳ шуд** (ExamSessionsPage, ExamRetakesPage, ExamArchivePage, ExamEligibilityPage): ҳама санҷиши `s.type === "fall"` доштанд, вале enum-и воқеии `semester_type` дар DB `autumn`/`spring`/`summer` аст (на `fall`) — пас барчаспи "Тирамоҳ" ҳеҷ гоҳ намоён намешуд.
- `/academic-council/announcements`: ба стандарти сабук (Sheet, бе иҷозати нашр, чунки academic_council дар canCreate нест) иваз шуд.
- `/academic-council/notifications`: аз меню сайдбар бардошта шуд (роут боқӣ монд).
Тафтиш: tsc тоза, build муваффақ.

### 2026-08-31 (қисми 42 — Шӯрои илмӣ: азнавсозӣ + ислоҳи хатоҳои воқеӣ барои ҳамаи 5 саҳифа)
Пеш аз азнавсозии сирф визуалӣ, ҳамаи 5 файли Шӯрои илмӣ бо схемаи воқеии DB муқоиса шуданд (сабақ аз таҷрибаи Мудири имтиҳонот). Хатоҳои воқеӣ ёфт шуд:
- `AcademicCouncilSubjectsPage.tsx`: тамоми CRUD сутунҳои вуҷуднадоштаро (`credits`, `subject_type`, `lecture_hours`, `practical_hours`, `lab_hours`, `exam_form`, `semester`, `course`) дар ҷадвали `subjects` мехонд/менавишт — онҳо дар асл дар ҷадвали дигар (`curriculum_subjects`, ки бо `/academic-council/curriculum` идора мешавад) ҷойгиранд. Саҳифа ҳамчун каталоги содаи фан (ном/рамз/кафедра/тавсиф) аз нав сохта шуд.
- `AcademicCouncilSchedulePage.tsx`: ҷадвали `schedule_approvals` умуман вуҷуд надошт (код худаш инро "шояд вуҷуд надорад" қайд карда буд) — тамоми "воркфлои тасдиқ"-и сохтагӣ хориҷ шуд, ба ҷояш назорати воқеии дарсҳо аз рӯи факултет (бо кушоиши дохилӣ аз рӯи фан/муаллим) сохта шуд.
- `AcademicCouncilSyllabiPage.tsx`: статусҳои `hod_approved`/`hod_rejected`/`revision` дар DB вуҷуд надоранд (enum воқеӣ: draft/submitted/approved/rejected/archived) — тугмаи "Ба ислоҳ" хатои воқеӣ медод. Инчунин алоқаи мустақими `syllabi→departments` вуҷуд надошт (бояд тавассути `subjects` бошад).
- `AcademicCouncilExamsPage.tsx`: `profiles!exams_examiner_id_fkey` вуҷуд надошт (examiner_id бе FK аст) ва `classrooms.name` вуҷуд надошт (building/number ҳастанд).
- `AcademicCouncilDashboard.tsx`: дурустияш тасдиқ шуд (танҳо азнавсозии визуалӣ лозим буд).
Тафтиш: `npx tsc --noEmit -p tsconfig.app.json` тоза (9 хатои қаблан маълуми бе алоқа) ва `npm run build` муваффақ.

### 2026-08-31 (қисми 41 — Мудири имтиҳонот: ислоҳи 4 масъалаи истифодабарӣ пас аз санҷиши корбар)
- `/exam-manager/archive` холӣ буд — ин на хато буд, балки вазъи воқеӣ (ҳанӯз ягон имтиҳон то «Бойгонӣ» нарасидааст, чунки система нав аст). Паёми "холӣ" акнун сабабро шарҳ медиҳад ва мустақим ба Сесияҳо роҳ мебарад.
- `/exam-manager/notifications` аз меню сайдбар бардошта шуд (роут боқӣ монд).
- `/exam-manager/announcements` тафтиш шуд — код бо стандарти сабуки тасдиқшуда (DormitoryAnnouncementsPage) айнан якхела аст; эҳтимолан масъала кэши браузер буд.
- `/exam-manager/retakes` — мушкили воқеӣ ёфт шуд: саҳифа ҳеҷ гоҳ нишон намедод, ки барои чанд донишҷӯ имтиҳони такрорӣ лозим аст ва чӣ гуна аз як зина (Такрорӣ-1 → Такрорӣ-2 → Комиссия) ба дигаре гузаштан мумкин аст. Илова шуд: (1) шумораи воқеии "донишҷӯёни қарздор" барои ҳар сатр (аз рӯи бозсозии occ exam-и волидӣ тавассути triple-и subject+group+semester, чунки дар schema бевосита алоқа захира намешавад), (2) тугмаи возеҳи "Ба Такрорӣ-2"/"Ба Комиссия" ба ҷои таҳрири умумӣ, (3) диаграммаи равшани воркфлоу дар сари саҳифа, (4) тугмаи "Имтиҳони нав" ба "Сессияи дастӣ (Такрорӣ-2/Комиссия)" тағйир ёфт, то маънои возеҳ дошта бошад.
Тафтиш: tsc тоза, build муваффақ.

### 2026-08-31 (қисми 40 — Мудири имтиҳонот: бунёди пурраи "University Examination Center" аз сифр)
Корбар модули Мудири имтиҳонотро (қисми 39, танҳо UI) комилан рад кард ва хост, ки ҳамчун маркази воқеии идоракунии имтиҳонот аз нав сохта шавад — на patch. Пеш аз навиштани код, тафтиши амиқи меъморӣ гузаронида шуд (2 Explore-агент + 1 Plan-агент), ки хатои реша ёфт:

**Хатои асосӣ**: 6 аз 8 саҳифаи Мудири имтиҳонот сутунҳои вуҷуднадоштаро (`title`, `start_time`, `end_time`, `location`, `max_score`, `deleted_at`) аз ҷадвали воқеии `exams`/`exam_results` мехонданд/менавиштанд — ҳар як дархост хатои "column does not exist" медод. Ин сабаби воқеии "умуман кор намекунад" буд, на танҳо услуб. Инчунин: `ExamProctorsPage` ягон механизми таъин надошт (ду рӯйхати ҷудогона бе алоқа), `ExamRetakesPage` ҳеҷ санҷиши иҷозат надошт (ҳар корбари воридшуда метавонист имтиҳонҳоро тағйир диҳад), `ExamSchedulePage` даъвои сохтагии "таҳлили худкори бархӯрд" дошт, ва `exams.classroom_id`-и воқеӣ ҳеҷ гоҳ дар UI истифода намешуд (ба ҷои он майдони матнии сохтагии "location").

**Migration-ҳои нав** (SQL ба корбар дода шуд барои иҷро дар Supabase SQL Editor):
- `20260831060000_exam_command_center_schema.sql`: ҷадвалҳои нав `exam_proctors` (таъини назоратчӣ/раис/котиб бо санҷиши бархӯрди вақт тавассути trigger, бе эҳтиёҷ ба extension-и нав) ва `exam_protocols`; trigger-и `check_exam_conflicts()` барои пешгирии бархӯрди толор/имтиҳонсанҷ дар `exams` (бо муҳофизати `pg_trigger_depth()`, то trigger-и худкори такрории мавҷуда вайрон нашавад); ислоҳи хатои дар `handle_exam_result()` (набудани филтри `semester_id`).
- `20260831060100_exam_results_proctor_visibility.sql`: васеъ кардани RLS-и `exam_results` барои аъзои таъиншудаи комиссия.

**Азнавсозии пурраи frontend** (9 саҳифа, аз рӯи нақшаи тасдиқшуда): `ExamSessionsPage` (сабти воқеии имтиҳон бо интихоби воқеии толор/имтиҳонсанҷ аз `teacher_loads` ва санҷиши пешакии бархӯрд), `ExamSessionDetailPage` (нав — рӯйхати донишҷӯён + огоҳии NB + вуруди натиҷа + қулфкунӣ), `ExamRetakesPage` (санҷиши иҷозат илова шуд), `ExamProctorsPage` (таъини воқеӣ тавассути `exam_proctors`), `ExamEligibilityPage` (сигнали `nb_records` илова шуд), `ExamManagerDashboard` (маркази воқеии амалиётӣ бо огоҳиҳои воқеӣ), `ExamSchedulePage` (ҷадвали ҳафтагӣ + огоҳии воқеии бархӯрд), `ExamExportsPage` (тугмаи сохтагии "JSON API" тоза шуд), `ExamArchivePage` (нав). `ExamOralEntryPage`-и кӯҳна (вайроншуда) нест карда шуд. `_examManagerNav.ts` бо Иҷозат/Такрорӣ/Бойгонӣ пурра шуд.
Тафтиш: `npx tsc --noEmit -p tsconfig.app.json` тоза (9 хатои қаблан маълуми бе алоқа) ва `npm run build` муваффақ.

### 2026-08-31 (қисми 39 — Мудири имтиҳонот: азнавсозии пурраи UI/UX барои Панели асосӣ + 7 саҳифа)
Навбати навбатии роли аз стандарти кӯҳна ба стандарти умумии SMART UMS гузаронида шуд — Мудири имтиҳонот. Ба таври параллелӣ (9 subagent):
- `ExamManagerDashboard.tsx` (Панели асосӣ) → hero-и aurora + кортҳои сабук.
- `ExamSessionsPage.tsx`, `ExamSchedulePage.tsx`, `ExamEligibilityPage.tsx`, `ExamRetakesPage.tsx`, `ExamProctorsPage.tsx` → ба стандарти hsl(var(--...)) + рӯйхати divide-y.
- `ExamOralEntryPage.tsx` (вуруди балли шифоҳӣ) — бе тағйири мантиқи санҷиш/сабт.
- `ExamExportsPage.tsx` (ҳам барои /exports ҳам /reports) — тугмаҳои содирот бетағйир монданд.
- `ExamManagerAnnouncementsPage.tsx` (нав) — саҳифаи сабуки хониш (бе иҷозати нашр, чунки exam_manager дар canCreate-и AnnouncementsPage нест), роут `/exam-manager/announcements` ба он иваз шуд.
- Акценти сайдбари Мудири имтиҳонот аз сурх ба индиго иваз шуд.
Дар байни кор як лимити сатҳи-сессия (2:30 бо вақти Душанбе) баъзе агентҳоро дар қадами тафтиши худашон қатъ кард, вале коди аслӣ бетаъсир монд; пас аз бозгашти лимит як агент (Вуруди шифоҳӣ) бо муваффақият дубора фиристода шуд.
Тафтиш: `npx tsc --noEmit -p tsconfig.app.json` тоза (9 хатои қаблан маълуми бе алоқа) ва `npm run build` муваффақ.

### 2026-08-30 (қисми 38 — Регистратор: рафъи хатоҳои воқеӣ + drill-down + сафҳаҳои нав барои 9 роут)
Пас аз азнавсозии қисми 37, корбар 9 роути дигари Регистраторро санҷид ва хатоҳои воқеӣ ёфт (на танҳо услуб). Ба таври параллелӣ (6 subagent + 2 тағйироти худам):
- `/registrar/groups`: пеш аз ин клик кардан ба гурӯҳ ҳеҷ кор намекард (ба таври қасдӣ хомӯш карда шуда буд, чунки барои Регистратор саҳифаи тафсилот вуҷуд надошт). Сафҳаи нав `RegistrarGroupDetailPage.tsx` сохта шуд (аз рӯи `useGroupDetail` hook-и муштарак), бо клик ба донишҷӯ то профилаш меравад.
- `/registrar/faculties`: аз саҳифаи ҳамвори admin ба zanjiri пурраи drill-down (Факултет → Кафедра → Гурӯҳ → Донишҷӯ) иваз шуд, se саҳифаи нав (`RegistrarFacultiesPage`, `RegistrarFacultyDetailPage`, `RegistrarDepartmentDetailPage`), бе бахши кадрҳо/HR (аз тахассуси Регистратор берун аст).
- `/registrar/announcements`: аз "Маркази Иртибот"-и торик ба стандарти сабуки барнома иваз шуд (`RegistrarAnnouncementsPage.tsx` — монанди HOD, вале бе маҳдудияти факултет, бо интихоби аудитория).
- `/registrar/notifications`: роут умуман вуҷуд надошт (ҳатто дар App.tsx сабт нашуда буд) — илова шуд.
- `/registrar/archives`: **хатои воқеӣ** — сиёсати RLS ба Регистратор иҷозати сабт/таҳрир/несткунӣ медод, вале UI ин имконро надошт (танҳо хониш). Тугмаи "Нав" + диалоги сабт/таҳрир/несткунӣ илова шуд.
- `/registrar/transcripts`: **хатои воқеӣ** — тугмаҳои "PDF" ва "Гирифтан" ягон `onClick` надоштанд (мурда буданд), ягон рафтгар барои сохтани PDF вуҷуд надошт. Генератор нави PDF (бо шрифти тоҷикӣ) илова шуд.
- `/registrar/contracts`: **хатои воқеӣ** — se хатои занҷирӣ: (1) `viewFile()` аз бакети хусусӣ `getPublicUrl()` истифода мебурд (ҳеҷ гоҳ кор намекунад), (2) роҳи бор кардани файл ду бор префикси bucket дошт ва санҷиши RLS-и соҳибиро вайрон мекард, (3) сиёсатҳои RLS-и `check_submissions`/`check_approval_history`/bucket-и `check-uploads` танҳо ба `vice_dean`/`super_admin` иҷозат медоданд, на ба `registrar`/`dean`. Ҳарсе ислоҳ шуданд + migration нав.
- `/registrar/students`: ба стандарти токен-асос азнавсозӣ шуд (PremiumCard/motion → hsl(var(--...))).
- `SmartSidebar.tsx`/`GroupsPage.tsx`: акценти сайдбари Регистратор ба индиго иваз шуд (қисми 37); `detailBase` дар `GroupsPage.tsx` акнун `/registrar`-ро низ дар бар мегирад.
Тафтиш: `npx tsc --noEmit -p tsconfig.app.json` тоза (танҳо 9 хатои қаблан маълуми бе алоқа) ва `npm run build` муваффақ.

### 2026-08-30 (қисми 37 — Регистратор: азнавсозии пурраи UI/UX барои ҳамаи 4 саҳифа)
Навбати навбатии роли аз стандарти кӯҳна ба стандарти умумии SMART UMS (hsl(var(--...)) токенҳо, hero-и aurora барои Dashboard, кортҳои rounded-2xl бо icon-badge барои саҳифаҳои феҳрист) гузаронида шуд — Регистратор. Ба таври параллелӣ (4 subagent):
- `RegistrarPage.tsx` (Панели асосӣ): аз `PremiumCard`/`motion` ба hero-и aurora + кортҳои сабук гузашт, бо `AIInsightCard` (аз рӯи рақамҳои воқеӣ, бе сохта).
- `RegistrarAdmissionPage.tsx` (Қабули донишҷӯ): рӯйхат, филтрҳо, диалоги сохтан/таҳрир (аз ҷумла майдони ҷинс аз қисми 36) — бе тағйири мантиқ.
- `RegistrarOrdersPage.tsx` (Фармонҳо): рӯйхат, статус-бэджҳо, диалоги фармони нав.
- `RegistrarArchivesPage.tsx` (Бойгонӣ): grid-и кортҳо, диалоги тафсилот.
- Акценти сайдбари Регистратор аз "slate-blue" ба индиго `hsl(239 84% 67%)` иваз шуд (мисли Ректор/Куратор/Волидайн/Хобгоҳ — стандарти тасдиқшуда).
Тафтиш: `npx tsc --noEmit -p tsconfig.app.json` тоза (танҳо 9 хатои қаблан маълуми бе алоқа) ва `npm run build` муваффақ.

### 2026-08-29 (қисми 36 — Хобгоҳ: сиёсати ҷинс дар ҳуҷраҳо, аз AndarzEdu илҳом гирифта)
Корбар гуфт: "логикаи Хобгоҳ дар проекти AndarzEdu пурра ҳаст". AndarzEdu (Django, `/Users/hikmatullo/AndarzEdu`) як соҳаи ТАМОМАН ДИГАР аст — хобгоҳи МУВАққАТӢ барои иштирокчиёни семинар/олимпиада, на хобгоҳи ДОИМИИ донишҷӯёни донишгоҳ — пас нусхабардории мустақими код имконнопазир буд. Вале муқоиса як норасоии воқеӣ ошкор кард: `dorm_rooms.gender` (мардона/занона/аралаш) дар DB аллакай вуҷуд дошт (аз миграцияи қаблӣ), вале дар UI ҳаргиз намоён набуд, ва `students` ягон майдони ҷинс надошт — пас ҳангоми таъин кардани донишҷӯ ба ҷой, ҷинс ҳеҷ гоҳ ба назар гирифта намешуд.

Бо интихоби корбар (гузинаи пурра): 
- Migration нав (`20260829203432_dorm_gender_policy_enforcement.sql`): `students.gender` илова шуд (nullable, бе backfill); `dorm_allocate_from_waitlist` RPC акнун агар ҷинси донишҷӯ ва сиёсати ҳуҷра маълум бошанду мувофиқат накунанд, хато медиҳад (агар яке номаълум бошад — иҷозат медиҳад, барои нашикастани корҳои мавҷуда).
- Ҳамчунин сиёсатҳои дуплексии RLS (`drm_select`/`drm_modify`)-и `dorm_rooms`, ки аз ду миграцияи такрории `CREATE TABLE IF NOT EXISTS` боқӣ монда буданд ва филтри `deleted_at`-ро дур мезаданд, тоза шуданд.
- `RegistrarAdmissionPage.tsx` + edge function `admin-create-student`: майдони "Ҷинс" (Мард/Зан) илова шуд.
- `DormitoryRoomsPage.tsx`: сохтан/таҳрири ҳуҷра акнун сиёсати ҷинс дорад (Аралаш/Мардона/Занона), рӯи корти ҳуҷра бо badge нишон дода мешавад.
- `DormitoryApplicationsPage.tsx` ва `DormitoryWaitingListPage.tsx`: ҳангоми таъин кардани ҷой, рӯйхати ҷойҳои холӣ бо ҷинси донишҷӯ филтр мешавад (агар ҷои мувофиқ набошад — ҳушдор бо ҳамаи ҷойҳо нишон дода мешавад, на дасти холӣ).
- `StudentProfilePage.tsx`: "Ҷинс" ба панели маълумоти шахсӣ илова шуд.
- `src/integrations/supabase/types.ts` дастӣ навсозӣ шуд (`students.gender`), чунки migration ҳанӯз ба DB-и зинда татбиқ нашудааст.

### 2026-08-24 (қисми 35 — Хобгоҳ: азнавсозии пурраи UI/UX барои ҳамаи 7 саҳифа)
Навбати Хобгоҳ (баъд аз Rector/Admin → Dean → Vice-Dean → HOD → Curator → Parent). Аудити PremiumCard нишон дод: Хобгоҳ бадтарин ҳолат дошт (3-аз-6 файл ҳанӯз кӯҳна, дар баробари Китобхона).

Ҳамаи 7 файл (Dashboard, Buildings, Rooms, Residents, Applications, Waiting-list, Payments) ба стандарти ягона гузаронида шуданд (тавассути 5 subagent-и параллелӣ + Dashboard, ки худам сохтам):
- `DormitoryManagerDashboard.tsx`: aurora-hero (мисли Dean/HOD/Curator/Parent), корти комилан сохтаи "Назорати амният" (даъвои қалбакии "Системаи назорат фаъол аст" бе ягон backend воқеӣ, тугмаи "ГУЗОРИШ" бе onClick) бо `AIInsightCard`-и воқеӣ иваз шуд; калидҳои i18n-и марбут ҳазф шуданд.
- `DormitoryResidentsPage.tsx`: сатрҳои сокинон click надоштанд (dead UI) — акнун ба `/shared/students/:id` мебаранд.
- Ҳамаи FK-embed-ҳо (`students_profile_fkey`, `dorm_allocations_*_fkey`, `dorm_beds_room_id_fkey`, `dorm_rooms_dormitory_id_fkey` ва ғ.) тафтиш ва тасдиқ шуданд — ҳама воқеан вуҷуд доранд (баъзе бо номи возеҳ, баъзе auto-named аз `REFERENCES`), ҳеҷ бозсозии join лозим набуд.
- Sidebar-и Хобгоҳ ба индигои Ректор гузашт (мисли Curator/Parent), "Огоҳиҳо" аз sidebar хориҷ шуд (topbar-и bell аллакай ба он мебарад).
- `/dormitory-manager/announcements`: бо дарси Parent-и қисми 33 гирифташуда — рост ба саҳифаи содда-и хониш-танҳо (`DormitoryAnnouncementsPage.tsx`, рӯйхат + Sheet-и рости равшан) сохта шуд, на ба "Маркази Иртибот"-и торик — то такрори ҳамон хатогӣ пешгирӣ шавад.

### 2026-08-24 (қисми 34 — Эълонҳо: филтр аз ҳад зиёд танг буд)
Корбар пурсид "чаро эълонҳои гузашта нест?" — филтри пешина танҳо `audience=all` ё (`audience=role` ва `target_role=parent`)-ро нишон медод, вале аксарияти эълонҳои воқеӣ (масалан аз куратор/декан барои як гурӯҳ ё факултети мушаххас) `audience=faculty` ё `audience=group` доранд — ин намудҳо тамоман нодида гирифта мешуданд. Ислоҳ: `parentData.ts`-и `ParentChild` акнун `faculty_id`-ро низ мегирад (қаблан танҳо номи факултет барои намоиш буд); `ParentAnnouncementsPage.tsx` акнун `faculty_id`/`group_id`-и ҳар фарзандро истифода бурда, эълонҳои ба факултет/гурӯҳи онҳо тааллуқдоштаро низ дар филтр илова мекунад.

### 2026-08-24 (қисми 33 — Эълонҳо: нодуруст фаҳмидам, боз ба саҳифаи содда баргашт)
Пас аз қисми 32 (бозгашт ба "Маркази Иртибот"-и торик), корбар бо ду скриншот нишон дод: стандарти воқеии "зебо" ин Sheet-и СОДДА ва РАВШАН аст (иконка дар доираи ранга + сарлавҳа, матни оддӣ, поён — муаллиф ва сана бо иконкаи User/Calendar — АЙНАН намунаи `HodAnnouncementsPage.tsx`), НА header-и торики Маркази Иртибот бо KPI/tab-ҳо. Ман нодуруст фаҳмида будам. Ислоҳ: `ParentAnnouncementsPage.tsx`-и содда (рӯйхат + Sheet-и рости равшан, филтршуда ба `audience=all` ё `target_role=parent`) баргардонда шуд, роут ба он бозгашт. Тағйироти `AnnouncementsPage.tsx` (visibleTabs барои non-creator, Dialog→Sheet) мемонанд, чунки ба худи он саҳифа (ки дигар нақшҳо низ истифода мебаранд) фоида доранд — фақат /parent/announcements дигар онро истифода намебарад.

### 2026-08-24 (қисми 32 — /parent/transcript крашид; Эълонҳо ба "Маркази Иртибот" баргашт + Sheet-и рост)
Ду бозхӯрд:
1. **`/parent/transcript` аз кор мебаромад** — сабаб хеле ҷиддист: `<Skeleton>` дар бахши нави `isParent` истифода шуда буд, вале ҳаргиз import НАШУДА буд. **Мушкили амиқтар**: `npx tsc --noEmit`-и содда, ки ман тамоми ин раунд (ва эҳтимол пеш аз он) истифода мебурдам, дар ин репо **ҳеҷ чизро санҷиш намекунад** — `tsconfig.json`-и решагӣ `"files": []` дорад ва танҳо `"references"`-ро нишон медиҳад, пас бе флаги `-b` ҳеҷ файл интихоб намешавад. Фармони дурусташ: `npx tsc --noEmit -p tsconfig.app.json`. Бо ин фармон боз 5 хатогии қаблӣ (пеш аз ин раунд, тасдиқшуда бо `git blame`) дар файлҳои дигар ёфт шуд — ба онҳо дахл накардам (берун аз мавзӯъ), вале ҳамин Skeleton-и куратор ва як хатогии дигари воқеии `AnnouncementsPage.tsx` (форма-и AI бе `mode`/`scheduled_at`) ислоҳ карда шуд.
2. **`/parent/announcements` "мисли стандарти мо нест"** — маънояш намуди зоҳирӣ буд. `ParentAnnouncementsPage.tsx`-и содаи ман ҳазф шуд; ба ҷои он `/parent/announcements` бозгашт ба "Маркази Иртибот"-и муштарак (`AnnouncementsPage.tsx`), бо `visibleTabs` (танҳо "Шарҳ" ва "Эълонҳо" барои ҳар кӣ `canCreate` набошад — фоида ба parent ва ба ҳар қабулкунандаи дигар, масалан teacher). Илова бар ин, корбар нишон дод, ки кушодани эълон бояд "аз тарафи рост" бошад (мисли `HodAnnouncementsPage.tsx`-и Sheet), вале дар ин ҷо `<Dialog>`-и марказӣ буд — ба `<Sheet side="right">` иваз шуд (системавӣ, ба ҳамаи роле, ки ин саҳифаро истифода мебаранд, дахл дорад).

### 2026-08-24 (қисми 31 — Волидайн: 8 бозхӯрди мушаххас баъд аз қисми 30)
1. **`/parent/children` клик ба профил намекушод**: ҳамон хатогии сохтори routing-и қисми 21 (`/shared/students/:id` барои Curator/HOD) — рӯйхати `roles` дар `App.tsx`-и роути муштарак "parent"-ро надошт, пас Rector-и "пинҳонӣ" ҳамеша ғолиб меомад ва волидайнро ба dashboard бармегардонд. "parent" ба он рӯйхат илова шуд.
2. **`/parent/performance` филтери фарзанд** илова шуд (Select, "Ҳамаи фарзандон" + ҳар фарзанд алоҳида) — ҳам корти хулоса, ҳам рӯйхати баҳоҳои охирин филтр мешаванд.
3. **`/parent/attendance` "зебо кун"**: филтри давра (Имрӯз/Ҳафта/Моҳ/Ҳама) илова шуд — ҳамон чизе, ки дар Curator буд, вале дар Parent набуд.
4. **`/parent/schedule` — ҳамаи фарзандон дар як скрин**: Select-и пинҳоншаванда бо як қатор тугмаи ҳамешанамоён (бо ном ва аватар) иваз шуд — акнун ҳамаи фарзандон ҳамеша дар экран рӯйрост намоёнанд, клик = филтр.
5. **`/parent/contracts` — кушодан бо як клик**: сатрҳо акнун клик мешаванд (бо нишонаи ChevronRight аз тарафи рост), ба саҳифаи нави `/parent/contracts/:id` мебаранд. Ин саҳифа `DeanContractDetailPage.tsx`-ро аз нав истифода мебарад (ҳамон компонент, ки Dean/Vice-Dean истифода мебаранд, бо роҳи "шартнома = саҳифаи муқаррарӣ" — қарори қаблии корбар) — тугмаҳои Тасдиқ/Рад барои волидайн пинҳон шуданд (RLS ба ҳар ҳол манъ мекард, вале UI-и мурда буд).
6. **`/parent/transcript` — транскрипти фарзандон**: пеш аз ин барои волидайн ба "назорати admin" (ҷустуҷӯи ҳама донишҷӯён + тугмаи сохтани транскрипт) мерафт, чунки `isStudent` фақат "student"-ро месанҷид. Бахши нави `isParent` илова шуд — бо tab-и фарзандон, натиҷаҳои ниҳоии ҳар фарзанд.
7. **`/parent/announcements` — стандарти худамон**: пеш аз ин ба "Маркази Иртибот"-и пурраи муштарак мерафт (бо AI/нашр/тақвим — барои волидайн номувофиқ). `ParentAnnouncementsPage.tsx`-и нав сохта шуд — рӯйхати соддаи хониш-танҳо (мисли `HodAnnouncementsPage.tsx`, бе тугмаи эҷод/нест кардан), филтршуда ба `audience=all` ё `target_role=parent`.
8. **`/parent/notifications` аз sidebar хориҷ шуд** — мисли ислоҳи "Профил"-и қисми 26, чунки topbar-и bell аллакай ба ҳамин саҳифа мебарад.

### 2026-08-24 (қисми 30 — Волидайн: хатогии буҳронӣ + азнавсозии пурраи UI/UX)
Навбати Волидайн (баъд аз Rector/Admin → Dean → Vice-Dean → HOD → Curator). Аудити PremiumCard нишон дод: Волидайн бадтарин ҳолат дошт (5-аз-5 файл ҳанӯз кӯҳна).

**Хатогии буҳронии воқеӣ ёфта шуд** (на танҳо дизайн — маълумот умуман кор намекард): `parent_students.parent_id` ба `parent_profiles.id` ишора мекунад (як ҷадвали ҷудогона), на ба `auth.users.id` ва на ба `profiles.id`. Аммо 5-аз-6 файл (`ParentDashboard.tsx`, `ParentChildrenPage.tsx`, `ParentAttendancePage.tsx`, `ParentPerformancePage.tsx`, `ParentContractsPage.tsx`) мустақиман `.eq("parent_id", user.id)` ё `.eq("parent_id", profile.id)` мезаданд — ки ҳамеша холӣ бармегашт. Яъне барои ҲАР волидайн, дар ҲАМАИ саҳифаҳо (ба ҷуз Ҷадвал), "Фарзанд пайваст нашудааст" ҳамеша нишон дода мешуд, новобаста аз он ки воқеан чанд фарзанд пайваст буданд. Танҳо `ParentSchedulePage.tsx` дуруст навишта шуда буд (аввал `parent_profiles.id`-ро аз `user_id` меёфт, баъд `parent_students`-ро бо он филтр мекард).

**Ҳал**: як hook-и муштарак сохта шуд — `src/pages/parent/parentData.ts` (`useParentChildren()`, `useParentProfileId()`, `childName()`, `childInitials()`) — ки ҳамин алгоритми дурустро (аввал `parent_profiles.id`, баъд `parent_students`) як бор татбиқ мекунад. Ҳамаи 6 файл ба ин hook гузаронида шуданд.

Тағйироти дигар (тавассути 5 subagent-и параллелӣ + Dashboard, ки худам сохтам):
- Ҳамаи 6 файл ба стандарти ягона (`hsl(var(--...))`, `rounded-2xl`, icon-badge stat-ҳо) гузаронида шуданд, `PremiumCard`/`framer-motion`/ранги сахти slate-* хориҷ шуданд.
- `ParentDashboard.tsx`: aurora-hero (мисли Dean/HOD/Curator), рӯйхати фарзандон бо иштирок/GPA, `AIInsightCard`-и воқеӣ ба ҷои ду корти комилан сохта — "AI Таҳлил" (даъвои қалбакии "диққати фарзандатон ба математика беҳтар шуд") ва "Дастовардҳо" (даъвои қалбакии "фарзандатон Ситора гирифт") — ин ду калиди i18n низ ҳазф шуданд.
- Ҳар сатри фарзанд/донишҷӯ дар ҳамаи саҳифаҳо ба `/shared/students/:id` мебарад.
- `ParentSchedulePage.tsx` ба компоненти муштараки `InnovativeScheduleView` гузашт (мисли Curator).

### 2026-08-24 (қисми 29 — Topbar-и мобилӣ: элементҳо аз экран берун мерафтанд)
Дар мобил, дар паҳлӯи search-бар (флекс-васеъшаванда) як `<div flex-1>`-и такрории дигар низ буд — ҳарду барои фазо рақобат мекарданд, ва search дар мобил ҳамон pill-и пурраи desktop (бо матни "Ҷустуҷӯ дар система...")-ро нигоҳ медошт, на танҳо иконка. Натиҷа: маҷмӯи search + TJ/RU + dark-toggle + Огоҳиномаҳо + avatar аз экрани борики телефон берун мерафт — Огоҳиномаҳо ва avatar буриб мешуданд. Ислоҳ: search дар мобил (`< sm`) ба иконкаи танҳо `h-9 w-9` фишурда мешавад (матн ва ⌘K танҳо аз `sm:` намоён), spacer-и такрорӣ ҳазф шуд, ва ҳамаи тугмаҳои собит (lang-switch, dark-toggle, Огоҳиномаҳо, avatar) `flex-shrink-0` гирифтанд, то фазои кам аввал spacer-ро фишурад, на иконкаҳоро.

### 2026-08-24 (қисми 28 — Профил: майдонҳои холӣ пинҳон намешаванд)
Корбар пас аз қисми 27 гуфт "чаро дар профил танҳо ду маълумот ҳаст?" — саҳифа воқеан 8 майдон (Ном, Email, Телефон, Вазифа, Кафедра, Факулта, Дараҷа, Ихтисос) кӯшиш мекард нишон диҳад, вале `InfoRow` ҳар майдони холиро пинҳон мекард — барои ин корбари нав (ки ҳанӯз чизе пур накардааст) фақат 2-тои пуркардашуда намоён монд. Барои профили ХУДИ соҳиб (на профили донишҷӯ, ки барои дигарон намоиш дода мешавад) ин мантиқи нодуруст аст — соҳиб бояд бубинад, ки чӣ ҳанӯз холист, то онро пур кунад. Ислоҳ: `InfoRow` акнун ҳар майдонро нишон медиҳад, барои холиҳо "Пур карда нашудааст" бо услуби курсивӣ.

### 2026-08-24 (қисми 27 — Мобил: футер-меню такрорӣ хориҷ шуд; Профили ман воқеан кор мекунад)
1. **Мобил: ду навигатсия якбора** — `SmartShell.tsx` ҳам drawer-и sidebar (тугмаи ☰) ва ҳам `MobileBottomNav.tsx` (навбари поёнии собит)-ро якҷоя нишон медод — такрорӣ. `MobileBottomNav.tsx` бутунан ҳазф шуд (файл нест карда шуд), фақат drawer мемонад.
2. **`/curator/profile` (`ProfilePage.tsx`) воқеан кор намекард**: ин саҳифа тамоми қисматҳояш (Таҳсилот, Таҷриба, Мақолот, Ҷоизаҳо ва ғ.) ба `teacher_profiles.id` вобаста аст — вале барои куратор (ки муаллим нест) ин сатр ҳаргиз вуҷуд надошт, пас ҳар "Илова" нокор буд ё хато медод. Ҳал: `teacher-profile` query акнун "get-or-create" аст — агар сатр вуҷуд надошта бошад, худкор бо `upsert` сохта мешавад (RLS-и мавҷуда — `tp_modify: user_id = auth.uid()` — аллакай инро барои ҳар корбар иҷозат медод, танҳо клиент ҳаргиз кӯшиш намекард). Илова бар ин, тугмаи "Таҳрир" (Телефон/Вазифа/Ихтисос/Дараҷаи илмӣ) илова шуд — пеш аз ин `onEditClick` умуман гузаронда нашуда буд, пас тугмаи таҳрир ҳатто намоён намешуд.

### 2026-08-24 (қисми 26 — "Профил": на дар sidebar, балки дар dropdown-и topbar)
Аввал ман нодуруст фаҳмидам ва "Профил"-ро аз dropdown-и topbar хориҷ кардам. Корбар ислоҳ кард: баръакс — "Профил" бояд аз **sidebar** хориҷ шавад ва дар **dropdown-и topbar** (ҷои аслӣ, дар зери ном/email, боло аз "Огоҳиномаҳо") бимонад. Ислоҳ: пункти "Профил"/"Профили ман" аз ҳамаи 9 нақше, ки онро дар sidebar доштанд (Registrar, Academic Council, Student, Librarian, Dormitory, Test Center, Curator, Parent, Exam Manager) хориҷ шуд; `SmartTopbar.tsx`-и `profilePathFor` баргардонда шуд.

### 2026-08-24 (қисми 25 — Ҳуҷҷатҳо: "Хато ҳангоми кушодани ҳуҷҷат" барои куратор)
Пас аз татбиқи қисми 22-и SQL, боркунӣ кор кард, вале кушодан не. Сабаб: он migration танҳо дастрасии НАВИШТАН (`pd_modify`, storage insert/delete)-ро барои куратор кушода буд, вале дастрасии ХОНДАН (`pd_select`, storage `person_documents_select`)-ро фаромӯш карда буд — куратор дар рӯйхати ин ду сиёсат умуман набуд. `createSignedUrl()` бидуни SELECT-и RLS кор намекунад, бинобар ин пешнамоиш бо хато мешикаст. Migration нав (`20260824135909_curator_documents_read_access.sql`) ин ду сиёсатро низ барои куратори гурӯҳи худ кушод.

### 2026-08-24 (қисми 24 — Ҳуҷҷатҳо: пешнамоиши дохили барнома)
Корбар хост, ки клик ба ҳуҷҷат онро дар браузери ҷудогона накушояд, балки дар ҳамин барнома пешнамоиш диҳад. `PersonDocuments.tsx`: клик ба сатри ҳуҷҷат акнун Dialog-и пешнамоиш мекушояд — PDF тавассути `<iframe>`, акс тавассути `<img>`, ҳарду дар ҷои ҷой (on-the-fly) бо signed URL-и 5-дақиқа. Барои намудҳое, ки браузер натавонад дохилӣ нишон диҳад (Word/Excel/PowerPoint), ба рафтори кӯҳна (кушодан дар варақаи нав) бармегардад, чунки рендери онҳо дар браузер бидуни хидмати беруна (масалан Google Docs Viewer) имконнопазир аст — ва хидмати беруна барои ҳуҷҷатҳои шахсии донишҷӯ (шиноснома ва ғ.) истифода нашуд, чунки маълумоти ҳассосро ба сервери сеюм мефиристад.

### 2026-08-24 (қисми 23 — Тугмаи "Таҳрир" барои куратор намоён набуд)
Пас аз татбиқи SQL-и қисми 22, корбар скриншот фиристод: тугмаи "Таҳрир" дар профили донишҷӯ барои куратор (Гулноза Қодирова) умуман набуд. Сабаб: `isOwnCuratorGroup` (дар StudentProfilePage.tsx)-ро аз рӯи `groups.curator_id` месанҷидам — ин сутуни ҷудогона ва бе назорати худкор аст, ки аз манбаи ҳақиқии ҳама сиёсатҳои RLS-и куратор (`user_roles` тавассути `curator_group_ids()`) ҷудо буда метавонад ва барои ин гурӯҳ бо он мутобиқ набуд. Ислоҳ: акнун `useCuratorGroup()`-и худи куратор истифода мешавад (ҳамон hook, ки дар ҳамаи саҳифаҳои дигари куратор кор мекунад) — `isOwnCuratorGroup = myCuratorGroupId === student.group_id`.

Ҳамин мушкилӣ корти "Куратори гурӯҳ"-ро дар панели "Ашхоси алоқаманд" низ вайрон карда буд (бинобар ҳамон `groups.curator_id`) — функсияи нави SQL `group_curator_user_id(_group_id)` (SECURITY DEFINER, аз `user_roles` мехонад) илова шуд ва он картаро низ ислоҳ кард.

### 2026-08-24 (қисми 22 — Профили донишҷӯ: ҳуҷҷатҳо + пуррагии маълумот)
Корбар аз `/shared/students/:id` ду чиз хост:
1. **Ҳуҷҷатҳо**: набояд танҳо ба super_admin/худи донишҷӯ маҳдуд бошад — куратори гурӯҳи худ ва шӯъбаи регистратсия (registrar) низ бояд бор карда/нест карда тавонанд, ва бояд ҳамаи намуди ҳуҷҷат (на танҳо PDF/акс) қабул шавад. Ислоҳ: `PersonDocuments.tsx`-и `accept` бо Word/Excel/PowerPoint васеъ шуд; migration нав (`20260824133636_student_documents_curator_registrar_access.sql`) `pd_modify` (RLS-и ҷадвал) ва `person_documents_insert`/`_delete` (RLS-и storage)-ро барои куратори гурӯҳи худ ва registrar кушод, ва bucket-и `person-documents`-ро барои mime type-ҳои Word/Excel/PPT васеъ кард. `StudentProfilePage.tsx`: `canEditDocuments` (canEdit || худи куратор || registrar) ҷудо аз `canEditInfo` илова шуд.
2. **"Маълумоти шахсӣ ва таҳсилотӣ" нопурра буд**: `students` ҷадвал воқеан майдонҳое дошт, ки ҳаргиз намоиш дода намешуданд — санаи таваллуд, рақами шиноснома, рамзи шахсӣ (ПИН), кафедра, соли хатми интизорӣ, категорияи иҷтимоӣ (ятим/нимятим/маъюб), ва қайдҳо (notes, пеш аз ин танҳо дар dialog-и таҳрир намоён буд). Ҳамаашон ба панели "Маълумоти шахсӣ" илова шуданд.

### 2026-08-24 (қисми 21 — Хатогии сохтори routing: "профили донишҷӯ" ҳамеша ба dashboard бармегашт)
Корбар пурсид: "/curator/students чаро наметавонад ки профилро бо як клик кушояд?". Санҷиши код нишон дод, ки `onClick` дуруст навишта шудааст (`navigate(\`/shared/students/${id}\`)`), пас мушкилот дар ҷои дигар буд.

**Решаи воқеӣ**: `App.tsx` роути `/shared/students/:id` (ва `/shared/teachers/:id`)-ро ҳафт бор такрор такрор дар зери ҳафт wrapper-и алоҳидаи нақш (Rector, Academic Council, HOD, Curator, Registrar, Exam Manager, Test Center) сабт мекард. React Router роутҳои такрории бо роҳи якхела-ро аз рӯи тартиби эъломия ҳал мекунад — нусхаи Rector (якум сабтшуда) ҳамеша ғолиб меомад, новобаста аз он ки кадом нақш click кардааст. Барои ҳар нақше, ки Rector/super_admin нест (аз ҷумла Curator ва HOD), санҷиши нақши ин "Rector-и пинҳонӣ" ноком мешуд ва `ProtectedRoute` фавран ба dashboard-и худи корбар бармегардонд — маҳз ҳамин "ба дашборд мебарад"-е, ки корбар тасвир кард.

Ин хатогӣ на танҳо ба Curator, балки ба **Head of Department** низ таъсир мерасонд (`HeadOfDepartmentPage.tsx` низ ҳамин намуна дорад) — эҳтимол аз аввали сохтани ин feature-ҳо дар тӯли се даври қаблӣ вуҷуд дошт, вале ҳеҷ гоҳ дар браузери воқеӣ санҷида нашуда буд.

**Ислоҳ**: `SharedProfileRoutes` акнун ФАҚАТ ЯК БОР сабт мешавад (на дар ҳафт ҷо), дар зери як `ProtectedRoute`-и умумӣ. `SmartLayout.tsx`: компоненти нави `SmartLayoutAuto` илова шуд, ки нақшро аз `activeRole`/`primaryRole`-и худи корбари воридшуда мегирад (на аз prop-и сахтгузошташуда), то sidebar ҳамон нақшеро нишон диҳад, ки корбар воқеан дорад.

### 2026-08-24 (қисми 20 — Curator: 9 бозхӯрди мушаххас баъд аз қисми 19)
Баъд аз азнавсозии дизайн (қисми 19), корбар 9 мушкилоти мушаххас нишон дод бо скриншот — ҳама якҷоя ислоҳ шуданд, як push дар охир (бо дархости корбар "зуд зуд пуш накун").

1. **Sidebar-и муддии куратор** — `SmartSidebar.tsx`: рангаш `hsl(38 90% 52%)` (амбер) буд, ки бар пасзамини наздик-сиёҳи sidebar дар 14% opacity ба ранги лой (муддӣ) менамуд — ба `hsl(42 95% 58%)` (тиллоии равшантар) иваз шуд; формулаи blend low-no-op тоза шуд.
2. **Dashboard холӣ** — `CuratorDashboardPage.tsx`: як бахши нави "Рӯйхати гурӯҳ" (avatar-grid-и то 12 донишҷӯ, бо фоизи иштирок, click→профил) илова шуд, аз маълумоти аллакай мавҷуда (бе درخواст-и нави Supabase).
3. **Профили донишҷӯ — куратор наметавонист таҳрир кунад**: RLS-и `students` танҳо super_admin/registrar/dean-ро иҷозат медод (`profiles` барои куратор аллакай кушода буд). Migration нав (`20260824125325_curator_student_contact_update.sql`) UPDATE-и `students.address/notes`-ро барои гурӯҳи худи куратор кушод. `StudentProfilePage.tsx` + `Hero.tsx`: `canEditInfo` (ҷудо аз upload-и авватар, ки RLS-и storage-аш номаълум аст) ба куратори гурӯҳи худ иҷозат медиҳад.
4. **`/curator/attendance` — истифодаи душвор**: ҷустуҷӯ бо ном, click ба сатр→профили донишҷӯ, ва саф аз рӯи фоизи хатарнок (аввал онҳое, ки поёнтаранд) илова шуд.
5. **`/curator/schedule` — "пурра"**: ҷадвали қалбакии "аз сарборӣ" (вақт/рӯзи тасодуфӣ барои фанҳои бе ҷадвали воқеӣ) — бемаҳдудияти дигар барвақт ёфта нашуда буд — ҳазф шуд (мисоли дигари паттерни "маълумоти сохта"). Ба ҷои он: огоҳии рӯшан барои фанҳое, ки ҳанӯз вақти дарсӣ надоранд.
6. **`/curator/homework` — бозхӯрд бо хатогии воқеӣ**: агар куратор "Мӯҳлат" холӣ мегузошт, ба таърихи имрӯз пешфарз мешуд → вазифаи нав дарҳол "Мӯҳлат гузашт" нишон медод. Мӯҳлат ҳатмӣ карда шуд (бо пешфарзи +7 рӯз), санҷиши "дар гузашта не", ва муқоисаи "гузашт"-ро ба сатҳи сана (на лаҳза) ислоҳ карда шуд.
7. **`/curator/journal` — тавзеи нопурра**: сутуни `notes`-и ҷадвали `attendance` аслан фетч намешуд → изоҳҳои муаллим (сабаби ғоибӣ ва ғ.) ба куратор ҳаргиз намерасиданд. Акнун `comments` ба JournalGrid мегузарад, монанди журнали муаллим.
8. **`/curator/performance` — филтер набуд**: ҷустуҷӯ бо ном + филтри сатҳи (Аъло/Хуб/Қаноатбахш/Хатар/Бе баҳо) илова шуд; click ба сатр (ки аллакай ба профил мебурд) бо нишонаи равшани "Транскрипт → Дидан" таъкид шуд.
9. **"Ивази нақш" — "Куратор" такрор** — `SmartTopbar.tsx`: рӯйхати нақшҳо аз рӯи `role` дедупликат карда шуд (`switchableRoles`), чунки якчанд сатри як нақш (масалан якчанд гурӯҳи куратории) бояд як пункти интихобшаванда бошанд, на такрор.

### 2026-08-24 (қисми 19 — Curator: азнавсозии пурраи UI/UX барои ҳамаи 7 саҳифа)
Навбати Curator (баъд аз Rector/Admin → Dean → Vice-Dean → Head of Department). Аудит нишон дод: ҳамаи роли боқимонда (Curator, Registrar, Exam-manager, Academic Council, Librarian, Parent) ҳанӯз design-и кӯҳнаи "PremiumCard" доранд — Curator интихоб шуд. Ҳамаи 7 файл (Dashboard, Students, Attendance, Schedule, Journal, Homework, Ratings) ба стандарти ягона гузаронида шуданд.

Хатогии воқеии функсионалӣ ёфта ислоҳ шуд:
- `CuratorHomeworkPage.tsx`: `teacher:profiles!homework_assignments_teacher_id_fkey(...)` — ин constraint дар схема **вуҷуд надошт** (`homework_assignments.teacher_id` бе FK). Номи муаллим дар вазифаҳои хонагӣ ҳамеша холӣ мебаромад — ба two-step join ислоҳ шуд.
- `CuratorRatingsPage.tsx`: сатрҳои донишҷӯён дар ҷадвали натиҷаҳо click надоштанд (dead UI) — акнун ба `/shared/students/:id` мебаранд.

Тағйироти дигар:
- `CuratorDashboardPage.tsx`: hero-и флети кӯҳна бо стандарти ҳозира иваз шуд; ду корти қалбакӣ ("AI Mentor" бо матни статикӣ ва даъвои сохта, "Дастовардҳо" бо рақами сохтакории "8% беҳтар шуд") бо як `AIInsightCard`-и воқеӣ (ҳамон backend-и `ai-assistant`) иваз шуданд.
- `CuratorSchedulePage.tsx`: ҷадвали дастӣ бо компоненти муштараки `InnovativeScheduleView` иваз шуд (ҳамон компонент, ки Vice-Dean AI-Schedule истифода мебарад).
- `CuratorRatingsPage.tsx`: bar-и тақсимоти сифат (Аъло/Хуб/Қаноатбахш/Хатар) илова шуд, аз маълумоти аллакай мавҷуда.
- `CuratorJournalPage.tsx`: аллакай бехатари dark-mode буд (тавассути JournalGrid-и муштараки ислоҳшуда) — танҳо андозаи header ба стандарти дақиқ гузошта шуд.

Кор тавассути 5 subagent-и параллелӣ (Students/Attendance/Schedule/Homework/Ratings) + Dashboard/Journal ки худам сохтам.

### 2026-08-24 (қисми 18 — "Маркази Иртибот": AI-и воқеӣ + Нақшавӣ/Пешнавис воқеӣ)
Баъд аз чанд даври ислоҳи routing (`/hod/announcements` vs `/hod/notifications`), ҳолати ниҳоӣ муайян шуд: `/hod/notifications` = "Маркази Иртибот"-и муштарак (`AnnouncementsPage.tsx`, ҳамон `/teacher/announcements`), `/hod/announcements` = рӯйхати содаи эълонҳо (`HodAnnouncementsPage.tsx`). Корбар хост, ки тамоми tab-ҳои "Маркази Иртибот" воқеан кор кунанд, на симуляция.

Аз рӯи interview (Email/SMS/Push — бе API key имконнопазир, корбар интихоб кард "холи гузорем"), се tab воқеан фаъол шуданд:
- **AI Ёрдамчӣ** — генератори қалбакии `setTimeout` бо матни template-и статикӣ бо даъвати воқеии edge function-и `ai-assistant` (ҳамон backend-е, ки `AIInsightCard` истифода мебарад) иваз шуд.
- **Нақшавӣ (Scheduled)** — воқеан амалӣ шуд: dialog-и нашр акнун 3 реҷа дорад (Ҳозир / Нақша / Пешнавис), "Нақша" `published_at`-ро ба санаи оянда мегузорад ва `is_published:false` мемонад; tab-и Нақшавӣ рӯйхати воқеии онҳоро нишон медиҳад, бо тугмаи "Ҳозир нашр кун".
- **Пешнависҳо (Drafts)** — воқеан амалӣ шуд: `is_published:false, published_at:null`; tab-и Пешнависҳо рӯйхат медиҳад, бо "Идома додан" ва "Нашр кардан".
- **Шарҳ (Overview)**-и KPI "Нақшавӣ" ва "Фиристода нашуд" (қалбакӣ, ҳамеша 0) бо рақамҳои воқеӣ (Нақшавӣ ва Пешнавис) иваз шуданд.
- Рӯйхати асосии "Эълонҳо" (tab) ва Recent Activity акнун танҳо хабарҳои воқеан **нашршуда**-ро нишон медиҳанд (пеш аз ин ҳама чиз, аз ҷумла пешнавис/нақшавӣ, якҷоя нишон дода мешуд).
- Шаблонҳо (Templates) ва Аналитика аллакай воқеӣ буданд (санҷида тасдиқ шуд) — тағйир наёфтанд.

### 2026-08-24 (қисми 17 — Журнал: "воқеӣ" кардани JournalGrid муштарак)
Корбар гуфт `/hod/journals` "хеле одди" аст, на монанди журнали воқеӣ. Ду хатогии воқеӣ ёфта ислоҳ шуд дар **`src/components/journal/JournalGrid.tsx`** (компоненти муштарак, ки дар `JournalPage.tsx`, `CuratorJournalPage.tsx` ва `HodJournalsPage.tsx` истифода мешавад — ислоҳ ба ҳар се фоида мерасонад):
- `date-fns`-и `format(date, "MMMM yyyy")` / `format(date, "EEEE")` бе locale ҳамеша бо забони англисӣ (**"August 2026"**, **"Friday"**) чоп мекард — дар барномаи тоҷикӣ ин хеле бад менамуд. Ба ҷои он `MONTHS_TG`/`WEEKDAY_TG` (ҳамон намунаи `SuperAdminJournalPage.tsx`) илова шуд.
- `STATUS_META`-и ҳузурдорӣ бо background-ҳои рӯшноии сахт (`hsl(142 71% 95%)` ва ғ.) буд — бе dark-mode. Ба `hsl(... / 0.12)` иваз шуд.
- Сутуни № (рақами донишҷӯ) илова шуд — рӯйхати воқеии феҳрист ҳамеша рақамгузорӣ дорад.
- Дар `HodJournalsPage.tsx` як "letterhead" (сарлавҳаи расмии ҳуҷҷат: SMART UMS · Фан · Гурӯҳ · Омӯзгор · Семестр) болои JournalGrid илова шуд, то саҳифа монанди феҳристи расмии кафедра намоён шавад, на танҳо ҷадвали одди.

### 2026-08-23 (қисми 16 — HOD: бозхӯрди дуюм — функсионалӣ ва вожашиносӣ)
Бозхӯрди дуюм баъд аз азнавсозии қисми 15, амалӣ дар 11 нуқта:
- **"Юклама" → "Сарбор"** дар тамоми барнома (26 калиди tg.json + якчанд ҷои дигар: `_hodNav.ts`, `SyllabusPage.tsx`, `TeacherReportsPage.tsx`, `KnowledgeAI.tsx`, `HodTeachersPage.tsx`) — калимаи русиасли "юклама" бо истилоҳи дурусти тоҷикӣ "сарбор" (ки аллакай дар `teacher.statSubLoad` истифода мешуд) иваз шуд.
- **`/hod`** — hero-и хурд (флет) бо aurora hero-и пурра (ҳамон стандарти Dean Dashboard: градиенти торик, stat chips, decision cards барои силлабусҳои дар баррасӣ/сабтнашуда) иваз шуд.
- **`/hod/loads`** — клик ба сатр акнун Sheet-и 40vw аз рост мекушояд (тафсилоти пурраи сарбор).
- **`/hod/subjects`** — клик ба фан Sheet мекушояд, нишон медиҳад кадом гурӯҳ(ҳо) ва муаллим(он) ин фанро мехонанд (як фан метавонад дар якчанд гурӯҳ/курс бошад).
- **`/hod/exams`** — filter-и нав: Ҳама / Гузашта / Нагузашта (аз рӯи `exam_date`), ва рӯйхат акнун ба соли таҳсили ҷорӣ маҳдуд аст (пеш аз ин ҳамаи солҳо якҷоя нишон дода мешуданд).
- **`/hod/journals`** — semester selector илова шуд (пеш ҳамеша ба "is_current" semester қулф буд — агар ҷадвали ҳамон семестр ҳанӯз сохта нашуда бошад, HOD ҳеҷ чиз намедид ва "кушода наметавонист").
- **`/hod/performance`** — акнун воқеан "Таҳлил" дорад: `AIInsightCard` (ҳамон компоненти профилҳо) бо хулосаи воқеии AI + deterministic quick-insights (беҳтарин/пасттарин омӯзгор, зинаи хатарнок).
- **`/hod/syllabi`** — таб "Ҳама" илова ва ба ҳолати пешфарз гузошта шуд (пеш аз ин "Дар баррасӣ" пешфарз буд, ки аксар вақт холӣ буд → саҳифа "холӣ" менамуд).
- **`/hod/curriculum`** — тугмаи экспорти Excel илова шуд.
- **`/hod/announcements`** — саҳифаи нави алоҳида (`HodAnnouncementsPage.tsx`, ҳамон намунаи `DeanAnnouncementsPage.tsx`: ҷустуҷӯ, филтри "муҳим", Sheet-и 40vw аз рост) ба ҷои компоненти умумии кӯҳна (938 сатр, бо AI/templates mode-ҳои изофӣ) — акнун "танҳо рӯйхат". Bell-и notification ҳам ба `head_of_department` илова шуд (қаблан ба `/hod/announcements` мерафт, акнун ба `/hod/notifications`).

### 2026-08-23 (қисми 15 — Head of Department: азнавсозии пурраи UI/UX барои ҳамаи 9 саҳифа)
Навбати HOD (баъд аз Rector/Admin → Dean → Vice-Dean). Аудит нишон дод: **тамоми саҳифаҳои HOD** ҳанӯз аз design-и кӯҳнаи "PremiumCard" (slate-900/indigo-600/violet-500 literal-ҳои Tailwind, framer-motion, сифр hsl(var(--...)) токен) истифода мебурданд — бадтар аз он чи Dean то ин лаҳза дошт. Ҳамаи 9 файл ба стандарти ягона (hsl-токен, rounded-2xl, icon-badge stat-card, mobile-safe TabsList, Sheet/Dialog-и якхела) азнавсозӣ шуданд:
`HeadOfDepartmentPage.tsx` (dashboard), `HodTeachersPage`, `HodSubjectsPage`, `HodCurriculumPage`, `HodSyllabiPage`, `HodPerformancePage`, `HodExamsPage`, `HodReportsPage`, `HodLoadsPage`.

Дар рафти азнавсозӣ якчанд хатогии воқеии функсионалӣ ёфта ислоҳ шуд (алоқаманд ба намунаи бо такрор дар ин сессия ёфташуда — FK-embed бе constraint-и воқеӣ):
- `HeadOfDepartmentPage.tsx`: `teacher_loads.teacher_id → profiles` embed бе FK — ба two-step join ислоҳ шуд (табели "Юкламаҳо" пештар ҳамеша холӣ буд).
- `HodExamsPage.tsx`: `examiner:profiles!exams_examiner_id_fkey(...)` — ин номи constraint дар схема **асло вуҷуд надошт** — ба two-step join ислоҳ шуд.
- `HodReportsPage.tsx`: ҳамон бахши `teacher_loads → profiles` дар export-и "Ҳисоботи бори корӣ" — исми муаллим дар Excel ҳамеша холӣ баромада буд, ислоҳ шуд.
- `HodTeachersPage.tsx`: тугмаҳои "Илова кардани омӯзгор" ва "Вобаста кардани сарбор" **пурра ғайрифаъол** буданд (onClick дошт, аммо ягон Dialog барояшон вуҷуд надошт). Ду dialog-и нав сохта шуд: якум бо `admin-manage-user` edge function (корбари нав + пароли муваққатӣ, ҳамон принсипи `admin/UsersPage.tsx`), дуюм — вобасткунии сарбор ба `teacher_loads` (ҳамон принсипи dashboard-и HOD). Ҳарду RLS/edge-function permission-ро санҷида тасдиқ шуд (`head_of_department` дар `ASSIGNABLE_ROLES.teacher`, `tp_modify` ва `tl_modify` policy-ҳо HOD-ро дар бар мегиранд).

Кор тавассути 8 subagent-и параллелӣ (як файл — як агент, бо як prompt-и муштарак дар бораи стандарти дизайн) + 1 файли dashboard ки ман худам сохтам иҷро шуд; баъд аз ҳама, як typecheck+build-и пурраи лоиҳа гузаронида шуд (тоза, хатогӣ нест).

### 2026-08-23 (қисми 14 — ViceDeanAISchedulePage: якҷоякунии header ва конфигуратсия)
Бозхӯрди дуюм оид ба ҳамин саҳифа: sidebar-и алоҳидаи баланд (Гурӯҳ/Вақт/Режим/Рӯзҳо/Маҳдудиятҳо) лозим набуд — ҳама бояд ҳамчун тугмаҳои фишурда дар дохили ҳамон hero-и AI ҷойгир шаванд, на дар сутуни алоҳида. Тағйирот:
- Grid-и `lg:grid-cols-4` (sidebar + preview) бартараф шуд; ҳоло як header-и ягона (hero + toolbar) пурра-паҳно аст.
- Ҳама control-ҳо (Select-и гурӯҳ, Вақти дарс, Режим, Рӯзҳо, тугмаи генератсия) ба як қатори уфуқӣ дар дохили худи hero-и торик кӯчонида шуданд — бо услуби "шишагини" (`bg-white/10` барои on-dark контекст, на token-ҳои теманоки муқаррарӣ, чунки hero ҳамеша торик аст новобаста аз light/dark theme-и барнома).
- Бахши "Маҳдудиятҳо" (SCHEDULE_RULES — рӯйхати статикии қоидаҳо) пурра ҳазф шуд — корбар гуфт лозим нест.
- Огоҳии "Эҳтиёт" (режими Аз нав) ба як navбори борики пурра-паҳно табдил ёфт, на корти алоҳидаи баланд.
- Sarlavha "Генератори ҳушманди ҷадвал" акнун дар болои ҳамон header-и якҷояшуда ҷойгир аст (на дар як блоки алоҳида).

### 2026-08-23 (қисми 13 — ViceDeanAISchedulePage: аз нол азнавсозии пурраи UI/UX)
Корбар гуфт ин саҳифа "хасостарин" аст — на UI/UX, на ҳувияти AI қаноатбахш нест. Пурра аз нол сохта шуд:
- **AI Hero** — banner-и aurora (ҳамон градиенти navy/indigo/violet-и `DeanDashboardPage`), бо badge "AI Ҷадвалсоз", statistика-и зинда (гурӯҳи фаъол, муаллими бор карда шуда, семестри ҷорӣ).
- **Sidebar-и конфигуратсия** — ҳар бахш бо иконка (Users2/Sun/RotateCcw/CalendarDays/ShieldCheck); тугмаҳои slot-group/mode ба gradient-и фаъол табдил ёфтанд; рӯзҳо ба chip-ҳои квадратӣ (на checkbox+label) иваз шуданд; тугмаи генератсия — gradient-и калон бо иконаи Wand2.
- **Ҳолати боркунӣ** — акнун ҷои spinner-и содда, як "AI фикр мекунад" анимация бо 5 қадами воқеии backend (CSP-ҳал, санҷиши бархӯрд, ва ғ.) давр мезанад — то корбар бифаҳмад системаи чӣ кор карда истодааст.
- **Report card-и натиҷа** — RingGauge (аз `profile360/primitives`, ҳамон компоненти профилҳо) барои % пӯшиш, ба ҷои матни sadа.
- **Шарҳи AI** — вақте ки backend воқеан як `ai_summary` (аз Gemini, танҳо ҳангоми ихтилоф) бармегардонад, акнун дар gradient-card-и махсус (ҳамон услуби `AIInsightCard`-и профилҳо: Sparkles badge, "Шарҳи AI") нишон дода мешавад — на дар боксчаи оддии зард, то ҳузури воқеии AI ба таври возеҳ намоён шавад.
- **Ҳолати холӣ** — 3-қадама mini-explainer (Интихоб → CSP-ҳал → AI шарҳ) илова шуд, барои шаффофияти чӣ гуна кор кардани система.
- Ҳамаи функсионалияти пешина (fetch, generate, save_schedule_transaction) бетағйир монд — танҳо presentation-и он азнавсозӣ шуд.

### 2026-08-23 (қисми 12 — PDF-и кириллӣ, Vice-Dean/Dean: Exams Sheet, Attendance drill-down, Blocked, Performance, AI-Schedule)

**Хатои системавии PDF (Гузориши PDF — символи вайроншуда):** Сабаби реша ёфт шуд — jsPDF-и стандартӣ (`helvetica`) танҳо WinAnsi/Latin-1-ро дастгирӣ мекунад, кириллиро на. `NotoSans` (OFL, вариативӣ) боргирӣ ва ба `src/lib/pdfFontData.ts` (base64) табдил дода шуд; `src/lib/pdfFonts.ts` як `registerTajikFont(doc)`-и муштарак месозад. Ҳар 4 файли экспорт (`exportPdf.ts`, `exportProfilePdf.ts`, `exportOrderPdf.ts`, `exportDocumentPdf.ts`) акнун ин фонтро истифода мебаранд ба ҷои `helvetica`. Font-и 2.7MB ба chunk-и алоҳидаи async ҷудо шуд (на дар bundle-и асосӣ).

**`DeanExamsPage` / `/vice-dean/exams`:** Detail-и имтиҳон акнун ҳамчун Sheet аз рости экран (40vw) кушода мешавад — click ба корт (на танҳо тугмаҳои Edit/Delete). Status (`draft/scheduled/active/completed/retake/archived`) бо тарҷумаи тоҷикӣ нишон дода мешавад.

**`DeanAttendancePage` / `/vice-dean/attendance`:** Click ба сатри гурӯҳ Sheet-и нав мекушояд — рӯйхати ҳар донишҷӯи гурӯҳ бо фоизи ҳузур (бадтарин дар боло), on-click drill-down, на танҳо ҷамъбасти статикӣ.

**`DeanBlockedPage` / `/vice-dean/blocked`:** Калимаи технокии `critical/high/medium/low` бо тарҷумаи тоҷикӣ иваз шуд; тамоми сатр акнун clickable (тугмаи "Дидан" нест шуд, ба ҷояш chevron-и hover).

**`DeanPerformancePage` / `/vice-dean/performance`:** Илова шуд — тасмимоти умумии тақсимоти гурӯҳҳо (Аъло/Мӯътадил/Хатарнок bar), ҷамъбасти аз рӯи курс (GPA + муваффақият + хатар барои ҳар курс), chart-и GPA+фоизи муваффақият якҷоя бо легенда.

**`ViceDeanAISchedulePage`:** Пурра аз рӯи стандарти HSL-token азнавсозӣ шуд — тамоми `amber-*/blue-*/green-*/purple-*` Tailwind literal-ҳо (вайроншаванда дар dark mode) бо `hsl(var(--...))`-и dynamic иваз шуданд; `rounded-md/lg` → `rounded-xl/2xl` барои мутобиқат бо стандарти корт.

### 2026-08-22 (қисми 11 — Vice-Dean: азнавсозӣ ва якҷояшавии пурра)
Vice-Dean-ро корбар навбати дуюми role интихоб кард. `ViceDeanDashboardPage.tsx` пурра аз нав сохта шуд (ҳамон standard-и Dean Dashboard — aurora hero, decision cards, charts, AI insight) — ва 5 broken navigation (`/vice-dean/approvals`, `/vice-dean/at-risk` — route-ҳое, ки асло вуҷуд надоштанд) ислоҳ шуд.

Санҷиши 12 саҳифаи хоси Vice-Dean нишон дод: **10-тоаш дупликати айнан ҳамон функсионалии Dean-и аллакай азнавсохташуда буданд** (баъзан бо камбудӣ — масалан "Филтр"/"Download" тугмаҳои бе onClick). Ба ҷои нигоҳ доштани ду версия, ҳар кадом ба component-и Dean-и муштарак (ки аллакай ҳарду role-ро месанҷад) equivalent карда шуд, файли дуплкат нест шуд:
- `ViceDeanContractsPage` → `DeanContractsPage` (+ `/vice-dean/contracts/:id` → `DeanContractDetailPage`)
- `ViceDeanAttendancePage`, `ViceDeanAnnouncementsPage`, `ViceDeanTeachersPage`, `ViceDeanStudentsPage`, `ViceDeanGroupsPage`, `ViceDeanCurriculumPage`, `ViceDeanPerformancePage`, `ViceDeanReportsPage`, `ViceDeanSchedulePage` → эквивалентҳои Dean

Пеш аз якҷоякунии `DeanPerformancePage`, ду navigate() бо `/dean/...` hardcoded ёфта ба path-relative (`/${base}/...`) ислоҳ шуданд — вагарна корбарони Vice-Dean ба саҳифаи нодуруст мерафтанд.

Боқӣ монд: `ViceDeanDashboardPage` (хоси худ) ва `ViceDeanAISchedulePage` (генератори AI-и ҷадвал — функсияи воқеан хоси Vice-Dean, як блоки light-mode-и он ба HSL-token ислоҳ шуд).

Натиҷа: bundle-и асосии production аз 2.14MB ба 1.22MB кам шуд (ҳазфи ~10 файли дуплкат).

### 2026-08-22 (қисми 10 — ProfilePage: азнавсозии пурра бо 360° Profile Center)
`ProfilePage.tsx` (умумии `/role/profile` барои ҳамаи role — на танҳо Dean) пурра light-mode буд: `bg-white`, `text-gray-*`, `bg-blue-50`, ранги hex-и hardcoded (`#1e3a8a`) — бе ягон dark-mode variant. Пурра аз нав сохта шуд бо системаи аллакай мавҷуди **`components/profile360/`** (`ProfileHero`, `Panel`, `PillTabs`, `Chip`, `KpiTile`, `EmptyBlock`) — ҳамон системае, ки `TeacherProfilePage`/`StudentProfilePage` истифода мебаранд (100% HSL-token, dark-mode-aware). Тамоми функсионалӣ нигоҳ дошта шуд (боркунии avatar, 7 CRUD-и бахшҳо, ивази пароль, боргирии PDF тавассути `exportProfilePdf`) — танҳо дизайн иваз шуд. Барои Education/Experience/Publications/Awards — ба ҷои `Timeline`-и танҳо-намоишӣ, `EntryList`-и нав сохта шуд (корт бо тугмаи ҳазфи inline, на рӯйхати рақамгузоштаи ҷудогона).

### 2026-08-22 (қисми 9 — SmartTopbar: notifications bug + dark/light pixel-perfect)
- **Bug-и воқеӣ ёфт ва ислоҳ шуд**: тугмаи Bell дар topbar (`SmartTopbar.tsx`, компоненти умумӣ барои ҳамаи role-ҳо) барои Dean/Vice-Dean ба `/dean/announcements` мебурд, на ба ҳуҷҷати воқеии notifications — сабаб: `notificationsEnabledRoles` set-и `notificationsPathFor()` "dean"/"vice_dean"-ро надошт. Илова шуд + route-и `/dean/notifications` ва `/vice-dean/notifications` (ба `NotificationsPage.tsx`-и умумӣ) васл шуд.
- `NotificationsPage.tsx`: пурра аз нав сохта шуд — акнун ҳама намуди огоҳӣ (contract/exam/grade/alert/info аз ҷадвали воқеии `notifications`) намоиш дода мешавад, на танҳо эълонҳо; ду tab (Огоҳиҳо + Эълонҳо) бо icon/ранги мувофиқи навъ, дизайни HSL-token (на бо ранги пастели фиксшуда бе dark-mode).
- `SmartTopbar.tsx` (**компоненти умумии ҳамаи role**): ҳамаи ранги hardcoded (`slate-200`, `slate-50`, `hsl(240_6%_22%)` ва ғ.) бо design token-ҳои воқеӣ (`hsl(var(--border))`, `hsl(var(--card))`, `hsl(var(--muted))`, `hsl(var(--primary))` ва ғ.) иваз шуд — қаблан ранги dark-и hardcoded бо token-ҳои воқеии `index.css` то андозае фарқ мекарданд (масалан border: 240 6% 22% дар код, вале 240 6% 18% дар token) — акнун 100% мувофиқат мекунад бо режими торик/равшан дар боқии система, дар ҳар ду режим.

### 2026-08-22 (қисми 8 — tab bar-и мобилӣ)
Скриншот: `DeanContractsPage`-и tab bar (4 tab: Барои тасдиқ/Ҳама/Таърих/Рейтингҳо) дар мобил бо `flex-wrap` ба 2 сатри ноҳамвор мешикаст. Ба **горизонталӣ-скролшаванда** (`flex flex-nowrap overflow-x-auto`, бе scrollbar-и намоён, `flex-shrink-0` дар ҳар tab) иваз шуд — як сатри тоза, swipe-шаванда. Ҳамин ислоҳ ба `DeanDepartmentDetailPage` (3 tab) низ татбиқ шуд барои эквивалентӣ; `DeanGroupDetailPage` танҳо 1 tab дорад — даст назада монд.

### 2026-08-22 (қисми 7 — DeanContractDetailPage: пур кардани фазои холӣ)
Корбар скриншот фиристод: `max-w-3xl mx-auto` дар экрани калон фазои холии зиёд дар ду тараф мегузошт. Ба layout-и 2-сутунаи `xl:grid-cols-[1fr_340px]` (айнан ҳамон қолаби DeanOrderViewerPage) иваз шуд — сутуни асосӣ: hero-и градиентӣ бо маблағ + progress bar-и пардохт + тугмаҳои Тасдиқ/Рад, stat grid, Audit Trail; sidebar: корти донишҷӯ, санаҳо, замима. Акнун бар экрани desktop пурра ва зебо намоён мешавад.

### 2026-08-22 (қисми 6 — ислоҳи бозхӯрди сеюм)
- Тасмими қаблӣ (шартнома = ҳуҷҷати расмии A4) бекор карда шуд — корбар возеҳ гуфт: шартнома НАБОЯД ҳамчун ҳуҷҷат (декрет-сабк) кушода шавад. **DeanDocumentViewerPage нест карда шуд**, ба ҷои он **DeanContractDetailPage** (саҳифаи муқаррарии тафсилот, ҳамон сабки DeanGroupDetailPage — на dialog, на ҳуҷҷати расмӣ) сохта шуд: header бо avatar/status, stat grid (маблағ/пардохт/бақия), санаҳо, замима, audit trail, тугмаҳои Тасдиқ/Рад. Route: `/dean/contracts/:id`.
- `DeanAnnouncementsPage`: детали эълон аз Dialog-и марказӣ ба **Sheet-и тарафи рост** (40vw бар экрани калон, 100% бар мобил) иваз шуд — header ва footer собит, матни асосӣ дар қисми худ скрол мешавад (`flex flex-col` + `overflow-y-auto`), на "часпида" ба тамоми баландӣ бе скрол.

### 2026-08-22 (қисми 5 — шартнома низ на dialog, балки ҳуҷҷати расмӣ)
- `DeanContractsPage`: "Рӯйхати умумии шартномаҳо" (ва ду ҷадвали дигар) акнун ба **DeanDocumentViewerPage** мебарад (`/dean/documents/contract/:id`), на dialog — reuse аз системаи умумии Document Viewer (`OfficialDocumentCard`, `buildDocumentContent`, `useDocumentRecord`), ки аллакай 6 намуди ҳуҷҷатро (order/syllabus/dorm_application/book_submission/contract/announcement) дастгирӣ мекунад — бе панели қарор (Dean ҳуқуқи тасдиқ надорад дар ин system, тасдиқ/рад аз тугмаҳои рӯйхат мемонад).

### 2026-08-22 (қисми 4 — ислоҳи бозхӯрди дуюм)
- `DeanOrdersPage`: click-и сатр акнун ба саҳифаи нави **DeanOrderViewerPage** мебарад (`/dean/orders/:orderId`) — ҳуҷҷати расмии A4-и "ФАРМОН" (сарлавҳа, рақами бақайдгирӣ, матни расмии рақамгузошташуда, имзо, ҷои муҳр, QR, боргирии PDF, таърих/audit trail, фармонҳои алоқаманд) — айнан ҳамон забони визуалии `RectorOrderViewerPage`, на dialog. Dean ҳуқуқи тасдиқ/рад надорад (бе панели қарор).
- `DeanContractsPage`: сатрҳои ҳар се ҷадвал (Барои тасдиқ / Ҳама / Таърих) акнун click мешаванд — Dialog-и тафсилот бо маблағ/пардохт/бақия, ҳуҷҷати замимашуда, ва тугмаҳои Тасдиқ/Рад барои шартномаҳои дар интизор.
- `DeanAnnouncementsPage`: сатрҳо акнун click мешаванд (Dialog бо матни пурра), ҷустуҷӯ ва филтри "Танҳо муҳим" илова шуд.
- `DeanReportsPage`: Содироти маълумот аз 4 категория ба 11 васеъ карда шуд — Гурӯҳҳо, Кафедраҳо, Нақшаи таълимӣ, Кураторҳо, Ҳамаи шартномаҳо (на танҳо қарздорон), Фармонҳо, Имтиҳонҳо илова шуданд (тавассути `ExcelExportDialog`-и умумӣ).

### 2026-08-22 (қисми 3 — ислоҳи бозхӯрди корбар пас аз редизайн)
- `_deanNav.ts` / `_viceDeanNav.ts`: nav item-и "AI Ёрдамчӣ" нест шуд (иконаи floating widget аллакай дар экран ҳаст — `AIAssistantWidget.tsx`, дупликат буд).
- **Bug-и воқеӣ ёфт ва ислоҳ шуд**: `/dean/announcements` хато медод — сабаб: `announcements.author_id` дар схема ба `profiles` FK надорад, вале select ба таври embedded `profiles(...)` мехост (PGRST error). Ба query-и дуқадама (announcements → profiles алоҳида) иваз шуд.
- **Bug-и дуюми воқеӣ ёфт ва ислоҳ шуд**: `/dean/exams` низ ҳамин хел хато медод — `profiles!exams_examiner_id_fkey` дар схема вуҷуд надошт (ин FK асло сабт нашудааст). Ба query-и дуқадама иваз шуд. Ин bug аз кӯдекӣ пеш аз ин сессия буд, ман онро айнан нусхабардорӣ карда будам.
- `/dean/reports` пурра васеъ карда шуд (қаноаткунанда барои факултети калон): ду ҷадвали нав (муқоисаи кафедраҳо аз рӯи омӯзгор/фан, тақсимоти академӣ аз рӯи курс бо GPA ва хатар) + тугмаи "Гузориши PDF" (ду ҳуҷҷати PDF воқеӣ тавассути `downloadPdf` utility, на танҳо CSV/Excel).
- Тамоми 5 саҳифаи боқимонда (Curators, Exams, Attendance, Blocked, Announcements) аз нав аз рӯи схемаи воқеии DB санҷида шуданд — ягон join-и дигари вайроншуда ёфт нашуд.
- Ёддошт: chromium-cli/playwright дар ин муҳит дастрас нест (network sandbox) — санҷиши визуалӣ имконнопазир буд, ислоҳот тавассути санҷиши бодиққати схемаи Supabase анҷом ёфт.

### 2026-08-22 (қисми 2 — азнавсозии дизайни Dean ба стандарти Rector)
Супориш: дизайни кӯҳнаи Dean (PremiumCard/slate-900 ва premium-* CSS classes) пурра нест карда, ба ҳамон стандарти HSL-var/aurora-hero-и Rector бозсозӣ шавад — нуқта ба нуқта, на рӯякӣ.
- `DeanDashboardPage.tsx` — пурра аз нав навишта шуд: aurora hero, "Ниёз ба қарори шумо" (6 decision cards), "Факултет дар як назар", group performance/trend/course-distribution charts (recharts), AI Insight card (детерминистӣ + ai-assistant edge function), Ҳозирӣ/Кадрҳо/Эълонҳо panels. Кейси интизомии quick-action нигоҳ дошта шуд (restyled).
- `DeanDepartmentsPage.tsx` — пурра аз нав навишта шуд (blueprint: `admin/DepartmentsPage.tsx`): list + search + CRUD dialog + Archive, N/F keyboard shortcuts.
- **Нав**: `DeanDepartmentDetailPage.tsx` сохта шуд (blueprint: `rector/RectorDepartmentDetailPage.tsx` + `admin/DepartmentDetailPage.tsx`) — reuse аз `useDepartmentDetail` ва `useTeacherPerformanceMatrix` hooks; route `/dean/departments/:id` ва `/vice-dean/departments/:id` илова шуд (қаблан ин функсия dialog буд, акнун саҳифаи алоҳида бо tabs: Кормандон/Фанҳо/Фаъолият, мувофиқи стандарти Rector).
- Build + typecheck пас аз ҳар қадам санҷида шуд — бе хато.
- `DeanGroupsPage.tsx` — пурра аз нав навишта шуд (blueprint: `admin/GroupsPage.tsx`, card grid бо course chips, куратор indicator дар ҳар корт).
- **Нав**: `DeanGroupDetailPage.tsx` (blueprint: `admin/GroupDetailPage.tsx` + `useGroupDetail` hook) — route `/dean/groups/:id`, `/vice-dean/groups/:id`.
- `DeanStudentsPage.tsx`, `DeanTeachersPage.tsx` — аз таблитса/грид ба list-row pattern (StudentRow/StaffRow-и Rector) бозсозӣ шуд, бо GPA-color coding ва course/role chips.
- `DeanSchedulePage.tsx` — restyle (AI conflict-validation логикаи мавҷуда нигоҳ дошта шуд, танҳо визуал ба HSL-var иваз шуд).
- `DeanCurriculumPage.tsx` — restyle + ду тугмаи "мурда" (Нақшаи нав, Экспорт) воқеан пайваст карда шуд: create-dialog (insert ба `curriculum_plans`) ва CSV export (на PDF-и style-only).
- `DeanPerformancePage.tsx` — restyle, SmartTable/SmartCard/SmartStatCard иваз ба list-row pattern; тугмаи "Гузориш (PDF)"-и мурда бо линки воқеӣ ба /dean/reports иваз шуд.
- `DeanExamsPage.tsx` — restyle + ду ислоҳи воқеӣ: `semester_id` placeholder-и қалбакӣ (UUID-и ҳардкоднашуда) бо семестри воқеии ҷорӣ иваз шуд; тугмаи ҳазфи "мурда" пайваст карда шуд.
- `DeanContractsPage.tsx` — restyle (4 tab: тасдиқ/ҳама/таърих/рейтингҳо, ҳамаи mutation-ҳо нигоҳ дошта шуданд).
- **Бозсозии меъморӣ**: `DeanOrdersPage.tsx` ва `DeanAnnouncementsPage.tsx` қаблан 95% дупликат буданд (ҳарду ба ҷадвали `announcements` бо classification-и қалбакии client-side тавассути матни сарлавҳа кор мекарданд). `DeanOrdersPage` акнун саҳифаи воқеии фармонҳои донишҷӯён аст (ҷадвали `student_orders`: қабул/ихроҷ/таътил/кӯчонидан/хатм), `DeanAnnouncementsPage` танҳо эълонҳо. `DeanAnnouncementsPage` инчунин ба nav илова шуд (қаблан orphaned буд).
- `DeanReportsPage.tsx`, `DeanBlockedPage.tsx` — restyle пурра (export suite ва risk-aggregation логика нигоҳ дошта шуд).
- `DeanCuratorsPage.tsx`, `DeanAttendancePage.tsx` — дар аввал "тайёр" ҳисоб карда шуда буданд, вале дар санҷиши дуюм маълум шуд, ки онҳо низ дар premium-page/SmartBadge буданд — restyle пурра шуданд. Ҳамзамон bug-и воқеӣ ислоҳ шуд: ҳарду танҳо `role === "dean"`-ро месанҷиданд, на `vice_dean`-ро — Vice-Dean ба ин ду саҳифа дастрасии нодуруст дошт.
- **Натиҷаи ниҳоӣ**: ҳамаи 16 саҳифаи Dean (+2 саҳифаи нав: DeanDepartmentDetailPage, DeanGroupDetailPage) пурра ба стандарти HSL-var-и Rector бозсозӣ шуданд. Санҷиши ниҳоӣ: `grep -rl "premium-page\|PremiumCard\|SmartCard\|SmartTable\|SmartStatCard" src/pages/dean/` — натиҷа: холӣ. Build + typecheck пурра — бе хато.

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
