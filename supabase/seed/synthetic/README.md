# SMART UMS — Synthetic academic-year seed (~800 students)

Тартиби иҷро (ҳатман пай дар пай, дар як Supabase SQL Editor, файл ба файл):

1. `01_structure.sql` — факултет/кафедра/гурӯҳ/фан/аудитория/тақвим (сатрҳои кам, тезкор)
2. `02_people.sql` — **аввал бо шумораи хурд санҷед** (шарҳ дар боло сатри файл)
3. `03_curriculum_loads_schedule.sql` — юкламаи омӯзгорон + ҷадвали дарсӣ
4. `04_lesson_instances.sql` — ҳамаи дарсҳои воқеии соли таҳсил (~10-15 ҳазор сатр)
5. `05_attendance_grades_exams.sql` — **бузургтарин файл** (ҳозирӣ ~300-400 ҳазор сатр, рейтинг, имтиҳон, натиҷа, вазифа, НБ) — метавонад 1-3 дақиқа гирад
6. `06_contracts_orders.sql` — шартнома + label-и воқеии хатар (order_type=expel/academic_leave)

## Пеш аз оғоз

- **Ҳатман якум файли `02_people.sql`-ро бо шумораи хурд санҷед** (тавзеҳи болои худи файл): `generate_series(1,70)`→`(1,3)` ва `generate_series(1,800)`→`(1,5)`, иҷро кунед, натиҷаро дар `profiles` бинед. Агар хато набошад (масалан сутуни `auth.users`-и мувофиқ набошад — ин ба версияи Supabase Auth вобаста аст), пас шумораи пурраро баргардонед ва аз нав иҷро кунед.
- Ҳар 6 файл дорои query-и "Sanity check" дар охираш аст — натиҷаашро бинед пеш аз гузаштан ба файли навбатӣ.
- Ҳар файл **бехатар барои такрори иҷро** аст (`ON CONFLICT`/`NOT EXISTS` guard дорад) — агар хато шавад, метавонед бе тарс бори дигар иҷро кунед.

## Пас аз анҷом

- Ҳамаи корбарони synthetic бо email-и `%@synthetic.smartums.local` ҷудошавандаанд — барои нест кардани ҳамаи маълумот дар оянда:
  ```sql
  DELETE FROM auth.users WHERE email LIKE '%@synthetic.smartums.local';
  -- (CASCADE аз profiles/students/user_roles худ аз худ пайравӣ мекунад,
  --  вале attendance/ratings/final_results/... низ бо CASCADE аз students вобастаанд —
  --  пеш аз DELETE-и умумӣ санҷед, ки ҳамаи FK-ҳо ON DELETE CASCADE доранд)
  ```
- Натиҷаи ниҳоии файли 6 ба шумо class balance-и воқеии label медиҳад (фоизи `expelled`+`academic_leave`) — ин рақами воқеӣ барои Dataset Feasibility-и қаблӣ.

## Маҳдудият

Ин SQL аз рӯи схемаи `types.ts`-и ҷории репо навишта шудааст, вале ҳеҷ гоҳ дар муҳити зиндаи Supabase иҷро/санҷида нашудааст (ман дастрасии зинда надорам). Хусусан **`02_people.sql`** ба сохтори дохилии `auth.users`-и Supabase вобаста аст, ки метавонад аз версия ба версия каме фарқ кунад — агар хатои "column does not exist" гиред, ба ман бигӯед, кадом сатр — фавран ислоҳ мекунам.
