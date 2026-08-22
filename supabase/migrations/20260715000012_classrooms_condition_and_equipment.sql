-- ============================================================================
-- Ҳолат ва таҷҳизоти аудитория (Campus Space Management Center)
--
-- classrooms_admin_all аллакай rector-ро дар бар мегирад — RLS-и нав
-- лозим нест, танҳо сутунҳои нав. Қаторҳои мавҷуда condition='good'
-- мегиранд (тахминии беэътирозонатарин), floor=NULL то пур карда шавад.
-- ============================================================================

ALTER TABLE public.classrooms ADD COLUMN IF NOT EXISTS condition TEXT NOT NULL DEFAULT 'good'
  CHECK (condition IN ('good','needs_repair','under_repair','out_of_service'));
ALTER TABLE public.classrooms ADD COLUMN IF NOT EXISTS has_projector   BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.classrooms ADD COLUMN IF NOT EXISTS has_smart_board BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.classrooms ADD COLUMN IF NOT EXISTS floor INTEGER;
