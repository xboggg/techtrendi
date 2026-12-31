-- Applied to the live database on 31 Dec 2026 with the owner's approval.
-- Records when a Cyber Awareness article is published, so the homepage can show NEW for 48 hours.
-- Undo: drop trigger tt_awareness_publish on techtrendi.cyber_awareness_posts;
--       drop function techtrendi.tt_awareness_first_publication();
--       (only after the homepage no longer reads it) alter table techtrendi.cyber_awareness_posts drop column published_at;
begin;
alter table techtrendi.cyber_awareness_posts add column if not exists published_at timestamptz;
create or replace function techtrendi.tt_awareness_first_publication()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if TG_OP = 'INSERT' then
    new.published_at := case when new.is_published then now() end;
  elsif new.is_published and old.is_published is not true then
    new.published_at := now();
  end if;
  return new;
end $$;
drop trigger if exists tt_awareness_publish on techtrendi.cyber_awareness_posts;
create trigger tt_awareness_publish before insert or update of is_published on techtrendi.cyber_awareness_posts
for each row execute function techtrendi.tt_awareness_first_publication();

notify pgrst, 'reload schema'; commit;
