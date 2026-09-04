-- ============================================================
-- SMART UMS — Synthetic Seed, Step 6/6: Contracts + orders
-- This is the file that produces the actual training LABEL —
-- real order_type='expel'/'academic_leave' rows for the worst-
-- performing slice of the "struggling" cohort, and syncs
-- students.status to match. Everything upstream (attendance,
-- ratings, NB, final_results) already correlates with the same
-- risk band, so these outcomes are not random — they follow from
-- the rest of the synthetic history, same as a real dataset would.
-- ============================================================

-- ── Contracts (one per student per academic year) ──────────
INSERT INTO public.student_contracts (student_id, academic_year_id, contract_number, amount, paid_amount, balance_amount, currency, status, contract_date)
SELECT s.id, (SELECT id FROM public.academic_years WHERE name = '2026-2027'),
  'C-2027-' || lpad(row_number() OVER (ORDER BY s.id)::text, 5, '0'),
  CASE WHEN s.funding_type = 'contract' THEN 15000 ELSE 0 END,
  CASE
    WHEN s.funding_type != 'contract' THEN 0
    WHEN (abs(hashtext(s.user_id::text)) % 100) < 12 THEN round(15000 * (random() * 0.6))         -- struggling: 0-60% paid
    ELSE round(15000 * (0.7 + random() * 0.3))                                                     -- normal: 70-100% paid
  END,
  0,  -- set below
  'TJS',
  CASE WHEN s.funding_type != 'contract' THEN 'paid' ELSE
    CASE WHEN (abs(hashtext(s.user_id::text)) % 100) < 12 THEN 'pending' ELSE 'verified' END
  END::public.contract_status,
  '2026-09-01'
FROM public.students s
JOIN auth.users u ON u.id = s.user_id
WHERE u.email LIKE '%@synthetic.smartums.local'
  AND NOT EXISTS (SELECT 1 FROM public.student_contracts sc WHERE sc.student_id = s.id AND sc.academic_year_id = (SELECT id FROM public.academic_years WHERE name = '2026-2027'));

UPDATE public.student_contracts
SET balance_amount = GREATEST(0, amount - paid_amount)
WHERE academic_year_id = (SELECT id FROM public.academic_years WHERE name = '2026-2027')
  AND student_id IN (SELECT s.id FROM public.students s JOIN auth.users u ON u.id = s.user_id WHERE u.email LIKE '%@synthetic.smartums.local');

-- ── Real outcome labels: expel / academic_leave for the worst slice ──
WITH failing_counts AS (
  SELECT fr.student_id, count(*) FILTER (WHERE fr.is_passed = false) AS n_failed
  FROM public.final_results fr
  JOIN public.students s ON s.id = fr.student_id
  JOIN auth.users u ON u.id = s.user_id
  WHERE u.email LIKE '%@synthetic.smartums.local'
  GROUP BY fr.student_id
),
candidates AS (
  SELECT s.id AS student_id, u.id AS uid, fc.n_failed,
         abs(hashtext(s.user_id::text)) % 100 AS risk_pct
  FROM public.students s
  JOIN auth.users u ON u.id = s.user_id
  JOIN failing_counts fc ON fc.student_id = s.id
  WHERE u.email LIKE '%@synthetic.smartums.local'
    AND fc.n_failed >= 2
    AND (abs(hashtext(s.user_id::text)) % 100) < 12   -- only the "struggling" band
),
labeled AS (
  SELECT student_id, n_failed,
         CASE WHEN n_failed >= 4 THEN 'expel' WHEN n_failed >= 2 THEN 'academic_leave' END AS otype
  FROM candidates
)
INSERT INTO public.student_orders (student_id, order_type, status, order_number, order_date, effective_date, reason)
SELECT l.student_id, l.otype::public.order_type, 'issued'::public.order_status,
  'ORD-2027-' || lpad(row_number() OVER (ORDER BY l.student_id)::text, 4, '0'),
  '2027-06-20', '2027-07-01',
  CASE WHEN l.otype = 'expel' THEN 'Норасидани баҳо аз '||l.n_failed||' фан ва ҳозирии паст (synthetic)'
       ELSE 'Дархости рухсатии академӣ бинобар вазъи таҳсилӣ (synthetic)' END
FROM labeled l
WHERE l.otype IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.student_orders so WHERE so.student_id = l.student_id AND so.order_type = l.otype::public.order_type);

-- ── Sync students.status to match the issued order (keeps the label queryable both ways) ──
-- Note: order_type='expel' but student_status='expelled' — different spellings, mapped explicitly.
UPDATE public.students s
SET status = (CASE WHEN so.order_type = 'expel' THEN 'expelled' ELSE 'academic_leave' END)::public.student_status
FROM public.student_orders so
WHERE so.student_id = s.id AND so.order_type IN ('expel','academic_leave')
  AND so.order_number LIKE 'ORD-2027-%';

-- ── Final summary — this is the real class balance for training ──
SELECT 'total synthetic students' AS metric, count(*)::text AS value
FROM public.students s JOIN auth.users u ON u.id = s.user_id WHERE u.email LIKE '%@synthetic.smartums.local'
UNION ALL
SELECT 'status = active', count(*)::text FROM public.students s JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local' AND status='active'
UNION ALL
SELECT 'status = academic_leave', count(*)::text FROM public.students s JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local' AND status='academic_leave'
UNION ALL
SELECT 'status = expelled', count(*)::text FROM public.students s JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local' AND status='expelled'
UNION ALL
SELECT 'positive-class rate (%)', round(100.0 * count(*) FILTER (WHERE status IN ('expelled','academic_leave')) / count(*), 2)::text
FROM public.students s JOIN auth.users u ON u.id=s.user_id WHERE u.email LIKE '%@synthetic.smartums.local';
