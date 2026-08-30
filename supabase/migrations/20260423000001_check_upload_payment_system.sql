-- Check Upload Payment System Migration
-- This migration replaces the direct payment system with a check upload approval workflow

-- Create check_submissions table
CREATE TABLE IF NOT EXISTS public.check_submissions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    contract_id UUID NOT NULL REFERENCES public.student_contracts(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    submitted_by UUID NOT NULL REFERENCES auth.users(id),
    amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(3) DEFAULT 'TJS',
    check_number VARCHAR(100),
    bank_name VARCHAR(255),
    check_date DATE,
    file_path TEXT NOT NULL, -- Supabase Storage path
    file_name TEXT NOT NULL,
    file_size INTEGER,
    mime_type VARCHAR(100),
    status VARCHAR(20) DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'approved', 'rejected')),
    reviewed_by UUID REFERENCES auth.users(id),
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create check_approval_history table for audit trail
CREATE TABLE IF NOT EXISTS public.check_approval_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    check_submission_id UUID NOT NULL REFERENCES public.check_submissions(id) ON DELETE CASCADE,
    from_status VARCHAR(20) NOT NULL,
    to_status VARCHAR(20) NOT NULL,
    changed_by UUID NOT NULL REFERENCES auth.users(id),
    change_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_check_submissions_contract_id ON public.check_submissions(contract_id);
CREATE INDEX IF NOT EXISTS idx_check_submissions_student_id ON public.check_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_check_submissions_status ON public.check_submissions(status);
CREATE INDEX IF NOT EXISTS idx_check_submissions_created_at ON public.check_submissions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_check_approval_history_check_submission_id ON public.check_approval_history(check_submission_id);

-- Enable RLS
ALTER TABLE public.check_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.check_approval_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies for check_submissions
DROP POLICY IF EXISTS check_submissions_select_student ON public.check_submissions;
DROP POLICY IF EXISTS check_submissions_insert_student ON public.check_submissions;
DROP POLICY IF EXISTS check_submissions_update_student ON public.check_submissions;
DROP POLICY IF EXISTS check_submissions_select_vice_dean ON public.check_submissions;
DROP POLICY IF EXISTS check_submissions_update_vice_dean ON public.check_submissions;
DROP POLICY IF EXISTS check_submissions_admin ON public.check_submissions;
DROP POLICY IF EXISTS check_approval_history_select ON public.check_approval_history;
DROP POLICY IF EXISTS check_approval_history_insert ON public.check_approval_history;
DROP POLICY IF EXISTS check_uploads_select ON storage.objects;
DROP POLICY IF EXISTS check_uploads_insert ON storage.objects;
DROP POLICY IF EXISTS check_uploads_update ON storage.objects;
DROP POLICY IF EXISTS check_uploads_delete ON storage.objects;

-- Students can view their own submissions
CREATE POLICY check_submissions_select_student ON public.check_submissions
    FOR SELECT TO authenticated
    USING (submitted_by = auth.uid());

-- Students can insert their own submissions
CREATE POLICY check_submissions_insert_student ON public.check_submissions
    FOR INSERT TO authenticated
    WITH CHECK (submitted_by = auth.uid());

-- Students can update their own submissions (only if status is submitted)
CREATE POLICY check_submissions_update_student ON public.check_submissions
    FOR UPDATE TO authenticated
    USING (submitted_by = auth.uid() AND status = 'submitted');

-- Vice deans can view submissions for their faculty
CREATE POLICY check_submissions_select_vice_dean ON public.check_submissions
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role = 'vice_dean'
            AND ur.faculty_id IN (
                SELECT s.faculty_id FROM public.students s WHERE s.id = check_submissions.student_id
            )
            AND ur.revoked_at IS NULL
        )
    );

-- Vice deans can update submissions for approval/rejection
CREATE POLICY check_submissions_update_vice_dean ON public.check_submissions
    FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role = 'vice_dean'
            AND ur.faculty_id IN (
                SELECT s.faculty_id FROM public.students s WHERE s.id = check_submissions.student_id
            )
            AND ur.revoked_at IS NULL
        )
    );

-- Admins can do everything
CREATE POLICY check_submissions_admin ON public.check_submissions
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role IN ('super_admin')
            AND ur.revoked_at IS NULL
        )
    );

-- RLS Policies for check_approval_history
CREATE POLICY check_approval_history_select ON public.check_approval_history
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.check_submissions cs
            WHERE cs.id = check_approval_history.check_submission_id
            AND (
                cs.submitted_by = auth.uid() OR
                EXISTS (
                    SELECT 1 FROM public.user_roles ur
                    WHERE ur.user_id = auth.uid()
                    AND ur.role IN ('vice_dean', 'super_admin')
                    AND ur.faculty_id IN (
                        SELECT s.faculty_id FROM public.students s
                        JOIN public.check_submissions cs2 ON cs2.student_id = s.id
                        WHERE cs2.id = check_approval_history.check_submission_id
                    )
                    AND ur.revoked_at IS NULL
                )
            )
        )
    );

CREATE POLICY check_approval_history_insert ON public.check_approval_history
    FOR INSERT TO authenticated
    WITH CHECK (
        changed_by = auth.uid() AND
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role IN ('vice_dean', 'super_admin')
            AND ur.revoked_at IS NULL
        )
    );

-- Create storage bucket for check uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'check-uploads',
    'check-uploads',
    false,
    10485760, -- 10MB limit
    ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for check-uploads bucket
CREATE POLICY check_uploads_select ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'check-uploads' AND (
        auth.uid()::text = (storage.foldername(name))[1] OR
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role IN ('vice_dean', 'super_admin')
            AND ur.revoked_at IS NULL
        )
    ));

CREATE POLICY check_uploads_insert ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'check-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY check_uploads_update ON storage.objects
    FOR UPDATE TO authenticated
    USING (bucket_id = 'check-uploads' AND (
        auth.uid()::text = (storage.foldername(name))[1] OR
        EXISTS (
            SELECT 1 FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
            AND ur.role IN ('vice_dean', 'super_admin')
            AND ur.revoked_at IS NULL
        )
    ));

CREATE POLICY check_uploads_delete ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'check-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Function to automatically create ledger entry when check is approved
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

-- Trigger to create ledger entry on check approval
DROP TRIGGER IF EXISTS trigger_check_approval_ledger_entry ON public.check_submissions;
CREATE TRIGGER trigger_check_approval_ledger_entry
    AFTER UPDATE ON public.check_submissions
    FOR EACH ROW
    WHEN (NEW.status = 'approved' AND OLD.status != 'approved')
    EXECUTE FUNCTION create_ledger_entry_on_check_approval();

-- Function to log approval history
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

-- Trigger to log approval history
DROP TRIGGER IF EXISTS trigger_check_approval_history ON public.check_submissions;
CREATE TRIGGER trigger_check_approval_history
    AFTER UPDATE ON public.check_submissions
    FOR EACH ROW
    EXECUTE FUNCTION log_check_approval_history();

-- Update contract status trigger to handle check submissions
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

-- Trigger for contract status update
DROP TRIGGER IF EXISTS trigger_contract_status_on_check_approval ON public.check_submissions;
CREATE TRIGGER trigger_contract_status_on_check_approval
    AFTER UPDATE ON public.check_submissions
    FOR EACH ROW
    WHEN (NEW.status = 'approved' AND OLD.status != 'approved')
    EXECUTE FUNCTION update_contract_status_on_check_approval();