-- tools/savewipe-db.sh only: the bits of Supabase that migrations 0001/0009/0012 need, on a scratch local Postgres.
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
