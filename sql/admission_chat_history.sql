-- Admission Saathi AI conversation history
-- Run once in Supabase Dashboard > SQL Editor.

create table if not exists public.admission_chat_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation'
    check (char_length(btrim(title)) between 1 and 80),
  messages jsonb not null default '[]'::jsonb
    check (jsonb_typeof(messages) = 'array'),
  is_pinned boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admission_chat_conversations_user_updated_idx
  on public.admission_chat_conversations (user_id, updated_at desc);

create index if not exists admission_chat_conversations_user_pinned_idx
  on public.admission_chat_conversations (user_id, is_pinned)
  where is_pinned = true;

alter table public.admission_chat_conversations enable row level security;

drop policy if exists "Students manage their own AI conversations"
  on public.admission_chat_conversations;

create policy "Students manage their own AI conversations"
  on public.admission_chat_conversations
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete
  on public.admission_chat_conversations to authenticated;

-- Verify RLS after running:
-- select policyname, cmd
-- from pg_policies
-- where tablename = 'admission_chat_conversations';
