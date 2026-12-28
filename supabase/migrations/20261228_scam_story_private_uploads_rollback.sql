-- Undo 20261228_scam_story_private_uploads.sql. The approved bucket and its files are left in place.
begin;
update storage.buckets set public = true where id = 'scam-stories';
drop policy if exists "scam story media staff delete" on storage.objects;
drop policy if exists "scam story approved staff read" on storage.objects;
drop policy if exists "scam story approved staff add" on storage.objects;
drop policy if exists "scam story approved staff delete" on storage.objects;
grant select on techtrendi.security_scam_stories to anon;
commit;
