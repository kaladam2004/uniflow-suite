-- ============================================================
-- SMART UMS — Synthetic Seed, Step 1/6: Academic structure
-- Faculties, departments, groups, subjects, classrooms, time_slots,
-- one academic year with two semesters.
-- Safe to re-run: uses ON CONFLICT / NOT EXISTS guards throughout.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── Academic year + semesters ──────────────────────────────
INSERT INTO public.academic_years (id, name, start_date, end_date, is_current)
SELECT '11111111-0000-0000-0000-000000000001', '2026-2027', '2026-09-01', '2027-06-30',
       NOT EXISTS (SELECT 1 FROM public.academic_years WHERE is_current)
WHERE NOT EXISTS (SELECT 1 FROM public.academic_years WHERE name = '2026-2027');

INSERT INTO public.semesters (id, academic_year_id, type, start_date, end_date, exam_start, exam_end, r1_start, r1_end, r2_start, r2_end, is_current)
SELECT '11111111-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'autumn',
       '2026-09-01', '2026-12-25', '2026-12-26', '2027-01-15',
       '2026-10-20', '2026-10-25', '2026-12-08', '2026-12-13', false
WHERE NOT EXISTS (SELECT 1 FROM public.semesters WHERE id = '11111111-0000-0000-0000-000000000002');

-- is_current is guarded: ix_semesters_one_current is a partial UNIQUE index
-- allowing only one is_current=true row, so we only claim it if it's free.
-- To hand "current" over to this synthetic year instead, run the optional
-- block at the bottom of this file.
INSERT INTO public.semesters (id, academic_year_id, type, start_date, end_date, exam_start, exam_end, r1_start, r1_end, r2_start, r2_end, is_current)
SELECT '11111111-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000001', 'spring',
       '2027-02-01', '2027-05-28', '2027-05-29', '2027-06-18',
       '2027-03-23', '2027-03-28', '2027-05-11', '2027-05-16',
       NOT EXISTS (SELECT 1 FROM public.semesters WHERE is_current)
WHERE NOT EXISTS (SELECT 1 FROM public.semesters WHERE id = '11111111-0000-0000-0000-000000000003');

-- ── Faculties (4) ───────────────────────────────────────────
INSERT INTO public.faculties (id, code, name_tg, name_ru)
SELECT * FROM (VALUES
  ('22220000-0000-0000-0000-000000000001'::uuid, 'FIT',  'Факултети технологияи иттилоотӣ', 'Факультет информационных технологий'),
  ('22220000-0000-0000-0000-000000000002'::uuid, 'FIQ',  'Факултети иқтисод ва идора',       'Факультет экономики и управления'),
  ('22220000-0000-0000-0000-000000000003'::uuid, 'FFL',  'Факултети филология',              'Факультет филологии'),
  ('22220000-0000-0000-0000-000000000004'::uuid, 'FTX',  'Факултети техника',                'Факультет техники')
) AS v(id, code, name_tg, name_ru)
WHERE NOT EXISTS (SELECT 1 FROM public.faculties f WHERE f.code = v.code);

