-- Disable the UI first. Retain all objects and the private bucket.
BEGIN;
DROP POLICY IF EXISTS kb_original_insert ON storage.objects;
DROP POLICY IF EXISTS kb_original_select ON storage.objects;
DROP POLICY IF EXISTS kb_original_delete ON storage.objects;
COMMIT;
