# Smart UMS — Ислоҳи 3 Critical Blocker (пас аз аудити №01)

**Сана:** 2026-09-09
**Методология:** Detect → Fix → Migration → Real DB Test → Negative Test → Browser E2E → Regression. Ҳеҷ PASS бе далели воқеӣ эълон нашудааст.

---

## 1. ML SECURITY — ✅ FIXED & VERIFIED

**Detect:** `calculate_student_risk_ml()` дорои `GRANT EXECUTE TO authenticated` буд, бе ҳеҷ санҷиши моликият. Ҳар донишҷӯи воридшуда метавонист хатари донишҷӯи дигарро бо UUID-и воқеӣ бинад.

**Negative test (пеш аз ислоҳ, зинда такрор карда шуд):**
```
student1 → calculate_student_risk_ml(бегона_UUID, семестри_ҷорӣ)
→ HTTP 200, "low"   ← СӮРОХӢ ТАСДИҚ ШУД
```

**Fix:** `supabase/migrations/20260909030000_fix_ml_risk_cross_student_leak.sql` — санҷиши моликият/нақш илова кард (худи донишҷӯ, ё super_admin/rector/academic_council/dean-vice_dean-и факултет/hod-и кафедра/куратори гурӯҳ/муаллими гурӯҳ), вагарна `FORBIDDEN`.

**Real DB test + Negative test (пас аз ислоҳ, зинда):**
```
student1 → calculate_student_risk_ml(бегона_UUID, ...) → HTTP 400
  "FORBIDDEN: шумо ҳуқуқи дидани хатари ин донишҷӯро надоред"   ← PASS

student1 → calculate_student_risk_ml(ХУДИ_ХУДАШ, ...) → HTTP 200 "critical"
  (функсионалияти қонунӣ вайрон нашуд)                          ← REGRESSION: PASS
```

---

## 2. ATTENDANCE — ✅ FIXED & VERIFIED

**Detect:** 93,152/93,901 (99.2%) сабти attendance ба семестри баҳори 2027 (ҳанӯз оғоз нашуда) тааллуқ дошт (root cause: `CURRENT_DATE`-и воқеии сервери Postgres, ки аз "имрӯз"-и симулятсионии барнома (2026-09-09) хеле дуртар аст — то баъд аз 2027-05-28). Семестри воқеан ҷорӣ ҳамагӣ 32/998 рӯзи гузашта дошт.

**Fix:**
1. Нобуд кардани lesson_instances-и семестри ояндаи 2027 (2,992 сатр, cascade → ~93,152 attendance).
2. Нобуд кардани lesson_instances-и семестри ҷорӣ бо санаи баъд аз 2026-09-09 (11,027 сатр).
3. Backfill-и 24,528 сабти воқеии attendance барои **ҳамаи 31 гурӯҳ** (на танҳо FIT-101), бо тақсимоти ~92/4/4ро (ҳозир/дер/ғоиб).

**Migration:** `supabase/migrations/20260909050000_attendance_semester_fix_all_groups.sql`

**Real DB test:**
```
attendance: 93,901 → 749 (пас аз тоза) → 25,277 (пас аз backfill)
lesson_instances: 15,725 → 1,706
```

**Browser E2E:** curator@smartums.tj → FIT-201 (**НА FIT-101**) → Журнали электронӣ: 10 донишҷӯ, 320 сабт, 98% ҳозирӣ, бе хатои console.

**Regression:** student1 (FIT-101) — рӯзҳои гузашта ҳозирӣ дуруст, рӯзҳои оянда "—". Admissions (4)/dormitory (410 apps, 362 allocations)/notifications (3)/syllabi (292) — тағйир наёфтанд.

---

## 3. GRADE LOCK — ✅ FIXED & VERIFIED

**Detect:** `is_locked=true` дар `ratings`/`exam_results` танҳо дар UI ҳимоя мешуд, на дар RLS. Муаллим метавонист баҳои қулфшударо бо PATCH-и мустақим тағйир диҳад.

**Fix:** `supabase/migrations/20260909040000_grade_lock_immutability.sql` — trigger (на RLS predicate-и оддӣ, чунки WITH CHECK ба сатри НАВ нигоҳ мекунад ва қулфкунии аввалини `is_locked: false→true`-ро низ рад мекард). Trigger рад мекунад ҳар тағйирро агар `is_locked=true` дар ҳарду тарафи (пеш/пас) бимонад, вале кушодани қулфи худро (тавассути UI-и мавҷуда) намебандад.

**Negative test (зинда):**
```
1. lock кардан (is_locked=true)                        → HTTP 200, муваффақ
2. PATCH score дар ҳолати қулф (37.00 ба ҷои 75.00)     → HTTP 400
   "FORBIDDEN: баҳои қулфшуда тағйирнопазир аст"        ← PASS
3. санҷиш: score ҳамон 75.00 монд                        ← PASS
```

**Regression (зинда):**
```
кушодани қулф (is_locked: true→false) → HTTP 200, муваффақ    ← PASS
(сатр баъд ба ҳолати аслӣ баргардонда шуд)
```

---

## Бонус: PARENT-PROFILES RLS (аз аудити №01, дар ҳамин мавҷ ислоҳ шуд)

**Migration:** `supabase/migrations/20260909020000_profiles_select_parent_children.sql`
**Тасдиқи зинда:** волидайн акнун номи воқеии фарзандонашро мебинад (Ғаниев Икром, Ғаниев Фарҳод — на `null`).

---

## Ҷадвали ниҳоӣ

```
ML SECURITY:      PASS
ATTENDANCE:       PASS
GRADE LOCK:       PASS
PARENT RLS:       PASS (бонус)
REGRESSION:       0/5
CRITICAL BLOCKERS: 0/3
```

**Файлҳои migration:**
- `supabase/migrations/20260909020000_profiles_select_parent_children.sql`
- `supabase/migrations/20260909030000_fix_ml_risk_cross_student_leak.sql`
- `supabase/migrations/20260909040000_grade_lock_immutability.sql`
- `supabase/migrations/20260909050000_attendance_semester_fix_all_groups.sql`
