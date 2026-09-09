# Smart UMS — Gap Audit (пас аз ислоҳи 3 blocker)

**Сана:** 2026-09-09
**Мандат:** Кадом қисм ё AI ҳанӯз нимкора, бекор, қатъшуда ё фақат дар code аст, вале дар амал кор намекунад.
**Қоида:** Code exists ≠ Working. UI exists ≠ Completed. Ҳама натиҷа бо real execution evidence.
**Ин як санҷиши танҳо-хониш буд — ҳеч код тағйир дода нашуд.**

---

## PARTIAL MODULES

**1. Транскрипти расмӣ** — MINOR
- What exists → `transcripts`/`transcript_items` + саҳифаи расмии транскрипт.
- What's missing → намоиши "баҳоҳои ман" аз `final_results` (7,110 сатр, пур) кор мекунад, вале худи ҳуҷҷати расмии транскрипт амалан истифода нашудааст.
- Evidence → `transcripts` = 2 сатр, `transcript_items` = 0 сатр (санҷиши зинда).

**2. Огоҳиномаҳо (Notifications)** — MAJOR
- What exists → 4 роҳи воқеии insert (schedule-publish, schedule-save, dorm-notify, contract-change trigger).
- What's missing → танҳо 1 аз 4 роҳ (`dorm_notify_student`) ҳеч гоҳ воқеан кор кардааст; badge-и "нахонда" дар topbar танҳо ҳангоми mount fetch мешавад — бе realtime/polling метавонад тамоми сессия куҳна бимонад.
- Evidence → `notifications` = 3 сатр ҳамагӣ, ҳама аз хобгоҳ; `SmartTopbar.tsx:60-68` бе refresh trigger.

**3. Audit trail** — MAJOR
- What exists → `audit_logs` бо 2,134 сатри воқеӣ.
- What's missing → 1,998 аз онҳо (`role.granted`/`role.updated`) `actor_id: null` доранд (аз bulk-seed, на амали воқеии admin); ҳеч категорияи ҳассос (тағйири баҳо, ғайрифаъолсозии корбар) ҳеч гоҳ сабт нашудааст.
- Evidence → санҷиши зиндаи ҳамаи 2,134 сатр.

**4. Гузоришҳои ба ҷадвал банд (scheduled exports)** — MINOR
- What exists → `pg_cron` воқеан ҳар 15 дақиқа `run-scheduled-exports`-ро даъват мекунад (на dead code).
- What's missing → `data_export_schedules`/`data_export_jobs` холианд — ҳеч кас ҳеч гоҳ як schedule насохтааст, cron ҳеч кор надорад.
- Evidence → REST зинда: `[]` дар ҳарду ҷадвал.

---

## PARTIAL AI/ML

**5. GEMINI_API_KEY дар production танзим НАШУДААСТ** — **CRITICAL**
- What exists → занҷири fallback (Gemini→GROQ) дар аксари feature.
- What's missing → `ai-ops-status`-и зинда нишон дод: `gemini: configured:false`. Ҳар feature-и Gemini-мутакӣ бидуни GROQ fallback-и мустаҳкам метавонад дар амал кор накунад.
- Evidence → даъвати зиндаи `ai-ops-status`.

**6. ML risk model — бе recompute-и зинда** — MAJOR
- What exists → модели воқеан омӯзонидашуда (F1=0.667), бо RLS-и ислоҳшуда.
- What's missing → ҳеч cron/trigger нест, ки онро аз нав ҳисоб кунад — танҳо як backfill-и якдафъагӣ.
- Evidence → кофтуков дар `supabase/functions`/migrations — ягон scheduled recompute ёфт нашуд.

**7. `ai-schedule-validate` — қисми AI-и он истифода нашудааст** — MINOR
- What exists → санҷиши деterминистии ихтилоф (кор мекунад, 48 огоҳии воқеӣ зинда гирифта шуд).
- What's missing → қабати AI-и шарҳдиҳанда (`ai_schedule_cell_advice`) 0 сабт дорад.

---

## BROKEN (тасдиқшуда бо иҷрои зинда)

**8. Саҳифаи Ҷадвали Декан (`/dean/schedule`)** — **CRITICAL**
- What exists → саҳифаи пурраи UI бо filter-ҳо.
- What's missing → `groups.shift` дар БД вуҷуд надорад — ҳар дархост HTTP 400 медиҳад.
- Evidence → зинда: `Failed to load resource: 400` + `SelectQueryError<"column 'shift' does not exist">` дар 20+ ҷо (TS + runtime).

**9. Саҳифаи Имтиҳонҳои Мудири кафедра (`/hod/exams`)** — MAJOR
- What exists → рӯйхати имтиҳонҳо бо filter-и синф.
- What's missing → `classrooms.name` вуҷуд надорад (танҳо `building`+`number`) — HTTP 400, рӯйхат бор намешавад.
- Evidence → зинда: 400 network capture, `42703`.

**10. Filter-и категорияи Китобхона** — MAJOR
- What exists → filter-и категория дар `/librarian/catalog` ва `/super-admin/library`.
- What's missing → `book_categories.deleted_at` вуҷуд надорад — 400, вале хато **фурӯ бурда мешавад**, filter доимо холӣ менамояд, монанди "категория нест" на хатогӣ.
- Evidence → санҷиши зиндаи schema + network.

