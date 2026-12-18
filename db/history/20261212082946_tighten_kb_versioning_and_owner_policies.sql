create or replace function public.kb_capture_content_version()
returns trigger
language plpgsql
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

  select coalesce(max(version_number),0)+1 into v_next_version
  from public.kb_content_versions
  where owner_id=v_owner and entity_type=v_entity_type and entity_id=v_entity_id;

  insert into public.kb_content_versions
    (owner_id,entity_type,entity_id,version_number,action,snapshot,changed_by)
  values
    (v_owner,v_entity_type,v_entity_id,v_next_version,v_action,v_snapshot,auth.uid());

  if TG_OP='DELETE' then return OLD; end if;
  return NEW;
end;
$$;

drop trigger if exists kb_articles_version_capture on public.kb_articles;
create trigger kb_articles_version_capture
after insert or update of title, summary, body_md, core_summary, category_id, section_id, lesson_order, status, difficulty, estimated_minutes, tags, source_label, source_type, is_featured, published_at
or delete on public.kb_articles
for each row execute function public.kb_capture_content_version();

drop trigger if exists kb_sections_touch_updated_at on public.kb_curriculum_sections;
create trigger kb_sections_touch_updated_at before update on public.kb_curriculum_sections
for each row execute function public.kb_touch_updated_at();

drop policy if exists kb_categories_owner_all on public.kb_categories;
create policy kb_categories_owner_all on public.kb_categories for all to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id)
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_articles_owner_all on public.kb_articles;
create policy kb_articles_owner_all on public.kb_articles for all to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id)
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_assets_owner_all on public.kb_assets;
create policy kb_assets_owner_all on public.kb_assets for all to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id)
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_bookmarks_owner_all on public.kb_bookmarks;
create policy kb_bookmarks_owner_all on public.kb_bookmarks for all to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id)
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_notes_owner_all on public.kb_notes;
create policy kb_notes_owner_all on public.kb_notes for all to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id)
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_progress_owner_all on public.kb_learning_progress;
create policy kb_progress_owner_all on public.kb_learning_progress for all to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id)
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_relations_owner_all on public.kb_article_relations;
create policy kb_relations_owner_all on public.kb_article_relations for all to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id)
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_sections_owner_all on public.kb_curriculum_sections;
create policy kb_sections_owner_all on public.kb_curriculum_sections for all to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id)
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_versions_owner_select on public.kb_content_versions;
create policy kb_versions_owner_select on public.kb_content_versions for select to authenticated
using (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

drop policy if exists kb_versions_owner_insert on public.kb_content_versions;
create policy kb_versions_owner_insert on public.kb_content_versions for insert to authenticated
with check (owner_id='__TEST_OWNER_UUID__'::uuid and (select auth.uid())=owner_id);

-- Course backfill omitted.

with ranked as (
  select id,row_number() over(partition by section_id order by created_at,id) as rn
  from public.kb_articles
  where owner_id='__TEST_OWNER_UUID__'::uuid
    and section_id is not null and status='published'
)
update public.kb_articles a set lesson_order=r.rn
from ranked r where a.id=r.id and a.lesson_order=0;
