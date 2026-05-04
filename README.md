# SMART UMS — Системаи Мудирияти Донишгоҳӣ

> Платформаи комплексии идоракунии донишгоҳ барои Тоҷикистон.

**Стек:** React 18 · Vite 5 · TypeScript · Tailwind CSS · shadcn/ui · Supabase (Postgres, Auth, RLS, Edge Functions)  
**Забонҳо:** Тоҷикӣ (асосӣ) + Русӣ · i18next  
**Дизайн:** Тарзи миллии тоҷикӣ — crimson `354 78% 42%`, navy `218 60% 22%`, gold `42 78% 52%`

---

## 📖 Мундариҷа

1. [Архитектура](#-архитектура)
2. [Модулҳои система](#-модулҳои-система)
3. [Ролҳо ва вазифаҳо](#-ролҳо-ва-вазифаҳо)
4. [Матритсаи дастрасӣ](#-матритсаи-дастрасӣ)
5. [Структураи базаи маълумот](#-структураи-базаи-маълумот)
6. [Workflow-и асосӣ](#-workflow-и-асосӣ)
7. [Формулаи баҳогузорӣ ва GPA](#-формулаи-баҳогузорӣ-ва-gpa)
8. [Хавфсизӣ ва RLS](#-хавфсизӣ-ва-rls)
9. [Демо аккаунтҳо](#-демо-аккаунтҳо)
10. [Тарзи истифода](#-тарзи-истифода)
11. [Сохтори лоиҳа](#-сохтори-лоиҳа)
12. [Насб ва запуск](#-насб-ва-запуск)

---

## 🏛 Архитектура

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React SPA)                     │
│  React 18 · Vite · TypeScript · Tailwind · shadcn/ui · i18next  │
│  React Router v6 · TanStack Query · date-fns · sonner           │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTPS / JWT
┌────────────────────────────┴────────────────────────────────────┐
│                         SUPABASE CLOUD                          │
│  ┌──────────────┐  ┌─────────────────────┐  ┌───────────────┐  │
│  │ Auth (JWT)   │  │ PostgreSQL           │  │ Edge Functions│  │
│  │ • email/pass │  │ • RLS (ҳама ҷадвал) │  │ • create-     │  │
│  │ • must_change│  │ • triggers          │  │   student     │  │
│  │   _password  │  │ • SECURITY DEFINER  │  │ • seed-demo   │  │
│  └──────────────┘  └─────────────────────┘  └───────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

**Принсипҳои меъморӣ:**

| Принсип | Тавсиф |
|---|---|
| **RLS ҳар ҷадвал** | Ҳама рухсат тавассути политикаҳои Postgres |
| **user_roles ҷудо** | Нақшҳо дар ҷадвали алоҳида бо `faculty_id / department_id / group_id` scope |
| **SECURITY DEFINER** | `has_role()`, `has_any_role()`, `user_can_view_student()` — пешгирии recursion |
| **Soft delete** | `deleted_at TIMESTAMPTZ` дар faculties, departments, groups, students, profiles |
| **Audit log** | Ҳар тағйироти нақш тавассути trigger ба `audit_logs` |
| **Auto-recompute** | `trg_rating_recompute` + `trg_exam_result_recompute` → final_results худкор |
| **Grade lock** | `trg_protect_final_grades` — тағйири final_score пас аз ворид мамнӯъ |
| **GPA sync** | `sync_student_gpa()` → `students.gpa` (0.00–4.00) ва `total_credits` |
| **Order side-effects** | `trg_student_order_execution` → ҳолати донишҷӯ бо буйруқ тағйир |
| **TanStack Query** | Ҳамаи запросҳо кешшудаанд, invalidate дар мутатсия |

---

## 🧩 Модулҳои система

| # | Модул | Маршрутҳои асосӣ | Нақшҳо |
|---|---|---|---|
| 0 | **Auth** | `/login` `/forgot-password` `/reset-password` `/change-password` | ҳама |
| 1 | **Маъмури олӣ** | `/super-admin` + 15 зерсаҳифа | super_admin |
| 2 | **Ректорат** | `/rector` + 11 зерсаҳифа | rector |
| 3 | **Шӯрои илмӣ** | `/academic-council` + 7 зерсаҳифа | academic_council |
| 4 | **Декан** | `/dean` + 14 зерсаҳифа | dean |
| 5 | **Муовини декан** | `/vice-dean` + 15 зерсаҳифа | vice_dean |
| 6 | **Мудири кафедра** | `/hod` + 11 зерсаҳифа | head_of_department |
| 7 | **Омӯзгор** | `/teacher` + 13 зерсаҳифа | teacher |
| 8 | **Куратор** | `/curator` + 7 зерсаҳифа | curator |
| 9 | **Донишҷӯ** | `/student` + 14 зерсаҳифа | student |
| 10 | **Волидайн** | `/parent` + 8 зерсаҳифа | parent |
| 11 | **Сабткунанда** | `/registrar` + 8 зерсаҳифа | registrar |
| 12 | **Китобдор** | `/librarian` + 8 зерсаҳифа | librarian |
| 13 | **Мудири хобгоҳ** | `/dormitory-manager` + 6 зерсаҳифа | dormitory_manager |
| 14 | **Мудири имтиҳон** | `/exam-manager` + 9 зерсаҳифа | exam_manager |
| 15 | **Маркази тест** | `/test-center` + 6 зерсаҳифа | test_center_admin |
| ⚙ | **Умумӣ** | `/admin/faculties` `/admin/users` `/admin/roles` ва ғайра | super_admin, rector, dean… |

---

## 👥 Ролҳо ва вазифаҳо

Дар `app_role` enum **15 нақш** мавҷуд аст. Ҳар нақш дар `user_roles` сабт мешавад бо scope: `faculty_id / department_id / group_id`.

---

### 1. `super_admin` — Маъмури олӣ

Дастрасии пурра ба ҳамаи маълумот ва ҳамаи саҳифаҳо.

| Маршрут | Вазифа |
|---|---|
| `/super-admin` | Панели асосӣ — статистикаи умумии донишгоҳ |
| `/super-admin/users` | Эҷод, тағйир, блок, архив · password reset · status |
| `/super-admin/roles` | Додан ва гирифтани нақш · scope интихоб |
| `/super-admin/faculties` | CRUD факултетҳо + soft delete |
| `/super-admin/departments` | CRUD кафедраҳо |
| `/super-admin/groups` | CRUD гурӯҳҳо |
| `/super-admin/classrooms` | CRUD синфхонаҳо (lecture/lab/seminar/computer/sport) |
| `/super-admin/calendar` | CRUD соли таҳсил, семестрҳо, sanаҳои R1/R2/exam, time_slots |
| `/super-admin/subjects` | CRUD фанҳо бо credits, hours, exam_type |
| `/super-admin/curriculum` | CRUD нақшаҳои таълимӣ + фанҳо ба нақша |
| `/super-admin/audit-logs` | Тамошои ҳамаи тағйироти нақши корбарон |
| `/super-admin/approvals` | Сандуқи тасдиқ — дархостҳои омода |
| `/super-admin/import-export` | Воридоти/содироти маълумот (CSV/Excel) |
| `/super-admin/ai-settings` | Танзимоти AI ёрдамчӣ |
| `/super-admin/settings` | Танзимоти система (boolean toggles + text/number) |
| `/super-admin/backup` | Нусхабардории система ва барқарорсозӣ |
| `/super-admin/ai-assistant` | AI ёрдамчии дохилӣ |

---

### 2. `rector` — Ректор

Назорати стратегии умумии донишгоҳ.

| Маршрут | Вазифа |
|---|---|
| `/rector` | **Панели ректор** — KPI, натиҷаи факултетҳо (batch queries), эъломияҳо |
| `/rector/faculties` | Назарсанҷии ҳамаи факултетҳо бо омор (кафедра, гурӯҳ, донишҷӯ) |
| `/rector/performance` | Натиҷаҳои академии ҳамаи факултетҳо — GPA, муваффақият%, хатар |
| `/rector/staff` | Рӯйхати тамоми кадрҳо (омӯзгорон, деканҳо, мудирон) бо ҷустуҷӯ |
| `/rector/orders` | **Фармонҳо** — сохтан + тасдиқи ниҳоӣ (issued → executed) |
| `/rector/strategic-reports` | Гузоришҳои стратегӣ — GPA, шартномаҳо, нақшаҳо |
| `/rector/curriculum` | Нақшаҳои таълимии донишгоҳ |
| `/rector/calendar` | Соли таҳсил ва семестрҳо |
| `/rector/exams` | Имтиҳонҳои умумидонишгоҳӣ |
| `/rector/announcements` | Эҷоди эъломияҳои умумидонишгоҳӣ |
| `/rector/transcript` | Тамошо ва тасдиқи транскриптҳо |
| `/rector/rating-periods` | Давраҳои рейтинг |
| `/rector/audit-logs` | Журнали санадҳо |

**Scope:** ҳамаи факултетҳо бе маҳдудият.

---

### 3. `academic_council` — Шӯрои илмӣ

Тасдиқи санадҳои академӣ.

| Маршрут | Вазифа |
|---|---|
| `/academic-council` | Панели шӯро — омори таҳсил ва силлабусҳо |
| `/academic-council/curriculum` | Тасдиқи нақшаҳои таълимӣ |
| `/academic-council/syllabi` | Тасдиқи силлабусҳои омӯзгорон |
| `/academic-council/subjects` | Тасдиқи фанҳо |
| `/academic-council/results` | Тамошои натиҷаҳои ниҳоӣ |
| `/academic-council/calendar` | Тамошои тақвим |
| `/academic-council/announcements` | Тамошои эъломияҳо |

---

### 4. `dean` — Декан

Идораи пурраи факултети худ.

| Маршрут | Вазифа |
|---|---|
| `/dean` | **Панели декан** — омори факулта, донишҷӯён, кадрҳо |
| `/dean/departments` | CRUD кафедраҳои факулта |
| `/dean/groups` | CRUD гурӯҳҳои факулта |
| `/dean/students` | Ҳамаи донишҷӯёни факулта + ҷустуҷӯ + филтр |
| `/dean/teachers` | Рӯйхат ва профилҳои омӯзгорони факулта |
| `/dean/schedule` | Ҷадвали дарсии факулта |
| `/dean/curriculum` | Нақшаҳои таълимии факулта |
| `/dean/performance` | Натиҷаҳои академии факулта (GPA, НБ, хатар) |
| `/dean/exams` | Имтиҳонҳои факулта |
| `/dean/approvals` | Тасдиқи дархостҳо |
| `/dean/contracts` | Шартномаҳои донишҷӯёни факулта |
| `/dean/blocked` | Донишҷӯёни маҳдудшуда (НБ, қарз) |
| `/dean/announcements` | Эҷоди эъломияҳои факулта |
| `/dean/reports` | Гузоришҳои факулта |
| `/dean/orders` | Буйруқҳои факулта |
| `/dean/ai-assistant` | AI ёрдамчӣ |

**Scope (RLS):** `faculty_id` — танҳо маълумоти факултети худ.

---

### 5. `vice_dean` — Муовини декан

Идораи ҷараёни таҳсил ва тасдиқи санадҳо.

| Маршрут | Вазифа |
|---|---|
| `/vice-dean` | **Панели муовин** — ҳолати гурӯҳҳо, иштирок, хатар |
| `/vice-dean/schedule` | Сохтан ва тағйири ҷадвали дарс |
| `/vice-dean/ai-schedule` | **AI ёрдамчии ҷадвал** — пешниҳоди автоматии ҷадвал |
| `/vice-dean/approvals` | Тасдиқи дархостҳои омӯзгорон ва донишҷӯён |
| `/vice-dean/approval-history` | Таърихи тасдиқҳо |
| `/vice-dean/contracts` | Тасдиқи шартномаҳо (NOT_SUBMITTED → VERIFIED/REJECTED) |
| `/vice-dean/attendance` | Ҳозирии умумии гурӯҳҳо |
| `/vice-dean/groups` | Гурӯҳҳои факулта |
| `/vice-dean/students` | Донишҷӯёни факулта |
| `/vice-dean/at-risk` | Донишҷӯёни дар хатар (risk_scores) |
| `/vice-dean/blocked` | Донишҷӯёни маҳдудшуда |
| `/vice-dean/performance` | Натиҷаҳои академии факулта |
| `/vice-dean/curriculum` | Нақшаҳои таълимӣ |
| `/vice-dean/announcements` | Эъломияҳо |
| `/vice-dean/reports` | Гузоришҳо |
| `/vice-dean/ai-assistant` | AI ёрдамчӣ |

**Scope:** танҳо факултети худ.

---

### 6. `head_of_department` — Мудири кафедра

| Маршрут | Вазифа |
|---|---|
| `/hod` | **Панели мудир** — омори кафедра, омӯзгорон, силлабусҳо |
| `/hod/teachers` | Омӯзгорони кафедра + юклама |
| `/hod/loads` | Таъин кардани юклама: омӯзгор × фан × гурӯҳ × семестр |
| `/hod/syllabi` | Тасдиқ/рад кардани силлабусҳо |
| `/hod/subjects` | Фанҳои кафедра |
| `/hod/performance` | Натиҷаҳои академии кафедра |
| `/hod/schedule` | Ҷадвали кафедра (read-only) |
| `/hod/journals` | Маҷлаҳои омӯзгорони кафедра |
| `/hod/reports` | Гузоришҳо |
| `/hod/ai-assistant` | **AI ёрдамчии кафедра** — таҳлил ва пешниҳод |

**Scope:** `department_id` — танҳо омӯзгорон ва гурӯҳҳои кафедраи худ.

---

### 7. `teacher` — Омӯзгор

| Маршрут | Вазифа |
|---|---|
| `/teacher` | **Панели омӯзгор** — дарсҳо, вазифаҳо, натиҷаҳо |
| `/teacher/schedule` | Ҷадвали дарсҳои худ |
| `/teacher/groups` | Гурӯҳҳои таҳти таълим |
| `/teacher/journal` | Кушодани маҷла → ҳозирӣ → баҳои ҷорӣ |
| `/teacher/syllabus` | Сохтан (draft) → ирсол → тасдиқ |
| `/teacher/homework` | Нашри вазифа · тамошои ирсолот · баҳогузорӣ |
| `/teacher/ratings` | Ворид кардани R1/R2 |
| `/teacher/exams` | Ворид кардани натиҷаи имтиҳон |
| `/teacher/results` | Натиҷаҳои ниҳоии донишҷӯён |
| `/teacher/quizzes` | **Рӯйхати тестҳо** — тестҳои сохтаи худ |
| `/teacher/quizzes/new` | **Созандаи тест** — сохтани тест бо AI |
| `/teacher/quizzes/:id` | Тафсилот ва натиҷаҳои тест |
| `/teacher/reports` | Гузоришҳои педагогӣ |
| `/teacher/library` | Ирсоли китоби диҷиталӣ · тамошои каталог |
| `/teacher/profile` | CV пурра: таҳсилот, таҷриба, нашрияҳо, мукофотҳо · чоп |

**Scope:** танҳо `lesson_instances.teacher_id = auth.uid()`.

---

### 8. `curator` — Куратори гурӯҳ

| Маршрут | Вазифа |
|---|---|
| `/curator` | **Панели куратор** — иштирок%, НБ, хатар, шартнома |
| `/curator/students` | Донишҷӯёни гурӯҳи худ |
| `/curator/attendance` | Ҳозирии гурӯҳ бо тафсилот |
| `/curator/performance` | Рейтингҳо ва натиҷаҳои гурӯҳ |
| `/curator/schedule` | Ҷадвали гурӯҳ |
| `/curator/homework` | Вазифаҳои хонагии гурӯҳ |
| `/curator/journal` | Маҷлаи гурӯҳ (read-only) |

**Scope:** `user_roles.group_id` — танҳо гурӯҳи худ.

---

### 9. `student` — Донишҷӯ

| Маршрут | Вазифа |
|---|---|
| `/student` | **Панели донишҷӯ** — ҷадвал, вазифаҳо, эъломияҳо |
| `/student/courses` | Курсҳои ҷорӣ — рӯйхати фанҳо |
| `/student/courses/:id` | Тафсилоти курс — материалҳо, вазифаҳо |
| `/student/schedule` | Ҷадвали гурӯҳ (read-only) |
| `/student/journal` | Маҷлаи ҳозирӣ ва баҳои ҷорӣ |
| `/student/homework` | Тамошо ва ирсоли вазифаи хонагӣ |
| `/student/exams` | Имтиҳонҳои дар пеш ва гузашта |
| `/student/ratings` | Рейтингҳои R1/R2 |
| `/student/results` | Натиҷаҳои ниҳоии ҳама фанҳо |
| `/student/quizzes` | Тестҳои дастрас |
| `/student/quizzes/:id/play` | **Иҷрои тест** дар вақти воқеӣ |
| `/student/transcript` | Транскрипти академӣ |
| `/student/contracts` | Шартномаи пардохт |
| `/student/library` | Каталоги китобхона |
| `/student/dormitory` | **Аризаи хобгоҳ** — ирсол + трекери ҳолат (4 қадам) |
| `/student/forum` | **Форуми донишҷӯён** — баҳс ва мубоҳиса |
| `/student/badges` | **Нишонаҳои дастовард** — геймификатсия |
| `/student/announcements` | Эъломияҳо |
| `/student/profile` | Профили пурра (9 вкладка) |

**Scope:** `students.user_id = auth.uid()` — танҳо маълумоти худ.

---

### 10. `parent` — Волидайн

| Маршрут | Вазифа |
|---|---|
| `/parent` | **Порталии волидайн** — умури фарзанд |
| `/parent/children` | Интихоби фарзанд ва маълумоти умумӣ |
| `/parent/performance` | Рейтинг ва натиҷаҳои фарзанд |
| `/parent/attendance` | Ҳозирии фарзанд |
| `/parent/schedule` | Ҷадвали фарзанд |
| `/parent/contracts` | Ҳолати шартномаи пардохт |
| `/parent/transcript` | Транскрипти фарзанд (read-only) |
| `/parent/announcements` | Эъломияҳо |

**Scope:** `parent_students` — танҳо фарзандоне ки пайваст аст.

---

### 11. `registrar` — Сабткунанда

| Маршрут | Вазифа |
|---|---|
| `/registrar` | **Панели сабткунанда** — омори буйруқҳо ва бойгонӣ |
| `/registrar/admission` | **Қабул** — сабти донишҷӯёни нав |
| `/registrar/students` | Ҳамаи донишҷӯён: ҷустуҷӯ, тамошо, CRUD |
| `/registrar/orders` | **Буйруқҳо** (6 намуд): draft→submitted→approved→executed→archived |
| `/registrar/archives` | **Бойгонӣ** — archive_records |
| `/registrar/transcripts` | Сохтан ва додани транскриптҳои расмӣ |
| `/registrar/contracts` | Тамошо ва тасдиқи шартномаҳо |
| `/registrar/groups` | Рӯйхати гурӯҳҳо |
| `/registrar/faculties` | Рӯйхати факултетҳо |
| `/registrar/ai-assistant` | AI ёрдамчӣ |

**Scope:** ҳамаи донишҷӯён бе маҳдудияти факулта.

---

### 12. `librarian` — Китобдор

| Маршрут | Вазифа |
|---|---|
| `/librarian` | **Панели китобдор** — омори китобхона |
| `/librarian/catalog` | Каталоги умумии китобҳо |
| `/librarian/books` | **CRUD китобҳо** — иловаи, таҳрир, архивкунӣ |
| `/librarian/submissions` | **Тасдиқи** ирсолоти омӯзгорон (pending/approved/rejected) |
| `/librarian/loans` | **Китоби иҷора** — выдача ва қабул |
| `/librarian/readers` | **Хонандагон** — рӯйхат ва фаъолият |
| `/librarian/reports` | Гузоришҳои китобхона |
| `/librarian/ai-chat` | **AI чати китобхона** — ёрии ҷустуҷӯ |
| `/librarian/announcements` | Эъломияҳо |

---

### 13. `dormitory_manager` — Мудири хобгоҳ

| Маршрут | Вазифа |
|---|---|
| `/dormitory-manager` | **Панели хобгоҳ** — омор: ҷойҳои холӣ/банд/таъмир, дархостҳои нав |
| `/dormitory-manager/buildings` | **Биноҳо** — CRUD бо `rooms_2_bed`, `rooms_4_bed` (автоҳисоб аз trigger) |
| `/dormitory-manager/rooms` | **Ҳуҷраҳо** — CRUD + идораи катҳо; кат автоматик дар создании ҳуҷра |
| `/dormitory-manager/residents` | **Сокинон** — рӯйхат, ихроҷ (evict) бо RPC |
| `/dormitory-manager/applications` | **Дархостҳо** — тасдиқ/рад, таъин ба кат (waitlist → allocated) |
| `/dormitory-manager/payments` | **Пардохтҳо** — ворид кардан, таърих, ҳолат |
| `/dormitory-manager/announcements` | Эъломияҳо |

**Workflow:** Дархост → тасдиқ → интихоби кат → тақсим (UNIQUE idx WHERE is_active=true)

---

### 14. `exam_manager` — Мудири имтиҳон

| Маршрут | Вазифа |
|---|---|
| `/exam-manager` | **Панели мудир** — омори имтиҳонҳо |
| `/exam-manager/sessions` | **Сессияҳо** — сохтани имтиҳон, таъини examiner |
| `/exam-manager/eligibility` | **Иҷозаи имтиҳон** — тафтиши шартнома + НБ (student_exam_eligible) |
| `/exam-manager/oral-entry` | **Ворид кардани натиҷаи шифоҳӣ** |
| `/exam-manager/retakes` | **Такрории имтиҳон** — retake1, retake2, commission |
| `/exam-manager/exports` | **Экспорти натиҷаҳо** — PDF/Excel |
| `/exam-manager/halls` | **Толорҳо** — синфхонаҳо барои имтиҳон |
| `/exam-manager/schedule` | Ҷадвали имтиҳонҳо |
| `/exam-manager/results` | Натиҷаҳои нашршуда |
| `/exam-manager/reports` | Гузоришҳои имтиҳон |

**Мебинад:** ҳамаи имтиҳонҳо бе маҳдудияти факулта.

---

### 15. `test_center_admin` — Маъмури маркази тест

| Маршрут | Вазифа |
|---|---|
| `/test-center` | **Панели маркази тест** — тестҳои фаъол/дар интизор/архив |
| `/test-center/quizzes` | Рӯйхати ҳамаи тестҳо бо activate/stop |
| `/test-center/ai-builder` | **Созандаи тест бо AI** — тавлиди саволҳо |
| `/test-center/sessions` | **Сессияҳои тест** — вақт, толор, иштирокчиён |
| `/test-center/students` | **Донишҷӯёни тест** — натиҷаҳо |
| `/test-center/analytics` | **Аналитикаи тест** — таҳлили натиҷаҳо |

---

## 📊 Матритсаи дастрасӣ

| Саҳифа | s_adm | rector | acad | dean | v_dean | hod | teach | curat | stud | parent | regist | lib | dorm | exam | test |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `/admin/users` | ✅ | | | | | | | | | | | | | | |
| `/admin/roles` | ✅ | | | | | | | | | | | | | | |
| `/admin/faculties` | ✅ | ✅ | | | | | | | | | | | | | |
| `/admin/departments` | ✅ | ✅ | | ✅ | ✅ | 👁 | | | | | | | | | |
| `/admin/groups` | ✅ | ✅ | | ✅ | ✅ | | | | | | | | | | |
| `/admin/classrooms` | ✅ | | | ✅ | ✅ | | | | | | | | | | |
| `/admin/calendar` | ✅ | ✅ | | | | | | | | | | | | | |
| `/admin/subjects` | ✅ | ✅ | ✅ | ✅ | | ✅ | | | | | | | | | |
| `/admin/curriculum` | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | | | | | | |
| `/admin/audit-logs` | ✅ | ✅ | | | | | | | | | | | | | |
| `/admin/settings` | ✅ | | | | | | | | | | | | | | |
| `/admin/approvals` | ✅ | | | ✅ | ✅ | | | | | | | | | | |
| `/admin/import-export` | ✅ | | | | | | | | | | | | | | |
| `/admin/ai-settings` | ✅ | | | | | | | | | | | | | | |
| `schedule` | ✅ | | | ✅ | ✅ | 👁 | 👁 | 👁 | 👁 | 👁 | | | | | |
| `journal` | ✅ | | | ✅ | ✅ | 👁 | ✅ | 👁 | 👁 | | | | | | |
| `ratings` | ✅ | | | 👁 | ✅ | 👁 | ✅ | 👁 | 👁 | 👁 | | | | | |
| `rating-periods` | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | | | | | | |
| `exams` | ✅ | ✅ | | 👁 | 👁 | | ✅ | | 👁 | 👁 | | | | ✅ | |
| `results` | ✅ | ✅ | 👁 | 👁 | 👁 | | 👁 | 👁 | 👁 | 👁 | | | | | |
| `syllabus` | ✅ | | | ✅ | ✅ | ✅ | ✅ | | 👁 | | | | | | |
| `homework` | ✅ | | | | | | ✅ | | ✅ | | | | | | |
| `transcript` | ✅ | ✅ | | ✅ | ✅ | | | | 👁 | 👁 | ✅ | | | | |
| `contracts` | ✅ | ✅ | | ✅ | ✅ | | | | ✅ | 👁 | ✅ | | | | |
| `library` | ✅ | | | | | | ✅ | | ✅ | | | ✅ | | | |
| `dormitory` | ✅ | | | | | | | 👁 | ✅ | | | | ✅ | | |
| `registrar` | ✅ | | | | | | | | | | ✅ | | | | |
| `announcements` | ✅ | ✅ | ✅ | ✅ | ✅ | | | | ✅ | ✅ | ✅ | ✅ | | | |
| `test-center` | ✅ | | | | | | | | | | | | | | ✅ |
| `quizzes` (омӯзгор) | ✅ | | | | | | ✅ | | | | | | | | ✅ |
| `quizzes` (донишҷӯ) | | | | | | | | | ✅ | | | | | | |
| `forum` | | | | | | | | | ✅ | | | | | | |
| `badges` | | | | | | | | | ✅ | | | | | | |
| `notifications` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `profile` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

> **Рамзҳо:** ✅ = таҳрир (edit) · 👁 = танҳо тамошо (read-only)

---

## 🗄 Структураи базаи маълумот

### ENUM-ҳо

```sql
app_role               -- 15 нақш (super_admin … test_center_admin)
user_status            -- active | blocked | archived | pending
student_status         -- active | academic_leave | expelled | graduated | transferred | applicant
exam_session           -- regular | retake1 | retake2 | commission
assignment_status      -- draft | published | archived
syllabus_status        -- draft | submitted | approved | rejected
contract_status        -- not_submitted | submitted | verified | rejected
rating_period_status   -- draft | active | closed | archived
homework_status        -- draft | published | archived
submission_status      -- not_submitted | submitted | graded | late
transcript_status      -- draft | issued | revoked
risk_level             -- low | medium | high | critical
dorm_app_status        -- submitted | under_review | approved | rejected | waitlisted | allocated
dorm_bed_status        -- free | occupied | reserved | maintenance
order_status           -- draft | submitted | approved | executed | archived | cancelled
order_type             -- enroll | expel | academic_leave | reinstate | transfer
academic_degree        -- none | candidate | doctor | associate_professor | professor
education_level        -- bachelor | specialist | master | phd
study_form             -- full_time | part_time | evening | distance
funding_type           -- budget | contract | grant
exam_type              -- exam | differentiated_credit | credit | coursework
lesson_kind            -- lecture | seminar | lab | consultation
weekday                -- mon | tue | wed | thu | fri | sat
week_type              -- weekly | odd | even
attendance_status      -- present | absent | late | excused
grade_kind             -- oral | written | homework | control | lab | srs
book_status            -- draft | published | archived
question_type          -- single_choice | multiple_choice | text
test_status            -- draft | active | archived
book_submission_status -- pending | approved | rejected
```

### Ҷадвалҳои асосӣ

**Идентитет ва дастрасӣ**
```
profiles            user_id → auth.users
user_roles          user_id, role, faculty_id?, department_id?, group_id?
audit_logs          actor_id, action, details JSONB, created_at
system_settings     key, value, updated_by
```

**Ташкилот**
```
faculties           id, name_tg, name_ru, code, dean_user_id
departments         id, name_tg, faculty_id, head_user_id
groups              id, name, code, faculty_id, department_id, curator_id, course
classrooms          id, building, number, capacity, type
academic_years      id, name, is_current, start_date, end_date
semesters           id, year_id, type, is_current, r1/r2/exam window dates
time_slots          id, slot_number, start_time, end_time
```

**Профилҳои омӯзгор ва волидайн**
```
teacher_profiles    id, user_id, faculty_id, department_id, position, academic_degree, fte
teacher_educations, teacher_experiences, teacher_publications,
teacher_projects, teacher_awards, teacher_skills, teacher_languages, teacher_links
parent_profiles     id, user_id
parent_students     parent_id, student_id
```

**Донишҷӯён**
```
students            id, user_id, student_id_number, faculty_id, department_id, group_id,
                    course, status, study_form, funding_type, education_level,
                    admission_year, graduation_year, gpa, total_credits
```

**Таълим**
```
subjects            id, code, name_tg, name_ru, credits, total_hours, dept_id, exam_type
curriculum_plans    id, name, faculty_id, status
curriculum_subjects plan_id, subject_id, semester_number, credits, hours, is_elective
teacher_loads       id, teacher_id, subject_id, group_id, semester_id
schedule_lessons    id, teacher_id, group_id, subject_id, semester_id, classroom_id,
                    time_slot_id, weekday, week_type, lesson_kind, subgroup
lesson_instances    id, schedule_lesson_id, lesson_date, topic
attendance          id, lesson_instance_id, student_id, status
current_grades      id, lesson_instance_id, student_id, grade, kind
```

**Баҳо ва натиҷа**
```
rating_periods      id, semester_id, kind (R1|R2), status, start_date, end_date
ratings             id, student_id, subject_id, semester_id, kind, score, is_locked
exams               id, subject_id, semester_id, session, exam_date, classroom_id, examiner_id
exam_results        id, exam_id, student_id, score, is_absent, is_passed, published_at
final_results       id, student_id, subject_id, semester_id,
                    r1_score, r2_score, exam_score, final_score,
                    letter_grade, numeric_grade, is_passed,
                    recalculated_by, recalculated_at
nb_records          id, student_id, subject_id, semester_id, absence_count, total_lessons,
                    attendance_pct, is_nb, nb_declared_at
```

**Ҳуҷҷат ва мазмун**
```
syllabi             id, teacher_id, subject_id, group_id, semester_id, title, status
syllabus_topics     id, syllabus_id, week, title, lecture_hours, seminar_hours, lab_hours, srs_hours
homework_assignments id, teacher_id, subject_id, group_id, title, description, due_date, max_score
homework_submissions id, assignment_id, student_id, content, submitted_at, score, status
transcripts         id, student_id, issued_by, issued_at, status
transcript_items    id, transcript_id, subject_id, r1, r2, exam, final, letter_grade, credits
student_contracts   id, student_id, contract_number, contract_date, amount, currency, status,
                    balance_amount, paid_amount
contract_status_history  id, contract_id, from_status, to_status, changed_by, note
student_orders      id, registrar_id, student_id, order_type, status, reason,
                    order_number, order_date, approved_by
archive_records     id, type, reference_id, title, archived_by, notes
```

**Хавф**
```
risk_scores         id, student_id, semester_id, composite_score, risk_level, factors JSONB
risk_alerts         id, student_id, type, message, is_resolved
```

**Хобгоҳ** *(навсозишуда)*
```
dormitories         id, name, address, total_rooms,
                    rooms_2_bed INTEGER (автоҳисоб аз trigger),
                    rooms_4_bed INTEGER (автоҳисоб аз trigger),
                    is_active, deleted_at
dorm_rooms          id, dormitory_id, floor, room_number,
                    capacity CHECK (IN (2,4)), notes
dorm_beds           id, room_id, bed_number,
                    status (free|occupied|reserved|maintenance),
                    updated_at
dorm_applications   id, student_id, academic_year_id, reason, status,
                    phone, preferred_room_type (2|4),
                    desired_start_date, extra_notes, deleted_at
dorm_allocations    id, application_id, bed_id, student_id,
                    start_date, end_date, is_active, review_notes
                    -- UNIQUE INDEX WHERE is_active = true
dorm_payment_logs   id, allocation_id, student_id, amount, currency,
                    payment_date, payment_method, reference_no,
                    notes, created_by, updated_at
```

**Китобхона**
```
book_categories     id, name_tg, parent_id
books               id, title, author, category_id, isbn, year,
                    file_url, cover_url, status, access_level
teacher_book_submissions  id, teacher_id, title, file_url, status
book_download_logs  id, book_id, user_id, downloaded_at
```

**Тестҳо**
```
tests               id, teacher_id, subject_id, title, time_limit_min, starts_at, status
test_questions      id, test_id, text, type, order
test_options        id, question_id, text, is_correct
test_attempts       id, test_id, student_id, started_at, score, answers JSONB
```

**Хабарномаҳо**
```
notifications       id, user_id, type, title, body, status, read_at
announcements       id, author_id, title, body, audience, is_pinned, expires_at
```

### Функсияҳо ва triggers

| Функсия / Trigger | Вазифа |
|---|---|
| `handle_new_user()` | Баъди auth.users insert → profile месозад |
| `has_role(uid, role)` | SECURITY DEFINER — барои RLS |
| `has_any_role(uid, roles[])` | SECURITY DEFINER — барои RLS |
| `user_can_view_student(uid, sid)` | Curator(group) + parent(parent_students) |
| `audit_user_role_change()` | Ҳар тағйироти нақш → audit_logs |
| `recompute_final_result(sid, subj, sem)` | Формулаи асосии баҳо |
| `trg_rating_recompute` | R1/R2 insert/update → recompute |
| `trg_exam_result_recompute` | exam_result publish → recompute |
| `trg_contract_status` | Status тағйир → contract_status_history |
| `trg_notify_contract_change` | Status тағйир → notifications |
| `trg_student_order_execution` | Order executed → student.status тағйир |
| `protect_finalized_grades()` | final_score пас аз ворид тағйир намедиҳад |
| `sync_student_gpa(sid)` | final_results → students.gpa + total_credits |
| `score_to_point(score)` | 100-ball → 4.0 scale конвертер |
| `student_exam_eligible(sid)` | Тафтиши шартнома + nb_records |
| `trg_sync_dormitory_room_counts` | dorm_rooms insert/update/delete → rooms_2_bed, rooms_4_bed, total_rooms |
| `dorm_review_application` | RPC: тасдиқ/рад аризаи хобгоҳ |
| `dorm_allocate_from_waitlist` | RPC: таъини кат бо UNIQUE пешгирии дукарата |
| `dorm_evict_resident` | RPC: ихроҷи сокин бо озод кардани кат |
| `dorm_record_payment` | RPC: сабти пардохти хобгоҳ |

---

## 🔄 Workflow-и асосӣ

### 1. Тайёрии семестр

```
Faculty → Department → Group → Classroom
        ↓
Academic Year → Semester (бо R1/R2/exam window dates)
        ↓
Subject → Curriculum Plan → Curriculum Subjects (credits, hours)
        ↓
Teacher Load: teacher × subject × group × semester
        ↓
Schedule Lesson: weekday × time_slot × classroom
```

### 2. Ҷараёни таҳсил

```
Schedule Lesson
  → Lesson Instance (барои санаи муайян)
      → Attendance (present/absent/late/excused)
      → Current Grade (0–100, kind)
  → Homework Assignment (published)
      → Homework Submission (student) → Grade (teacher)
  → Syllabus: draft → submitted → approved (head_of_dept)
  → Quiz: teacher сохтан → student иҷро кардан
```

### 3. Баҳогузорӣ (баҳои ниҳоӣ)

```
Rating Period (dean/vice_dean активсозӣ)
  → R1 (teacher, 0–100, танҳо дар давраи фаъол)
  → R2 (teacher)
  → trg_rating_recompute → final_results.r1_score, r2_score

Exam (exam_manager месозад)
  → exam_result (teacher/examiner ворид мекунад)
  → published_at set → trg_exam_result_recompute
      → recompute_final_result():
          final = ((R1+R2)/4 - 1) + (E/2 + 1)
          letter_grade, numeric_grade, is_passed

НБ тафтиш:
  attendance_pct < 40% → nb_records.is_nb = true
  student_exam_eligible() = false → имтиҳон манъ
```

### 4. Шартнома

```
Student: not_submitted → submitted
  → Vice Dean: verified | rejected
      → trg_contract_status → contract_status_history
      → trg_notify_contract_change → notifications
          → student_exam_eligible() тафтиш
```

### 5. Буйруқ (Registrar)

```
Registrar → draft → submitted → approved (rector/dean) → executed → archived
                                               ↓
                               trg_student_order_execution:
                               enroll        → student.status = active
                               expel         → status = expelled
                               graduation    → status = graduated
                               academic_leave→ status = on_leave
                               transfer      → group_id тағйир
                               reinstate     → status = active
```

### 6. Хобгоҳ (Dormitory)

```
Dormitory (бино сохтан: rooms_2_bed + rooms_4_bed)
  → Dorm Room (ҳуҷра сохтан: capacity 2|4)
      → Dorm Beds (автоматик 2 ё 4 кат бо status=free)

Student → dorm_applications (submitted)
  → dormitory_manager: under_review → approved/rejected/waitlisted
      → approved: интихоби dorm_bed (status=free)
          → dorm_allocate_from_waitlist RPC:
              dorm_allocations (UNIQUE WHERE is_active=true)
              dorm_beds.status = occupied
              application.status = allocated
  → Pардохт: dorm_record_payment RPC → dorm_payment_logs
  → Ихроҷ: dorm_evict_resident RPC → bed.status = free
```

### 7. GPA Навсозӣ

```
final_results insert/update
  → sync_student_gpa(student_id):
      score_to_point(final_score) × credits / Σ credits → gpa
      Σ credits → total_credits
  → students.gpa, students.total_credits худкор тағйир
```

---

## 📐 Формулаи баҳогузорӣ ва GPA

### Баҳои ниҳоӣ

```
final_score = ((R1 + R2) / 4 − 1) + (E / 2 + 1)

Маҳдудиятҳо: 0 ≤ final_score ≤ 100
Ҳамаи се компонент (R1, R2, E) бояд мавҷуд бошанд.
```

**Мисол:** R1=80, R2=90, E=85
```
= ((80+90)/4 − 1) + (85/2 + 1)
= (42.5 − 1) + (42.5 + 1)
= 41.5 + 43.5 = 85
```

### Ҷадвали баҳо

| Балл | Ҳарф | Адад | Ҳолат |
|---|---|---|---|
| 90–100 | **A** | 5 | Аъло (Excellent) |
| 76–89  | **B** | 4 | Хуб (Good) |
| 70–75  | **C** | 3 | Қаноатбахш (Satisfactory) |
| 50–69  | **D** | 2 | Қонеъкунанда (Weak) |
| 0–49   | **F** | 1 | Нокомёб (Fail) |

`is_passed = final_score >= 50`

### GPA (шкалаи 0.0–4.0)

```sql
score_to_point(score):
  >= 90  → 4.0
  >= 80  → 3.0
  >= 70  → 2.0
  >= 60  → 1.0
  else   → 0.0

GPA = Σ(score_to_point(final_score) × credits) / Σ credits
```

### НБ (Nota Bene)

```
attendance_pct = present_lessons / total_lessons × 100
if attendance_pct < nb_threshold (system_settings, default 40%)
  → nb_records.is_nb = true
  → student_exam_eligible() = false → имтиҳон манъ
```

---

## 🔒 Хавфсизӣ ва RLS

### Принсипҳои асосӣ

1. **Ҳар ҷадвал RLS дорад** — `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`
2. **Нақшҳо дар `user_roles`** — на дар JWT — пешгирии privilege escalation
3. **SECURITY DEFINER** — `has_role()`, `has_any_role()`, `user_can_view_student()`
4. **Soft delete** — маълумот ҳеҷ гоҳ физикан нест намешавад
5. **Grade Lock** — `trg_protect_final_grades`: final_score бе `recalculated_by` тағйир наxоҳад ёфт
6. **Auto password change** — `must_change_password = true` → `/change-password` redirect
7. **student_exam_eligible()** — шартнома + НБ тафтиш пеш аз имтиҳон
8. **UNIQUE INDEX** — `dorm_allocations WHERE is_active=true` пешгирии дукарата тақсим

### Намунаи RLS policy

```sql
-- Студент танҳо натиҷаҳои худро мебинад
CREATE POLICY "fr_student_self" ON final_results FOR SELECT TO authenticated
  USING (
    student_id IN (SELECT id FROM students WHERE user_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','rector','dean',
      'vice_dean','head_of_department','teacher','registrar','exam_manager']::app_role[])
    OR public.user_can_view_student(auth.uid(), student_id)
  );
```

---

## 🤖 AI Ёрдамчӣ

SMART UMS ду намуди AI ёрдамчӣ дорад:

### 1. Floating KnowledgeAI (ҳамаи саҳифаҳо)
- Тугмаи гирди дар гӯшаи поёни рост — дар **ҳамаи саҳифаҳо** мавҷуд
- **Ба нақш мувофиқ** — донишҷӯ, муаллим, декан ҳар кадом контексти худро мегиранд
- Барои ҷадвал, баҳо, имтиҳон, вазифа, шартнома ва хобгоҳ роҳнамоӣ мекунад

### 2. AI ёрдамчии махсус

| Маршрут | Намуд |
|---|---|
| `/super-admin/ai-settings` | Танзимоти умумии AI |
| `/super-admin/ai-assistant` | AI ёрдамчии маъмур |
| `/rector/ai-assistant` | AI ёрдамчии ректор |
| `/dean/ai-assistant` | AI ёрдамчии декан |
| `/vice-dean/ai-schedule` | **AI созандаи ҷадвал** — пешниҳоди автоматӣ |
| `/hod/ai-assistant` | AI ёрдамчии мудири кафедра |
| `/registrar/ai-assistant` | AI ёрдамчии сабткунанда |
| `/librarian/ai-chat` | **AI чати китобхона** — ёрии ҷустуҷӯ |
| `/test-center/ai-builder` | **AI созандаи тест** — тавлиди саволҳо |
| `/teacher/quizzes/new` | AI барои сохтани тест |

---

## 🧪 Демо аккаунтҳо

Парол барои ҳама: **`Demo1234!`**

| # | Нақш | Email |
|---|---|---|
| 1 | `super_admin` | superadmin@demo.uni |
| 2 | `rector` | rector@demo.uni |
| 3 | `academic_council` | academiccouncil@demo.uni |
| 4 | `dean` | dean@demo.uni |
| 5 | `vice_dean` | vicedean@demo.uni |
| 6 | `head_of_department` | headofdepartment@demo.uni |
| 7 | `teacher` | teacher@demo.uni |
| 8 | `curator` | curator@demo.uni |
| 9 | `student` | student@demo.uni |
| 10 | `parent` | parent@demo.uni |
| 11 | `registrar` | registrar@demo.uni |
| 12 | `librarian` | librarian@demo.uni |
| 13 | `dormitory_manager` | dormitorymanager@demo.uni |
| 14 | `exam_manager` | exammanager@demo.uni |
| 15 | `test_center_admin` | testcenteradmin@demo.uni |

---

## 🚀 Тарзи истифода

### Workflow-и пурра (аз setup то донишҷӯ)

```
1.  /super-admin/faculties      → "+Факулта"
2.  /super-admin/departments    → "+Кафедра"
3.  /super-admin/groups         → "+Гурӯҳ"
4.  /super-admin/classrooms     → "+Синфхона"
5.  /super-admin/calendar       → "+Соли таҳсил" + "+Семестр" + time_slots
6.  /super-admin/subjects       → "+Фан" (credits, hours, exam_type)
7.  /super-admin/curriculum     → "+Нақша" → фанҳо ба нақша
8.  /registrar/students         → "+Донишҷӯ" (edge function credentials)
9.  /super-admin/users          → "+Омӯзгор" → нақш додан
10. /hod/loads                  → teacher_load: омӯзгор × фан × гурӯҳ × семестр
11. /dean/schedule              → "+Дарс" (weekday, slot, classroom)
12. /dean/rating-periods        → "+Давра R1" → "Фаъол"
13. /teacher/journal            → дарс кушодан → ҳозирӣ + баҳо
14. /teacher/ratings            → R1 ворид → Lock
15. /dean/rating-periods        → "+Давра R2" → "Фаъол"
16. /teacher/ratings            → R2 ворид → Lock
17. /exam-manager/sessions      → "+Имтиҳон" → examiner → score → publish
18. /student/results            → final_score худкор ҳисоб (trigger)
19. /registrar/transcripts      → транскрипт сохтан
```

### Workflow-и хобгоҳ

```
1. /dormitory-manager/buildings  → "+Бино" (rooms_2_bed + rooms_4_bed)
2. /dormitory-manager/rooms      → "+Ҳуҷра" → катҳо автоматик сохта мешаванд
3. /student/dormitory            → форми аризаи расмӣ ирсол кардан
4. /dormitory-manager/applications → тасдиқ + таъини кат
5. /dormitory-manager/payments   → сабти пардохт
```

---

## 📁 Сохтори лоиҳа

```
smart-ums/
├── src/
│   ├── App.tsx                          # Router + providers + 140+ маршрут
│   ├── index.css                        # Design tokens (HSL) + print styles
│   ├── i18n/
│   │   └── locales/
│   │       ├── tg.json                  # Тоҷикӣ
│   │       └── ru.json                  # Русӣ
│   │
│   ├── contexts/
│   │   └── AuthContext.tsx              # session, profile, roles[], hasRole(), hasAnyRole()
│   │
│   ├── components/
│   │   ├── auth/ProtectedRoute.tsx      # roles[] prop guard
│   │   ├── layout/
│   │   │   ├── AppLayout.tsx           # sidebar + topbar wrapper
│   │   │   └── AppSidebar.tsx          # nav items бо нақш filtr + unread badge
│   │   ├── ai/KnowledgeAI.tsx          # Floating AI ёрдамчӣ (role-aware)
│   │   ├── smart/                      # SmartCard, SmartTable, SmartBadge,
│   │   │                               # SmartStatCard, SmartShell — компонентҳои умумӣ
│   │   └── ui/                         # shadcn/ui (50+ компонент)
│   │
│   ├── lib/
│   │   ├── confirmDialog.ts            # Диалоги тасдиқ барои амалҳои хатарнок
│   │   ├── enums.ts                    # ATTENDANCE_STATUSES, GRADE_KINDS, useEnumLabels()
│   │   └── utils.ts                    # cn() utility
│   │
│   └── pages/
│       ├── super-admin/
│       │   ├── SuperAdminDashboard.tsx
│       │   ├── ImportCenterPage.tsx    # Воридоти маълумот (CSV/Excel)
│       │   └── SystemBackupPage.tsx    # Нусхабардории система
│       ├── rector/
│       │   ├── RectorDashboard.tsx     # KPI + batch queries (N+1 ислоҳшуда)
│       │   ├── RectorFacultiesPage.tsx
│       │   ├── RectorPerformancePage.tsx
│       │   ├── RectorStaffPage.tsx
│       │   ├── RectorOrdersPage.tsx    # Сохтан + тасдиқи ниҳоӣ
│       │   └── RectorStrategicReportsPage.tsx
│       ├── dean/
│       │   ├── DeanDashboardPage.tsx
│       │   ├── DeanDepartmentsPage.tsx
│       │   ├── DeanGroupsPage.tsx
│       │   ├── DeanStudentsPage.tsx
│       │   ├── DeanTeachersPage.tsx
│       │   ├── DeanExamsPage.tsx
│       │   ├── DeanContractsPage.tsx
│       │   ├── DeanOrdersPage.tsx
│       │   ├── DeanPerformancePage.tsx
│       │   ├── DeanReportsPage.tsx
│       │   ├── DeanAnnouncementsPage.tsx
│       │   ├── DeanApprovalsPage.tsx
│       │   └── DeanCurriculumPage.tsx
│       ├── vice-dean/
│       │   ├── ViceDeanDashboardPage.tsx
│       │   ├── ViceDeanSchedulePage.tsx
│       │   ├── ViceDeanAISchedulePage.tsx  # AI ёрдамчии ҷадвал
│       │   ├── ViceDeanApprovalsPage.tsx
│       │   ├── ViceDeanApprovalHistoryPage.tsx
│       │   ├── ViceDeanContractsPage.tsx
│       │   ├── ViceDeanAttendancePage.tsx
│       │   ├── ViceDeanGroupsPage.tsx
│       │   ├── ViceDeanStudentsPage.tsx
│       │   ├── ViceDeanAtRiskPage.tsx
│       │   ├── ViceDeanPerformancePage.tsx
│       │   ├── ViceDeanCurriculumPage.tsx
│       │   ├── ViceDeanAnnouncementsPage.tsx
│       │   └── ViceDeanReportsPage.tsx
│       ├── head-of-department/
│       │   ├── HodLoadsPage.tsx
│       │   ├── HodSyllabiPage.tsx
│       │   ├── HodTeachersPage.tsx
│       │   ├── HodSubjectsPage.tsx
│       │   ├── HodSchedulePage.tsx
│       │   ├── HodJournalsPage.tsx
│       │   ├── HodPerformancePage.tsx
│       │   ├── HodReportsPage.tsx
│       │   └── HodAIAssistantPage.tsx
│       ├── teacher/
│       │   ├── TeacherDashboard.tsx
│       │   ├── TeacherSchedulePage.tsx
│       │   ├── TeacherGroupsPage.tsx
│       │   ├── TeacherJournalPage.tsx
│       │   ├── TeacherSubjectsPage.tsx
│       │   ├── TeacherQuizListPage.tsx
│       │   ├── TeacherQuizBuilderPage.tsx  # Созандаи тест бо AI
│       │   ├── TeacherQuizDetailPage.tsx
│       │   └── TeacherReportsPage.tsx
│       ├── curator/
│       │   ├── CuratorStudentsPage.tsx
│       │   ├── CuratorAttendancePage.tsx
│       │   ├── CuratorRatingsPage.tsx
│       │   ├── CuratorSchedulePage.tsx
│       │   ├── CuratorHomeworkPage.tsx
│       │   └── CuratorJournalPage.tsx
│       ├── student/
│       │   ├── StudentExamsPage.tsx
│       │   ├── StudentGradesPage.tsx
│       │   ├── StudentRatingsPage.tsx
│       │   ├── StudentResultsPage.tsx
│       │   ├── StudentQuizListPage.tsx
│       │   ├── StudentQuizPlayPage.tsx     # Иҷрои тест дар вақти воқеӣ
│       │   ├── StudentForumPage.tsx        # Форуми донишҷӯён
│       │   └── StudentBadgesPage.tsx       # Нишонаҳои дастовард
│       ├── parent/
│       │   ├── ParentChildrenPage.tsx
│       │   ├── ParentPerformancePage.tsx
│       │   ├── ParentAttendancePage.tsx
│       │   ├── ParentSchedulePage.tsx
│       │   └── ParentContractsPage.tsx
│       ├── registrar/
│       │   ├── RegistrarAdmissionPage.tsx
│       │   ├── RegistrarOrdersPage.tsx
│       │   └── RegistrarArchivesPage.tsx
│       ├── librarian/
│       │   ├── LibrarianBooksPage.tsx
│       │   ├── LibrarianSubmissionsPage.tsx
│       │   ├── LibrarianLoansPage.tsx
│       │   ├── LibrarianReadersPage.tsx
│       │   └── LibrarianReportsPage.tsx
│       ├── dormitory/
│       │   ├── DormitoryBuildingsPage.tsx  # rooms_2_bed + rooms_4_bed
│       │   ├── DormitoryRoomsPage.tsx      # автокати ҳуҷра
│       │   ├── DormitoryResidentsPage.tsx
│       │   ├── DormitoryApplicationsPage.tsx
│       │   └── DormitoryPaymentsPage.tsx
│       ├── exam-manager/
│       │   ├── ExamSessionsPage.tsx
│       │   ├── ExamEligibilityPage.tsx
│       │   ├── ExamOralEntryPage.tsx
│       │   ├── ExamRetakesPage.tsx
│       │   └── ExamExportsPage.tsx
│       ├── test-center/
│       │   ├── TestCenterSessionsPage.tsx
│       │   ├── TestCenterStudentsPage.tsx
│       │   └── TestCenterAnalyticsPage.tsx
│       ├── library/
│       │   └── LibraryAIChatPage.tsx       # AI чати китобхона
│       └── admin/
│           ├── UsersPage.tsx
│           ├── RolesPage.tsx
│           ├── FacultiesPage.tsx
│           ├── DepartmentsPage.tsx
│           ├── GroupsPage.tsx
│           ├── ClassroomsPage.tsx
│           ├── AcademicCalendarPage.tsx
│           ├── SubjectsPage.tsx
│           ├── CurriculumPlansPage.tsx
│           ├── StudentsPage.tsx
│           ├── AuditLogsPage.tsx
│           ├── ApprovalInboxPage.tsx       # Сандуқи тасдиқ
│           ├── ImportExportPage.tsx        # Воридот/содирот
│           ├── AISettingsPage.tsx          # Танзимоти AI
│           └── SettingsPage.tsx
│
└── supabase/
    ├── migrations/
    │   ├── 20260419155144_base_schema.sql          # Фаза 1: profiles, ташкилот, нақшҳо, RLS
    │   ├── 20260419160653_academic.sql              # Фаза 2: фанҳо, нақша, ҷадвал, маҷла
    │   ├── 20260419160717_ratings_exams.sql         # Фаза 3: рейтинг, имтиҳон, натиҷа, triggers
    │   ├── 20260419162252_teacher_contracts.sql     # Фаза 4: профили омӯзгор, шартнома, огоҳиҳо
    │   ├── 20260420000001_docs_parent.sql           # Фаза 5: силлабус, вазифа, транскрипт, регистратор
    │   ├── 20260420000002_services.sql              # Фаза 6: китобхона, хобгоҳ, тестҳо, хавф
    │   ├── 20260420000003_rls_hardening.sql         # RLS мустаҳкамкунӣ
    │   ├── 20260420000004_completion_logic.sql      # GPA, буйруқ, grade lock
    │   ├── 20260504151500_dormitory_hardening.sql   # Хобгоҳ: RPCs, triggers, UNIQUE index
    │   └── 20260504162000_dormitory_enrichment.sql  # rooms_2_bed/4_bed, preferred_room_type
    └── functions/
        ├── admin-create-student/                    # Edge: auth + students + credentials
        └── seed-demo/                               # Edge: 15 демо аккаунт + маълумоти тест
```

---

## 💻 Насб ва запуск

### Талаботи пешакӣ

- Node.js ≥ 18
- npm ≥ 9
- Supabase аккаунт (ройгон)

### 1. Clone ва насб

```bash
git clone <repo-url>
cd smart-ums
npm install
```

### 2. Supabase танзим

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://xxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJh...
```

### 3. Migrations иҷро кардан

Дар Supabase Dashboard → SQL Editor ҳар файли migration-ро ба тартиб иҷро кунед:

```
supabase/migrations/20260419155144_base_schema.sql
supabase/migrations/20260419160653_academic.sql
supabase/migrations/20260419160717_ratings_exams.sql
supabase/migrations/20260419162252_teacher_contracts.sql
supabase/migrations/20260420000001_docs_parent.sql
supabase/migrations/20260420000002_services.sql
supabase/migrations/20260420000003_rls_hardening.sql
supabase/migrations/20260420000004_completion_logic.sql
supabase/migrations/20260504151500_dormitory_hardening.sql
supabase/migrations/20260504162000_dormitory_enrichment.sql
```

### 4. Edge functions deploy (ихтиёрӣ)

```bash
npx supabase functions deploy admin-create-student
npx supabase functions deploy seed-demo
```

### 5. Запуск

```bash
npm run dev        # Development → http://localhost:5173
npm run build      # Production build
npm run preview    # Preview build
```

---

## ✨ Хусусиятҳои барҷаста

| Хусусият | Тавсиф |
|---|---|
| **140+ маршрут** | Ҳар нақш панели алоҳидаи худро дорад |
| **15 нақш** | Ҳар нақш ба ҳамаи зерсаҳифаҳои худ дастрасӣ дорад |
| **Batch queries** | N+1 ислоҳ — факултетҳо бо 6 запрос ҳисоб (на N×4) |
| **AI ёрдамчӣ** | Дар ҳамаи саҳифаҳо бо контексти нақш |
| **Тестҳо (Quiz)** | Омӯзгор месозад, AI ёрдам мекунад, донишҷӯ иҷро мекунад |
| **Форум** | Муҳити баҳси донишҷӯён |
| **Нишонаҳо** | Геймификатсия барои донишҷӯён |
| **Воридот/содирот** | CSV/Excel барои маълумоти донишгоҳ |
| **AI ҷадвал** | Vice-dean учун пешниҳоди автоматии ҷадвал |
| **Нусхабардорӣ** | Системаи backup барои маъмур |
| **Хобгоҳ пурра** | 4 RPC, trigger, UNIQUE idx, автокат |

---

© 2026 SMART UMS — Smart University Management System for Tajikistan
