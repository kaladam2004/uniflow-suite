create type public.study_shift as enum ('shift1', 'shift2');

create table public.group_schedule_configs (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  shift public.study_shift not null,
  selected_weekdays public.weekday[] not null default '{}',
  max_days smallint not null default 6,
  lesson_duration_minutes smallint not null default 50,
  break_duration_minutes smallint not null default 10,
  notes text,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint group_schedule_configs_unique unique (group_id, semester_id),
  constraint group_schedule_configs_weekdays_not_empty check (cardinality(selected_weekdays) between 1 and 6),
  constraint group_schedule_configs_durations_positive check (lesson_duration_minutes > 0 and break_duration_minutes >= 0)
);

create index idx_group_schedule_configs_group_semester on public.group_schedule_configs(group_id, semester_id);
create index idx_group_schedule_configs_shift on public.group_schedule_configs(shift);

alter table public.group_schedule_configs enable row level security;

create policy "schedule configs read by schedule managers"
on public.group_schedule_configs
for select
to authenticated
using (
  has_any_role(auth.uid(), array['super_admin'::app_role, 'rector'::app_role, 'dean'::app_role, 'vice_dean'::app_role, 'registrar'::app_role, 'head_of_department'::app_role])
  or exists (
    select 1 from public.students s
    where s.group_id = group_schedule_configs.group_id and s.user_id = auth.uid()
  )
  or exists (
    select 1 from public.parent_students ps
    join public.students s on s.id = ps.student_id
    join public.parent_profiles pp on pp.id = ps.parent_id
    where s.group_id = group_schedule_configs.group_id and pp.user_id = auth.uid()
  )
);

create policy "schedule configs managed by admins and deans"
on public.group_schedule_configs
for all
to authenticated
using (
  has_any_role(auth.uid(), array['super_admin'::app_role, 'rector'::app_role, 'dean'::app_role, 'vice_dean'::app_role, 'registrar'::app_role])
)
with check (
  has_any_role(auth.uid(), array['super_admin'::app_role, 'rector'::app_role, 'dean'::app_role, 'vice_dean'::app_role, 'registrar'::app_role])
);

create table public.schedule_versions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  config_id uuid references public.group_schedule_configs(id) on delete set null,
  version_no integer not null,
  shift public.study_shift,
  selected_weekdays public.weekday[] not null default '{}',
  generated_by uuid,
  save_mode text not null default 'manual',
  is_active boolean not null default false,
  snapshot jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedule_versions_unique_version unique (group_id, semester_id, version_no)
);

create index idx_schedule_versions_group_semester on public.schedule_versions(group_id, semester_id, created_at desc);
create index idx_schedule_versions_active on public.schedule_versions(group_id, semester_id, is_active);

alter table public.schedule_versions enable row level security;

create policy "schedule versions read by schedule viewers"
on public.schedule_versions
for select
to authenticated
using (
  has_any_role(auth.uid(), array['super_admin'::app_role, 'rector'::app_role, 'dean'::app_role, 'vice_dean'::app_role, 'registrar'::app_role, 'head_of_department'::app_role])
  or exists (
    select 1 from public.students s
    where s.group_id = schedule_versions.group_id and s.user_id = auth.uid()
  )
  or exists (
    select 1 from public.parent_students ps
    join public.students s on s.id = ps.student_id
    join public.parent_profiles pp on pp.id = ps.parent_id
    where s.group_id = schedule_versions.group_id and pp.user_id = auth.uid()
  )
);

create policy "schedule versions managed by admins and deans"
on public.schedule_versions
for all
to authenticated
using (
  has_any_role(auth.uid(), array['super_admin'::app_role, 'rector'::app_role, 'dean'::app_role, 'vice_dean'::app_role, 'registrar'::app_role])
)
with check (
  has_any_role(auth.uid(), array['super_admin'::app_role, 'rector'::app_role, 'dean'::app_role, 'vice_dean'::app_role, 'registrar'::app_role])
);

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

create trigger update_group_schedule_configs_updated_at
before update on public.group_schedule_configs
for each row
execute function public.update_updated_at_column();

create trigger update_schedule_versions_updated_at
before update on public.schedule_versions
for each row
execute function public.update_updated_at_column();