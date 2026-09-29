-- Function/RPC 029: public.create_ledger_entry_on_check_approval
-- Source: migration 019 (20260423000001_check_upload_payment_system.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION create_ledger_entry_on_check_approval()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'approved' AND OLD.status != 'approved' THEN
        INSERT INTO public.ledger_entries (
            contract_id,
            amount,
            type,
            currency,
            reference_number,
            description,
            created_by
        ) VALUES (
            NEW.contract_id,
            NEW.amount,
            'payment',
            NEW.currency,
            COALESCE(NEW.check_number, 'CHECK-' || NEW.id::text),
            'Check payment approved: ' || COALESCE(NEW.check_number, 'N/A'),
            NEW.reviewed_by
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
