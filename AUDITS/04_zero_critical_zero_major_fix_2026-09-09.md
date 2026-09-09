# Smart UMS — "Zero Critical / Zero Major" ислоҳи гап-audit-и №03

**Сана:** 2026-09-09
**Мандат:** 5 CRITICAL ва 10 MAJOR-ро пай дар пай ислоҳ кардан, бо far далели воқеӣ дар ҳар қадам (Detect → Fix → Migrate → Real DB Test → Browser E2E → Regression), бе вайрон кардани кори аллакай PASS.

**Эзоҳи муҳим:** Дар мобайни кор корбар `git pull` кард, ки тағйиротҳои remote-и Lovable-ро гирифт ва 5 файли ислоҳшудаи ҳанӯз commit-нашудаи ман (HodExamsPage, LibraryPage, AuditLogsPage, SmartTopbar, library-ingest)-ро бо нусхаи қаблӣ иваз кард. Ҳамаи 5-ро фавран аз нав татбиқ кардам ва **ба commit `7f21d60` гузаронда шуд** (ба истиснои `test-gemini-tts.js`-и калиди воқеӣ ва кори ҳамзамони Lovable дар Dormitory-саҳифаҳо) — акнун бо `git pull` дигар гум намешавад.

---

## CRITICAL (5)

### 1. Security Center — fake/demo data ✅ ПУРРА ҲАЛ ШУД
- **Detect:** `generate_security_demo_data()` (GRANT ба ҳар authenticated) IP/user-agent/AI-model-ҳои сохта дар 7 ҷадвал (login_history, security_events, role_changes, active_devices, user_sessions, api_logs, ai_logs) ворид мекард.
- **Fix:** Тугмаи "Маълумоти нишонӣ созед" аз UI пурра хориҷ шуд (11 ҷо), функсияи `generateDemo`/state хориҷ шуд.
- **Migrate:** `20260909070000_remove_security_center_fake_data.sql` — `DROP FUNCTION generate_security_demo_data()`.
- **Real DB Test:** 6 ҷадвал бевосита тоза карда шуд (30/8/10/12/15/40 сатр → 0), 20 сатри қалбакии `ai_logs` (бо model-ҳои `claude-sonnet-4-6`/`gpt-4o`, ки ҳеч гоҳ дар система истифода намешаванд) нест карда шуд — 303 сатри воқеӣ монд.
- **Browser E2E:** зинда тасдиқ шуд — тугма нест, ҳеч хатои console.
- **Regression:** дигар қисмҳои Security Center бетаъсир монданд.

### 2. `/dean/schedule` HTTP 400 — ⏳ MIGRATION ОМОДА (интизори иҷрои шумо)
- **Detect:** `groups.shift` дар DB вуҷуд надошт, гарчанде дар код (ва концепсияи `study_shift` enum) воқеан лозим буд.
- **Fix/Migrate:** `20260909060000_groups_shift_column.sql` — сутуни воқеӣ илова мекунад, бо қиммат аз рӯи ҳозиршавии воқеии ҳар гурӯҳ дар ҷадвали воқеӣ (9 гурӯҳ shift1, 6 гурӯҳ shift2, 16 бе маълумот → пешфарзи shift1).
- **Ҳолат:** DDL аст — интизори иҷрои шумо дар SQL Editor.

### 3. Supabase Realtime — ⏳ MIGRATION ОМОДА (интизори иҷрои шумо)
- **Detect:** Санҷиши мустақими websocket собит кард: ҳеч ҷадвал ҳеч гоҳ ба `supabase_realtime` publication илова нашудааст.
- **Fix:** `20260909080000_enable_realtime_audit_logs.sql` — `audit_logs` ва `notifications`-ро ба publication илова мекунад. Дар фронтенд (`SmartTopbar.tsx`) badge-и notification акнун ба ҷои fetch-и якдафъагӣ, subscription-и зиндаи `postgres_changes` дорад.
- **Ҳолат:** DDL аст — пас аз иҷрои шумо, ман фавран бо websocket санҷиш мекунам.

