create or replace function public.kb_markdown_to_blocks(p_text text)
returns jsonb
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_lines text[] := regexp_split_to_array(coalesce(p_text,''), E'\\n');
  v_line text;
  v_heading text;
  v_chapters jsonb := '[]'::jsonb;
  v_sections jsonb := '[]'::jsonb;
  v_ch_title text := null;
  v_sec_title text := null;
  v_sec_content text := '';
  v_skip_core boolean := false;
  i integer;
begin
  for i in 1..coalesce(array_length(v_lines,1),0) loop
    v_line := v_lines[i];
    if v_line ~ '^#\\s+' then
      continue;
    elsif v_line ~ '^##\\s+' then
      if not v_skip_core then
        if v_ch_title is null and v_sec_content <> '' then
          v_ch_title := '课程内容';
        end if;
        if v_ch_title is not null then
          if v_sec_title is not null or v_sec_content <> '' then
            v_sections := v_sections || jsonb_build_array(jsonb_build_object(
              'id',gen_random_uuid()::text,'title',coalesce(v_sec_title,''),'content',v_sec_content
            ));
          end if;
          if jsonb_array_length(v_sections)=0 then
            v_sections := jsonb_build_array(jsonb_build_object('id',gen_random_uuid()::text,'title','','content',''));
          end if;
          v_chapters := v_chapters || jsonb_build_array(jsonb_build_object(
            'id',gen_random_uuid()::text,'title',v_ch_title,'sections',v_sections
          ));
        end if;
      end if;
      v_heading := btrim(regexp_replace(v_line,'^##\\s+',''));
      if v_heading in ('核心概括','本课核心概括') then
        v_skip_core := true;
        v_ch_title := null; v_sections := '[]'::jsonb; v_sec_title := null; v_sec_content := '';
      else
        v_skip_core := false;
        v_ch_title := btrim(regexp_replace(v_heading,
          '^(第[一二三四五六七八九十百0-9]+章[[:space:]]*|[一二三四五六七八九十百]+[、.．][[:space:]]*|[0-9]+(\\.[0-9]+)*[.、)）]?[[:space:]]*)',''));
        if v_ch_title = '' then v_ch_title := v_heading; end if;
        v_sections := '[]'::jsonb; v_sec_title := null; v_sec_content := '';
      end if;
      continue;
    elsif v_line ~ '^###[[:space:]]+' then
      if v_skip_core then continue; end if;
      if v_ch_title is null then v_ch_title := '课程内容'; end if;
      if v_sec_title is not null or v_sec_content <> '' then
        v_sections := v_sections || jsonb_build_array(jsonb_build_object(
          'id',gen_random_uuid()::text,'title',coalesce(v_sec_title,''),'content',v_sec_content
        ));
      end if;
      v_heading := btrim(regexp_replace(v_line,'^###[[:space:]]+',''));
      v_sec_title := btrim(regexp_replace(v_heading,
        '^(第[一二三四五六七八九十百0-9]+节[[:space:]]*|[0-9]+(\\.[0-9]+)*[.、)）]?[[:space:]]*)',''));
      if v_sec_title = '' then v_sec_title := v_heading; end if;
      v_sec_content := '';
      continue;
    end if;
    if v_skip_core then continue; end if;
    if v_sec_content = '' then v_sec_content := v_line;
    else v_sec_content := v_sec_content || E'\\n' || v_line;
    end if;
  end loop;

  if not v_skip_core then
    if v_ch_title is null and v_sec_content <> '' then v_ch_title := '课程内容'; end if;
    if v_ch_title is not null then
      if v_sec_title is not null or v_sec_content <> '' then
        v_sections := v_sections || jsonb_build_array(jsonb_build_object(
          'id',gen_random_uuid()::text,'title',coalesce(v_sec_title,''),'content',v_sec_content
        ));
      end if;
      if jsonb_array_length(v_sections)=0 then
        v_sections := jsonb_build_array(jsonb_build_object('id',gen_random_uuid()::text,'title','','content',''));
      end if;
      v_chapters := v_chapters || jsonb_build_array(jsonb_build_object(
        'id',gen_random_uuid()::text,'title',v_ch_title,'sections',v_sections
      ));
    end if;
  end if;
  if jsonb_array_length(v_chapters)=0 then
    v_chapters := jsonb_build_array(jsonb_build_object('id',gen_random_uuid()::text,'title','课程内容',
      'sections',jsonb_build_array(jsonb_build_object('id',gen_random_uuid()::text,'title','','content',coalesce(p_text,'')))));
  end if;
  return v_chapters;
end;
$$;

drop trigger if exists kb_articles_version_capture on public.kb_articles;
create trigger kb_articles_version_capture
after insert or delete or update of title, summary, body_md, core_summary, content_blocks,
 category_id, section_id, lesson_order, status, difficulty, estimated_minutes, tags,
 source_label, source_type, is_featured, published_at
on public.kb_articles for each row execute function public.kb_capture_content_version();

alter table public.kb_articles disable trigger kb_articles_version_capture;
update public.kb_articles
set content_blocks = public.kb_markdown_to_blocks(body_md)
where content_blocks = '[]'::jsonb or content_blocks is null;
alter table public.kb_articles enable trigger kb_articles_version_capture;
