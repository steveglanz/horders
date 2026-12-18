-- Security batch S step 5 (docs/design/security.md H6): a First Seal purchase is bound to the player who bought it.
-- NOT APPLIED. Apply after 0013 (it replaces 0013's seal_store); before or after 0014-0017 makes no difference (it names
-- its own grants). Changes nothing for anyone until seal-verify is live and the store sells horders.seal.
--
-- Before this, a purchase moved to whichever save showed its Apple transaction id, and seal-verify read that id from
-- whatever the phone sent: a transaction id read off someone's receipt could move their Seal to another save. Now
-- seal_store lands a purchase on a save (a new row, or a row that moves from another save) only when
-- - p_proven: seal-verify saw the phone prove it holds the purchase (iOS: a JWS signed by Apple, server/applejws.ts;
--   Android: the purchase token, which Google gives only to the buying account's phones), or
-- - p_account, the store's account token for the purchase (Apple appAccountToken, Google obfuscatedExternalAccountId),
--   is seal_account() of a place saving to this save: the save it was bought from (client/seal.ts sets it at purchase).
-- Otherwise it answers {ok: false, reason: 'not_yours'} and changes nothing. A row this save already holds can always
-- be shown again (a refund check, a linked place). Restore on a fresh install still works: that phone has Apple's JWS.
-- tools/sealsqlcheck.sh runs 0013 + this file on a throwaway local Postgres (never the live database).

-- The account token for a place (auth user id), as client/seal.ts / server/sealcheck.ts sealAccount() make it: the first
-- 16 bytes of SHA-256('horders-seal:' || id) as a version-8 UUID, lower case.
create or replace function public.seal_account(p_user uuid)
returns text
language sql immutable set search_path = ''
as $$
  with h as (select encode(sha256(convert_to('horders-seal:' || lower(p_user::text), 'UTF8')), 'hex') as x)
  select substr(x, 1, 8) || '-' || substr(x, 9, 4) || '-8' || substr(x, 14, 3) || '-'
         || substr('89ab', ((position(substr(x, 17, 1) in '0123456789abcdef') - 1) & 3) + 1, 1)
         || substr(x, 18, 3) || '-' || substr(x, 21, 12)
    from h;
$$;

-- Whether an account token belongs to a place that saves to p_owner's save (the owner itself or a linked place).
create or replace function public.seal_account_is_save(p_owner uuid, p_account text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_account is not null and exists (
    select 1 from (select p_owner as u union select l.user_id from public.save_links l where l.owner_id = p_owner) s
     where public.seal_account(s.u) = lower(p_account)
  );
$$;

drop function if exists public.seal_store(uuid, text, text, text, boolean);

create or replace function public.seal_store(p_user uuid, p_purchase text, p_store text, p_proof text, p_refunded boolean,
                                             p_account text, p_proven boolean)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  owner uuid;
  prev  public.seal_purchases;
  moved boolean := false;
begin
  if p_user is null or p_purchase is null or p_store not in ('apple', 'google') or p_proof is null or p_refunded is null
     or p_proven is null then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  owner := public.save_owner_of(p_user);
  select * into prev from public.seal_purchases where purchase_id = p_purchase for update;
  if found then
    moved := public.save_owner_of(prev.user_id) <> owner;
  end if;
  -- Landing here (new, or moving from another save) needs proof or this save's own account token.
  if (prev.purchase_id is null or moved) and not p_proven and not public.seal_account_is_save(owner, p_account) then
    return json_build_object('ok', false, 'reason', 'not_yours');
  end if;
  if prev.purchase_id is null then
    insert into public.seal_purchases (purchase_id, store, proof, user_id, refunded)
    values (p_purchase, p_store, p_proof, p_user, p_refunded);
  else
    update public.seal_purchases
       set proof = p_proof,
           -- A linked place showing it again leaves it where it is; another save takes it.
           user_id = case when moved then p_user else prev.user_id end,
           refunded = p_refunded, checked_at = now()
     where purchase_id = p_purchase;
  end if;
  insert into public.seal_holds (user_id, purchase_id) values (p_user, p_purchase) on conflict do nothing;
  return json_build_object('ok', true, 'moved', moved, 'broken', public.seal_broken_for(owner));
end;
$$;

revoke all on function public.seal_account(uuid) from public, anon, authenticated;
revoke all on function public.seal_account_is_save(uuid, text) from public, anon, authenticated;
revoke all on function public.seal_store(uuid, text, text, text, boolean, text, boolean) from public, anon, authenticated;
grant execute on function public.seal_store(uuid, text, text, text, boolean, text, boolean) to service_role;
