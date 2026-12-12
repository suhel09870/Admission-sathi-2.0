-- Application checklist table for Admission Saathi 2.0
-- Run once in Supabase Dashboard > SQL Editor.
-- The checklist is the student's personal tracker, so it stays editable even when
-- an application is locked by admin. It never changes the application itself.

create table if not exists public.application_checklist_items (
  id bigint generated always as identity primary key,
  application_id bigint not null references public.applications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 120),
  is_done boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists application_checklist_items_app_idx
  on public.application_checklist_items (application_id, sort_order);

alter table public.application_checklist_items enable row level security;

drop policy if exists "Students view own checklist items" on public.application_checklist_items;
create policy "Students view own checklist items"
  on public.application_checklist_items for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Students add checklist items to own applications" on public.application_checklist_items;
create policy "Students add checklist items to own applications"
  on public.application_checklist_items for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.applications a
      where a.id = application_checklist_items.application_id
        and a.user_id = auth.uid()
    )
  );

drop policy if exists "Students update own checklist items" on public.application_checklist_items;
create policy "Students update own checklist items"
  on public.application_checklist_items for update to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.applications a
      where a.id = application_checklist_items.application_id
        and a.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.applications a
      where a.id = application_checklist_items.application_id
        and a.user_id = auth.uid()
    )
  );

drop policy if exists "Students delete own checklist items" on public.application_checklist_items;
create policy "Students delete own checklist items"
  on public.application_checklist_items for delete to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.application_checklist_items to authenticated;

-- Verify afterwards:
-- select policyname, cmd from pg_policies where tablename = 'application_checklist_items';
