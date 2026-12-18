create table if not exists public.kb_curriculum_sections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  slug text not null,
  description text not null default '',
  sort_order integer not null default 0,
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, slug)
);

alter table public.kb_articles
  add column if not exists core_summary text not null default '',
  add column if not exists section_id uuid references public.kb_curriculum_sections(id) on delete set null,
  add column if not exists lesson_order integer not null default 0;

create table if not exists public.kb_content_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('article','section')),
  entity_id uuid not null,
  version_number integer not null,
  action text not null check (action in ('created','updated','deleted')),
  snapshot jsonb not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  change_note text not null default '',
  unique(owner_id, entity_type, entity_id, version_number)
);

create index if not exists kb_sections_owner_order_idx
  on public.kb_curriculum_sections(owner_id, status, sort_order, created_at);
create index if not exists kb_articles_section_order_idx
  on public.kb_articles(owner_id, section_id, status, lesson_order, created_at);
create index if not exists kb_versions_entity_idx
  on public.kb_content_versions(owner_id, entity_type, entity_id, version_number desc);

alter table public.kb_curriculum_sections enable row level security;
alter table public.kb_content_versions enable row level security;

drop policy if exists kb_sections_owner_all on public.kb_curriculum_sections;
create policy kb_sections_owner_all on public.kb_curriculum_sections
for all to authenticated
using (owner_id = '__TEST_OWNER_UUID__'::uuid and auth.uid() = owner_id)
with check (owner_id = '__TEST_OWNER_UUID__'::uuid and auth.uid() = owner_id);

drop policy if exists kb_versions_owner_select on public.kb_content_versions;
create policy kb_versions_owner_select on public.kb_content_versions
for select to authenticated
using (owner_id = '__TEST_OWNER_UUID__'::uuid and auth.uid() = owner_id);

drop policy if exists kb_versions_owner_insert on public.kb_content_versions;
create policy kb_versions_owner_insert on public.kb_content_versions
for insert to authenticated
with check (owner_id = '__TEST_OWNER_UUID__'::uuid and auth.uid() = owner_id);

grant select, insert, update, delete on public.kb_curriculum_sections to authenticated;
grant select on public.kb_content_versions to authenticated;

create or replace function public.kb_capture_content_version()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner uuid;
  v_entity_type text;
  v_entity_id uuid;
  v_snapshot jsonb;
  v_action text;
  v_next_version integer;
begin
  v_entity_type := case when TG_TABLE_NAME = 'kb_articles' then 'article' else 'section' end;

  if TG_OP = 'DELETE' then
    v_owner := OLD.owner_id;
    v_entity_id := OLD.id;
    v_snapshot := to_jsonb(OLD);
    v_action := 'deleted';
  elsif TG_OP = 'INSERT' then
    v_owner := NEW.owner_id;
    v_entity_id := NEW.id;
    v_snapshot := to_jsonb(NEW);
    v_action := 'created';
  else
    v_owner := OLD.owner_id;
    v_entity_id := OLD.id;
    v_snapshot := to_jsonb(OLD);
    v_action := 'updated';
  end if;

  select coalesce(max(version_number), 0) + 1
    into v_next_version
    from public.kb_content_versions
   where owner_id = v_owner
     and entity_type = v_entity_type
     and entity_id = v_entity_id;

  insert into public.kb_content_versions
    (owner_id, entity_type, entity_id, version_number, action, snapshot, changed_by)
  values
    (v_owner, v_entity_type, v_entity_id, v_next_version, v_action, v_snapshot, auth.uid());

  if TG_OP = 'DELETE' then return OLD; end if;
  return NEW;
end;
$$;

drop trigger if exists kb_articles_version_capture on public.kb_articles;
create trigger kb_articles_version_capture
after insert or update of title, summary, body_md, core_summary, category_id, section_id, lesson_order, status, difficulty, estimated_minutes, tags, source_label, source_type, is_featured
on public.kb_articles
for each row execute function public.kb_capture_content_version();

drop trigger if exists kb_sections_version_capture on public.kb_curriculum_sections;
create trigger kb_sections_version_capture
after insert or update or delete
on public.kb_curriculum_sections
for each row execute function public.kb_capture_content_version();


-- Static seeds and course backfills omitted.
