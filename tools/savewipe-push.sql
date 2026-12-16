-- tools/savewipe-db.sh only (scratch local Postgres): store_save as player :uid.
select set_config('test.uid', :'uid', false);
select public.store_save((:'h')::jsonb);
