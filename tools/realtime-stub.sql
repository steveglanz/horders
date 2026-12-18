-- tools/securitysqlcheck.sh only: the bit of Supabase Realtime that migration 0016 needs, on a scratch Postgres.
-- Like a Supabase project: realtime.messages has RLS on and anon/authenticated hold select/insert on it, and
-- realtime.topic() reads the channel being joined from the `realtime.topic` setting, which Realtime sets before it
-- runs the select/insert that decides a join or a send (supabase.com/docs/guides/realtime/authorization).
create schema if not exists realtime;
grant usage on schema realtime to anon, authenticated, service_role;
create table realtime.messages (
  id bigserial primary key, topic text not null default '', extension text not null, payload jsonb,
  event text, private boolean default true, inserted_at timestamptz not null default now());
alter table realtime.messages enable row level security;
grant select, insert on realtime.messages to anon, authenticated;
grant usage on sequence realtime.messages_id_seq to anon, authenticated;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '')::text $$;
grant execute on function realtime.topic() to anon, authenticated;
insert into realtime.messages (extension) values ('presence'), ('broadcast');
