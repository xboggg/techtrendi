-- Creepy Tech: pictures chosen by editors (admin > Creepy Tech > Artwork).
-- Applied to the live database on 1 Jan 2027 (owner approved). The site works without it: every article
-- then shows the built-in picture from src/data/creepyArt.json.
--
-- Why a new table: app_settings is readable and writable by admins only, so readers could not
-- see a choice and editors could not save one. creepy_tech_posts has no place for topic defaults.
-- Nothing existing is altered. Editing uses the same admin/editor rule as creepy_tech_posts.
begin;

create table techtrendi.creepy_tech_artwork (
  scope text not null check (scope in ('post', 'category')),
  ref text not null check (length(ref) between 1 and 200),      -- article ID, or topic name
  art_key text not null check (art_key ~ '^[AF][0-9]{2,3}$'),   -- a picture in the library
  primary key (scope, ref)
);

alter table techtrendi.creepy_tech_artwork enable row level security;
revoke all on techtrendi.creepy_tech_artwork from anon, authenticated;
grant select on techtrendi.creepy_tech_artwork to anon;
grant select, insert, update, delete on techtrendi.creepy_tech_artwork to authenticated;

create policy creepy_art_public_read on techtrendi.creepy_tech_artwork
  for select to anon, authenticated using (true);
create policy creepy_art_staff_all on techtrendi.creepy_tech_artwork
  for all to authenticated
  using ((select techtrendi.has_any_role(array['admin'::text, 'editor'::text])))
  with check ((select techtrendi.has_any_role(array['admin'::text, 'editor'::text])));

commit;
notify pgrst, 'reload schema';

-- Undo (loses only the editors' picture choices; the site goes back to the built-in pictures):
--   drop table techtrendi.creepy_tech_artwork;
--   notify pgrst, 'reload schema';
