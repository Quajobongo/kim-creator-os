create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_label text not null,
  source_text text not null,
  result jsonb not null,
  selected_opportunity jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.validation_sprints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  analysis_id uuid not null references public.analyses(id) on delete cascade,
  completed_days boolean[] not null default array[false, false, false, false, false, false, false],
  notes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (analysis_id)
);

alter table public.analyses enable row level security;
alter table public.validation_sprints enable row level security;

grant select, insert, update, delete on public.analyses to authenticated;
grant select, insert, update, delete on public.validation_sprints to authenticated;

create policy "Users manage their own analyses"
on public.analyses
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage their own validation sprints"
on public.validation_sprints
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create index analyses_user_created_idx on public.analyses (user_id, created_at desc);
create index validation_sprints_user_idx on public.validation_sprints (user_id);