-- ── Departments (2-3 per faculty = 10) ─────────────────────
INSERT INTO public.departments (id, faculty_id, code, name_tg, name_ru)
SELECT * FROM (VALUES
  ('33330000-0000-0000-0000-000000000001'::uuid, '22220000-0000-0000-0000-000000000001'::uuid, 'FIT-KS', 'Кафедраи барномасозӣ',            'Кафедра программирования'),
  ('33330000-0000-0000-0000-000000000002'::uuid, '22220000-0000-0000-0000-000000000001'::uuid, 'FIT-SS', 'Кафедраи системаҳои иттилоотӣ',    'Кафедра информационных систем'),
  ('33330000-0000-0000-0000-000000000003'::uuid, '22220000-0000-0000-0000-000000000001'::uuid, 'FIT-KX', 'Кафедраи амнияти иттилоотӣ',       'Кафедра информационной безопасности'),
  ('33330000-0000-0000-0000-000000000004'::uuid, '22220000-0000-0000-0000-000000000002'::uuid, 'FIQ-IQ', 'Кафедраи иқтисоди корхона',         'Кафедра экономики предприятия'),
  ('33330000-0000-0000-0000-000000000005'::uuid, '22220000-0000-0000-0000-000000000002'::uuid, 'FIQ-MJ', 'Кафедраи менеҷмент',                'Кафедра менеджмента'),
  ('33330000-0000-0000-0000-000000000006'::uuid, '22220000-0000-0000-0000-000000000003'::uuid, 'FFL-TJ', 'Кафедраи забони тоҷикӣ',            'Кафедра таджикского языка'),
  ('33330000-0000-0000-0000-000000000007'::uuid, '22220000-0000-0000-0000-000000000003'::uuid, 'FFL-XR', 'Кафедраи забонҳои хориҷӣ',          'Кафедра иностранных языков'),
  ('33330000-0000-0000-0000-000000000008'::uuid, '22220000-0000-0000-0000-000000000004'::uuid, 'FTX-MX', 'Кафедраи механика',                 'Кафедра механики'),
  ('33330000-0000-0000-0000-000000000009'::uuid, '22220000-0000-0000-0000-000000000004'::uuid, 'FTX-EN', 'Кафедраи энергетика',               'Кафедра энергетики'),
  ('33330000-0000-0000-0000-00000000000a'::uuid, '22220000-0000-0000-0000-000000000001'::uuid, 'FIT-GN', 'Кафедраи умумидонишгоҳии IT',       'Общеуниверситетская кафедра IT')
) AS v(id, faculty_id, code, name_tg, name_ru)
WHERE NOT EXISTS (SELECT 1 FROM public.departments d WHERE d.code = v.code);

-- ── Groups: 25 groups, courses 1-4, spread across the 10 departments ──
INSERT INTO public.groups (id, faculty_id, code, name, course, enrollment_year, is_active)
SELECT
  ('44440000-0000-0000-' || lpad(gs::text, 4, '0') || '-000000000001')::uuid,
  d.faculty_id,
  'GRP-' || lpad(gs::text, 3, '0'),
  d.code || '-' || (2027 - course)::text || '/' || course::text,
  course,
  2027 - course,
  true
FROM generate_series(1, 25) AS gs
JOIN LATERAL (
  SELECT id AS dept_id, faculty_id, code, row_number() OVER (ORDER BY code) AS rn
  FROM public.departments
  WHERE (code LIKE 'FIT-%' OR code LIKE 'FIQ-%' OR code LIKE 'FFL-%' OR code LIKE 'FTX-%')
    AND code <> 'FIT-GN'
) d ON d.rn = 1 + ((gs - 1) % 9)  -- cycle through the 9 real departments (skip the generic FIT-GN)
CROSS JOIN LATERAL (SELECT 1 + ((gs - 1) % 4) AS course) c
WHERE NOT EXISTS (SELECT 1 FROM public.groups g WHERE g.code = 'GRP-' || lpad(gs::text, 3, '0'));

