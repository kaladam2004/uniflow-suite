# SMART UMS — Системаи Мудирияти Донишгоҳӣ

> Платформаи комплексии идоракунии донишгоҳ барои Тоҷикистон.  
> Production-grade University Management System for Tajikistan.

**Stack:** React 18 · Vite 5 · TypeScript · Tailwind CSS · shadcn/ui · Supabase (Postgres, Auth, RLS, Edge Functions)  
**Забонҳо:** Тоҷикӣ (асосӣ) + Русӣ · i18next  
**Дизайн:** Тарзи миллии тоҷикӣ — crimson `354 78% 42%`, navy `218 60% 22%`, gold `42 78% 52%` (HSL semantic tokens)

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
9. [Demo accounts](#-demo-accounts)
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
│  ┌──────────────┐  ┌─────────────────────┐  ┌───────────────┐   │
│  │ Auth (JWT)   │  │ PostgreSQL           │  │ Edge Functions│   │
│  │ • email/pass │  │ • RLS (all tables)  │  │ • create-     │   │
│  │ • must_change│  │ • triggers          │  │   student     │   │
│  │   _password  │  │ • SECURITY DEFINER  │  │ • seed-demo   │   │
│  └──────────────┘  └─────────────────────┘  └───────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

**Принсипҳои меъморӣ:**

| Принсип | Тавсиф |
|---|---|
| **RLS ҳар ҷадвал** | Ҳама рухсат тавассути политикаҳои Postgres — frontend ягон маълумоти беиҷоза нахоҳад гирифт |
| **user_roles ҷудо** | Нақшҳо дар ҷадвали алоҳида бо `faculty_id / department_id / group_id` scope |
| **SECURITY DEFINER** | `has_role()`, `has_any_role()`, `user_can_view_student()` — пешгирии recursion |
| **Soft delete** | `deleted_at TIMESTAMPTZ` дар faculties, departments, groups, classrooms, subjects, students, profiles |
| **Audit log** | Ҳар тағйироти нақш тавассути trigger ба `audit_logs` |
| **Auto-recompute** | `trg_rating_recompute` + `trg_exam_result_recompute` → final_results худкор |
| **Grade lock** | `trg_protect_final_grades` — тағйири final_score пас аз ворид мамнӯъ аст |
| **GPA sync** | `sync_student_gpa()` → `students.gpa` (0.00–4.00) ва `total_credits` |
| **Order side-effects** | `trg_student_order_execution` → ҳолати донишҷӯ бо буйруқ тағйир |

---

## 🧩 Модулҳои система

| # | Модул | Маршрут | Нақшҳои асосӣ |
|---|---|---|---|
| 0 | **Auth** | `/login` `/forgot-password` `/reset-password` `/change-password` | ҳама |
| 1 | **Organization** | `/admin/faculties` `/admin/departments` `/admin/groups` `/admin/classrooms` `/admin/calendar` | super_admin, rector, dean |
| 2 | **Curriculum** | `/admin/subjects` `/admin/curriculum` | super_admin, academic_council, dean |
| 3 | **Schedule** | `/schedule` | super_admin, dean, vice_dean (edit) · teacher, curator, student (read) |
| 4 | **Journal** | `/journal` | teacher (edit) · dean, head_of_dept, curator (read) · student (own) |
| 5 | **Ratings** | `/ratings` `/rating-periods` | teacher (enter) · dean, vice_dean (approve/lock) |
| 6 | **Exams & Results** | `/exams` `/results` | exam_manager (create) · teacher (score) · student, parent (read) |
| 7 | **Syllabus** | `/syllabus` | teacher (create) · head_of_dept, dean (approve) · student (read) |
| 8 | **Homework** | `/homework` | teacher (publish, grade) · student (submit) |
| 9 | **Transcript** | `/transcript` | registrar (create) · student, rector (read) |
| 10 | **Contracts** | `/contracts` | student (submit) · vice_dean (verify) · registrar (manage) |
| 11 | **Library** | `/library` | librarian (CRUD, approve) · teacher (submit) · student (browse) |
| 12 | **Dormitory** | `/dormitory` | dormitory_manager (allocate) · student (apply) · curator (view) |
| 13 | **Announcements** | `/announcements` | dean, rector, registrar (create) · ҳама (read) |
| 14 | **Registrar** | `/registrar` `/students` | registrar (orders, archive) |
| 15 | **Profiles** | `/teacher-profile` `/student-profile` | teacher (own+edit) · student (own) |
| 16 | **Role dashboards** | `/curator-dashboard` `/head-of-department` `/parent-portal` | curator, head_of_dept, parent |
| 17 | **Test Center** | `/test-center` | test_center_admin |
| 18 | **Notifications** | `/notifications` | ҳама (own) |
| 19 | **Profile settings** | `/profile` | ҳама (own) |
| ⚙ | **Admin** | `/admin/users` `/admin/roles` `/admin/audit-logs` `/admin/settings` | super_admin |

---

## 👥 Ролҳо ва вазифаҳо

Дар `app_role` enum **15 нақш** мавҷуд аст. Ҳар нақш дар `user_roles` сабт мешавад бо scope: `faculty_id / department_id / group_id`.

---

### 1. `super_admin` — Маъмури олӣ

Дастрасии пурра ба ҳамаи маълумот. Ба ҳамаи саҳифаҳо дастрасӣ дорад.

| Саҳифа | Вазифа |
|---|---|
| `/admin/users` | Эҷод, тағйир, блок, архив кардан · password reset · status |
| `/admin/roles` | Додан ва гирифтани нақш · scope интихоб (faculty/dept/group) |
| `/admin/faculties` | CRUD факултетҳо + soft delete |
| `/admin/departments` | CRUD кафедраҳо |
| `/admin/groups` | CRUD гурӯҳҳо |
| `/admin/classrooms` | CRUD синфхонаҳо бо намуд (lecture/lab/seminar/computer/sport) |
| `/admin/calendar` | CRUD соли таҳсил, семестрҳо, санаҳои R1/R2/exam, time_slots |
| `/admin/subjects` | CRUD фанҳо бо credits, hours breakdown, exam type |
| `/admin/curriculum` | CRUD нақшаҳои таълимӣ + фанҳо ба нақша |
| `/admin/audit-logs` | Тамошои ҳамаи тағйироти нақши ҳамаи корбарон |
| `/admin/settings` | Танзимот: university_name, rector_approval, exam_block, nb_threshold |
| `/students` | Ҳамаи донишҷӯён, CRUD, ирсоли credentials |
| Ҳамаи дигар | Дастрасии пурра — ✅ |

---

### 2. `rector` — Ректор

Назорати стратегии умумии донишгоҳ. Дастрасии пурра ба read, тасдиқ ба баъзе.

| Саҳифа | Вазифа |
|---|---|
| `/admin/faculties` | Эҷод ва тағйири факултетҳо |
| `/admin/calendar` | Эҷод ва идораи соли таҳсил ва семестрҳо |
| `/rating-periods` | Тасдиқ ва тамошои давраи рейтинг |
| `/transcript` | Тасдиқ ва тамошои ҳамаи транскриптҳо |
| `/students` | Тамошои ҳамаи донишҷӯён |
| `/results` | Тамошои натиҷаҳои ҳама факултетҳо |
| `/contracts` | Тамошо ва тасдиқи шартномаҳо |
| `/announcements` | Эҷоди эъломияҳои умумидонишгоҳӣ |

**Scope:** ҳамаи факултетҳо бе маҳдудият.

---

### 3. `academic_council` — Шӯрои илмӣ

Тасдиқи санадҳои академӣ.

| Саҳифа | Вазифа |
|---|---|
| `/admin/subjects` | Тасдиқ ва архив кардани фанҳо |
| `/admin/curriculum` | Тасдиқи нақшаҳои таълимӣ |
| `/rating-periods` | Тамошои давраҳои рейтинг |
| `/results` | Тамошои натиҷаҳои ниҳоӣ |

---

### 4. `dean` — Декан

Идораи пурраи факултети худ.

| Саҳифа | Вазифа |
|---|---|
| `/admin/departments` | CRUD кафедраҳои факулта |
| `/admin/groups` | CRUD гурӯҳҳои факулта |
| `/admin/classrooms` | Идораи синфхонаҳо |
| `/schedule` | Тамошо ва сохтани ҷадвали факулта |
| `/journal` | Тамошои ҳамаи маҷлаҳои факулта |
| `/ratings` | Тамошои R1/R2 барои ҳама гурӯҳҳои факулта |
| `/rating-periods` | Фаъолсозӣ ва бастани давраи рейтинг |
| `/exams` `/results` | Тамошои ҳамаи имтиҳонҳо ва натиҷаҳо |
| `/syllabus` | Тасдиқи силлабусҳо |
| `/transcript` | Тасдиқ ва сохтани транскрипт |
| `/contracts` | Тамошо ва тасдиқи шартномаҳои факулта |
| `/students` | Ҳамаи донишҷӯёни факулта |
| `/teacher-profile` | Тамошои профилҳои омӯзгорон |
| `/announcements` | Эҷоди эъломияҳо |

**Scope (RLS):** `faculty_id` — танҳо маълумоти факултети худ.

---

### 5. `vice_dean` — Муовини декан

Ҳамон вазифаҳои декан, бо таваҷҷӯҳ ба ҷараёни таҳсил.

| Саҳифа | Вазифа |
|---|---|
| `/admin/departments` `/admin/groups` | Тамошо ва тағйир |
| `/schedule` | Сохтан ва тағйири ҷадвал |
| `/ratings` | Тасдиқ ва lock кардани R1/R2 |
| `/rating-periods` | Идораи давраи рейтинг |
| `/exams` `/results` | Тамошо |
| `/syllabus` | Тасдиқ |
| `/transcript` | Сохтан |
| `/contracts` | Тасдиқ: NOT_SUBMITTED → SUBMITTED → VERIFIED / REJECTED |

**Scope:** танҳо факултети худ.

---

### 6. `head_of_department` — Мудири кафедра

| Саҳифа | Вазифа |
|---|---|
| `/head-of-department` | **Панели асосӣ:** омӯзгорон · таъин кардани юклама (teacher×subject×group×semester) · тасдиқи силлабусҳо |
| `/admin/departments` | Тамошои кафедраи худ |
| `/admin/subjects` | Идораи фанҳои кафедра |
| `/schedule` | Ҷадвали кафедра (read) |
| `/journal` | Маҷлаи омӯзгорон (read) |
| `/ratings` | Рейтингҳои кафедра (read) |
| `/syllabus` | Тасдиқ / рад кардани силлабусҳо (approve/reject) |
| `/teacher-profile` | Профили худ (edit) + профили омӯзгорон кафедра (read) |

**Scope:** `department_id` — танҳо омӯзгорон ва гурӯҳҳои кафедраи худ.

---

### 7. `teacher` — Омӯзгор

| Саҳифа | Вазифа |
|---|---|
| `/teacher-profile` | Профили пурра: таҳсилот, таҷриба, нашрияҳо, лоиҳаҳо, мукофотҳо, малакаҳо, забонҳо, ҳаволаҳо · чопи CV |
| `/schedule` | Ҷадвали дарсҳои худ (read-only) |
| `/journal` | Кушодани маҷла → мавзӯъ → ҳозирӣ → баҳои ҷорӣ (танҳо barои дарсҳои худ) |
| `/ratings` | Ворид кардани R1/R2 (танҳо дар давраи фаъол, танҳо гурӯҳ-фанҳои худ) |
| `/exams` | Ворид кардани натиҷаи имтиҳон (танҳо ҳамчун examiner) |
| `/results` | Тамошои натиҷаҳои донишҷӯёни худ |
| `/syllabus` | Сохтан (draft) → ирсол барои тасдиқ → тамошо |
| `/homework` | Нашр кардани вазифа · тамошои ирсолот · гузоштани баҳо |
| `/library` | Ирсоли китоби диҷиталӣ · тамошои каталог |
| `/announcements` | Тамошо |

**Scope:** танҳо `lesson_instances.teacher_id = auth.uid()` ва `teacher_loads` мувофиқ.

---

### 8. `curator` — Куратори гурӯҳ

| Саҳифа | Вазифа |
|---|---|
| `/curator-dashboard` | **Панели куратор:** иштирок % · НБ · ҳолати шартнома · сатҳи хавф (risk_scores) · ирсоли огоҳинома |
| `/schedule` | Ҷадвали гурӯҳ (read) |
| `/journal` | Маҷлаи гурӯҳ (read) |
| `/ratings` | Рейтингҳои гурӯҳ (read) |
| `/results` | Натиҷаҳои гурӯҳ (read) |
| `/dormitory` | Аризаҳои хобгоҳи гурӯҳ (read) |
| `/announcements` | Тамошо |

**Scope:** `user_roles.group_id` — `user_can_view_student()` тафтиш мекунад.

---

### 9. `student` — Донишҷӯ

| Саҳифа | Вазифа |
|---|---|
| `/student-profile` | Профили пурра · **Ҷадвал** (schedule tab) · Иштирок · Рейтинг · Имтиҳонҳо · Натиҷаҳо · Вазифа · **Силлабус** · Шартнома · НБ · Хобгоҳ · чопи профил |
| `/schedule` | Ҷадвали гурӯҳи худ (read-only) |
| `/ratings` | Рейтингҳои худ (read-only) |
| `/results` | Натиҷаҳои ниҳоии худ |
| `/exams` | Имтиҳонҳои худ |
| `/homework` | Тамошо ва ирсоли вазифаи хонагӣ |
| `/transcript` | Транскрипти академии худ |
| `/library` | Тамошои каталог ва дастрасӣ ба китобҳои ошкор |
| `/dormitory` | Арз кардан барои хобгоҳ · тамошои ҳолат |
| `/announcements` | Тамошо |

**Scope:** `students.user_id = auth.uid()` — танҳо маълумоти худ.

---

### 10. `parent` — Волидайн

| Саҳифа | Вазифа |
|---|---|
| `/parent-portal` | Интихоби фарзанд · иштирок % · НБ · рейтинг · натиҷаҳои ниҳоӣ · ҳолати шартнома |
| `/results` | Натиҷаҳои фарзанд (read) |
| `/exams` | Имтиҳонҳои фарзанд (read) |
| `/ratings` | Рейтингҳои фарзанд (read) |
| `/announcements` | Тамошо |

**Scope:** `parent_students` — танҳо фарзандоне ки пайваст аст.

---

### 11. `registrar` — Сабткунанда

| Саҳифа | Вазифа |
|---|---|
| `/registrar` | **Донишҷӯён**: ҷустуҷӯ, тамошо · **Буйруқҳо** (6 намуд): draft→submitted→approved→executed→archived · ҳангоми executed → ҳолати донишҷӯ худкор тағйир · **Бойгонӣ**: archive_records |
| `/students` | Сохтан ва тамошои донишҷӯён |
| `/transcript` | Сохтан ва додани транскриптҳои расмӣ |
| `/contracts` | Тамошо ва тасдиқ |
| `/announcements` | Эҷод |

**Scope:** ҳамаи донишҷӯён бе маҳдудияти факулта.

---

### 12. `librarian` — Китобдор

| Саҳифа | Вазифа |
|---|---|
| `/library` | CRUD китобҳо · тасдиқ/рад ирсолоти омӯзгорон · категорияҳо · омори дастрасӣ · ҷустуҷӯ ва филтр |

**Мебинад:** ҳамаи китобҳо (ошкор ва пӯшида), ирсолот, log.

---

### 13. `dormitory_manager` — Мудири хобгоҳ

| Саҳифа | Вазифа |
|---|---|
| `/dormitory` | Омор (ҷойҳои холӣ/банд) · тасдиқ/рад аризаҳо · тақсими ҷой (хобгоҳ→ҳуҷра→кат) · пешгирии дукарата (UNIQUE index) |

---

### 14. `exam_manager` — Мудири имтиҳон

| Саҳифа | Вазифа |
|---|---|
| `/exams` | Сохтани имтиҳон · таъин кардани examiner · ворид кардани натиҷа · lock/unlock · тафтиши student_exam_eligible() · идораи retake |

**Мебинад:** ҳамаи имтиҳонҳо бе маҳдудияти факулта.

---

### 15. `test_center_admin` — Маъмури маркази тест

| Саҳифа | Вазифа |
|---|---|
| `/test-center` | Тестҳои фаъол · тестҳои дар интизор · ҳамаи тестҳо (filter: active/archived) · activate/stop · дидани натиҷаҳо |

**Редирект:** пас аз логин ба `/test-center` мефиристад.

---

## 📊 Матритсаи дастрасӣ

| Саҳифа | s_adm | rector | acad | dean | v_dean | head | teach | curat | stud | parent | regist | lib | dorm | exam | test |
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
| `/admin/audit-logs` | ✅ | | | | | | | | | | | | | | |
| `/admin/settings` | ✅ | | | | | | | | | | | | | | |
| `/students` | ✅ | ✅ | | ✅ | ✅ | ✅ | 👁 | 👁 | | | ✅ | | | | |
| `/schedule` | ✅ | | | ✅ | ✅ | 👁 | 👁 | 👁 | 👁 | | | | | | |
| `/journal` | ✅ | | | ✅ | ✅ | 👁 | ✅ | 👁 | 👁 | | | | | | |
| `/ratings` | ✅ | | | 👁 | ✅ | 👁 | ✅ | 👁 | 👁 | 👁 | | | | | |
| `/rating-periods` | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | | | | | | |
| `/exams` | ✅ | | | 👁 | 👁 | | ✅ | | 👁 | 👁 | | | | ✅ | |
| `/results` | ✅ | ✅ | 👁 | 👁 | 👁 | | 👁 | 👁 | 👁 | 👁 | | | | | |
| `/syllabus` | ✅ | | | ✅ | ✅ | ✅ | ✅ | | 👁 | | | | | | |
| `/homework` | ✅ | | | | | | ✅ | | ✅ | | | | | | |
| `/transcript` | ✅ | ✅ | | ✅ | ✅ | | | | 👁 | | ✅ | | | | |
| `/contracts` | ✅ | ✅ | | ✅ | ✅ | | | | ✅ | 👁 | ✅ | | | | |
| `/library` | ✅ | | | | | | ✅ | | ✅ | | | ✅ | | | |
| `/dormitory` | ✅ | | | | | | | 👁 | ✅ | | | | ✅ | | |
| `/registrar` | ✅ | | | | | | | | | | ✅ | | | | |
| `/announcements` | ✅ | ✅ | | ✅ | ✅ | | | | ✅ | ✅ | ✅ | | | | |
| `/test-center` | ✅ | | | | | | | | | | | | | | ✅ |
| `/curator-dashboard` | | | | | | | | ✅ | | | | | | | |
| `/head-of-department` | | | | | | ✅ | | | | | | | | | |
| `/parent-portal` | | | | | | | | | | ✅ | | | | | |
| `/teacher-profile` | ✅ | | | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | | | |
| `/student-profile` | | | | | | | | | ✅ | | | | | | |
| `/notifications` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `/profile` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

> **Рамзҳо:** ✅ = edit · 👁 = read-only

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
dorm_app_status        -- pending | approved | rejected | allocated | cancelled
dorm_bed_status        -- available | occupied | maintenance
order_status           -- draft | submitted | approved | executed | archived
order_type             -- admission | expulsion | transfer | academic_leave | graduation | reinstatement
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
```

**Ташкилот**
```
faculties           id, name_tg, name_ru, code, dean_id
departments         id, name_tg, faculty_id, head_user_id
groups              id, name, code, faculty_id, department_id, curator_id, course
classrooms          id, building, number, capacity, type
academic_years      id, name, is_current, start_date, end_date
semesters           id, year_id, type, is_current, r1/r2/exam window dates
time_slots          id, slot_number, start_time, end_time
```

**Профилҳо**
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
curriculum_plans    id, name, faculty_id, status (draft|approved|archived)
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

**Мазмун ва ҳуҷҷат**
```
syllabi             id, teacher_id, subject_id, group_id, semester_id, title, status
syllabus_topics     id, syllabus_id, week, title, lecture_hours, seminar_hours, lab_hours, srs_hours
homework_assignments id, teacher_id, subject_id, group_id, title, description, due_date, max_score, status
homework_submissions id, assignment_id, student_id, content, submitted_at, score, status
transcripts         id, student_id, issued_by, issued_at, status
transcript_items    id, transcript_id, subject_id, r1, r2, exam, final, letter_grade, credits
student_contracts   id, student_id, contract_number, contract_date, amount, currency, status
contract_status_history  id, contract_id, from_status, to_status, changed_by, note, created_at
student_orders      id, registrar_id, student_id, type, status, description, approved_by, executed_at
archive_records     id, type, reference_id, title, archived_by, notes
```

**Хавф**
```
risk_scores         id, student_id, semester_id, composite_score, risk_level, factors JSONB
risk_alerts         id, student_id, type, message, is_resolved
```

**Хизматҳо**
```
book_categories     id, name_tg, parent_id
books               id, title, author, category_id, isbn, year, file_url, cover_url, status, access_level
teacher_book_submissions  id, teacher_id, title, file_url, status
book_download_logs  id, book_id, user_id, downloaded_at

dormitories         id, name, address, total_rooms
dorm_rooms          id, dormitory_id, floor, room_number, capacity
dorm_beds           id, room_id, bed_number, status
dorm_applications   id, student_id, semester_id, reason, status, priority_score
dorm_allocations    id, application_id, bed_id, assigned_at, is_active  -- UNIQUE(bed_id, is_active)
dorm_payment_logs   id, allocation_id, amount, paid_at

tests               id, teacher_id, subject_id, title, time_limit_min, starts_at, status
test_questions      id, test_id, text, type, order
test_options        id, question_id, text, is_correct
test_attempts       id, test_id, student_id, started_at, score, answers JSONB

notifications       id, user_id, type, title, body, status, read_at
announcements       id, author_id, title, body, audience, is_pinned, expires_at
system_settings     id, key, value, updated_by
```

### Функсияҳо ва triggers

| Функсия / Trigger | Вазифа |
|---|---|
| `handle_new_user()` | Баъди auth.users insert → profile месозад |
| `has_role(uid, role)` | SECURITY DEFINER — барои RLS |
| `has_any_role(uid, roles[])` | SECURITY DEFINER — барои RLS |
| `user_can_view_student(uid, sid)` | Single source of truth: curator(group) + parent(parent_students) |
| `audit_user_role_change()` | Ҳар тағйироти нақш → audit_logs |
| `recompute_final_result(sid, subj, sem)` | Формулаи асосии баҳо |
| `trg_rating_recompute` | R1/R2 insert/update → recompute |
| `trg_exam_result_recompute` | exam_result publish → recompute |
| `trg_contract_status` | Status тағйир → contract_status_history |
| `trg_notify_contract_change` | Status тағйир → notifications |
| `trg_student_order_execution` | Order executed → student.status тағйир |
| `protect_finalized_grades()` | final_score пас аз ворид тағйир намедиҳад |
| `sync_student_gpa(sid)` | final_results → students.gpa (0.00–4.00) |
| `score_to_point(score)` | 100-ball → 4.0 scale конвертер |
| `student_exam_eligible(sid)` | Тафтиши шартнома + nb_records пеш аз имтиҳон |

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
Schedule Lesson: weekday × time_slot × classroom (пешгирии ихтилоф)
```

### 2. Ҷараёни таҳсил (teacher)

```
Schedule Lesson
  → Lesson Instance (барои санаи муайян)
      → Attendance (present/absent/late/excused)
      → Current Grade (0–100, kind)
  → Homework Assignment (published)
      → Homework Submission (student)
          → Grade (teacher)
  → Syllabus: draft → submitted → approved (head_of_dept)
```

### 3. Баҳогузорӣ (баҳои ниҳоӣ)

```
Rating Period (dean/vice_dean activate)
  → R1 (teacher enters, 0–100, only in active period)
  → R2 (teacher enters)
  → trg_rating_recompute → final_results.r1_score, r2_score

Exam (exam_manager creates)
  → exam_result (teacher/examiner enters score)
  → published_at set → trg_exam_result_recompute
      → recompute_final_result():
          final = ((R1+R2)/4 - 1) + (E/2 + 1)
          letter_grade, numeric_grade, is_passed

NB check:
  attendance_pct < 40% → nb_records.is_nb = true
  student_exam_eligible() returns false → exam blocked
```

### 4. Шартнома

```
Student submits → contract_status = submitted
  → Vice Dean: verified | rejected
      → trg_contract_status → contract_status_history
      → trg_notify_contract_change → notifications (student)
          → student_exam_eligible() тафтиш дар exam workflow
```

### 5. Буйруқ (Registrar)

```
Registrar → draft → submitted → approved (rector/dean) → executed → archived
                                                   ↓
                                   trg_student_order_execution:
                                   admission   → student.status = active
                                   expulsion   → status = expelled
                                   graduation  → status = graduated
                                   academic_leave → status = on_leave
                                   transfer    → group_id (manual update)
                                   reinstatement → status = active
```

### 6. Хобгоҳ

```
Student → dorm_applications (pending)
  → dormitory_manager: approved | rejected
      → approved: интихоби дorm_bed (available)
          → dorm_allocations (UNIQUE: bed_id + is_active)
          → dorm_beds.status = occupied
```

### 7. GPA Update

```
final_results insert/update
  → sync_student_gpa(student_id):
      score_to_point(final_score) × credits / Σ credits → gpa
      Σ credits → total_credits
  → students.gpa, students.total_credits тағйир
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
= (170/4 − 1) + (42.5 + 1)
= 41.5 + 43.5 = 85
```

### Ҷадвали баҳо

| Балл | Ҳарф | Адад | Ҳолат |
|---|---|---|---|
| 90–100 | **A** | 5 | Аъло (Excellent) |
| 76–89 | **B** | 4 | Хуб (Good) |
| 70–75 | **C** | 3 | Қаноатбахш (Satisfactory) |
| 50–69 | **D** | 2 | Қонеъкунанда (Weak) |
| 0–49 | **F** | 1 | Нокомёб (Fail) |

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

`students.gpa` (NUMERIC 3,2) ва `students.total_credits` пас аз ҳар навсозии `final_results` худкор тағйир меёбанд.

### НБ (nota bene)

```
attendance_pct = present_lessons / total_lessons × 100
if attendance_pct < nb_threshold_pct (system_settings, default 40%)
  → nb_records.is_nb = true
  → student_exam_eligible() = false
  → имтиҳон манъ
```

---

## 🔒 Хавфсизӣ ва RLS

### Принсипҳои асосӣ

1. **Ҳар ҷадвал RLS дорад** — `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`
2. **Нақшҳо дар `user_roles`** — на дар JWT, на дар `profiles` — пешгирии privilege escalation
3. **SECURITY DEFINER** — `has_role()`, `has_any_role()`, `user_can_view_student()` recursion-proof
4. **Soft delete** — маълумот ҳеҷ гоҳ физикан нест намешавад
5. **Grade Lock** — `trg_protect_final_grades`: пас аз ворид, `final_score` бе `recalculated_by` тағйир наxоҳад ёфт
6. **Auto password change** — `must_change_password = true` → `/change-password` redirect
7. **student_exam_eligible()** — шартнома (агар `exam_block_unverified_contract=true`) ва НБ тафтиш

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

## 🧪 Demo accounts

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

### Workflow-и пурра (super_admin → студент)

```
1.  /admin/faculties      → "+Факулта"
2.  /admin/departments    → "+Кафедра"
3.  /admin/groups         → "+Гурӯҳ"
4.  /admin/classrooms     → "+Синфхона"
5.  /admin/calendar       → "+Соли таҳсил" + "+Семестр" + time_slots
6.  /admin/subjects       → "+Фан" (credits, hours, exam_type)
7.  /admin/curriculum     → "+Нақша" → фанҳо ба нақша
8.  /students             → "+Донишҷӯ" (edge function credentials)
9.  /admin/users          → "+Омӯзгор" → нақш додан
10. /admin/roles          → teacher_load: омӯзгор×фан×гурӯҳ
11. /schedule             → "+Дарс" (weekday, slot, classroom)
12. /rating-periods       → "+Давра R1" → "Фаъол"
13. /journal              → дарс кушодан → ҳозирӣ + баҳо
14. /ratings              → R1 ворид → "Lock"
15. /rating-periods       → "+Давра R2" → "Фаъол"
16. /ratings              → R2 ворид → "Lock"
17. /exams                → "+Имтиҳон" → examiner таъин → score ворид → publish
18. /results              → final_score худкор ҳисоб (trigger)
19. /transcript           → транскрипт сохтан (registrar)
```

### Логин ва тағйири забон

1. `/login` → email + парол
2. Агар `must_change_password=true` → `/change-password`
3. Забон: `/profile` → забон (TJ / RU) → "Захира"
4. Забон дар ҳамон лаҳза тавассути `i18n.changeLanguage()` тағйир меёбад

---

## 📁 Сохтори лоиҳа

```
uniflow-suite/
├── src/
│   ├── App.tsx                          # Router + providers + ҳамаи 30+ маршрут
│   ├── index.css                        # Design tokens (HSL) + print styles
│   ├── i18n/
│   │   └── locales/
│   │       ├── tg.json                  # Тоҷикӣ (~400 калид)
│   │       └── ru.json                  # Русӣ (~400 калид)
│   │
│   ├── contexts/
│   │   └── AuthContext.tsx              # session, profile, roles[], hasRole(), primaryRole, hasAnyRole()
│   │
│   ├── components/
│   │   ├── auth/
│   │   │   └── ProtectedRoute.tsx       # roles[] prop guard
│   │   ├── layout/
│   │   │   ├── AppLayout.tsx            # sidebar + topbar wrapper
│   │   │   └── AppSidebar.tsx           # nav items бо нақш filtr + unread badge
│   │   ├── ai/
│   │   │   └── KnowledgeAI.tsx          # Floating AI assistant (role-aware knowledge base)
│   │   ├── PageHeader.tsx               # Стандарти header + EmptyState
│   │   └── ui/                          # shadcn/ui (50+ компонент)
│   │
│   ├── lib/
│   │   ├── enums.ts                     # ATTENDANCE_STATUSES, GRADE_KINDS, useEnumLabels()
│   │   └── utils.ts                     # cn() utility
│   │
│   ├── pages/
│   │   ├── Dashboard.tsx                # Role-based redirect + stats (super_admin/rector/acad_council/dean/vice_dean)
│   │   ├── NotificationsPage.tsx        # Огоҳиномаҳо: read/delete, unread badge
│   │   ├── ProfilePage.tsx              # Тағйири профил + парол + забон
│   │   ├── SchedulePage.tsx             # Week grid, CRUD (vice_dean/dean), read (others)
│   │   ├── JournalPage.tsx              # Маҷла: ҳозирӣ + баҳои ҷорӣ
│   │   ├── RatingsPage.tsx              # R1/R2 ворид + lock
│   │   ├── ExamsPage.tsx                # Сохтан + score ворид + publish
│   │   ├── ResultsPage.tsx              # Натиҷаҳои ниҳоӣ
│   │   ├── TeacherProfilePage.tsx       # CV: таҳсилот, таҷриба, нашрияҳо, малакаҳо… (canEdit=owner||admin)
│   │   ├── StudentProfilePage.tsx       # 9 tab: маълумот, ҷадвал, иштирок, рейтинг, имтиҳон, натиҷа, вазифа, силлабус, шартнома
│   │   ├── ContractsPage.tsx            # Шартномаҳо + таъриx
│   │   ├── LibraryPage.tsx              # Каталог + CRUD (librarian) + submit (teacher)
│   │   ├── DormitoryPage.tsx            # Аризаҳо + тақсим
│   │   ├── ParentPortalPage.tsx         # Портали волидайн
│   │   ├── RegistrarPage.tsx            # Буйруқҳо + бойгонӣ
│   │   ├── RatingPeriodsPage.tsx        # Давраи рейтинг
│   │   ├── CuratorDashboardPage.tsx     # Куратор: НБ, хавф, шартнома, ҳозирӣ
│   │   ├── AnnouncementsPage.tsx        # Эъломияҳо + CRUD (admin roles)
│   │   ├── HomeworkPage.tsx             # Вазифа (teacher: publish+grade · student: submit)
│   │   ├── SyllabusPage.tsx             # Силлабус + topics + approve/reject
│   │   ├── TranscriptPage.tsx           # Транскрипт + статистика
│   │   ├── HeadOfDepartmentPage.tsx     # Мудири кафедра: loads + syllabi queue
│   │   ├── TestCenterDashboard.tsx      # Маркази тест: activate/stop tests
│   │   ├── auth/
│   │   │   ├── Login.tsx
│   │   │   ├── ForgotPassword.tsx
│   │   │   ├── ResetPassword.tsx
│   │   │   └── ChangePassword.tsx
│   │   └── admin/
│   │       ├── FacultiesPage.tsx
│   │       ├── DepartmentsPage.tsx
│   │       ├── GroupsPage.tsx
│   │       ├── ClassroomsPage.tsx
│   │       ├── AcademicCalendarPage.tsx
│   │       ├── SubjectsPage.tsx
│   │       ├── CurriculumPlansPage.tsx
│   │       ├── StudentsPage.tsx
│   │       ├── UsersPage.tsx
│   │       ├── AuditLogsPage.tsx
│   │       ├── RolesPage.tsx            # Додан/гирифтани нақш + role summary grid
│   │       └── SettingsPage.tsx         # Танзимоти система (boolean toggles + text/number)
│   │
│   └── integrations/supabase/
│       ├── client.ts
│       └── types.ts                     # Auto-generated Supabase types
│
└── supabase/
    ├── migrations/
    │   ├── 20260419155144_...sql        # Phase 1: base schema (profiles, org, roles, RLS)
    │   ├── 20260419160653_...sql        # Phase 2: academic (subjects, curriculum, schedule, journal)
    │   ├── 20260419160717_...sql        # Phase 3: ratings, exams, results, triggers
    │   ├── 20260419162252_...sql        # Phase 4: teacher profiles, contracts, notifications
    │   ├── 20260420000001_...sql        # Phase 5: syllabi, homework, transcript, parent, registrar
    │   ├── 20260420000002_...sql        # Phase 6: library, dormitory, tests, archive, risk
    │   ├── 20260420000003_rls_hardening.sql   # RLS hardening (teacher sub-tables, policies)
    │   └── 20260420000004_completion_logic.sql # GPA, order side-effects, grade lock
    └── functions/
        ├── admin-create-student/        # Edge: Supabase auth user + students row + send creds
        └── seed-demo/                   # Edge: 15 demo аккаунт + test data
```

---

## 💻 Насб ва запуск

### Талаботи пешакӣ
- Node.js ≥ 18
- npm ≥ 9
- Supabase аккаунт (ройгон)

### 1. Clone ва install

```bash
git clone <repo-url>
cd uniflow-suite
npm install
```

### 2. Supabase танзим

```bash
# .env.local файл сохтан
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://xxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJh...
```

### 3. Migrations иҷро кардан

Дар Supabase Dashboard → SQL Editor ҳар файли migration-ро ба тартиб иҷро кунед:

```
supabase/migrations/20260419155144_...sql
supabase/migrations/20260419160653_...sql
supabase/migrations/20260419160717_...sql
supabase/migrations/20260419162252_...sql
supabase/migrations/20260420000001_...sql
supabase/migrations/20260420000002_...sql
supabase/migrations/20260420000003_rls_hardening.sql
supabase/migrations/20260420000004_completion_logic.sql
```

### 4. Edge functions deploy (ихтиёрӣ)

```bash
npx supabase functions deploy admin-create-student
npx supabase functions deploy seed-demo
```

### 5. Запуск

```bash
npm run dev        # Development server → http://localhost:5173
npm run build      # Production build
npm run preview    # Preview build
```

---

## 🤖 Knowledge AI

Дар гӯшаи поёни рости ҳар саҳифа тугмаи чат мавҷуд аст. AI ёрдамчӣ:

- **Ба нақш мувофиқ** ҷавоб медиҳад — донишҷӯ, муаллим, волидайн ҳар кадом контексти худро мегиранд
- Барои **ҷадвал, баҳо, имтиҳон, вазифа, шартнома, силлабус** — корбарро ба саҳифаи дуруст роҳнамоӣ мекунад
- Забонашон Тоҷикӣ аст

---

© 2026 SMART UMS — Smart University Management System for Tajikistan
