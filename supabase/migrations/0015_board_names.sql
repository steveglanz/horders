-- Board names made by the server (security batch S step 4, docs/design/security.md finding M5). NOT APPLIED:
-- applying it is Steve's (Supabase dashboard > SQL editor, or `supabase db push`). It needs only 0001-0010, which
-- are live, and can go before or after 0011-0014: the rule sits on the two board tables, not in the functions, so
-- whichever function writes a row (0005's submit_key, 0006's submit_bounty, 0011's submit_bounty_checked) and any
-- later rewrite of them gets it too.
--
-- The game only ever sends its hero card's name, "<class name> <level>" (client/main.ts myCard, e.g. "Bulwark 12"),
-- but a script can send any 40 letters, and those show on a public board. Now a row keeps its name only if it is the
-- display name of the row's own class and a level 1-99; anything else is stored as "A hero". Rows already on the
-- boards go through the same rule once, below (their times and dates are unchanged).
--
-- The class names here must match sim/content/classes.ts CLASSES[id].name; tests/boardnames.test.ts fails if a
-- class is renamed without this list (a renamed class's old rows would show "A hero" until its next post).

create or replace function public.board_name(p_name text, p_cls text)
returns text
language sql immutable set search_path = ''
as $$
  select case
    when p_name ~ '^[A-Z][a-z]{2,15} [1-9][0-9]?$'
     and split_part(p_name, ' ', 1) = case p_cls
           when 'emberwright' then 'Emberwright'
           when 'duskblade'   then 'Cutwick'
           when 'bulwark'     then 'Bulwark'
           when 'lumen'       then 'Lumen'
           when 'slagbinder'  then 'Slagbinder'
         end
    then p_name
    else 'A hero'
  end;
$$;

create or replace function public.board_name_row()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.name := public.board_name(new.name, new.cls);
  return new;
end;
$$;

drop trigger if exists board_name on public.key_bests;
create trigger board_name before insert or update of name, cls on public.key_bests
  for each row execute function public.board_name_row();
drop trigger if exists board_name on public.bounty_bests;
create trigger board_name before insert or update of name, cls on public.bounty_bests
  for each row execute function public.board_name_row();

-- Names already posted: only rows that break the rule change, so updated_at (the 60 s wait) stays as it was.
update public.key_bests set name = 'A hero' where name is distinct from public.board_name(name, cls);
update public.bounty_bests set name = 'A hero' where name is distinct from public.board_name(name, cls);

revoke all on function public.board_name(text, text) from public, anon, authenticated;
revoke all on function public.board_name_row() from public, anon, authenticated;
