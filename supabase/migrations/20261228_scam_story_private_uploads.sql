-- Scam story photos/videos stay private until the story is approved (28 Dec 2026).
-- Before: the "scam-stories" bucket was public, so anyone holding a file's address could open a
-- picture nobody had reviewed yet (it may show names, numbers or ID cards).
-- Now:
--  * "scam-stories" is private. Visitors can still send files in; only admins/editors can open them.
--  * "scam-stories-approved" is public. The admin page copies a file there when a story is approved
--    and takes it away again when the approval is undone or the story is deleted.
--  * Visitors can no longer read admin_note or submitter_ip_hash, even on approved stories.
-- Undo: 20261228_scam_story_private_uploads_rollback.sql
begin;

update storage.buckets set public = false where id = 'scam-stories';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select 'scam-stories-approved', 'scam-stories-approved', true, file_size_limit, allowed_mime_types
from storage.buckets where id = 'scam-stories'
on conflict (id) do nothing;

-- Staff may read both buckets, add only to the approved one, and remove files from both.
drop policy if exists "scam story media staff delete" on storage.objects;
create policy "scam story media staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'scam-stories' and techtrendi.has_any_role(array['admin', 'editor']));

drop policy if exists "scam story approved staff read" on storage.objects;
create policy "scam story approved staff read" on storage.objects for select to authenticated
  using (bucket_id = 'scam-stories-approved' and techtrendi.has_any_role(array['admin', 'editor']));

drop policy if exists "scam story approved staff add" on storage.objects;
create policy "scam story approved staff add" on storage.objects for insert to authenticated
  with check (bucket_id = 'scam-stories-approved' and techtrendi.has_any_role(array['admin', 'editor']));

drop policy if exists "scam story approved staff delete" on storage.objects;
create policy "scam story approved staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'scam-stories-approved' and techtrendi.has_any_role(array['admin', 'editor']));

revoke select on techtrendi.security_scam_stories from anon;
grant select (id, story_text, media_url, media_type, name_or_alias, country, region, scam_category,
              status, reaction_count, created_at, updated_at)
  on techtrendi.security_scam_stories to anon;

commit;
