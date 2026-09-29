-- SCHEMA DRIFT FIX: /dean/schedule (DeanSchedulePage.tsx:78) selects
-- "groups...shift" to decide which half of the day's time_slots to show for
-- a group (shift1 = morning slots 1-5, shift2 = afternoon slots 6-10, per
-- scheduling_rules.shift1_slot_ids/shift2_slot_ids) — but groups.shift was
-- never actually added to the schema. Confirmed live: every load of
-- /dean/schedule fails with HTTP 400 (PostgREST 42703, column does not
-- exist). This is the only place in the whole codebase that reads
-- groups.shift (grep confirmed), so the column itself, not the feature, was
-- the gap — public.study_shift already exists and is used the same way
-- elsewhere (scheduling_rules, ai-schedule-optimize's `shift` param).
--
-- Real derivation, not a fabricated default: for every group with real
-- schedule_lessons, its shift is set to whichever of shift1_slot_ids/
-- shift2_slot_ids its actual lesson time_slot_ids fall into more often
-- (computed live against the real 956-row schedule_lessons table — see
-- AUDITS/ for the audit that found this). Result: 9 groups genuinely
-- shift1-majority, 6 genuinely shift2-majority. The remaining 16 groups
-- have zero schedule_lessons at all (nothing to derive from), so they keep
-- the column's neutral default of 'shift1' — this is an honest "no signal
-- yet" default, not an invented fact.

ALTER TABLE public.groups
  ADD COLUMN shift public.study_shift NOT NULL DEFAULT 'shift1';

UPDATE public.groups
SET shift = 'shift2'
WHERE id IN (
  '99999999-9999-9999-9999-999999999903', -- FIT-103
  '44440000-0000-0000-0006-000000000001', -- GRP-006
  '44440000-0000-0000-0014-000000000001', -- GRP-014
  '44440000-0000-0000-0016-000000000001', -- GRP-016
  '44440000-0000-0000-0024-000000000001', -- GRP-024
  '99999999-9999-9999-9999-999999999905'  -- FIT-202
);
