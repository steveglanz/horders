-- tools/savewipe-db.sh only (scratch local Postgres): a second place linked to a save (migration 0009).
insert into auth.users values (:'u');
insert into public.save_links (user_id, owner_id) values (:'u', :'o');
