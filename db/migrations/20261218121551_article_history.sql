ALTER TABLE public.kb_content_versions ADD COLUMN removed_at timestamptz;

-- Keep snapshot content immutable. Only exact reviewed IDs may change.
CREATE FUNCTION public.kb_manage_history(course uuid, ids uuid[], operation text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE actor uuid := auth.uid(); affected integer;
BEGIN
  IF actor IS NULL OR coalesce(cardinality(ids),0)=0 OR NOT EXISTS (
    SELECT 1 FROM public.kb_articles WHERE id=course AND owner_id=actor
  ) THEN RAISE EXCEPTION '课程不可访问或未选中版本'; END IF;

  IF operation='purge' THEN
    DELETE FROM public.kb_content_versions
      WHERE owner_id=actor AND entity_type='article' AND entity_id=course
        AND id=ANY(ids) AND removed_at IS NOT NULL;
  ELSIF operation IN ('remove','undo') THEN
    UPDATE public.kb_content_versions
      SET removed_at=CASE WHEN operation='remove' THEN now() ELSE NULL END
      WHERE owner_id=actor AND entity_type='article' AND entity_id=course
        AND id=ANY(ids) AND (removed_at IS NULL)=(operation='remove');
  ELSE RAISE EXCEPTION '未知版本操作';
  END IF;
  GET DIAGNOSTICS affected = ROW_COUNT;
  IF affected<>cardinality(ids) THEN RAISE EXCEPTION '版本列表已变更，请刷新后重试'; END IF;
  RETURN affected;
END $$;
REVOKE ALL ON FUNCTION public.kb_manage_history(uuid,uuid[],text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.kb_manage_history(uuid,uuid[],text) TO authenticated;

-- Inherit the caller's grants and RLS. Keep legacy Markdown when there are no blocks.
CREATE VIEW public.kb_article_reader WITH (security_invoker=true) AS
SELECT id,owner_id,category_id,title,slug,summary,
 CASE WHEN jsonb_typeof(content_blocks)='array' AND content_blocks<>'[]'::jsonb
      THEN NULL ELSE body_md END AS body_md,
 status,difficulty,estimated_minutes,tags,source_label,source_type,is_featured,
 published_at,created_at,updated_at,core_summary,section_id,lesson_order,content_blocks,
 rating,deleted_at,deleted_from_status
FROM public.kb_articles WHERE deleted_at IS NULL;
REVOKE ALL ON public.kb_article_reader FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.kb_article_reader TO authenticated;
