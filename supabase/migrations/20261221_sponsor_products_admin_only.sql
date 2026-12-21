-- 21 Dec 2026: sponsors_guard also keeps content.products (more product sections, e.g. the
-- CyclopX Unlox T-shirts) admin-only, like content.product. Owners can still edit all other wording.
-- Rollback: 20261221_sponsor_products_admin_only_rollback.sql (= the content.product-only guard)
CREATE OR REPLACE FUNCTION techtrendi.sponsors_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'techtrendi', 'pg_temp'
AS $function$
declare
  bad text;
  is_adm boolean := techtrendi.is_admin();
begin
  bad := techtrendi.sponsor_banned_words(new.content);
  if bad is not null then
    raise exception 'Not allowed on TechTrendi: "%". Ads here cannot mention iCloud/Activation Lock removal or bypassing.', bad
      using errcode = 'check_violation';
  end if;

  if new.content ? 'phone' and coalesce(new.content->>'phone', '') !~ '^[0-9]{8,15}$' then
    raise exception 'Phone number: digits only, with country code (e.g. 233546616401).' using errcode = 'check_violation';
  end if;

  if tg_op = 'UPDATE' and not is_adm then
    -- Owner: only the wording may change.
    if new.slug is distinct from old.slug or new.active is distinct from old.active
       or new.owner_id is distinct from old.owner_id or new.owner_email is distinct from old.owner_email
       or new.show_on is distinct from old.show_on or new.sort_order is distinct from old.sort_order then
      raise exception 'Only an admin can change the address, pages, owner or on/off switch of an ad.' using errcode = 'insufficient_privilege';
    end if;
    -- Owner: the live picture can only change through admin approval.
    if (new.content->'heroImage') is distinct from (old.content->'heroImage') then
      raise exception 'A new picture waits for admin approval: upload it as the pending picture.' using errcode = 'insufficient_privilege';
    end if;
    -- Owner: the product section (price, claims, picture, WhatsApp text) is set by an admin only.
    if (new.content->'product') is distinct from (old.content->'product')
       or (new.content->'products') is distinct from (old.content->'products') then
      raise exception 'Only an admin can change the product section of an ad.' using errcode = 'insufficient_privilege';
    end if;
  end if;

  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$function$;