**11. Realtime** — **CRITICAL**
- What exists → ягона realtime feature дар тамоми система: audit-feed дар SuperAdminDashboard.
- What's missing → ҳеч ҷадвал ҳеч гоҳ ба `supabase_realtime` publication илова нашудааст. Санҷиши мустақими websocket protocol: канал join мешавад, вале сервер фавран `"Unable to subscribe... status:error"` мефиристад.
- Evidence → transcript-и мустақими websocket.

---

## UNUSED (воқеӣ, wired, вале 0 иҷрои воқеӣ)

**12. Schedule Optimizer** — MAJOR — код воқеӣ (Simulated Annealing), UI воқеӣ, вале `schedule_optimizer_runs` = 0 сатр ҳеч гоҳ.

**13. Schedule versioning workflow** — MAJOR — draft→submit→approve→publish амниятан кор мекунад (санҷида шуд зинда), вале `schedule_versions` = 2 сатр ҳамагӣ, ҳарду fake seed бо `"lessons": 0`.

**14. `teacher_availability`** — MAJOR — 0 сатр дар тамоми БД — маҳдудияти оптимизатор бе маълумоти воқеӣ.

**15. `ai-quiz-generate`, `ai-quiz-grade`, `syllabus-generate`** — **CRITICAL** — код воқеӣ, тугма воқеӣ дар UI, вале **0 сабти `ai_logs` ҳеч гоҳ** — эҳтимол ҳеч гоҳ бомуваффақият иҷро нашудаанд (алоқаманд бо #5).

**16. `voice-to-text`** — MINOR — воқеӣ (даъвати зиндаи Gemini тасдиқ шуд), вале бе logging ва эҳтимолан бо #5 таъсир мебинад.

**17. `library-ingest`** — MAJOR — ба Lovable Gateway-и мурда пайваст, PDF-хониш дар худи код "ҳеч гоҳ кор накардааст" шарҳ дода шудааст.

---

## MOCK/PLACEHOLDER

**18. "Security Center" / AuditLogsPage.tsx** — **CRITICAL**
- What exists → саҳифаи 1,188-хатта бо ном "Audit Logs", хондани `security_events`/`login_history`/`role_changes`/`active_devices`/`user_sessions`.
- What's missing → ин ҷадвалҳо аз ибтидо бо тугмаи "Тавлиди демо" (`generate_security_demo_data()` RPC) пур мешаванд — email-ҳо ва IP-ҳо **сохта**. На монитории воқеӣ, балки генератори маълумоти қалбакист.
- Evidence → зинда: `actor_email: "teacher0001@synthetic.smartums.local"`, IP-ҳои сохта.

**19. 17/320 сатри `ai_logs` — model-ҳои қалбакӣ** — MAJOR
- What exists → сабтҳои воқеии AI (303/320).
- What's missing → 17 сатр аз миграция мустақим ворид шудаанд, бо model-ҳое, ки дар система ҳеч гоҳ истифода намешаванд (`gpt-4o`, `claude-sonnet-4-6`).

**20. "LifeTest" (StudentQuizListPage)** — MINOR — қасдан ошкоро disabled, на пинҳонӣ (аллакай маълуму қабулшуда).

---

## SECURITY

Ҳамаи 3 blocker-и аудити пешин (ML cross-student leak, grade-lock bypass, parent-profiles RLS) — **PATCHED ва зинда тасдиқшуда** (нигар `02_three_critical_blockers_fix_2026-09-09.md`). Дар ин раунд осебпазирии нави дастрасӣ ёфт **нашуд** — мушкили #18 бештар масъалаи "маълумоти қалбакӣ" аст, на сӯрохии дастрасӣ.

---

## ХУЛОСАИ ТАКРОРӢ

```
CRITICAL: 5
  #5  GEMINI_API_KEY танзим нашудааст дар production
  #8  /dean/schedule — HTTP 400, комилан вайрон
  #11 Realtime — комилан вайрон дар сатҳи Postgres publication
  #15 ai-quiz-generate/grade, syllabus-generate — 0 иҷрои воқеӣ ҳеч гоҳ
  #18 "Security Center" — маълумоти қалбакии генератсияшаванда

MAJOR: 10
  #2 Notifications (3/4 роҳ ҳеч гоҳ нашудаанд, badge stale)
  #3 Audit trail (1998/2134 бе actor воқеӣ, категорияи ҳассос сабт нест)
  #6 ML risk — бе recompute-и зинда
  #9 /hod/exams — HTTP 400
  #10 Library category filter — 400 фурӯбурда
  #12 Schedule Optimizer — 0 иҷрои зинда
  #13 Schedule versioning — 0 draft-и воқеӣ (ҳарду fake)
  #14 teacher_availability — 0 сатр
  #17 library-ingest — Gateway мурда + PDF шикаста
  #19 17 ai_logs-и қалбакӣ

MINOR: 5
  #1 transcript_items холӣ
  #4 scheduled exports — cron бекор
  #7 ai-schedule-validate AI-совет истифоданашуда
  #16 voice-to-text — бе logging
  #20 LifeTest (ошкоро disabled)
```

**Пас аз ин санҷиш ягон код тағйир дода нашуд.**
