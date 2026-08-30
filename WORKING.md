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
- **Exam-manager, Academic-council, Librarian, Test-center** — real data-driven, вале ҳанӯз design-и кӯҳна доранд (навбати ояндаи азнавсозии UI/UX).

## 🟡 Дар ҳоли анҷом / бояд назорат шавад

- **Dean Approvals** — саҳифаи алоҳида надорад (кӯҳна ҳазф шуд, чунки RLS-аш ба сатҳи Super Admin буд, на faculty-scoped). Ниёз ба тасмим: саҳифаи decani-scoped сохта шавад ё не.
- **Registrar** — асосан саҳифаҳои Admin-ро reuse мекунад, 3 файли хоси худ дорад.
- **Supabase generated types** (`src/integrations/supabase/types.ts`) — бояд бо `supabase gen types` мунтазам навсозӣ шавад (қаблан аз схема ақиб монда буд).

## ⚪ Ҳанӯз оғоз нашудааст

- Ягон role пурра сифр нест; вале Forum, Badges, Proctors, Auditoriums ҳоло аз ҷадвалҳои дигар "дериватсия" мешаванд, на ҷадвали хоси худ доранд.

---

## 📝 Сабти тағйирот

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
