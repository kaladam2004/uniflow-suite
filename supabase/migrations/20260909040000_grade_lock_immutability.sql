-- SECURITY FIX: `is_locked` on ratings/exam_results was decorative — RLS
-- policies rt_modify/er_modify never referenced it, so any teacher (or
-- exam_manager/dean under er_modify) could PATCH a locked row's score
-- directly. Confirmed live during this session's security audit: a
-- teacher's own rating row was locked (is_locked=true), then its score was
-- overwritten via a plain REST PATCH (89.00 -> 37.00) while is_locked
-- stayed true the whole time — no rejection at any layer.
--
-- Fix is a BEFORE UPDATE/DELETE trigger, not a bare RLS predicate change,
-- because RLS's WITH CHECK evaluates the NEW row: a naive
-- "WITH CHECK (is_locked = false)" would make it impossible to ever SET
-- is_locked = true in the first place (that write's own NEW.is_locked is
-- true). A trigger can correctly compare OLD vs NEW instead.
--
-- Two legitimate existing UI flows must keep working (checked against
-- src/pages/RatingsPage.tsx:271,788, DeanContractsPage.tsx:93,
-- ExamSessionDetailPage.tsx:312 before writing this):
--   1. Locking a row for the first time (OLD.is_locked=false -> NEW=true) —
--      allowed, this is the lock action itself.
--   2. Unlocking a row (OLD.is_locked=true -> NEW=false), via the same
--      RatingsPage "lock" toggle used for both directions — allowed, this
--      is the explicit staff override the UI already exposes.
-- What's now rejected: OLD.is_locked=true AND NEW.is_locked=true (i.e.
-- the row is left marked locked throughout the statement) while any graded
-- field differs. Role authorization (who may write at all) is still fully
-- governed by rt_modify/er_modify as before — this trigger only adds the
-- immutability-while-locked invariant on top.

CREATE OR REPLACE FUNCTION public.guard_locked_rating_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_locked = true AND NEW.is_locked = true
     AND (NEW.score IS DISTINCT FROM OLD.score OR NEW.notes IS DISTINCT FROM OLD.notes) THEN
    RAISE EXCEPTION 'FORBIDDEN: баҳои қулфшуда тағйирнопазир аст — аввал кушоед (is_locked=false), баъд тағйир диҳед';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_locked_rating_no_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_locked = true THEN
    RAISE EXCEPTION 'FORBIDDEN: сатри қулфшударо нест кардан мумкин нест — аввал кушоед';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_rt_lock_immutable ON public.ratings;
CREATE TRIGGER trg_rt_lock_immutable
  BEFORE UPDATE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.guard_locked_rating_immutable();

DROP TRIGGER IF EXISTS trg_rt_lock_no_delete ON public.ratings;
CREATE TRIGGER trg_rt_lock_no_delete
  BEFORE DELETE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.guard_locked_rating_no_delete();

CREATE OR REPLACE FUNCTION public.guard_locked_exam_result_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_locked = true AND NEW.is_locked = true
     AND (NEW.score IS DISTINCT FROM OLD.score
          OR NEW.is_absent IS DISTINCT FROM OLD.is_absent
          OR NEW.absent_reason IS DISTINCT FROM OLD.absent_reason
          OR NEW.notes IS DISTINCT FROM OLD.notes) THEN
    RAISE EXCEPTION 'FORBIDDEN: натиҷаи қулфшудаи имтиҳон тағйирнопазир аст — аввал кушоед (is_locked=false), баъд тағйир диҳед';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_locked_exam_result_no_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_locked = true THEN
    RAISE EXCEPTION 'FORBIDDEN: натиҷаи қулфшударо нест кардан мумкин нест — аввал кушоед';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_er_lock_immutable ON public.exam_results;
CREATE TRIGGER trg_er_lock_immutable
  BEFORE UPDATE ON public.exam_results
  FOR EACH ROW EXECUTE FUNCTION public.guard_locked_exam_result_immutable();

DROP TRIGGER IF EXISTS trg_er_lock_no_delete ON public.exam_results;
CREATE TRIGGER trg_er_lock_no_delete
  BEFORE DELETE ON public.exam_results
  FOR EACH ROW EXECUTE FUNCTION public.guard_locked_exam_result_no_delete();
