-- Function/RPC 030: public.log_check_approval_history
-- Source: migration 019 (20260423000001_check_upload_payment_system.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION log_check_approval_history()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status != OLD.status THEN
        INSERT INTO public.check_approval_history (
            check_submission_id,
            from_status,
            to_status,
            changed_by,
            change_reason
        ) VALUES (
            NEW.id,
            OLD.status,
            NEW.status,
            COALESCE(NEW.reviewed_by, NEW.submitted_by),
            CASE
                WHEN NEW.status = 'rejected' THEN NEW.rejection_reason
                ELSE NEW.review_notes
            END
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
