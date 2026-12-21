-- Run once in Supabase → SQL Editor to allow video uploads in the admin.
-- Photos stay limited to 10 MB in the admin; videos may be up to 50 MB
-- (the largest single file the Supabase free plan accepts).
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']
where id = 'portfolio-media';