-- ── Subjects: real, faculty-appropriate curricula (4 separate lists) ──
-- FIT (SUBJ-0xx): 52 subjects, VERBATIM from a real transcript (specialty
--   "Амнияти компютерӣ", ДМТ, semesters 1-6 = курси 1-3).
-- FIQ/FFL/FTX (SUBJ-1xx/2xx/3xx): NOT from an uploaded document — built
--   from standard, well-established Tajik/CIS higher-ed curriculum naming
--   conventions for Economics/Management, Philology, and Mechanics-Energy
--   respectively (the same general-education subjects — забон, ҳуқуқ,
--   фалсафа, ва ғ. — repeat across all four, exactly as they would at a
--   real university; the specialty courses are typical course names for
--   that field, not sourced from one specific institution's real plan).
-- (semester_number, credits, exam_type) travel with each row here and are
-- reused VERBATIM in 03_curriculum_loads_schedule.sql to populate
-- curriculum_subjects — keep both copies in sync if you edit this list.
INSERT INTO public.subjects (id, department_id, code, name_tg, name_ru)
SELECT
  ('55550000-0000-0000-' || lpad(v.code_num::text, 4, '0') || '-000000000001')::uuid,
  d.id,
  'SUBJ-' || lpad(v.code_num::text, 3, '0'),
  v.name_tg, v.name_tg
FROM (VALUES
  -- code_num, name_tg, semester_number, credits, exam_type
  (1,  'Алгебра ва геометрия', 1, 3, 'exam'),
  (2,  'Географияи Тоҷикистон бо асосҳои демографии он', 1, 2, 'exam'),
  (3,  'Математикаи дискретӣ', 1, 2, 'exam'),
  (4,  'Таҳлили математикӣ', 1, 3, 'exam'),
  (5,  'Ҳуқуқ', 1, 2, 'exam'),
  (6,  'Диншиносӣ', 1, 2, 'exam'),
  (7,  'Забони русӣ', 1, 4, 'exam'),
  (8,  'Забони тоҷикӣ', 1, 2, 'exam'),
  (9,  'Тарбияи ҷисмонӣ (санҷиш)', 1, 2, 'credit'),
  (10, 'Алгебра ва геометрия', 2, 2, 'exam'),
  (11, 'Забони хориҷӣ', 2, 4, 'exam'),
  (12, 'Технологияи иттилоотӣ', 2, 4, 'exam'),
  (13, 'Таърихи халқи тоҷик', 2, 2, 'exam'),
  (14, 'Фарҳангшиносӣ', 2, 2, 'exam'),
  (15, 'Таҳлили математикӣ', 2, 2, 'exam'),
  (16, 'Экологияи умумӣ', 2, 2, 'exam'),
  (17, 'Сотсиология', 2, 2, 'exam'),
  (18, 'Тарбияи ҷисмонӣ (санҷиш)', 2, 2, 'credit'),
  (19, 'Мудофиаи гражданӣ ва Консепсияи табиатшиносии', 3, 2, 'exam'),
  (20, 'Муодилаҳои дифференсиалӣ', 3, 2, 'exam'),
  (21, 'Технологияи иттилоотӣ', 3, 4, 'exam'),
  (22, 'Таҳлили математикӣ', 3, 2, 'exam'),
  (23, 'Барномасозӣ', 3, 3, 'exam'),
  (24, 'Асосҳои назариявии амнияти компютерӣ', 3, 2, 'exam'),
  (25, 'Назарияи эҳтимолият', 3, 3, 'exam'),
  (26, 'Назарияи иқтисодӣ', 3, 2, 'exam'),
  (27, 'Алгебра ва назарияи ададҳо дар рамз', 4, 2, 'exam'),
  (28, 'Муҳофизати системаҳои омилҳо', 4, 2, 'exam'),
  (29, 'Кори курсӣ', 4, 2, 'coursework'),
  (30, 'Мантиқ', 4, 2, 'exam'),
  (31, 'Методҳои барномасозӣ', 4, 2, 'exam'),
  (32, 'Сиёсатшиносӣ', 4, 2, 'exam'),
  (33, 'Барномасозӣ', 4, 3, 'exam'),
  (34, 'Воситаи таҷҳизоти техникии ҳифзи итилоот', 4, 2, 'exam'),
  (35, 'Таҷрибаомӯзии таълимӣ', 4, 2, 'differentiated_credit'),
  (36, 'Фалсафа', 4, 3, 'exam'),
  (37, 'Воситаҳои таҷҳизотӣ-техникии ҳифзи иттилоот', 5, 3, 'exam'),
  (38, 'Методҳои ҳисобкунӣ', 5, 6, 'exam'),
  (39, 'Ҳифзи системаҳои омилӣ', 5, 3, 'exam'),
  (40, 'Усулҳои криптографӣ', 5, 3, 'exam'),
  (41, 'Методҳои барномасозӣ', 5, 3, 'exam'),
  (42, 'Модели додаҳо системаи идоракунии манбаи додаҳо', 5, 3, 'exam'),
  (43, 'Барномасозӣ', 5, 6, 'exam'),
  (44, 'Таъминоти барономавии ҳифзи итилоот', 5, 3, 'exam'),
  (45, 'ВЕБ-барономасозӣ', 6, 6, 'exam'),
  (46, 'Саҳми Пешвои миллат дар рушди илмҳои технологияи', 6, 3, 'exam'),
  (47, 'Тадқиқи амалиёт ва назарияи бозиҳо', 6, 4, 'exam'),
  (48, 'Усулҳои криптографӣ', 6, 5, 'exam'),
  (49, 'Кори курсӣ', 6, 1, 'coursework'),
  (50, 'Маделҳои додаҳо ва СИПД', 6, 3, 'exam'),
  (51, 'Таъминоти барономавии ҳифзи итилоот', 6, 6, 'exam'),
  (52, 'Таҷрибаомӯзии истеҳсолӣ', 6, 3, 'differentiated_credit')
) AS v(code_num, name_tg, sem, credits, kind)
JOIN LATERAL (
  SELECT id, row_number() OVER (ORDER BY code) AS rn FROM public.departments WHERE code LIKE 'FIT-%' AND code <> 'FIT-GN'
) d ON d.rn = 1 + ((v.code_num - 1) % 3)
WHERE NOT EXISTS (SELECT 1 FROM public.subjects s WHERE s.code = 'SUBJ-' || lpad(v.code_num::text, 3, '0'));

-- FIQ — Иқтисод ва идора (40 subjects)
INSERT INTO public.subjects (id, department_id, code, name_tg, name_ru)
SELECT ('55550000-0000-0000-' || lpad((100+v.code_num)::text, 4, '0') || '-000000000001')::uuid,
       d.id, 'SUBJ-' || (100+v.code_num)::text, v.name_tg, v.name_tg
FROM (VALUES
  (1,'Забони тоҷикӣ',1,2,'exam'),(2,'Забони русӣ',1,4,'exam'),(3,'Ҳуқуқ',1,2,'exam'),(4,'Диншиносӣ',1,2,'exam'),
  (5,'Географияи Тоҷикистон бо асосҳои демографии он',1,2,'exam'),(6,'Микроиқтисод',1,3,'exam'),(7,'Математика барои иқтисодчиён',1,3,'exam'),
  (8,'Забони хориҷӣ',2,4,'exam'),(9,'Сотсиология',2,2,'exam'),(10,'Фарҳангшиносӣ',2,2,'exam'),(11,'Тарбияи ҷисмонӣ (санҷиш)',2,2,'credit'),
  (12,'Макроиқтисод',2,3,'exam'),(13,'Ҳисобдории муҳосибавӣ',2,3,'exam'),(14,'Омори иҷтимоӣ-иқтисодӣ',2,2,'exam'),
  (15,'Таърихи халқи тоҷик',3,2,'exam'),(16,'Экологияи умумӣ',3,2,'exam'),(17,'Назарияи эҳтимолият ва омор',3,2,'exam'),
  (18,'Иқтисоди корхона',3,3,'exam'),(19,'Молия',3,3,'exam'),(20,'Пул муомилот ва қарз',3,2,'exam'),(21,'Менеҷмент',3,3,'exam'),
  (22,'Мантиқ',4,2,'exam'),(23,'Сиёсатшиносӣ',4,2,'exam'),(24,'Фалсафа',4,3,'exam'),(25,'Маркетинг',4,3,'exam'),
  (26,'Андоз ва андозбандӣ',4,2,'exam'),(27,'Ҳуқуқи соҳибкорӣ',4,2,'exam'),(28,'Кори курсӣ',4,2,'coursework'),
  (29,'Аудит',5,3,'exam'),(30,'Идоракунии молиявӣ',5,3,'exam'),(31,'Иқтисоди ҷаҳонӣ',5,2,'exam'),(32,'Бонкдорӣ',5,3,'exam'),
  (33,'Суғурта',5,2,'exam'),(34,'Технологияи иттилоотӣ дар иқтисод',5,3,'exam'),(35,'Забони англисии касбӣ',5,3,'exam'),
  (36,'Менеҷменти стратегӣ',6,3,'exam'),(37,'Таҳлили фаъолияти хоҷагидорӣ',6,3,'exam'),(38,'Тиҷорати электронӣ',6,2,'exam'),
  (39,'Кори курсӣ',6,1,'coursework'),(40,'Таҷрибаомӯзии истеҳсолӣ',6,3,'differentiated_credit')
) AS v(code_num, name_tg, sem, credits, kind)
JOIN LATERAL (
  SELECT id, row_number() OVER (ORDER BY code) AS rn FROM public.departments WHERE code LIKE 'FIQ-%'
) d ON d.rn = 1 + ((v.code_num - 1) % 2)
WHERE NOT EXISTS (SELECT 1 FROM public.subjects s WHERE s.code = 'SUBJ-' || (100+v.code_num)::text);

-- FFL — Филология (38 subjects)
INSERT INTO public.subjects (id, department_id, code, name_tg, name_ru)
SELECT ('55550000-0000-0000-' || lpad((200+v.code_num)::text, 4, '0') || '-000000000001')::uuid,
       d.id, 'SUBJ-' || (200+v.code_num)::text, v.name_tg, v.name_tg
FROM (VALUES
  (1,'Забони русӣ',1,4,'exam'),(2,'Ҳуқуқ',1,2,'exam'),(3,'Диншиносӣ',1,2,'exam'),
  (4,'Муқаддимаи забоншиносӣ',1,3,'exam'),(5,'Фонетикаи забони тоҷикӣ',1,2,'exam'),(6,'Адабиёти даҳонакии халқи тоҷик',1,3,'exam'),
  (7,'Забони хориҷӣ',2,4,'exam'),(8,'Сотсиология',2,2,'exam'),(9,'Тарбияи ҷисмонӣ (санҷиш)',2,2,'credit'),
  (10,'Лексикологияи забони тоҷикӣ',2,2,'exam'),(11,'Адабиёти классикии тоҷик (қисми 1)',2,3,'exam'),(12,'Забони арабӣ',2,2,'exam'),
  (13,'Таърихи халқи тоҷик',3,2,'exam'),(14,'Экологияи умумӣ',3,2,'exam'),
  (15,'Морфологияи забони тоҷикӣ',3,3,'exam'),(16,'Адабиёти классикии тоҷик (қисми 2)',3,3,'exam'),(17,'Назарияи адабиёт',3,2,'exam'),(18,'Фарҳангшиносӣ',3,2,'exam'),
  (19,'Мантиқ',4,2,'exam'),(20,'Фалсафа',4,3,'exam'),(21,'Синтаксиси забони тоҷикӣ',4,3,'exam'),
  (22,'Адабиёти муосири тоҷик',4,3,'exam'),(23,'Услубшиносӣ',4,2,'exam'),(24,'Кори курсӣ',4,2,'coursework'),
  (25,'Таърихи забони тоҷикӣ',5,3,'exam'),(26,'Диалектологияи тоҷикӣ',5,2,'exam'),(27,'Матншиносӣ',5,2,'exam'),
  (28,'Забони англисӣ (амалӣ)',5,3,'exam'),(29,'Фольклори тоҷик',5,2,'exam'),(30,'Сиёсатшиносӣ',5,2,'exam'),(31,'Психологияи педагогӣ',5,2,'exam'),
  (32,'Забоншиносии муқоисавӣ',6,3,'exam'),(33,'Методикаи таълими забон ва адабиёт',6,3,'exam'),(34,'Назарияи тарҷума',6,2,'exam'),
  (35,'Кори курсӣ',6,1,'coursework'),(36,'Таҷрибаомӯзии таълимӣ',6,3,'differentiated_credit'),
  (37,'Адабиёти хориҷӣ',6,2,'exam'),(38,'Стилистикаи матн',6,2,'exam')
) AS v(code_num, name_tg, sem, credits, kind)
JOIN LATERAL (
  SELECT id, row_number() OVER (ORDER BY code) AS rn FROM public.departments WHERE code LIKE 'FFL-%'
) d ON d.rn = 1 + ((v.code_num - 1) % 2)
WHERE NOT EXISTS (SELECT 1 FROM public.subjects s WHERE s.code = 'SUBJ-' || (200+v.code_num)::text);

-- FTX — Техника: механика ва энергетика (38 subjects)
INSERT INTO public.subjects (id, department_id, code, name_tg, name_ru)
SELECT ('55550000-0000-0000-' || lpad((300+v.code_num)::text, 4, '0') || '-000000000001')::uuid,
       d.id, 'SUBJ-' || (300+v.code_num)::text, v.name_tg, v.name_tg
FROM (VALUES
  (1,'Забони тоҷикӣ',1,2,'exam'),(2,'Забони русӣ',1,4,'exam'),(3,'Диншиносӣ',1,2,'exam'),
  (4,'Чизчунии муҳандисӣ',1,3,'exam'),(5,'Физикаи умумӣ',1,4,'exam'),(6,'Химияи умумӣ',1,2,'exam'),
  (7,'Забони хориҷӣ',2,4,'exam'),(8,'Ҳуқуқ',2,2,'exam'),(9,'Тарбияи ҷисмонӣ (санҷиш)',2,2,'credit'),
  (10,'Механикаи назариявӣ',2,4,'exam'),(11,'Муқовимати маводҳо',2,3,'exam'),(12,'Материалшиносӣ',2,2,'exam'),
  (13,'Таърихи халқи тоҷик',3,2,'exam'),(14,'Экологияи умумӣ',3,2,'exam'),
  (15,'Термодинамика',3,3,'exam'),(16,'Гидравлика ва пневматика',3,3,'exam'),(17,'Электротехника',3,3,'exam'),(18,'Информатика ва технологияи иттилоотӣ',3,3,'exam'),
  (19,'Мантиқ',4,2,'exam'),(20,'Фалсафа',4,3,'exam'),(21,'Мошинасозӣ',4,3,'exam'),
  (22,'Детали мошинҳо',4,3,'exam'),(23,'Металлкорӣ',4,2,'exam'),(24,'Кори курсӣ',4,2,'coursework'),
  (25,'Энергетикаи барқ',5,3,'exam'),(26,'Автоматикунонии равандҳо',5,3,'exam'),(27,'Иқтисоди энергетика',5,2,'exam'),
  (28,'Сиёсатшиносӣ',5,2,'exam'),(29,'Ченкунии электрикӣ',5,2,'exam'),(30,'Гидроэнергетика',5,3,'exam'),(31,'Забони англисии касбӣ',5,2,'exam'),
  (32,'Хавфсизии техникӣ',6,2,'exam'),(33,'Лоиҳакашии мошинҳо',6,3,'exam'),(34,'Экологияи саноатӣ',6,2,'exam'),
  (35,'Кори курсӣ',6,1,'coursework'),(36,'Таҷрибаомӯзии истеҳсолӣ',6,3,'differentiated_credit'),
  (37,'Идоракунии лоиҳаҳои техникӣ',6,2,'exam'),(38,'Стандартикунонӣ ва сертификатсия',6,2,'exam')
) AS v(code_num, name_tg, sem, credits, kind)
JOIN LATERAL (
  SELECT id, row_number() OVER (ORDER BY code) AS rn FROM public.departments WHERE code LIKE 'FTX-%'
) d ON d.rn = 1 + ((v.code_num - 1) % 2)
WHERE NOT EXISTS (SELECT 1 FROM public.subjects s WHERE s.code = 'SUBJ-' || (300+v.code_num)::text);

-- ── Classrooms: 28 (10 lecture, 8 seminar, 6 laboratory, 4 computer) ──
INSERT INTO public.classrooms (id, building, number, floor, capacity, type, is_active)
SELECT
  ('66660000-0000-0000-' || lpad(gs::text, 4, '0') || '-000000000001')::uuid,
  'Бинои ' || (1 + ((gs - 1) / 10))::text,
  (100 + gs)::text,
  1 + ((gs - 1) % 4),
  CASE WHEN gs <= 10 THEN 80 WHEN gs <= 18 THEN 30 ELSE 24 END,
  (CASE WHEN gs <= 10 THEN 'lecture' WHEN gs <= 18 THEN 'seminar' WHEN gs <= 24 THEN 'laboratory' ELSE 'computer' END)::public.classroom_type,
  true
FROM generate_series(1, 28) AS gs
WHERE NOT EXISTS (SELECT 1 FROM public.classrooms c WHERE c.number = (100 + gs)::text AND c.building = 'Бинои ' || (1 + ((gs - 1) / 10))::text);

-- ── Time slots (only if the table is empty — this is a shared reference table) ──
INSERT INTO public.time_slots (slot_number, start_time, end_time)
SELECT v.n, v.st::time, v.et::time
FROM (VALUES
  (1, '08:00', '09:20'), (2, '09:30', '10:50'), (3, '11:00', '12:20'),
  (4, '12:50', '14:10'), (5, '14:20', '15:40'), (6, '15:50', '17:10'), (7, '17:20', '18:40')
) AS v(n, st, et)
WHERE NOT EXISTS (SELECT 1 FROM public.time_slots);

-- ══════════════════════════════════════════════════════════
-- ИХТИЁРӢ — «соли ҷорӣ»-ро ба соли synthetic гузаронидан
-- ══════════════════════════════════════════════════════════
-- Бисёр саҳифаҳои барнома аз рӯи is_current филтр мекунанд. Агар соли
-- ҷорӣ ҳамон соли кӯҳна монад, маълумоти нави synthetic дар онҳо
-- намоён намешавад. Ин блок «ҷорӣ»-ро ба соли 2026-2027 / семестри
-- баҳорӣ мегузаронад.
--
-- Барои иҷро: сатрҳои зериро аз comment бароред (BEGIN то COMMIT).
-- Барои баргардонидан: ҳамон корро бо id-и соли кӯҳнаи худатон такрор кунед.
--
-- BEGIN;
--   UPDATE public.semesters       SET is_current = false WHERE is_current;
--   UPDATE public.academic_years  SET is_current = false WHERE is_current;
--   UPDATE public.academic_years  SET is_current = true  WHERE id = '11111111-0000-0000-0000-000000000001';
--   UPDATE public.semesters       SET is_current = true  WHERE id = '11111111-0000-0000-0000-000000000003';
-- COMMIT;

-- ── Sanity check ──────────────────────────────────────────
SELECT 'academic_years' t, count(*) FROM public.academic_years WHERE name = '2026-2027'
UNION ALL SELECT 'semesters', count(*) FROM public.semesters WHERE academic_year_id = '11111111-0000-0000-0000-000000000001'
UNION ALL SELECT 'faculties (synthetic)', count(*) FROM public.faculties WHERE code IN ('FIT','FIQ','FFL','FTX')
UNION ALL SELECT 'departments (synthetic)', count(*) FROM public.departments WHERE code LIKE 'FIT-%' OR code LIKE 'FIQ-%' OR code LIKE 'FFL-%' OR code LIKE 'FTX-%'
UNION ALL SELECT 'groups (synthetic)', count(*) FROM public.groups WHERE code LIKE 'GRP-%'
UNION ALL SELECT 'subjects (synthetic)', count(*) FROM public.subjects WHERE code LIKE 'SUBJ-%'
UNION ALL SELECT 'classrooms (synthetic)', count(*) FROM public.classrooms WHERE number::int BETWEEN 101 AND 128
UNION ALL SELECT 'time_slots', count(*) FROM public.time_slots;
