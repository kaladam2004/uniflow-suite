# SMART UMS — Системаи Мудирияти Донишгоҳӣ

> Платформаи комплексии идоракунии донишгоҳ барои Тоҷикистон.
> University Management System for Tajikistan.

**Stack:** React 18 + Vite 5 + TypeScript + Tailwind CSS + Lovable Cloud (Supabase: Postgres, Auth, RLS, Edge Functions)
**Забонҳо / Языки:** Тоҷикӣ (асосӣ) + Русӣ (i18next)
**Дизайн:** Тарзи миллии тоҷикӣ — crimson `354 78% 42%`, navy `218 60% 22%`, gold `42 78% 52%` (HSL semantic tokens)

---

## 📖 Мундариҷа / Содержание

1. [Архитектура](#-архитектура)
2. [Модулҳои система](#-модулҳои-система)
3. [Ролҳо ва вазифаҳо](#-ролҳо-ва-вазифаҳо-роли)
4. [Структураи базаи маълумот](#-структураи-базаи-маълумот)
5. [Workflow-и асосӣ](#-workflow-и-асосӣ)
6. [Формулаи баҳогузорӣ](#-формулаи-баҳогузорӣ)
7. [Тарзи истифода](#-тарзи-истифода)
8. [Demo accounts](#-demo-accounts)
9. [Сохтори лоиҳа](#-сохтори-лоиҳа)
10. [Хавфсизӣ / Безопасность](#-хавфсизӣ--безопасность)

---

## 🏛 Архитектура

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React SPA)                     │
│  React 18 · Vite · TypeScript · Tailwind · shadcn/ui · i18next  │
│  React Router · TanStack Query · React Hook Form · Zod          │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTPS / JWT
┌────────────────────────────┴────────────────────────────────────┐
│                      LOVABLE CLOUD (Supabase)                   │
│  ┌──────────────┐  ┌─────────────┐  ┌─────────────────────┐     │
│  │ Auth (JWT)   │  │ Postgres    │  │ Edge Functions      │     │
│  │ • email/pass │  │ • RLS       │  │ • admin-create-     │     │
│  │ • роли в JWT │  │ • triggers  │  │   student           │     │
│  │              │  │ • SECURITY  │  │ • seed-demo         │     │
│  │              │  │   DEFINER   │  │                     │     │
│  └──────────────┘  └─────────────┘  └─────────────────────┘     │
└─────────────────────────────────────────────────────────────────┘
```

**Принсипҳои меъморӣ:**
- **Client-side SPA** — танҳо frontend дар Lovable host мешавад.
- **RLS ҳар як ҷадвал** — ҳама рухсат тавассути политикаҳои Postgres.
- **Роҳҳо дар ҷадвали алоҳида (`user_roles`)** — ҳеҷ гоҳ дар `profiles`, барои пешгирии privilege escalation.
- **`SECURITY DEFINER` функсияҳо** — `has_role()`, `has_any_role()`, `current_user_is_super_admin()`, `user_can_view_student()` — пешгирии recursion дар RLS.
- **Soft delete** — `deleted_at` дар faculties / departments / groups / classrooms / subjects / curriculum_plans / students / profiles.
- **Audit log** — ҳар тағйироти роль ба воситаи trigger ба `audit_logs` навишта мешавад.
- **Auto-recompute** — `trg_rating_recompute` ва `trg_exam_result_recompute` бо trigger ҳисоби ниҳоиро ҳисоб мекунанд.

---

## 🧩 Модулҳои система

| # | Модул | Маршрут | Тавсиф |
|---|---|---|---|
| 0 | **Auth & Foundation** | `/login`, `/forgot-password`, `/reset-password`, `/change-password` | Логин, барқарорсозии парол, маҷбурии тағйир дар бори аввал |
| 1 | **Organization** | `/admin/faculties`, `/admin/departments`, `/admin/groups`, `/admin/classrooms`, `/admin/calendar` | Факултетҳо, кафедраҳо, гурӯҳҳо, синфхонаҳо, соли таҳсил + семестрҳо |
| 1 | **Registrar** | `/students` | Ба қайд гирифтани донишҷӯ + сохтани ҳисоб ба воситаи Edge Function |
| 2 | **Curriculum** | `/admin/subjects`, `/admin/curriculum` | Фанҳо ва нақшаҳои таълимӣ (semester, credits, lecture/seminar/lab/SRS) |
| 3 | **Schedule** | `/schedule` | Ҷадвали дарсҳо (week grid) бо пешгирии ихтилоф |
| 4 | **Journal** | `/journal` | Маҷлаи омӯзгор: ҳозирӣ + баҳои ҷорӣ |
| 5 | **Ratings** | `/ratings` | Ворид кардани R1 / R2 (lock пас аз тасдиқ) |
| 6 | **Exams & Results** | `/exams`, `/results` | Имтиҳон, баҳои имтиҳон, натиҷаи ниҳоӣ (auto-compute) |
| ⚙ | **Admin / System** | `/admin/users`, `/admin/roles`, `/admin/audit-logs`, `/admin/settings` | Идораи корбарон, нақшҳо, журнали тафтиш |

---

## 👥 Ролҳо ва вазифаҳо (роли)

Дар системаи `app_role` enum **15 нақш** мавҷуд аст. Ҳар нақш дар `user_roles` сабт мешавад (бо имконияти scope: faculty / department / group).

### 1. `super_admin` — Маъмури олӣ
- Дастрасии пурра ба ҳама ҷадвалҳо ва ҳамаи саҳифаҳо.
- Идораи корбарон, додан/гирифтани нақшҳо.
- Тамошои `audit_logs`, restore-и soft-deleted records.
- **Саҳифаҳо:** ҳама.

### 2. `rector` — Ректор
- Идораи факултетҳо, соли таҳсил ва семестрҳо.
- Тамошои ҳама донишҷӯён ва натиҷаҳо.
- Тасдиқи curriculum plans.

### 3. `academic_council` — Шӯрои илмӣ
- Тасдиқ ва архив кардани фанҳо ва нақшаҳои таълимӣ.

### 4. `dean` — Деканн
- Идораи кафедраҳо, гурӯҳҳо, синфхонаҳо ва ҷадвали факултети худ.
- Дастрасӣ ба натиҷаҳо ва маҷлаи донишҷӯёни факулта.
- Сохтани schedule_lessons.

### 5. `vice_dean` — Муовини декан
- Ҳамон чизе ки `dean`, бо ҳамкорӣ дар идораи ҷорӣ.

### 6. `head_of_department` — Мудири кафедра
- Идораи кафедра ва омӯзгорони он.
- Идораи фанҳо, teacher_loads.

### 7. `teacher` — Омӯзгор
- Қайди ҳозирӣ ва баҳоҳои ҷорӣ дар `/journal` (танҳо барои дарсҳои худ).
- Қайди R1/R2 дар `/ratings`.
- Гузаронидани имтиҳон ва қайди `exam_results` (агар `examiner_id = auth.uid()`).

### 8. `curator` — Куратори гурӯҳ
- Тамошои гурӯҳ, ҳозирӣ ва баҳоҳои донишҷӯёни худ.

### 9. `student` — Донишҷӯ
- Тамошои ҷадвал, маҷла, баҳоҳо ва натиҷаҳои худ.
- Танҳо хондан (read-only).

### 10. `parent` — Падару модар
- Тамошои натиҷаҳои фарзанди худ.

### 11. `registrar` — Сабткунандаи донишҷӯён
- Сохтан / тағйир / архив кардани донишҷӯён.
- Ба воситаи `admin-create-student` edge function ҳисоби auth месозад ва парол бармегардонад.

### 12. `librarian` — Китобдор
- Идораи китобхона (модули `/library`).

### 13. `dormitory_manager` — Мудири хобгоҳ
- Идораи хобгоҳ (модули `/dormitory`).

### 14. `exam_manager` — Мудири имтиҳон
- Сохтани имтиҳон, тақсими гурӯҳҳо, lock-и натиҷаҳо.

### 15. `test_center_admin` — Маъмури маркази тест
- Идораи системаи тестҳои электронӣ.

---

## 🗄 Структураи базаи маълумот

### ENUM-ҳо
```
app_role               — 15 нақши боло
user_status            — active | blocked | archived | pending
study_form             — full_time | part_time | evening | distance
funding_type           — budget | contract | grant
student_status         — active | academic_leave | expelled | graduated | transferred
classroom_type         — lecture | seminar | laboratory | computer | sport | other
semester_type          — autumn | spring | summer
exam_type              — exam | differentiated_credit | credit | coursework
exam_session           — regular | retake1 | retake2 | commission
curriculum_status      — draft | approved | archived
attendance_status      — present | absent | late | excused
grade_kind             — oral | written | homework | control | lab | srs
rating_kind            — R1 | R2
weekday                — mon..sat
week_type              — weekly | odd | even
```

### Ҷадвалҳои асосӣ (24 ҷадвал)

**Идентитет ва дастрасӣ**
- `profiles` — маълумоти корбар (FK: `auth.users.id` тавассути `user_id`)
- `user_roles` — нақшҳо бо scope (faculty/department/group)
- `audit_logs` — тафтиш

**Ташкилот**
- `faculties` → `departments` → (groups) — иерархия
- `groups` — гурӯҳҳои таҳсилӣ
- `classrooms` — синфхонаҳо
- `academic_years` → `semesters` (бо санаҳои R1/R2/exam)
- `time_slots` — 7 пара (08:00–20:00)

**Таълим**
- `subjects` — фанҳо
- `curriculum_plans` → `curriculum_subjects` — нақшаи таълимӣ
- `teacher_loads` — нагрузкаи омӯзгор
- `students` — донишҷӯён

**Ҷараёни таҳсил**
- `schedule_lessons` — ҷадвали ҳафтаина (бо unique partial index пешгирии ихтилоф)
- `lesson_instances` — нусхаи дарси конкретӣ дар сана
- `attendance` — ҳозирии донишҷӯён
- `current_grades` — баҳои ҷорӣ
- `ratings` — R1 / R2
- `exams` → `exam_results` — имтиҳон ва натиҷа
- `final_results` — натиҷаи ниҳоӣ (auto-computed)

### Trigger ва функсияҳо
- `handle_new_user()` — баъди `auth.users` insert → profile месозад.
- `audit_user_role_change()` — навиштани ҳар тағйироти нақш.
- `update_updated_at_column()` — auto `updated_at`.
- `trg_rating_recompute`, `trg_exam_result_recompute` — recompute дар `final_results`.
- `recompute_final_result(_student, _subject, _semester)` — формулаи асосӣ.

### Ихтилоф пешгирии ҷадвал
Unique partial indexes дар `schedule_lessons`:
- (group, semester, weekday, slot, week_type)
- (teacher, semester, weekday, slot, week_type)
- (classroom, semester, weekday, slot, week_type)

---

## 🔄 Workflow-и асосӣ

### 1. Тайёрии семестр (super_admin / rector / dean)
```
Faculty → Department → Group → Classroom
        ↓
Academic Year → Semester (бо R1/R2/exam санаҳо)
        ↓
Subject → Curriculum Plan → Curriculum Subjects
        ↓
Teacher Load (омӯзгор × фан × гурӯҳ × семестр)
        ↓
Schedule Lesson (бо time_slot ва classroom)
```

### 2. Ҷараёни таълим (teacher)
```
Schedule Lesson → Lesson Instance (барои санаи муайян)
        ↓
Attendance (ҳозирии донишҷӯён)
Current Grade (баҳои ҷорӣ: oral/written/lab/...)
```

### 3. Баҳогузорӣ (teacher → vice_dean lock)
```
R1 (нимаи аввали семестр)  ┐
R2 (нимаи дувуми семестр)  ├─→ trg_rating_recompute
                             │
Exam (дар exam_session)     ┘
        ↓
trg_exam_result_recompute → recompute_final_result()
        ↓
final_results (auto): r1, r2, exam, final_score, letter, is_passed
```

### 4. Дастрасӣ ба натиҷа (student / parent)
```
/results → final_results (RLS: user_can_view_student)
```

---

## 📐 Формулаи баҳогузорӣ

**Final score:**
```
final = ((R1 + R2) / 4 - 1) + (E / 2 + 1)
```
Маҳдуд: `0 ≤ final ≤ 100`. Ҳар се компонент бояд мавҷуд бошад, вагарна `final_score = NULL`.

**Letter grade:**
| Score | Letter | Status |
|---|---|---|
| 90–100 | **A** | Аъло |
| 76–89  | **B** | Хуб |
| 70–75  | **C** | Қаноатбахш |
| 50–69  | **D** | Қонеъкунанда |
| 0–49   | **F** | Нокомёб |

`is_passed = final_score >= 50`

**Мисол:** R1=85, R2=88, E=92 → `((85+88)/4 - 1) + (92/2 + 1) = 42.25 + 47 = 89.25` → **B**.

---

## 🚀 Тарзи истифода

### 1. Логин
1. Кушодед `/login`.
2. Ворид кунед email + парол (барои demo нигаред [Demo accounts](#-demo-accounts)).
3. Агар `must_change_password = true`, ба таври худкор ба `/change-password` равед.
4. Забонро аз topbar (TJ / RU) интихоб кунед.

### 2. Намунаи workflow-и пурра (super_admin)
```
1. /admin/faculties     → "+ Факультет нав"
2. /admin/departments   → интихоби факултет → "+ Кафедра"
3. /admin/groups        → "+ Гурӯҳ" (course, факултет)
4. /admin/classrooms    → "+ Синфхона"
5. /admin/calendar      → "+ Соли таҳсил" + "Семестр" (бо R1/R2/exam)
6. /admin/subjects      → "+ Фан" (бо кафедра)
7. /admin/curriculum    → "+ Нақша" → editor → curriculum_subjects
8. /students            → "+ Донишҷӯ" → edge function парол бармегардонад
9. /admin/users         → ба омӯзгор teacher role диҳед
10. /schedule           → "+ Дарс" (group, subject, teacher, classroom, slot, weekday)
11. /journal            → интихоби дарс → ҳозирӣ + баҳо
12. /ratings            → R1 / R2 ворид кунед → lock
13. /exams              → "+ Имтиҳон" → ворид кардани score
14. /results            → final_score ва letter grade худкор пайдо мешавад
```

### 3. Бо нақши омӯзгор
- `/schedule` — ҷадвали худатонро бинед.
- `/journal` — танҳо дарсҳои худро бинед, ҳозирӣ + баҳои ҷорӣ.
- `/ratings` — танҳо R1/R2 барои гурӯҳ-фанҳои худ.
- `/exams` — танҳо имтиҳонҳои худатон ҳамчун examiner.

### 4. Бо нақши донишҷӯ
- Танҳо ҷадвал, маҷлаи худ, ratings ва results.

---

## 🧪 Demo accounts

Барои санҷиш 15 ҳисоб мавҷуд аст. **Парол барои ҳама:** `Demo1234!`

| Нақш | Email |
|---|---|
| super_admin | `superadmin@demo.uni` |
| rector | `rector@demo.uni` |
| academic_council | `academiccouncil@demo.uni` |
| dean | `dean@demo.uni` |
| vice_dean | `vicedean@demo.uni` |
| head_of_department | `headofdepartment@demo.uni` |
| registrar | `registrar@demo.uni` |
| exam_manager | `exammanager@demo.uni` |
| test_center_admin | `testcenteradmin@demo.uni` |
| dormitory_manager | `dormitorymanager@demo.uni` |
| librarian | `librarian@demo.uni` |
| curator | `curator@demo.uni` |
| teacher | `teacher@demo.uni` |
| student | `student@demo.uni` |
| parent | `parent@demo.uni` |

> Барои аз нав сохтани seed: edge function `seed-demo` иҷро шавед.

---

## 📁 Сохтори лоиҳа

```
src/
├── App.tsx                  # Router + providers
├── main.tsx
├── index.css                # HSL design tokens
├── i18n/                    # tg.json + ru.json
│
├── contexts/
│   └── AuthContext.tsx      # session, profile, roles, hasRole, primaryRole
│
├── components/
│   ├── auth/
│   │   └── ProtectedRoute.tsx
│   ├── layout/
│   │   ├── AppLayout.tsx
│   │   ├── AppSidebar.tsx   # навигатсияи бо нақш филтршуда
│   │   ├── AppTopbar.tsx
│   │   └── AppLogo.tsx
│   ├── ui/                  # shadcn/ui (~50 компонент)
│   ├── PageHeader.tsx
│   └── PlaceholderPage.tsx
│
├── pages/
│   ├── Dashboard.tsx
│   ├── SchedulePage.tsx
│   ├── JournalPage.tsx
│   ├── RatingsPage.tsx
│   ├── ExamsPage.tsx
│   ├── ResultsPage.tsx
│   ├── auth/                # Login, ForgotPassword, ResetPassword, ChangePassword
│   └── admin/               # Faculties, Departments, Groups, Classrooms,
│                            # AcademicCalendar, Subjects, CurriculumPlans,
│                            # Students, Users, AuditLogs
│
├── lib/
│   ├── enums.ts             # арзишҳои enum + label hook + letter colors
│   └── utils.ts
│
└── integrations/supabase/
    ├── client.ts            # ⛔ AUTO-GENERATED
    └── types.ts             # ⛔ AUTO-GENERATED

supabase/
├── config.toml
├── migrations/              # ⛔ history of schema
└── functions/
    ├── admin-create-student/  # сохтани auth user + profile + student
    └── seed-demo/             # populate demo data + 15 demo users
```

---

## 🔒 Хавфсизӣ / Безопасность

- **RLS дар ҳама ҷадвал** — бе exception.
- **Нақшҳо дар ҷадвали алоҳида** (`user_roles`) — на дар `profiles` ва на дар JWT claims.
- **`SECURITY DEFINER`** функсияҳо барои пешгирии recursion дар RLS policies.
- **`user_can_view_student()`** — single source of truth барои дастрасии донишҷӯ.
- **Edge functions** бо `verify_jwt = true` ва role check дар сервер.
- **Soft delete** + audit log — ҳама тағйироти муҳим қайд мешаванд.
- **Auto password change** — корбар дар бори аввал маҷбур аст паролро иваз кунад.
- **Никаких client-side admin checks** — ҳама бо RLS дар DB.

---

## 🌍 i18n

- Файлҳо: `src/i18n/locales/tg.json`, `ru.json` — ҳама шомил.
- Истифода: `const { t } = useTranslation(); t("nav.dashboard")`.
- Забон дар `profiles.locale` сабт мешавад.
- Switcher дар `AppTopbar`.

---

## 🛠 Маъмурӣ / Эксплуатация

**Build:** `npm run build` (~915 KB JS, ~69 KB CSS)
**Dev:** `npm run dev`
**Test:** `npm test` (vitest)
**Type check:** `npx tsc --noEmit`

Ҳама миграцияҳои DB ба воситаи Lovable Cloud migration tool. Edge functions автоматӣ deploy мешаванд.


🔐 Логин барои ҳамаи 15 рол
Парол барои ҳама: Demo1234!

#	Рол	Email
1	super_admin	superadmin@demo.uni
2	rector	rector@demo.uni
3	academic_council	academiccouncil@demo.uni
4	dean	dean@demo.uni
5	vice_dean	vicedean@demo.uni
6	head_of_department	headofdepartment@demo.uni
7	registrar	registrar@demo.uni
8	exam_manager	exammanager@demo.uni
9	test_center_admin	testcenteradmin@demo.uni
10	dormitory_manager	dormitorymanager@demo.uni
11	librarian	librarian@demo.uni
12	curator	curator@demo.uni
13	teacher	teacher@demo.uni
14	parent	parent@demo.uni
15	student	student@demo.uni

© 2026 SMART UMS — University Management System for Tajikistan
