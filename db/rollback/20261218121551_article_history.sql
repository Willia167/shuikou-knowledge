-- Roll back the client first. Preserve removal metadata and all remaining snapshots.
DROP FUNCTION IF EXISTS public.kb_manage_history(uuid,uuid[],text);
DROP VIEW IF EXISTS public.kb_article_reader;
-- Old clients show all retained versions. A permanent deletion cannot be undone.
