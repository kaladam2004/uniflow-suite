# SMART UMS — Системаи Мудирияти Донишгоҳӣ

> Платформаи комплексии идоракунии донишгоҳ барои Тоҷикистон.
> University Management System for Tajikistan.

**Stack:** React 18 + Vite 5 + TypeScript + Tailwind CSS + Supabase (Postgres, Auth, RLS, Edge Functions)
**Забонҳо / Языки:** Тоҷикӣ (асосӣ) + Русӣ (i18next)
**Дизайн:** Тарзи миллии тоҷикӣ — crimson `354 78% 42%`, navy `218 60% 22%`, gold `42 78% 52%` (HSL semantic tokens)

---

## 📖 Мундариҷа / Содержание

1. [Архитектура](#-архитектура)
2. [Модулҳои система](#-модулҳои-система)
3. [Ролҳо ва вазифаҳо](#-ролҳо-ва-вазифаҳо)
4. [Структураи базаи маълумот](#-структураи-базаи-маълумот)
5. [Workflow-и асосӣ](#-workflow-и-асосӣ)
6. [Формулаи баҳогузорӣ](#-формулаи-баҳогузорӣ)
7. [Тарзи истифода](#-тарзи-истифода)
8. [Demo accounts](#-demo-accounts)
9. [Сохтори лоиҳа](#-сохтори-лоиҳа)
10. [Хавфсизӣ](#-хавфсизӣ)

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
│                         SUPABASE CLOUD                          │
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
| 0 | **Auth** | `/login`, `/forgot-password`, `/reset-password`, `/change-password` | Логин, барқарорсозии парол |
| 1 | **Organization** | `/admin/faculties`, `/admin/departments`, `/admin/groups`, `/admin/classrooms`, `/admin/calendar` | Факултетҳо, кафедраҳо, гурӯҳҳо, синфхонаҳо, соли таҳсил |
| 2 | **Curriculum** | `/admin/subjects`, `/admin/curriculum` | Фанҳо ва нақшаҳои таълимӣ |
| 3 | **Schedule** | `/schedule` | Ҷадвали дарсҳо (week grid) бо пешгирии ихтилоф |
| 4 | **Journal** | `/journal` | Маҷлаи омӯзгор: ҳозирӣ + баҳои ҷорӣ |
| 5 | **Ratings** | `/ratings`, `/rating-periods` | Ворид кардани R1/R2, идораи давраи рейтинг |
| 6 | **Exams & Results** | `/exams`, `/results` | Имтиҳон, баҳо, натиҷаи ниҳоӣ (auto-compute) |
| 7 | **Syllabus** | `/syllabus` | Силлабус ва мавзӯъҳо, workflow тасдиқ |
| 8 | **Homework** | `/homework` | Вазифаи хонагӣ, ирсол ва баҳогузорӣ |
| 9 | **Transcript** | `/transcript` | Транскрипти расмии донишҷӯ |
| 10 | **Contracts** | `/contracts` | Шартномаҳои таҳсил |
| 11 | **Library** | `/library` | Китобхона, дастрасӣ ба китобҳо |
| 12 | **Dormitory** | `/dormitory` | Хобгоҳ, аризаҳо, тақсими ҷойҳо |
| 13 | **Announcements** | `/announcements` | Эъломияҳо барои ҳама |
| 14 | **Registrar** | `/registrar`, `/students` | Регистратура, буйруқҳо, бойгонӣ |
| 15 | **Profiles** | `/teacher-profile`, `/student-profile` | Профили муфассали омӯзгор ва донишҷӯ |
| 16 | **Dashboards** | `/curator-dashboard`, `/head-of-department`, `/parent-portal` | Лавҳаҳои нақши хос |
| ⚙ | **Admin** | `/admin/users`, `/admin/roles`, `/admin/audit-logs`, `/admin/settings` | Идораи корбарон, нақшҳо, тафтиш |

---

## 👥 Ролҳо ва вазифаҳо

Дар системаи `app_role` enum **15 нақш** мавҷуд аст. Ҳар нақш дар ҷадвали `user_roles` сабт мешавад бо имконияти scope: `faculty_id` / `department_id` / `group_id`.

---

### 1. `super_admin` — Маъмури олӣ

**Дастрасии пурра ба ҳамаи маълумот ва ҳамаи саҳифаҳо.**

| Саҳифа | Вазифа |
|---|---|
| `/admin/users` | Эҷод, тағйир, блок кардани ҳама корбарон |
| `/admin/roles` | Додан ва гирифтани нақш ба ҳар корбар |
| `/admin/faculties` | CRUD факултетҳо |
| `/admin/departments` | CRUD кафедраҳо |
| `/admin/groups` | CRUD гурӯҳҳо |
| `/admin/classrooms` | CRUD синфхонаҳо |
| `/admin/calendar` | CRUD соли таҳсил ва семестрҳо |
| `/admin/subjects` | CRUD фанҳо |
| `/admin/curriculum` | CRUD нақшаи таълимӣ |
| `/admin/audit-logs` | Тамошои ҳамаи тағйирот |
| `/admin/settings` | Танзимоти система |
| `/students` | Ҳамаи донишҷӯён |
| `/schedule` | Ҳамаи ҷадвалҳо |
| `/journal` | Ҳамаи маҷлаҳо |
| `/ratings`, `/rating-periods` | Ҳамаи рейтингҳо, идораи давраҳо |
| `/exams`, `/results` | Ҳамаи имтиҳонҳо ва натиҷаҳо |
| `/syllabus` | Ҳамаи силлабусҳо |
| `/homework` | Ҳамаи вазифаҳо |
| `/transcript` | Сохтан ва тамошои ҳамаи транскриптҳо |
| `/contracts` | Ҳамаи шартномаҳо |
| `/library` | Идораи пурраи китобхона |
| `/dormitory` | Идораи пурраи хобгоҳ |
| `/registrar` | Ҳамаи буйруқҳо ва бойгонӣ |
| `/announcements` | Эҷод ва ҳазфи эъломияҳо |

**Мебинад:** Маълумоти ҳамаи факултетҳо, кафедраҳо, гурӯҳҳо, донишҷӯён, омӯзгорон бе ягон маҳдудият.

---

### 2. `rector` — Ректор

**Назорати стратегии умумии донишгоҳ.**

| Саҳифа | Вазифа |
|---|---|
| `/admin/faculties` | Эҷод ва тағйири факултетҳо |
| `/admin/calendar` | Эҷод ва идораи соли таҳсил ва семестрҳо |
| `/rating-periods` | Тасдиқи фаъолсозии давраи рейтинг |
| `/transcript` | Тасдиқ ва тамошои транскриптҳо |
| `/students` | Тамошои ҳамаи донишҷӯён |
| `/results` | Тамошои натиҷаҳои ҳама факултетҳо |
| `/contracts` | Тамошо ва тасдиқи шартномаҳо |
| `/announcements` | Эҷоди эъломияҳои умумидонишгоҳӣ |

**Мебинад:** Омор ва ҳисоботи пурраи донишгоҳ, ҳама факултетҳо, ҳама донишҷӯён.

---

### 3. `academic_council` — Шӯрои илмӣ

**Тасдиқи санадҳои академӣ.**

| Саҳифа | Вазифа |
|---|---|
| `/admin/subjects` | Тасдиқ ва архив кардани фанҳо |
| `/admin/curriculum` | Тасдиқи нақшаҳои таълимӣ |
| `/rating-periods` | Тамошои давраҳои рейтинг |
| `/results` | Тамошои натиҷаҳои ниҳоӣ |

**Мебинад:** Ҳамаи фанҳо, нақшаҳои таълимӣ, давраҳои рейтинг, натиҷаҳои умумӣ.

---

### 4. `dean` — Декан

**Идораи пурраи факултети худ.**

| Саҳифа | Вазифа |
|---|---|
| `/admin/departments` | CRUD кафедраҳои факулта |
| `/admin/groups` | CRUD гурӯҳҳои факулта |
| `/admin/classrooms` | Идораи синфхонаҳо |
| `/schedule` | Тамошо ва сохтани ҷадвали факулта |
| `/journal` | Тамошои ҳамаи маҷлаҳои факулта |
| `/ratings` | Тамошои R1/R2 барои ҳама гурӯҳҳои факулта |
| `/rating-periods` | Фаъолсозӣ ва бастани давраи рейтинг |
| `/exams`, `/results` | Тамошои ҳамаи имтиҳонҳо ва натиҷаҳо |
| `/syllabus` | Тасдиқи силлабусҳо |
| `/transcript` | Тасдиқ ва сохтани транскрипт |
| `/contracts` | Тамошо ва тасдиқи шартномаҳои факулта |
| `/students` | Ҳамаи донишҷӯёни факулта |
| `/teacher-profile` | Тамошои профилҳои омӯзгорон |
| `/announcements` | Эҷоди эъломияҳо |

**Мебинад:** Танҳо маълумоти факултети худ (RLS: `faculty_id` scope).

---

### 5. `vice_dean` — Муовини декан

**Ҳамон вазифаҳои декан, бо таваҷҷӯҳ ба ҷараёни таҳсил.**

| Саҳифа | Вазифа |
|---|---|
| `/admin/departments`, `/admin/groups` | Тамошо ва тағйири кафедра ва гурӯҳҳо |
| `/schedule` | Сохтан ва тағйири ҷадвал |
| `/ratings` | Тасдиқ ва lock кардани R1/R2 |
| `/rating-periods` | Идораи давраи рейтинг |
| `/exams`, `/results` | Тамошои имтиҳонҳо ва натиҷаҳо |
| `/syllabus` | Тасдиқи силлабусҳо |
| `/transcript` | Сохтани транскрипт |
| `/contracts` | Тасдиқи шартномаҳо |

**Мебинад:** Танҳо маълумоти факултети худ.

---

### 6. `head_of_department` — Мудири кафедра

**Лавҳаи хоси мудир + идораи кафедра.**

| Саҳифа | Вазифа |
|---|---|
| `/head-of-department` | **Лавҳаи асосии мудир:** |
| | • Рӯйхати омӯзгорони кафедра |
| | • Таъин кардани юклама (teacher_load): омӯзгор × фан × гурӯҳ × семестр |
| | • Тасдиқ / рад кардани силлабусҳо (queue дар интизор) |
| `/admin/departments` | Тамошои кафедраи худ |
| `/admin/subjects` | Идораи фанҳои кафедра |
| `/schedule` | Тамошои ҷадвали кафедра |
| `/journal` | Тамошои маҷлаи омӯзгорони кафедра |
| `/ratings` | Тамошои рейтингҳои кафедра |
| `/syllabus` | Тамошо ва тасдиқи ҳама силлабусҳои кафедра |
| `/teacher-profile` | Профили худ (edit) |

**Мебинад:** Танҳо маълумоти кафедраи худ (RLS: `department_id` scope). Омӯзгоронеро мебинад, ки `teacher_profiles.department_id` мувофиқат мекунад.

---

### 7. `teacher` — Омӯзгор

**Ҷараёни таълим: дарс, ҳозирӣ, баҳо, вазифа, имтиҳон.**

| Саҳифа | Вазифа |
|---|---|
| `/teacher-profile` | Профили худ: таҳсилот, таҷриба, нашрияҳо, лоиҳаҳо, мукофотҳо, малакаҳо, забонҳо |
| `/schedule` | Ҷадвали дарсҳои худ (read-only) |
| `/journal` | Қайди ҳозирӣ ва баҳои ҷорӣ (танҳо барои дарсҳои худ) |
| `/ratings` | Ворид кардани R1/R2 (танҳо барои гурӯҳ-фанҳои худ, дар давраи рейтинги фаъол) |
| `/exams` | Тамошо ва ворид кардани натиҷаи имтиҳон (танҳо ҳамчун `examiner_id`) |
| `/results` | Тамошои натиҷаҳои донишҷӯёни худ |
| `/syllabus` | Сохтан ва нашр кардани силлабус барои фанҳои худ, ирсол барои тасдиқ |
| `/homework` | Нашр кардани вазифаи хонагӣ, дидани ирсолот, гузоштани баҳо |
| `/library` | Ирсоли китоби диҷиталӣ барои тасдиқи китобдор, дастрасӣ ба каталог |
| `/announcements` | Тамошои эъломияҳо |

**Мебинад (RLS):**
- Ҳозирӣ: танҳо `lesson_instances` ки `teacher_id = auth.uid()`
- Рейтингҳо: танҳо гурӯҳҳо ки дар `teacher_loads` мавҷуд аст
- Имтиҳон: танҳо ки `examiner_id = auth.uid()`
- Донишҷӯён: ҳамаи гурӯҳҳое ки дарс медиҳад

---

### 8. `curator` — Куратори гурӯҳ

**Лавҳаи пурра барои гурӯҳи таҳти сарпарастӣ.**

| Саҳифа | Вазифа |
|---|---|
| `/curator-dashboard` | **Лавҳаи асосии куратор:** |
| | • Оморҳо: шумораи донишҷӯён, шартномаҳои тасдиқшуда, НБ, хавфи баланд |
| | • **Ҷадвали Донишҷӯён**: ҳозирӣ (%), НБ, ҳолати шартнома, сатҳи хавф |
| | • **НБ**: рӯйхати донишҷӯёни НБ бо фанҳо ва шумораи ғоибӣ |
| | • **Шартномаҳо**: ҳолати шартномаи ҳар донишҷӯ |
| | • **Хавф**: рейтинги хавф, composite score, sorted by risk |
| `/schedule` | Ҷадвали гурӯҳи худ |
| `/journal` | Тамошои маҷлаи гурӯҳ |
| `/ratings` | Тамошои рейтингҳои гурӯҳ |
| `/results` | Тамошои натиҷаҳои гурӯҳ |
| `/dormitory` | Тамошои аризаҳои хобгоҳи гурӯҳ |
| `/announcements` | Тамошои эъломияҳо |

**Мебинад (RLS):** Танҳо донишҷӯёни гурӯҳе, ки `user_roles.group_id` мувофиқат мекунад. `user_can_view_student()` тафтиш мекунад.

---

### 9. `student` — Донишҷӯ

**Профили шахсии пурра — танҳо маълумоти худ.**

| Саҳифа | Вазифа |
|---|---|
| `/student-profile` | Профили пурра: маълумоти шахсӣ, факулта, гурӯҳ, курс, ҳолат |
| | • **Иштирок**: ҳозирии пурра бо % |
| | • **Рейтинг**: R1/R2 барои ҳамаи фанҳо |
| | • **Имтиҳонҳо**: ҳамаи имтиҳонҳои оянда |
| | • **Натиҷаҳо**: ниҳоӣ бо ҳарфи баҳо ва адад |
| | • **Вазифа**: вазифаҳои хонагии ирсолшуда ва баҳогузорӣ |
| | • **Шартнома**: ҳолати шартнома бо таърихи тағйирот |
| | • **НБ**: фанҳои НБ ва шумораи ғоибӣ |
| | • **Хобгоҳ**: ҳолати ариза/тақсим |
| `/schedule` | Ҷадвали гурӯҳи худ (read-only) |
| `/ratings` | Рейтингҳои худ (read-only) |
| `/results` | Натиҷаҳои ниҳоии худ |
| `/exams` | Имтиҳонҳои худ |
| `/homework` | Тамошо ва ирсоли вазифаи хонагӣ |
| `/transcript` | Транскрипти академии худ |
| `/library` | Тамошои каталог ва дастрасӣ ба китобҳои ошкор |
| `/dormitory` | Арз кардан барои хобгоҳ, тамошои ҳолати ариза |
| `/announcements` | Тамошои эъломияҳо |

**Мебинад (RLS):** Танҳо маълумоти худ. `user_can_view_student()` тавассути `students.user_id = auth.uid()`.

---

### 10. `parent` — Падару модар / Волидайн

**Портали волидайн — маълумоти фарзандон.**

| Саҳифа | Вазифа |
|---|---|
| `/parent-portal` | **Лавҳаи асосии волидайн:** |
| | • Интихоби фарзанд (агар зиёда аз як) |
| | • **Оморҳо**: иштирок (%), шумораи дарсҳо, гузашт/нагузашт |
| | • **НБ**: огоҳинома агар фарзанд дар НБ бошад |
| | • **Рейтинг**: R1/R2 барои ҳамаи фанҳо |
| | • **Натиҷаҳо**: ниҳоӣ бо ҳарфи баҳо |
| | • **Иштирок**: ҳозирӣ, ғоибӣ, дер |
| | • **Шартнома**: ҳолат, рақам, маблағ |
| `/results` | Натиҷаҳои фарзанд (read-only) |
| `/exams` | Имтиҳонҳои фарзанд (read-only) |
| `/ratings` | Рейтингҳои фарзанд (read-only) |
| `/announcements` | Тамошои эъломияҳо |

**Мебинад (RLS):** Танҳо фарзандонеро, ки дар `parent_students` пайваст аст тавассути `parent_profiles`.

---

### 11. `registrar` — Сабткунандаи донишҷӯён

**Идораи расмии ҳуҷҷатҳо ва буйруқҳо.**

| Саҳифа | Вазифа |
|---|---|
| `/registrar` | **Лавҳаи регистратура:** |
| | • **Донишҷӯён**: ҷустуҷӯ ва тамошои ҳамаи донишҷӯён |
| | • **Буйруқҳо**: сохтан ва пеш бурдани буйруқ (6 намуд): |
| |   — Қабул, Ихроҷ, Кӯчондан, Таътил, Хатм, Барқарорсозӣ |
| |   — Workflow: draft → submitted → approved → executed → archived |
| |   — Ҳангоми executed: ҳолати донишҷӯ худкор тағйир мешавад |
| | • **Бойгонӣ**: тамошои archive_records |
| `/students` | Тамошо ва сохтани донишҷӯён |
| `/transcript` | Сохтан ва додани транскриптҳои расмӣ |
| `/contracts` | Тамошо ва тасдиқи шартномаҳо |
| `/announcements` | Эҷоди эъломияҳо |

**Мебинад:** Ҳамаи донишҷӯён, буйруқҳо, бойгонӣ — бе маҳдудияти факулта.

---

### 12. `librarian` — Китобдор

**Идораи пурраи китобхонаи диҷиталӣ.**

| Саҳифа | Вазифа |
|---|---|
| `/library` | **Лавҳаи китобдор:** |
| | • **Каталог**: тамошо, сохтан, тағйир, ҳазфи китобҳо |
| | • **Ирсолоти омӯзгорон**: тасдиқ / рад кардани китобҳои пешниҳодшуда |
| | • **Омор**: 10 китоби аз ҳама зиёд дастрасшуда |
| | • Сохтани категорияҳо ва идораи метаданома |

**Мебинад:** Ҳамаи китобҳо (ошкор ва пӯшида), ирсолоти омӯзгорон, логи дастрасиҳо.

---

### 13. `dormitory_manager` — Мудири хобгоҳ

**Идораи пурраи хобгоҳ.**

| Саҳифа | Вазифа |
|---|---|
| `/dormitory` | **Лавҳаи мудири хобгоҳ:** |
| | • **Оморҳо**: ҷамъи ҷойҳо / холӣ / банд |
| | • **Аризаҳо**: тамошо ва баррасии аризаҳои донишҷӯён |
| | • **Тасдиқ**: тасдиқ / рад ба ариза |
| | • **Тақсим**: интихоби ҷои холӣ (хобгоҳ / ҳуҷра / кат) ва таъин кардан |
| | • Пешгирии дукаратаи тақсим (UNIQUE index) |

**Мебинад:** Ҳамаи хобгоҳҳо, ҳуҷраҳо, катҳо, аризаҳо, тақсимҳо.

---

### 14. `exam_manager` — Мудири имтиҳон

**Ташкил ва назорати раванди имтиҳон.**

| Саҳифа | Вазифа |
|---|---|
| `/exams` | Сохтани имтиҳон (фан, семестр, сеанс, санаи имтиҳон) |
| | Таъин кардани examiner ба имтиҳон |
| | Lock/unlock кардани натиҷаҳо |
| | Идораи retake (retake1, retake2, commission) |
| | Тафтиши waiver (student_exam_eligible — тафтиши шартнома) |

**Мебинад:** Ҳамаи имтиҳонҳо ва натиҷаҳо бе маҳдудияти факулта.

---

### 15. `test_center_admin` — Маъмури маркази тест

**Идораи системаи тестҳои электронӣ.**

| Саҳифа | Вазифа |
|---|---|
| `/exams` (Tests section) | Сохтани тестҳо (саволҳо, вариантҳо, намуд: тест/озод) |
| | Идораи саволҳо ва вариантҳои ҷавоб |
| | Назорати кӯшишҳои донишҷӯён |
| | Омори натиҷаи тестҳо |

**Мебинад:** Ҳамаи тестҳо, саволҳо, кӯшишҳои донишҷӯён.

---

## 📊 Хулосаи дастрасӣ ба саҳифаҳо

| Саҳифа | super_admin | rector | acad_council | dean | vice_dean | head_dept | teacher | curator | student | parent | registrar | librarian | dorm_mgr | exam_mgr | test_admin |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `/admin/users` | ✅ | | | | | | | | | | | | | | |
| `/admin/faculties` | ✅ | ✅ | | | | | | | | | | | | | |
| `/admin/departments` | ✅ | ✅ | | ✅ | ✅ | 👁 | | | | | | | | | |
| `/admin/groups` | ✅ | ✅ | | ✅ | ✅ | | | | | | | | | | |
| `/admin/calendar` | ✅ | ✅ | | | | | | | | | | | | | |
| `/admin/subjects` | ✅ | ✅ | ✅ | ✅ | | ✅ | | | | | | | | | |
| `/admin/curriculum` | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | | | | | | |
| `/admin/audit-logs` | ✅ | | | | | | | | | | | | | | |
| `/students` | ✅ | ✅ | | ✅ | ✅ | ✅ | 👁 | 👁 | | | ✅ | | | | |
| `/schedule` | ✅ | | | ✅ | ✅ | 👁 | 👁 | 👁 | 👁 | | | | | | |
| `/journal` | ✅ | | | ✅ | ✅ | 👁 | ✅ | 👁 | | | | | | | |
| `/ratings` | ✅ | | | 👁 | ✅ | 👁 | ✅ | 👁 | 👁 | 👁 | | | | | |
| `/rating-periods` | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | | | | | | |
| `/exams` | ✅ | | | 👁 | 👁 | | ✅ | | 👁 | 👁 | | | | ✅ | ✅ |
| `/results` | ✅ | ✅ | 👁 | 👁 | 👁 | | 👁 | 👁 | 👁 | 👁 | | | | | |
| `/syllabus` | ✅ | | | ✅ | ✅ | ✅ | ✅ | | | | | | | | |
| `/homework` | ✅ | | | | | | ✅ | | ✅ | | | | | | |
| `/transcript` | ✅ | ✅ | | ✅ | ✅ | | | | 👁 | | ✅ | | | | |
| `/contracts` | ✅ | ✅ | | ✅ | ✅ | | | | ✅ | 👁 | ✅ | | | | |
| `/library` | ✅ | | | | | | ✅ | | ✅ | | | ✅ | | | |
| `/dormitory` | ✅ | | | | | | | 👁 | ✅ | | | | ✅ | | |
| `/registrar` | ✅ | | | | | | | | | | ✅ | | | | |
| `/curator-dashboard` | | | | | | | | ✅ | | | | | | | |
| `/head-of-department` | | | | | | ✅ | | | | | | | | | |
| `/parent-portal` | | | | | | | | | | ✅ | | | | | |
| `/teacher-profile` | ✅ | | | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | | | |
| `/student-profile` | | | | | | | | | ✅ | | | | | | |
| `/announcements` | ✅ | ✅ | | ✅ | ✅ | | | | ✅ | ✅ | ✅ | | | | |

> **Рамзҳо:** ✅ = дида метавонад ва таҳрир мекунад · 👁 = танҳо тамошо

---

## 🗄 Структураи базаи маълумот

### ENUM-ҳо
```
app_role               — 15 нақш боло
user_status            — active | blocked | archived | pending
student_status         — active | academic_leave | expelled | graduated | transferred | applicant
exam_status            — scheduled | ongoing | completed | cancelled
assignment_status      — draft | published | archived
syllabus_status        — draft | submitted | approved | rejected
contract_status        — not_submitted | submitted | verified | rejected
rating_period_status   — draft | active | closed | archived
homework_status        — draft | published | archived
submission_status      — not_submitted | submitted | graded | late
transcript_status      — draft | issued | revoked
risk_level             — low | medium | high | critical
dorm_app_status        — pending | approved | rejected | allocated | cancelled
dorm_bed_status        — available | occupied | maintenance
order_status           — draft | submitted | approved | executed | archived
order_type             — admission | expulsion | transfer | academic_leave | graduation | reinstatement
academic_degree        — bachelor | specialist | master | phd | doctor
education_level        — bachelor | master | phd
question_type          — single_choice | multiple_choice | text
test_status            — draft | active | archived
book_submission_status — pending | approved | rejected
```

### Ҷадвалҳои асосӣ

**Идентитет ва дастрасӣ**
- `profiles` — маълумоти корбар (FK: auth.users)
- `user_roles` — нақшҳо бо scope (faculty/department/group)
- `audit_logs` — тафтиши тағйироти нақш

**Ташкилот**
- `faculties` → `departments` → `groups` — иерархия
- `classrooms`, `academic_years`, `semesters`, `time_slots`

**Профилҳо**
- `teacher_profiles`, `teacher_educations`, `teacher_experiences`, `teacher_publications`, `teacher_projects`, `teacher_awards`, `teacher_skills`, `teacher_languages`, `teacher_links`
- `parent_profiles`, `parent_students`

**Таълим**
- `subjects`, `curriculum_plans`, `curriculum_subjects`
- `teacher_loads`, `students`
- `schedule_lessons`, `lesson_instances`, `attendance`, `current_grades`
- `ratings`, `rating_periods`
- `exams`, `exam_results`, `final_results`

**Мазмун ва ҳуҷҷат**
- `syllabi`, `syllabus_topics`
- `homework_assignments`, `homework_submissions`
- `transcripts`, `transcript_items`
- `student_contracts`, `contract_status_history`

**Хавф ва мониторинг**
- `nb_records` — НБ (nota bene) бо attendance_pct
- `risk_scores`, `risk_alerts`

**Хизматҳо**
- `book_categories`, `books`, `teacher_book_submissions`, `book_download_logs`
- `dormitories`, `dorm_rooms`, `dorm_beds`, `dorm_applications`, `dorm_allocations`, `dorm_payment_logs`
- `tests`, `test_questions`, `test_options`, `test_attempts`
- `student_orders`, `archive_records`
- `notifications`, `chats`, `chat_members`, `chat_messages`
- `announcements`, `system_settings`

### Trigger ва функсияҳо
- `handle_new_user()` — баъди auth.users insert → profile месозад
- `audit_user_role_change()` — навиштани ҳар тағйироти нақш
- `trg_rating_recompute`, `trg_exam_result_recompute` — recompute дар final_results
- `recompute_final_result(student, subject, semester)` — формулаи асосӣ
- `trg_contract_status` — таърихи тағйироти шартнома
- `trg_order_execute_student_status` — ҳангоми иҷрои буйруқ ҳолати донишҷӯ тағйир меёбад
- `trg_notify_contract_change` — огоҳинома ҳангоми тағйири шартнома
- `student_exam_eligible(student_id)` — тафтиши иштироки донишҷӯ дар имтиҳон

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

### 2. Ҷараёни таҳсил (teacher)
```
Schedule Lesson → Lesson Instance (барои санаи муайян)
        ↓
Attendance (ҳозирии донишҷӯён) + Current Grade (баҳои ҷорӣ)
        ↓
Homework Assignment → Student Submission → Grade
        ↓
Syllabus (draft → submitted → approved by head_of_department)
```

### 3. Баҳогузорӣ
```
Rating Period (dean активат мекунад)
        ↓
R1 (нимаи аввали семестр)  ┐
R2 (нимаи дувуми семестр)  ├─→ trg_rating_recompute
                            │
Exam (дар exam_session)     ┘
        ↓
trg_exam_result_recompute → recompute_final_result()
        ↓
final_results: r1, r2, exam, final_score, letter_grade, numeric_grade, is_passed
```

### 4. Шартнома
```
Student / Registrar → submitted
        ↓
Dean / Vice_Dean → verified | rejected
        ↓
trg_contract_status → contract_status_history (таърих)
        ↓
trg_notify_contract_change → notifications (огоҳинома ба донишҷӯ)
        ↓
student_exam_eligible() → тафтиш пеш аз имтиҳон
```

### 5. Буйруқ (student_orders)
```
Registrar → draft → submitted → approved → executed → archived
                                                ↓
                              trg_order_execute_student_status
                                     → student.status тағйир
```

### 6. Хобгоҳ
```
Student → dorm_applications (pending)
        ↓
dormitory_manager → approved | rejected
        ↓
Тақсим: dorm_beds (available → occupied)
        ↓
dorm_allocations (UNIQUE: bed_id + is_active — пешгирии дукарата)
```

---

## 📐 Формулаи баҳогузорӣ

**Final score:**
```
final = ((R1 + R2) / 4 - 1) + (E / 2 + 1)
```
Маҳдуд: `0 ≤ final ≤ 100`. Ҳар се компонент бояд мавҷуд бошад.

**Letter grade:**
| Score | Letter | Numeric | Status |
|---|---|---|---|
| 90–100 | **A** | 5 | Аъло |
| 76–89 | **B** | 4 | Хуб |
| 70–75 | **C** | 3 | Қаноатбахш |
| 50–69 | **D** | 2 | Қонеъкунанда |
| 0–49 | **F** | 1 | Нокомёб |

`is_passed = final_score >= 50`

**НБ (nota bene):** Агар ҳозирии донишҷӯ аз 40% камтар бошад, `is_nb = true` — барои дастрасии имтиҳон монеа мешавад.

---

## 🚀 Тарзи истифода

### 1. Логин
1. Кушодед `/login`.
2. Email + парол ворид кунед.
3. Агар `must_change_password = true` — ба `/change-password` ҳидоят мешавад.
4. Забонро аз topbar (TJ / RU) интихоб кунед.

### 2. Workflow-и пурра (super_admin)
```
1. /admin/faculties      → "+ Факулта"
2. /admin/departments    → "+ Кафедра"
3. /admin/groups         → "+ Гурӯҳ"
4. /admin/classrooms     → "+ Синфхона"
5. /admin/calendar       → "+ Соли таҳсил" + Семестр
6. /admin/subjects       → "+ Фан"
7. /admin/curriculum     → "+ Нақша" → фанҳо ба нақша
8. /students             → "+ Донишҷӯ" (edge function парол)
9. /admin/users          → нақш додан ба омӯзгор
10. /schedule            → "+ Дарс"
11. /rating-periods      → "Давра сохтан" → "Фаъол кардан"
12. /journal             → ҳозирӣ + баҳо
13. /ratings             → R1/R2 → lock
14. /exams               → "+ Имтиҳон" → score
15. /results             → final автоматӣ ҳисоб
```

---

## 🧪 Demo accounts

Парол барои ҳама: **`Demo1234!`**

| # | Нақш | Email |
|---|---|---|
| 1 | `super_admin` | `superadmin@demo.uni` |
| 2 | `rector` | `rector@demo.uni` |
| 3 | `academic_council` | `academiccouncil@demo.uni` |
| 4 | `dean` | `dean@demo.uni` |
| 5 | `vice_dean` | `vicedean@demo.uni` |
| 6 | `head_of_department` | `headofdepartment@demo.uni` |
| 7 | `registrar` | `registrar@demo.uni` |
| 8 | `exam_manager` | `exammanager@demo.uni` |
| 9 | `test_center_admin` | `testcenteradmin@demo.uni` |
| 10 | `dormitory_manager` | `dormitorymanager@demo.uni` |
| 11 | `librarian` | `librarian@demo.uni` |
| 12 | `curator` | `curator@demo.uni` |
| 13 | `teacher` | `teacher@demo.uni` |
| 14 | `parent` | `parent@demo.uni` |
| 15 | `student` | `student@demo.uni` |

---

## 📁 Сохтори лоиҳа

```
src/
├── App.tsx                        # Router + providers + ҳамаи маршрутҳо
├── i18n/locales/tg.json           # Тоҷикӣ
├── i18n/locales/ru.json           # Русӣ
│
├── contexts/AuthContext.tsx       # session, profile, roles, hasRole, primaryRole
├── components/
│   ├── auth/ProtectedRoute.tsx    # guards бо roles prop
│   ├── layout/AppSidebar.tsx      # навигатсияи бо нақш филтршуда
│   └── ui/                        # shadcn/ui компонентҳо
│
├── pages/
│   ├── Dashboard.tsx
│   ├── SchedulePage.tsx
│   ├── JournalPage.tsx
│   ├── RatingsPage.tsx
│   ├── ExamsPage.tsx
│   ├── ResultsPage.tsx
│   ├── TeacherProfilePage.tsx     # профили пурраи омӯзгор
│   ├── StudentProfilePage.tsx     # профили пурраи донишҷӯ
│   ├── ContractsPage.tsx          # шартномаҳо
│   ├── LibraryPage.tsx            # китобхона
│   ├── DormitoryPage.tsx          # хобгоҳ
│   ├── ParentPortalPage.tsx       # портали волидайн
│   ├── RegistrarPage.tsx          # регистратура + буйруқҳо
│   ├── RatingPeriodsPage.tsx      # давраи рейтинг
│   ├── CuratorDashboardPage.tsx   # лавҳаи куратор
│   ├── AnnouncementsPage.tsx      # эъломияҳо
│   ├── HomeworkPage.tsx           # вазифаи хонагӣ
│   ├── SyllabusPage.tsx           # силлабус
│   ├── TranscriptPage.tsx         # транскрипт
│   ├── HeadOfDepartmentPage.tsx   # лавҳаи мудири кафедра
│   ├── auth/                      # Login, ForgotPassword, ResetPassword, ChangePassword
│   └── admin/                     # Faculties, Departments, Groups, Classrooms,
│                                  # AcademicCalendar, Subjects, CurriculumPlans,
│                                  # Students, Users, AuditLogs
│
└── integrations/supabase/
    ├── client.ts                  # Supabase client
    └── types.ts                   # Auto-generated types

supabase/
├── migrations/                    # Таърихи схема (4 файл)
└── functions/
    ├── admin-create-student/      # Сохтани auth user + student
    └── seed-demo/                 # 15 demo аккаунт
```

---

## 🔒 Хавфсизӣ

- **RLS дар ҳама ҷадвал** — бе ягон exception.
- **Нақшҳо дар ҷадвали алоҳида** (`user_roles`) — на дар `profiles` ва на дар JWT.
- **`SECURITY DEFINER`** функсияҳо барои пешгирии recursion дар RLS.
- **`user_can_view_student()`** — single source of truth барои дастрасии донишҷӯ; curator бо `group_id`, parent бо `parent_students`.
- **Soft delete** + audit log — ҳамаи тағйироти муҳим қайд.
- **Auto password change** — маҷбурии иваз кардан дар бори аввал.
- **student_exam_eligible()** — тафтиши шартнома пеш аз имтиҳон тавассути system_settings.

---

© 2026 SMART UMS — University Management System for Tajikistan
