CREATE OR REPLACE FUNCTION public.kb_capture_content_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO pg_catalog
AS $function$
declare
  v_owner uuid;
  v_entity_type text;
  v_entity_id uuid;
  v_snapshot jsonb;
  v_action text;
  v_next_version integer;
begin
  if TG_RELID not in ('public.kb_articles'::regclass,'public.kb_curriculum_sections'::regclass) or TG_WHEN <> 'AFTER' or TG_LEVEL <> 'ROW' then
    raise exception 'Invalid version trigger source';
  end if;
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
$function$
;revoke execute on function public.kb_capture_content_version() from public,anon,authenticated;
