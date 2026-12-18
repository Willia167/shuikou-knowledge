INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('kb-course-originals','kb-course-originals',false,52428800,
 ARRAY['application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/markdown','application/zip']);
CREATE POLICY kb_original_select ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'kb-course-originals'
 AND owner_id = (select auth.uid())::text
 AND split_part(name,'/',1) = (select auth.uid())::text
 AND split_part(name,'/',3) ~ '^[A-Za-z0-9_-]+[.](docx|md|zip)$'
 AND array_length(string_to_array(name,'/'),1) = 3
 AND EXISTS (SELECT 1 FROM public.kb_articles AS a
   WHERE a.owner_id = (select auth.uid()) AND a.id::text = split_part(storage.objects.name,'/',2)));
CREATE POLICY kb_original_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'kb-course-originals'
 AND owner_id = (select auth.uid())::text
 AND split_part(name,'/',1) = (select auth.uid())::text
 AND split_part(name,'/',3) ~ '^[A-Za-z0-9_-]+[.](docx|md|zip)$'
 AND array_length(string_to_array(name,'/'),1) = 3
 AND EXISTS (SELECT 1 FROM public.kb_articles AS a
   WHERE a.owner_id = (select auth.uid()) AND a.id::text = split_part(storage.objects.name,'/',2)));
CREATE POLICY kb_original_delete ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'kb-course-originals'
 AND owner_id = (select auth.uid())::text
 AND split_part(name,'/',1) = (select auth.uid())::text
 AND split_part(name,'/',3) ~ '^[A-Za-z0-9_-]+[.](docx|md|zip)$'
 AND array_length(string_to_array(name,'/'),1) = 3
 AND EXISTS (SELECT 1 FROM public.kb_articles AS a
   WHERE a.owner_id = (select auth.uid()) AND a.id::text = split_part(storage.objects.name,'/',2)));
