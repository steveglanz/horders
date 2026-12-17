-- The Court's First Seal on the server (roadmap batch 10 step 5, docs/design/free-part.md "Restore, other phones,
-- Family Sharing, offline"). NOT APPLIED: applying it and putting the seal-verify function live need Steve's go
-- (docs/store/closed-test.md D3 says the order). Applying it changes nothing for anyone until seal-verify is live and
-- the store sells horders.seal: no purchase row can exist before then.
--
-- Only the Edge Function seal-verify (server/seal-verify.ts) writes here, with the project's secret key, after it asked
-- Apple or Google about the purchase itself. A phone can't write a purchase or say its own Seal is broken: the Seal's
-- state is worked out from these rows, never stored in the save the phone uploads.
--
-- - One row per purchase (Apple's originalTransactionId, Google's orderId). A purchase belongs to one save at a time:
--   shown again from a place that saves to another hero (a reinstall, or a receipt passed around), it moves there, and
--   the save it left gets "re-seal" on its next check. Linked places (migration 0009) share their owner's purchases.
-- - A refund marks the row refunded: the Seal stands again on tiers 7+, and nothing a hero has is taken.
-- - load_save answers `seal` beside the hero, so a phone linked by the link code breaks the Seal on load.
-- - Delete my account: every row here references auth.users on delete cascade.
-- tools/sealsqlcheck.sh runs this file on a throwaway local Postgres (never the live database).

create table public.seal_purchases (
  purchase_id text primary key check (purchase_id ~ '^(apple|google):[A-Za-z0-9.:_-]{1,200}$'),
  store       text not null check (store in ('apple', 'google')),
  -- What seal-verify asks the store with when it checks again for a refund: Apple's transaction id, Google's token.
  proof       text not null check (length(proof) <= 1024),
  -- The place (anonymous auth user) that showed it last.
  user_id     uuid not null references auth.users (id) on delete cascade,
  refunded    boolean not null default false,
  first_at    timestamptz not null default now(),
  checked_at  timestamptz not null default now()
);
create index seal_purchases_user on public.seal_purchases (user_id);

-- Every place that ever held a purchase, so a save the purchase moved away from (or that was refunded) knows to re-seal,
-- and one that never bought knows nothing (the phone then leaves its Seal as it is).
create table public.seal_holds (
  user_id     uuid not null references auth.users (id) on delete cascade,
  purchase_id text not null references public.seal_purchases (purchase_id) on delete cascade,
  primary key (user_id, purchase_id)
);

alter table public.seal_purchases enable row level security;
alter table public.seal_holds enable row level security;
revoke all on public.seal_purchases from anon, authenticated;
revoke all on public.seal_holds from anon, authenticated;
-- No policies: only the functions below (and the project owner) touch these tables.

-- The save a place reads and writes (migration 0009's save_owner, for a given place instead of auth.uid()).
create or replace function public.save_owner_of(p_user uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select coalesce((select owner_id from public.save_links where user_id = p_user), p_user);
$$;

-- Whether a save's Seal is broken: some place saving to it holds a purchase that isn't refunded.
create or replace function public.seal_broken_for(p_owner uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.seal_purchases p
     where not p.refunded and public.save_owner_of(p.user_id) = p_owner
  );
$$;

-- Whether any place saving to it ever held one (so "not broken" means re-seal, not "never bought").
create or replace function public.seal_known_for(p_owner uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.seal_holds h where public.save_owner_of(h.user_id) = p_owner);
$$;

-- seal-verify, after the store answered: store (or move, or mark refunded) one purchase for the place p_user.
create or replace function public.seal_store(p_user uuid, p_purchase text, p_store text, p_proof text, p_refunded boolean)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  owner uuid;
  prev  public.seal_purchases;
  moved boolean := false;
begin
  if p_user is null or p_purchase is null or p_store not in ('apple', 'google') or p_proof is null or p_refunded is null then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  owner := public.save_owner_of(p_user);
  select * into prev from public.seal_purchases where purchase_id = p_purchase for update;
  if not found then
    insert into public.seal_purchases (purchase_id, store, proof, user_id, refunded)
    values (p_purchase, p_store, p_proof, p_user, p_refunded);
  else
    moved := public.save_owner_of(prev.user_id) <> owner;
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

-- seal-verify's refund check for the place p_user: its save's Seal, and the live purchases to ask the stores about again.
create or replace function public.seal_status(p_user uuid)
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  owner uuid := public.save_owner_of(p_user);
begin
  if p_user is null then
    return json_build_object('ok', false, 'reason', 'bad_input');
  end if;
  return json_build_object(
    'ok', true,
    'broken', public.seal_broken_for(owner),
    'known', public.seal_known_for(owner),
    'live', coalesce((select json_agg(json_build_object('purchase_id', p.purchase_id, 'store', p.store, 'proof', p.proof, 'user_id', p.user_id)
                                 order by p.purchase_id)
                        from public.seal_purchases p
                       where not p.refunded and public.save_owner_of(p.user_id) = owner), '[]'::json));
end;
$$;

-- Migration 0009's load_save, plus `seal`: whether this hero's Seal is broken on the server.
create or replace function public.load_save()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare
  owner uuid := public.save_owner();
begin
  if owner is null then
    raise exception 'sign in first' using errcode = '28000';
  end if;
  return json_build_object('hero', (select hero from public.hero_saves where user_id = owner),
                           'seal', public.seal_broken_for(owner));
end;
$$;

revoke all on function public.save_owner_of(uuid) from public, anon, authenticated;
revoke all on function public.seal_broken_for(uuid) from public, anon, authenticated;
revoke all on function public.seal_known_for(uuid) from public, anon, authenticated;
revoke all on function public.seal_store(uuid, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.seal_status(uuid) from public, anon, authenticated;
grant execute on function public.seal_store(uuid, text, text, text, boolean) to service_role;
grant execute on function public.seal_status(uuid) to service_role;
revoke all on function public.load_save() from public, anon;
grant execute on function public.load_save() to authenticated;