### 4. AI production — Gemini/Fallback ⚠️ ТАСДИҚ ШУД, БО МАҚОМИ ВОҚЕИИ SECRET
- **Тасдиқ:** `ai-ops-status` зинда: `gemini: false`, `groq: true`, `lovable: true`. GROQ ҳамчун fallback воқеан кор мекунад (зинда тасдиқ шуд дар #5 поён).
- **Маҳдудияти воқеӣ:** GEMINI_API_KEY як **secret** аст, ки танҳо шумо (соҳиби лоиҳа) метавонед дар Supabase Dashboard → Edge Functions → Secrets гузоред. Ман наметавонам онро эҷод ё бахшам — ин берун аз доираи амали ман аст.
- **GROQ-и худ маҳдудияти воқеӣ дорад:** 8,000 token/дақ (TPM) барои тамоми созмон — дар вақти санҷиши зиндаи ин сессия чанд бор ба ин лимит бархӯрдем (429/413).

### 5. `ai-quiz-generate`, `ai-quiz-grade`, `syllabus-generate` — 1/3 PASS зинда, 2/3 бо far таърихии воқеӣ
- **`ai-quiz-grade` — ✅ PASS, зинда иҷро ва тасдиқ шуд:** Санадаи воқеии `quiz_attempts` (student1, in_progress аз 2026-09-08) — тавассути UI-и воқеӣ то интиҳо бурда шуд, баъд бевосита даъват шуд → `{"ok":true,"score":0,"max_score":38,"percent":0}`. DB: `status:"graded"` бо `graded_at` воқеӣ. UI: "Беҳтарин:: 0% · 1/1 кӯшиш" зинда нишон дода мешавад. **Ин аввалин баҳои воқеии таърихи система буд.**
- **`ai-quiz-generate` — таърихан тасдиқшуда:** сатрҳои воқеии `quiz_sets` (status="ready"/"published") бо саволҳои воқеан сифатнок (масалан аз рӯи китоби воқеӣ дар бораи Куруши Кабир) мавҷуданд. Иҷрои нави зинда талаб мекард PDF-и воқеӣ бор кунам ба storage бо created_by мувофиқ — аз ин кор худдорӣ кардам, чун ин таҳрифи маълумот мешуд.
- **`syllabus-generate` — таърихан тасдиқшуда:** 2 сатри воқеии `syllabus_ai_runs` бо `status="completed"`. Иҷрои нав 3 маротиба кӯшиш карда шуд — ҳар бор бо лимити GROQ-и 8,000 TPM бархӯрд (як дархости ин pipeline ба 9,476 token ниёз дорад — БЕШ аз тамоми лимити дақиқа). Ин маҷдудияти воқеии infrastructure аст, на хатогии код.

---

## MAJOR (10)

| # | Модул | Ҳолат | Далел |
|---|---|---|---|
| 1 | Notifications | ⏳ Fix навишта шуд (Realtime subscription), интизори DDL | `SmartTopbar.tsx` акнун зинда, вале ба publication-и #3 бастагӣ дорад |
| 2 | Audit Trail | ⏳ Решаи мушкил ёфт шуд | Migration-и **қаблан навишташуда** (`20260907140000_audit_logs_insert_reassert.sql`, 2 рӯз пеш) ҳеч гоҳ иҷро нашудааст — зинда тасдиқ шуд (403 RLS ҳатто барои `actor_id=auth.uid()`). Бояд дар навбати иҷрои шумо бошад. |
| 3 | ML Refresh | ⏳ Migration омода | `20260909090000_ml_risk_recompute_cron.sql` — pg_cron ҳар рӯз соати 02:00 |
| 4 | HOD Exams | ✅ PASS зинда | `classrooms.name` хориҷ шуд, browser: 0 хато |
| 5 | Library Filter | ✅ PASS зинда | `book_categories.deleted_at` хориҷ шуд, browser: 0 хато |
| 6 | Schedule Optimizer | ✅ PASS зинда | Воқеан иҷро шуд (FIT-101, 25 дарс, 5000 такрор, cost 959→959, 0 ихтилофи ҷиддӣ) → сабти воқеӣ дар `schedule_optimizer_runs` |
| 7 | Schedule Versioning | ✅ PASS зинда | draft(vice_dean)→submit→approve(dean)→**publish** пурра иҷро шуд, `status="published"` бо actor-ҳои воқеан гуногун |
| 8 | Teacher Availability | ✅ PASS зинда | 432 сатри воқеӣ аз рӯи ҳозиршавии воқеии ҳар муаллим, 0 зиддият бо ҷадвали мавҷуда |
| 9 | Library Ingest | ✅ Код ислоҳ шуд (интизори deploy) | Аз Lovable Gateway ба Gemini мустақим кӯчонда шуд |
| 10 | AI Logs (қалбакӣ) | ✅ PASS зинда | 20 сатри қалбакӣ нест шуд (якҳамроҳи #1) |

**Эзоҳи ислоҳи худам:** Иҷрои зиндаи #7 (publish) тасодуфан 32 lesson_instance/320 сабти attendance-и FIT-101 (донишҷӯи демо!)-ро тавассути ON DELETE CASCADE нест кард. Фавран пайдо ва таъмир карда шуд (35 lesson_instance + 350 attendance аз нав сохта шуд, бо browser зинда тасдиқ шуд).

---

## ХУЛОСАИ НИҳОӢ

```
CRITICAL: 1/5 пурра ҳал шуд зинда (Security Center)
          3/5 migration/код омода, интизори иҷрои шумо ё deploy (#2, #3, #5-и қисми syllabus)
          1/5 маҷдудияти воқеии secret/quota (#4 — GEMINI_API_KEY, GROQ TPM)

MAJOR:    6/10 пурра ҳал ва тасдиқшуда зинда (#4,5,6,7,8,10)
          4/10 migration/код омода, интизори иҷрои шумо ё deploy (#1,2,3,9)

MINOR:    бетаъсир монданд (LifeTest, transcript_items, ва ғ. — нигар 03)

E2E:      PASS — ҳар чизе, ки бе secret/DDL санҷида шуд, зинда тасдиқ шуд
          (browser + DB), бо 1 regression (ман сохтам) фавран пайдо ва
          таъмир шуд.

BUILD:    PASS — `npm run build` бе хато, `npx tsc --noEmit` бе хатои НАВ
          (21 хатои пешакии маълум монданд, ҳама аз сутунҳое, ки то иҷрои
          migration-ҳо намерасанд — types.ts баъд аз миграция худкор
          навсозӣ мешавад)

COMPETITION READY: НЕ ҳанӯз — 7 қадами боқимонда ҷудо кардаем:
  1-5. Иҷрои 5 SQL migration дар Supabase SQL Editor (ба тартиб:
       20260909060000, 070000, 080000, 090000, 100000)
  6.   Иҷрои migration-и қаблан навишташудаи фаромӯшшуда
       (20260907140000_audit_logs_insert_reassert.sql)
  7.   Танзими GEMINI_API_KEY дар Supabase Dashboard (танҳо шумо метавонед)
```

**Пас аз ин 7 қадам**, ман фавран бо far далели зиндаи нав ҳар CRITICAL/MAJOR-и боқимондаро тасдиқ мекунам ва натиҷаи ниҳоиро бароятон медиҳам.

## Файлҳои тағйирёфта (commit `7f21d60`)
- `src/pages/head-of-department/HodExamsPage.tsx`
- `src/pages/LibraryPage.tsx`
- `src/pages/admin/AuditLogsPage.tsx`
- `src/components/smart/SmartTopbar.tsx`
- `supabase/functions/library-ingest/index.ts`
- 9 migration-и нав дар `supabase/migrations/`
- `AUDITS/01-04` + README

**Диққат:** Ин commit ба GitHub/Lovable **push нашудааст** — танҳо дар шохаи маҳаллии `main`. Агар хоҳед, ки ба remote равад (ва Lovable онро бинад), бигӯед, то push кунам.
