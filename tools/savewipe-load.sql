-- tools/savewipe-db.sh only (scratch local Postgres): one player and their fixture save.
insert into auth.users values (:'u');
insert into public.hero_saves (user_id, hero) values (:'u', (:'h')::jsonb);
