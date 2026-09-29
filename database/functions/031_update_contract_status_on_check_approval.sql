-- Function/RPC 031: public.update_contract_status_on_check_approval
-- Source: migration 019 (20260423000001_check_upload_payment_system.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION update_contract_status_on_check_approval()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'approved' AND OLD.status != 'approved' THEN
        -- Update contract status to paid if balance is covered
        UPDATE public.student_contracts
        SET status = 'paid'
        WHERE id = NEW.contract_id
        AND balance_amount <= 0;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
