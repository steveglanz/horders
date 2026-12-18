-- Private Realtime channels for co-op (security batch S step 6, docs/design/security.md finding M4). NOT APPLIED:
-- applying it is Steve's (Supabase dashboard > SQL editor, or `supabase db push`). It touches only Realtime's own
-- table, so it can go before or after 0011-0015.
--
-- Co-op uses two kinds of Realtime channel (client/net/lobby.ts, client/net/signal.ts):
--   horders-lobby          Presence: every party looking for players advertises itself here (Quick Join).
--   horders-party-<CODE>   Broadcast: the WebRTC handshake of one party; CODE is 5 letters from party.ts CODE_CHARS.
-- Until now both were public: anyone holding the publishable key could join, read every party's ad and flood the
-- project's 100 messages a second. With these policies only a signed-in player (every player is one: the game signs
-- in anonymously, role `authenticated`) can join, and only those two topic shapes; a party topic must be a real
-- party code. Rules from supabase.com/docs/guides/realtime/authorization: `select` on realtime.messages lets a
-- player join (and hear) a channel, `insert` lets them send on it (Broadcast) or track themselves (Presence);
-- realtime.topic() is the channel's name without the "realtime:" prefix.
--
-- Order for Steve: apply this, publish a build whose client joins with `private: true` (it falls back to a public
-- join when a private one is refused, so the client can ship first), then turn OFF "Allow public access" in
-- Supabase > Realtime > Settings. Before the switch the old public channels still work for old clients.

-- No `alter table ... enable row level security`: RLS is already on for realtime.messages, and the statement fails
-- there with 42501 "must be owner" (Supabase's Realtime Authorization guide); postgres may still manage policies.

drop policy if exists "horders lobby: players hear it" on realtime.messages;
create policy "horders lobby: players hear it" on realtime.messages
  for select to authenticated
  using (realtime.topic() = 'horders-lobby' and realtime.messages.extension in ('presence', 'broadcast'));

drop policy if exists "horders lobby: players advertise" on realtime.messages;
create policy "horders lobby: players advertise" on realtime.messages
  for insert to authenticated
  with check (realtime.topic() = 'horders-lobby' and realtime.messages.extension = 'presence');

drop policy if exists "horders party: players with the code hear it" on realtime.messages;
create policy "horders party: players with the code hear it" on realtime.messages
  for select to authenticated
  using (realtime.topic() ~ '^horders-party-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{5}$' and realtime.messages.extension = 'broadcast');

drop policy if exists "horders party: players with the code send" on realtime.messages;
create policy "horders party: players with the code send" on realtime.messages
  for insert to authenticated
  with check (realtime.topic() ~ '^horders-party-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{5}$' and realtime.messages.extension = 'broadcast');
