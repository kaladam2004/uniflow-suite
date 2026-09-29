-- Function/RPC 021: public.sync_ledger_to_contract
-- Source: migration 010 (20260420000006_triple_core_upgrade.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

CREATE OR REPLACE FUNCTION public.sync_ledger_to_contract()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.student_contracts
  SET 
    paid_amount = (
      SELECT COALESCE(SUM(amount), 0) 
      FROM public.ledger_entries 
      WHERE contract_id = COALESCE(NEW.contract_id, OLD.contract_id) 
        AND type IN ('payment', 'storno')
    ),
    balance_amount = amount - (
      SELECT COALESCE(SUM(amount), 0) 
      FROM public.ledger_entries 
      WHERE contract_id = COALESCE(NEW.contract_id, OLD.contract_id)
      -- Discounts reduce the balance required, payments reduce it via paid_amount logic
    )
  WHERE id = COALESCE(NEW.contract_id, OLD.contract_id);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
