-- PilotKite accounts: callsign + password, shared scores.
-- Passwords stay in the private schema. The public table is the leaderboard.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create table if not exists private.accounts (
  id uuid primary key default gen_random_uuid(),
  username_key text not null unique,
  callsign text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  constraint accounts_callsign_len check (char_length(callsign) between 2 and 18)
);

create table if not exists private.sessions (
  token_hash text primary key,
  account_id uuid not null references private.accounts (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_account_idx on private.sessions (account_id);

create table if not exists public.pilot_scores (
  account_id uuid primary key,
  callsign text not null,
  high_score integer not null default 0,
  best_combo integer not null default 0,
  best_combo_multiplier numeric(3,1) not null default 1.0,
  best_flight_time_sec numeric(12,1) not null default 0,
  total_flights integer not null default 0,
  total_tricks integer not null default 0,
  total_gates integer not null default 0,
  total_landings integer not null default 0,
  total_crashes integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint pilot_scores_bounds check (
    high_score between 0 and 10000000
    and best_combo between 0 and 1000000
    and best_combo_multiplier between 1 and 3
    and best_flight_time_sec between 0 and 1000000
    and total_flights between 0 and 1000000
    and total_tricks between 0 and 10000000
    and total_gates between 0 and 10000000
    and total_landings between 0 and 1000000
    and total_crashes between 0 and 1000000
  )
);

create index if not exists pilot_scores_rank_idx
  on public.pilot_scores (high_score desc, best_combo desc, best_flight_time_sec desc);

alter table public.pilot_scores enable row level security;

drop policy if exists pilot_scores_read on public.pilot_scores;
create policy pilot_scores_read
  on public.pilot_scores
  for select
  to anon, authenticated
  using (true);

revoke all on table public.pilot_scores from public, anon, authenticated;
grant select on table public.pilot_scores to anon, authenticated;

create or replace function private.clean_callsign(raw text)
returns text
language plpgsql
immutable
as $$
declare
  clean text;
begin
  clean := trim(regexp_replace(coalesce(raw, ''), '[^a-zA-Z0-9 _-]', '', 'g'));
  clean := trim(regexp_replace(clean, '[[:space:]]+', ' ', 'g'));
  return left(clean, 18);
end;
$$;

create or replace function private.clamp_score(n integer, hi integer)
returns integer
language sql
immutable
as $$
  select least(greatest(coalesce(n, 0), 0), hi);
$$;

create or replace function private.open_session(p_account_id uuid)
returns text
language plpgsql
security definer
set search_path = private, public, extensions
as $$
declare
  raw_token text;
begin
  raw_token := encode(gen_random_bytes(32), 'hex');
  insert into private.sessions (token_hash, account_id, expires_at)
  values (encode(digest(raw_token, 'sha256'), 'hex'), p_account_id, now() + interval '30 days');
  delete from private.sessions
  where account_id = p_account_id and expires_at < now();
  return raw_token;
end;
$$;

create or replace function private.account_from_token(p_token text)
returns uuid
language plpgsql
security definer
set search_path = private, public, extensions
as $$
declare
  found uuid;
begin
  if p_token is null or char_length(p_token) < 32 then
    return null;
  end if;
  select account_id into found
  from private.sessions
  where token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and expires_at > now();
  return found;
end;
$$;

create or replace function private.score_json(p_account_id uuid, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = private, public, extensions
as $$
declare
  acct private.accounts;
  row public.pilot_scores;
begin
  select * into acct from private.accounts where id = p_account_id;
  select * into row from public.pilot_scores where account_id = p_account_id;
  return jsonb_build_object(
    'token', p_token,
    'account_id', acct.id,
    'callsign', acct.callsign,
    'high_score', coalesce(row.high_score, 0),
    'best_combo', coalesce(row.best_combo, 0),
    'best_combo_multiplier', coalesce(row.best_combo_multiplier, 1),
    'best_flight_time_sec', coalesce(row.best_flight_time_sec, 0),
    'total_flights', coalesce(row.total_flights, 0),
    'total_tricks', coalesce(row.total_tricks, 0),
    'total_gates', coalesce(row.total_gates, 0),
    'total_landings', coalesce(row.total_landings, 0),
    'total_crashes', coalesce(row.total_crashes, 0)
  );
end;
$$;

create or replace function private.create_pilot_account(p_callsign text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = private, public, extensions
as $$
declare
  clean text;
  key text;
  new_id uuid;
  raw_token text;
begin
  if p_password is null or char_length(p_password) < 8 or char_length(p_password) > 72 then
    raise exception 'Password must be 8 to 72 characters.';
  end if;
  clean := private.clean_callsign(p_callsign);
  if char_length(clean) < 2 then
    raise exception 'Callsign must be at least 2 characters.';
  end if;
  key := lower(clean);
  if exists (select 1 from private.accounts where username_key = key) then
    raise exception 'That callsign is already taken.';
  end if;

  insert into private.accounts (username_key, callsign, password_hash)
  values (key, clean, crypt(p_password, gen_salt('bf', 8)))
  returning id into new_id;

  insert into public.pilot_scores (account_id, callsign)
  values (new_id, clean);

  raw_token := private.open_session(new_id);
  return private.score_json(new_id, raw_token);
exception
  when unique_violation then
    raise exception 'That callsign is already taken.';
end;
$$;

create or replace function private.sign_in_pilot(p_callsign text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = private, public, extensions
as $$
declare
  clean text;
  acct private.accounts;
  matches boolean := false;
  raw_token text;
begin
  if p_password is null or char_length(p_password) < 1 or char_length(p_password) > 72 then
    raise exception 'Wrong callsign or password.';
  end if;
  clean := private.clean_callsign(p_callsign);
  select * into acct from private.accounts where username_key = lower(clean);
  if acct.id is not null then
    matches := crypt(p_password, acct.password_hash) = acct.password_hash;
  else
    perform crypt(p_password, gen_salt('bf', 8));
  end if;
  if not matches then
    raise exception 'Wrong callsign or password.';
  end if;
  raw_token := private.open_session(acct.id);
  return private.score_json(acct.id, raw_token);
end;
$$;

create or replace function private.restore_pilot_session(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = private, public, extensions
as $$
declare
  found_id uuid;
begin
  found_id := private.account_from_token(p_token);
  if found_id is null then
    raise exception 'Sign in again.';
  end if;
  return private.score_json(found_id, p_token);
end;
$$;

create or replace function private.sign_out_pilot(p_token text)
returns void
language plpgsql
security definer
set search_path = private, public, extensions
as $$
begin
  if p_token is null or char_length(p_token) < 32 then
    return;
  end if;
  delete from private.sessions
  where token_hash = encode(digest(p_token, 'sha256'), 'hex');
end;
$$;

create or replace function private.submit_pilot_score(
  p_token text,
  p_high_score integer,
  p_best_combo integer,
  p_best_combo_multiplier numeric,
  p_best_flight_time_sec numeric,
  p_total_flights integer,
  p_total_tricks integer,
  p_total_gates integer,
  p_total_landings integer,
  p_total_crashes integer
)
returns jsonb
language plpgsql
security definer
set search_path = private, public, extensions
as $$
declare
  found_id uuid;
  acct private.accounts;
  score integer;
  combo integer;
  mult numeric;
  air_time numeric;
  flights integer;
  tricks integer;
  gates integer;
  landings integer;
  crashes integer;
begin
  found_id := private.account_from_token(p_token);
  if found_id is null then
    raise exception 'Sign in again to save your score.';
  end if;
  select * into acct from private.accounts where id = found_id;

  score := private.clamp_score(p_high_score, 10000000);
  combo := private.clamp_score(p_best_combo, 1000000);
  mult := least(greatest(coalesce(p_best_combo_multiplier, 1), 1), 3);
  air_time := least(greatest(coalesce(p_best_flight_time_sec, 0), 0), 1000000);
  flights := private.clamp_score(p_total_flights, 1000000);
  tricks := private.clamp_score(p_total_tricks, 10000000);
  gates := private.clamp_score(p_total_gates, 10000000);
  landings := private.clamp_score(p_total_landings, 1000000);
  crashes := private.clamp_score(p_total_crashes, 1000000);

  insert into public.pilot_scores (
    account_id, callsign, high_score, best_combo, best_combo_multiplier,
    best_flight_time_sec, total_flights, total_tricks, total_gates,
    total_landings, total_crashes, updated_at
  ) values (
    found_id, acct.callsign, score, combo, mult, air_time,
    flights, tricks, gates, landings, crashes, now()
  )
  on conflict (account_id) do update set
    callsign = excluded.callsign,
    high_score = greatest(public.pilot_scores.high_score, excluded.high_score),
    best_combo = greatest(public.pilot_scores.best_combo, excluded.best_combo),
    best_combo_multiplier = greatest(public.pilot_scores.best_combo_multiplier, excluded.best_combo_multiplier),
    best_flight_time_sec = greatest(public.pilot_scores.best_flight_time_sec, excluded.best_flight_time_sec),
    total_flights = greatest(public.pilot_scores.total_flights, excluded.total_flights),
    total_tricks = greatest(public.pilot_scores.total_tricks, excluded.total_tricks),
    total_gates = greatest(public.pilot_scores.total_gates, excluded.total_gates),
    total_landings = greatest(public.pilot_scores.total_landings, excluded.total_landings),
    total_crashes = greatest(public.pilot_scores.total_crashes, excluded.total_crashes),
    updated_at = now();

  return private.score_json(found_id, p_token);
end;
$$;

revoke all on function private.clean_callsign(text) from public, anon, authenticated;
revoke all on function private.clamp_score(integer, integer) from public, anon, authenticated;
revoke all on function private.open_session(uuid) from public, anon, authenticated;
revoke all on function private.account_from_token(text) from public, anon, authenticated;
revoke all on function private.score_json(uuid, text) from public, anon, authenticated;
revoke all on function private.create_pilot_account(text, text) from public;
revoke all on function private.sign_in_pilot(text, text) from public;
revoke all on function private.restore_pilot_session(text) from public;
revoke all on function private.sign_out_pilot(text) from public;
revoke all on function private.submit_pilot_score(text, integer, integer, numeric, numeric, integer, integer, integer, integer, integer) from public;

grant execute on function private.create_pilot_account(text, text) to anon, authenticated;
grant execute on function private.sign_in_pilot(text, text) to anon, authenticated;
grant execute on function private.restore_pilot_session(text) to anon, authenticated;
grant execute on function private.sign_out_pilot(text) to anon, authenticated;
grant execute on function private.submit_pilot_score(text, integer, integer, numeric, numeric, integer, integer, integer, integer, integer) to anon, authenticated;

create or replace function public.create_pilot_account(p_callsign text, p_password text)
returns jsonb
language sql
security invoker
set search_path = public
as $$
  select private.create_pilot_account(p_callsign, p_password);
$$;

create or replace function public.sign_in_pilot(p_callsign text, p_password text)
returns jsonb
language sql
security invoker
set search_path = public
as $$
  select private.sign_in_pilot(p_callsign, p_password);
$$;

create or replace function public.restore_pilot_session(p_token text)
returns jsonb
language sql
security invoker
set search_path = public
as $$
  select private.restore_pilot_session(p_token);
$$;

create or replace function public.sign_out_pilot(p_token text)
returns void
language sql
security invoker
set search_path = public
as $$
  select private.sign_out_pilot(p_token);
$$;

create or replace function public.submit_pilot_score(
  p_token text,
  p_high_score integer,
  p_best_combo integer,
  p_best_combo_multiplier numeric,
  p_best_flight_time_sec numeric,
  p_total_flights integer,
  p_total_tricks integer,
  p_total_gates integer,
  p_total_landings integer,
  p_total_crashes integer
)
returns jsonb
language sql
security invoker
set search_path = public
as $$
  select private.submit_pilot_score(
    p_token,
    p_high_score,
    p_best_combo,
    p_best_combo_multiplier,
    p_best_flight_time_sec,
    p_total_flights,
    p_total_tricks,
    p_total_gates,
    p_total_landings,
    p_total_crashes
  );
$$;

revoke all on function public.create_pilot_account(text, text) from public;
revoke all on function public.sign_in_pilot(text, text) from public;
revoke all on function public.restore_pilot_session(text) from public;
revoke all on function public.sign_out_pilot(text) from public;
revoke all on function public.submit_pilot_score(text, integer, integer, numeric, numeric, integer, integer, integer, integer, integer) from public;

grant execute on function public.create_pilot_account(text, text) to anon, authenticated;
grant execute on function public.sign_in_pilot(text, text) to anon, authenticated;
grant execute on function public.restore_pilot_session(text) to anon, authenticated;
grant execute on function public.sign_out_pilot(text) to anon, authenticated;
grant execute on function public.submit_pilot_score(text, integer, integer, numeric, numeric, integer, integer, integer, integer, integer) to anon, authenticated;

alter table private.accounts enable row level security;
alter table private.sessions enable row level security;
revoke all on table private.accounts from public, anon, authenticated;
revoke all on table private.sessions from public, anon, authenticated;
