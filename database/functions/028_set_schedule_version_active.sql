-- Function/RPC 028: public.set_schedule_version_active
-- Source: migration 018 (20260422184256_053c8d75-42a6-4bd2-b665-ddc8f9c3b644.sql) — last of 1 definition(s); copied verbatim
-- SECURITY DEFINER; uses auth.uid(): no

create or replace function public.set_schedule_version_active(
  p_group_id uuid,
  p_semester_id uuid,
  p_version_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.schedule_versions
  set is_active = false,
      updated_at = now()
  where group_id = p_group_id
    and semester_id = p_semester_id
    and is_active = true;

  update public.schedule_versions
  set is_active = true,
      updated_at = now()
  where id = p_version_id
    and group_id = p_group_id
    and semester_id = p_semester_id;
end;
$$;
