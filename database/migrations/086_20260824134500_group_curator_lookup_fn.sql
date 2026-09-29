-- StudentProfilePage's "Куратори гурӯҳ" card (and the edit-button gate before
-- this fix) read groups.curator_id — a separate, unmaintained denormalized
-- column that drifts out of sync with the real source of truth every
-- curator RLS policy actually uses: user_roles (role='curator', group_id).
-- This function exposes that lookup safely (SECURITY DEFINER, returns only
-- a user_id, the same low-sensitivity info "who teaches this group" already
-- is) without having to widen user_roles' own SELECT policy.

CREATE OR REPLACE FUNCTION public.group_curator_user_id(_group_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ur.user_id
  FROM public.user_roles ur
  WHERE ur.group_id = _group_id
    AND ur.role = 'curator'::public.app_role
    AND ur.revoked_at IS NULL
  LIMIT 1;
$$;
