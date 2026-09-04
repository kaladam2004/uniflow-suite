-- ============================================================
-- SMART UMS — Synthetic Seed, Step 4/6: Calendar instances
-- One lesson_instances row per schedule_lesson per real calendar week
-- across both semesters (~15-17 weeks each). This is the biggest
-- structural table before attendance — expect roughly 10,000-15,000 rows.
-- ============================================================

WITH weekday_num AS (
  SELECT * FROM (VALUES ('mon',1),('tue',2),('wed',3),('thu',4),('fri',5),('sat',6)) AS v(wd, n)
),
sl AS (
  SELECT sl.id AS schedule_lesson_id, sl.weekday, s.start_date, s.end_date
  FROM public.schedule_lessons sl
  JOIN public.semesters s ON s.id = sl.semester_id
  JOIN public.groups g ON g.id = sl.group_id AND g.code LIKE 'GRP-%'
),
dated AS (
  SELECT sl.schedule_lesson_id, d::date AS lesson_date
  FROM sl
  CROSS JOIN LATERAL generate_series(sl.start_date, sl.end_date, interval '1 day') AS d
  JOIN weekday_num wn ON wn.wd = sl.weekday::text AND EXTRACT(ISODOW FROM d) = wn.n
)
INSERT INTO public.lesson_instances (schedule_lesson_id, lesson_date, is_held, cancelled_reason)
SELECT schedule_lesson_id, lesson_date,
       NOT (random() < 0.03),
       CASE WHEN random() < 0.03 THEN 'Ид/рухсатии омӯзгор (synthetic)' ELSE NULL END
FROM dated
WHERE NOT EXISTS (
  SELECT 1 FROM public.lesson_instances li
  WHERE li.schedule_lesson_id = dated.schedule_lesson_id AND li.lesson_date = dated.lesson_date
);

-- ── Sanity check ──────────────────────────────────────────
SELECT count(*) AS total_lesson_instances,
       count(*) FILTER (WHERE NOT is_held) AS cancelled,
       min(lesson_date) AS earliest, max(lesson_date) AS latest
FROM public.lesson_instances li
JOIN public.schedule_lessons sl ON sl.id = li.schedule_lesson_id
JOIN public.groups g ON g.id = sl.group_id AND g.code LIKE 'GRP-%';
