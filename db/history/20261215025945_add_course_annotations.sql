create table if not exists public.kb_annotations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  article_id uuid not null references public.kb_articles(id) on delete cascade,
  quote text not null,
  prefix text not null default '',
  suffix text not null default '',
  start_offset integer not null default 0,
  end_offset integer not null default 0,
  color text not null default 'yellow' check (color in ('yellow','blue','green','pink')),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint kb_annotations_nonempty_quote check (length(quote) > 0)
);
create index if not exists kb_annotations_owner_article_idx on public.kb_annotations(owner_id, article_id, created_at desc);
alter table public.kb_annotations enable row level security;
drop policy if exists "Users can manage own course annotations" on public.kb_annotations;
create policy "Users can manage own course annotations" on public.kb_annotations
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant select, insert, update, delete on public.kb_annotations to authenticated;
