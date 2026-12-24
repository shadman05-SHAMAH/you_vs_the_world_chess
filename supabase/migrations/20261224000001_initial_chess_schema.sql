-- YOU vs THE WORLD — 3D Asynchronous Chess
-- Initial schema, RLS policies, Realtime publication, and atomic RPCs

create extension if not exists pgcrypto with schema extensions;

-- Private schema for internal auth mapping (never exposed via PostgREST)
create schema if not exists private_auth;
revoke all on schema private_auth from public, anon, authenticated;
grant usage on schema private_auth to service_role;

create table if not exists private_auth.user_credentials_map (
  user_id uuid primary key references auth.users(id) on delete cascade,
  synthetic_email text not null unique,
  created_at timestamptz not null default now()
);

alter table private_auth.user_credentials_map enable row level security;
revoke all on table private_auth.user_credentials_map from public, anon, authenticated;
grant all on table private_auth.user_credentials_map to service_role;

-- Ensure Data API roles can access public schema
grant usage on schema public to anon, authenticated, service_role;

-- 1. Public player profiles (no email or secrets stored here)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  username_lower text not null unique,
  created_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_-]{3,24}$'),
  constraint profiles_username_lower_match check (username_lower = lower(username))
);

alter table public.profiles enable row level security;
revoke all on table public.profiles from public;
grant select on table public.profiles to anon, authenticated;
grant all on table public.profiles to service_role;

create policy "profiles_select_public"
on public.profiles
for select
to anon, authenticated
using (true);

-- 2. Games
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  creator_id uuid not null references public.profiles(id) on delete restrict,
  creator_username text not null,
  creator_color text not null check (creator_color in ('w', 'b')),
  status text not null default 'active' check (
    status in (
      'active',
      'checkmate',
      'stalemate',
      'draw_repetition',
      'draw_fifty_move',
      'draw_insufficient',
      'draw_agreement',
      'resigned'
    )
  ),
  result text check (result in ('1-0', '0-1', '1/2-1/2')),
  winner_color text check (winner_color in ('w', 'b')),
  fen text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  turn text not null default 'w' check (turn in ('w', 'b')),
  ply_count integer not null default 0,
  move_count integer not null default 1,
  is_check boolean not null default false,
  last_move_san text,
  last_move_uci text,
  last_move_from text,
  last_move_to text,
  last_move_color text check (last_move_color in ('w', 'b')),
  last_move_by_id uuid references public.profiles(id) on delete set null,
  last_move_by_username text,
  last_move_at timestamptz,
  draw_offer_by_id uuid references public.profiles(id) on delete set null,
  draw_offer_by_username text,
  draw_offer_color text check (draw_offer_color in ('w', 'b')),
  resigned_by_id uuid references public.profiles(id) on delete set null,
  resigned_by_username text,
  resigned_color text check (resigned_color in ('w', 'b')),
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_games_status_updated on public.games (status, updated_at desc);
create index if not exists idx_games_creator_id on public.games (creator_id);

alter table public.games enable row level security;
revoke all on table public.games from public;
grant select on table public.games to anon, authenticated;
grant all on table public.games to service_role;

create policy "games_select_public"
on public.games
for select
to anon, authenticated
using (true);

-- 3. Game players / contributors
create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  player_username text not null,
  role text not null default 'participant' check (role in ('creator', 'participant')),
  sides_played text[] not null default '{}',
  moves_played integer not null default 0,
  joined_at timestamptz not null default now(),
  last_moved_at timestamptz,
  unique (game_id, player_id)
);

create index if not exists idx_game_players_game_id on public.game_players (game_id);
create index if not exists idx_game_players_player_id on public.game_players (player_id);

alter table public.game_players enable row level security;
revoke all on table public.game_players from public;
grant select on table public.game_players to anon, authenticated;
grant all on table public.game_players to service_role;

create policy "game_players_select_public"
on public.game_players
for select
to anon, authenticated
using (true);

-- 4. Moves
create table if not exists public.moves (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  ply integer not null,
  move_number integer not null,
  color text not null check (color in ('w', 'b')),
  piece text not null check (piece in ('p', 'n', 'b', 'r', 'q', 'k')),
  san text not null,
  uci text not null,
  from_square text not null,
  to_square text not null,
  promotion text check (promotion in ('q', 'r', 'b', 'n')),
  captured text check (captured in ('p', 'n', 'b', 'r', 'q')),
  flags text not null default '',
  is_check boolean not null default false,
  is_checkmate boolean not null default false,
  fen_before text not null,
  fen_after text not null,
  player_id uuid not null references public.profiles(id) on delete restrict,
  player_username text not null,
  created_at timestamptz not null default now(),
  unique (game_id, ply)
);

create index if not exists idx_moves_game_ply on public.moves (game_id, ply asc);
create index if not exists idx_moves_player_id on public.moves (player_id);

alter table public.moves enable row level security;
revoke all on table public.moves from public;
grant select on table public.moves to anon, authenticated;
grant all on table public.moves to service_role;

create policy "moves_select_public"
on public.moves
for select
to anon, authenticated
using (true);

-- 5. Player visual & audio customization preferences
create table if not exists public.player_preferences (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.player_preferences enable row level security;
revoke all on table public.player_preferences from public, anon;
grant select, insert, update on table public.player_preferences to authenticated;
grant all on table public.player_preferences to service_role;

create policy "player_preferences_select_own"
on public.player_preferences
for select
to authenticated
using ((select auth.uid()) = player_id);

create policy "player_preferences_insert_own"
on public.player_preferences
for insert
to authenticated
with check ((select auth.uid()) = player_id);

create policy "player_preferences_update_own"
on public.player_preferences
for update
to authenticated
using ((select auth.uid()) = player_id)
with check ((select auth.uid()) = player_id);

-- 6. Player global notification settings (private PII)
create table if not exists public.notification_settings (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  email text,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.notification_settings enable row level security;
revoke all on table public.notification_settings from public, anon;
grant select, insert, update on table public.notification_settings to authenticated;
grant all on table public.notification_settings to service_role;

create policy "notification_settings_select_own"
on public.notification_settings
for select
to authenticated
using ((select auth.uid()) = player_id);

create policy "notification_settings_insert_own"
on public.notification_settings
for insert
to authenticated
with check ((select auth.uid()) = player_id);

create policy "notification_settings_update_own"
on public.notification_settings
for update
to authenticated
using ((select auth.uid()) = player_id)
with check ((select auth.uid()) = player_id);

-- 7. Per-game notification subscriptions (private PII)
create table if not exists public.notification_subscriptions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  email text not null,
  enabled boolean not null default true,
  watch_side text not null default 'both' check (watch_side in ('w', 'b', 'both')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_id, player_id)
);

create index if not exists idx_notification_subs_game_enabled
  on public.notification_subscriptions (game_id, enabled);

alter table public.notification_subscriptions enable row level security;
revoke all on table public.notification_subscriptions from public, anon;
grant select, insert, update, delete on table public.notification_subscriptions to authenticated;
grant all on table public.notification_subscriptions to service_role;

create policy "notification_subscriptions_select_own"
on public.notification_subscriptions
for select
to authenticated
using ((select auth.uid()) = player_id);

create policy "notification_subscriptions_insert_own"
on public.notification_subscriptions
for insert
to authenticated
with check ((select auth.uid()) = player_id);

create policy "notification_subscriptions_update_own"
on public.notification_subscriptions
for update
to authenticated
using ((select auth.uid()) = player_id)
with check ((select auth.uid()) = player_id);

create policy "notification_subscriptions_delete_own"
on public.notification_subscriptions
for delete
to authenticated
using ((select auth.uid()) = player_id);

-- 8. Notification delivery events (deduplicated per move & recipient)
create table if not exists public.notification_events (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  move_id uuid not null references public.moves(id) on delete cascade,
  subscription_id uuid references public.notification_subscriptions(id) on delete set null,
  recipient_player_id uuid not null references public.profiles(id) on delete cascade,
  recipient_email text not null,
  status text not null check (status in ('pending', 'sent', 'failed', 'skipped_unconfigured')),
  provider text not null default 'resend',
  provider_message_id text,
  error_message text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (move_id, recipient_player_id)
);

create index if not exists idx_notification_events_game_created
  on public.notification_events (game_id, created_at desc);
create index if not exists idx_notification_events_recipient
  on public.notification_events (recipient_player_id);

alter table public.notification_events enable row level security;
revoke all on table public.notification_events from public, anon;
grant select on table public.notification_events to authenticated;
grant all on table public.notification_events to service_role;

create policy "notification_events_select_own"
on public.notification_events
for select
to authenticated
using ((select auth.uid()) = recipient_player_id);

-- Enable Realtime on games, moves, game_players
alter table public.games replica identity full;
alter table public.moves replica identity full;
alter table public.game_players replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'games'
  ) then
    alter publication supabase_realtime add table public.games;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'moves'
  ) then
    alter publication supabase_realtime add table public.moves;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_players'
  ) then
    alter publication supabase_realtime add table public.game_players;
  end if;
end $$;

-- Atomic move commit RPC (called exclusively by submit-move Edge Function via service_role)
create or replace function public.commit_chess_move(
  p_game_id uuid,
  p_expected_version integer,
  p_player_id uuid,
  p_player_username text,
  p_color text,
  p_piece text,
  p_san text,
  p_uci text,
  p_from_square text,
  p_to_square text,
  p_promotion text,
  p_captured text,
  p_flags text,
  p_is_check boolean,
  p_is_checkmate boolean,
  p_fen_before text,
  p_fen_after text,
  p_next_turn text,
  p_next_move_count integer,
  p_next_status text,
  p_result text,
  p_winner_color text
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_game public.games;
  v_move public.moves;
  v_new_ply integer;
  v_now timestamptz := now();
begin
  select * into v_game
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'GAME_NOT_FOUND';
  end if;

  if v_game.status <> 'active' then
    raise exception 'GAME_NOT_ACTIVE';
  end if;

  if v_game.version <> p_expected_version then
    raise exception 'CONCURRENT_MOVE';
  end if;

  if v_game.turn <> p_color then
    raise exception 'WRONG_TURN';
  end if;

  if v_game.creator_id = p_player_id and v_game.creator_color <> p_color then
    raise exception 'FORBIDDEN_SIDE';
  end if;

  if v_game.creator_id <> p_player_id and v_game.creator_color = p_color then
    raise exception 'FORBIDDEN_SIDE';
  end if;

  v_new_ply := v_game.ply_count + 1;

  insert into public.moves (
    game_id,
    ply,
    move_number,
    color,
    piece,
    san,
    uci,
    from_square,
    to_square,
    promotion,
    captured,
    flags,
    is_check,
    is_checkmate,
    fen_before,
    fen_after,
    player_id,
    player_username,
    created_at
  )
  values (
    p_game_id,
    v_new_ply,
    ((v_new_ply + 1) / 2),
    p_color,
    p_piece,
    p_san,
    p_uci,
    p_from_square,
    p_to_square,
    p_promotion,
    p_captured,
    coalesce(p_flags, ''),
    p_is_check,
    p_is_checkmate,
    p_fen_before,
    p_fen_after,
    p_player_id,
    p_player_username,
    v_now
  )
  returning * into v_move;

  insert into public.game_players (
    game_id,
    player_id,
    player_username,
    role,
    sides_played,
    moves_played,
    joined_at,
    last_moved_at
  )
  values (
    p_game_id,
    p_player_id,
    p_player_username,
    case when v_game.creator_id = p_player_id then 'creator' else 'participant' end,
    array[p_color],
    1,
    v_now,
    v_now
  )
  on conflict (game_id, player_id) do update
  set
    player_username = excluded.player_username,
    moves_played = public.game_players.moves_played + 1,
    sides_played = case
      when p_color = any(public.game_players.sides_played) then public.game_players.sides_played
      else array_append(public.game_players.sides_played, p_color)
    end,
    last_moved_at = v_now;

  update public.games
  set
    fen = p_fen_after,
    turn = p_next_turn,
    ply_count = v_new_ply,
    move_count = p_next_move_count,
    is_check = p_is_check,
    status = p_next_status,
    result = p_result,
    winner_color = p_winner_color,
    last_move_san = p_san,
    last_move_uci = p_uci,
    last_move_from = p_from_square,
    last_move_to = p_to_square,
    last_move_color = p_color,
    last_move_by_id = p_player_id,
    last_move_by_username = p_player_username,
    last_move_at = v_now,
    draw_offer_by_id = null,
    draw_offer_by_username = null,
    draw_offer_color = null,
    version = v_game.version + 1,
    updated_at = v_now
  where id = p_game_id
  returning * into v_game;

  return jsonb_build_object(
    'game', to_jsonb(v_game),
    'move', to_jsonb(v_move)
  );
end;
$$;

revoke all on function public.commit_chess_move(
  uuid, integer, uuid, text, text, text, text, text, text, text, text, text, text, boolean, boolean, text, text, text, integer, text, text, text
) from public, anon, authenticated;
grant execute on function public.commit_chess_move(
  uuid, integer, uuid, text, text, text, text, text, text, text, text, text, text, boolean, boolean, text, text, text, integer, text, text, text
) to service_role;

-- Atomic game action RPC (join, offer_draw, accept_draw, decline_draw, resign)
create or replace function public.apply_game_action(
  p_game_id uuid,
  p_player_id uuid,
  p_player_username text,
  p_action text
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_game public.games;
  v_gp public.game_players;
  v_actor_color text;
  v_opponent_color text;
  v_now timestamptz := now();
begin
  select * into v_game
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'GAME_NOT_FOUND';
  end if;

  if v_game.creator_id = p_player_id then
    v_actor_color := v_game.creator_color;
  else
    v_actor_color := case when v_game.creator_color = 'w' then 'b' else 'w' end;
  end if;
  v_opponent_color := case when v_actor_color = 'w' then 'b' else 'w' end;

  if p_action = 'join' then
    insert into public.game_players (
      game_id,
      player_id,
      player_username,
      role,
      sides_played,
      moves_played,
      joined_at
    )
    values (
      p_game_id,
      p_player_id,
      p_player_username,
      case when v_game.creator_id = p_player_id then 'creator' else 'participant' end,
      '{}',
      0,
      v_now
    )
    on conflict (game_id, player_id) do update
    set player_username = excluded.player_username;

    return jsonb_build_object('game', to_jsonb(v_game));
  end if;

  if v_game.status <> 'active' then
    raise exception 'GAME_NOT_ACTIVE';
  end if;

  select * into v_gp
  from public.game_players
  where game_id = p_game_id and player_id = p_player_id;

  if p_action = 'offer_draw' then
    if v_game.creator_id <> p_player_id and v_game.turn <> v_actor_color and coalesce(v_gp.moves_played, 0) = 0 then
      raise exception 'MUST_PARTICIPATE_OR_BE_ON_TURN';
    end if;

    update public.games
    set
      draw_offer_by_id = p_player_id,
      draw_offer_by_username = p_player_username,
      draw_offer_color = v_actor_color,
      version = v_game.version + 1,
      updated_at = v_now
    where id = p_game_id
    returning * into v_game;

    return jsonb_build_object('game', to_jsonb(v_game));
  end if;

  if p_action = 'accept_draw' then
    if v_game.draw_offer_color is null then
      raise exception 'NO_DRAW_OFFER';
    end if;
    if v_game.draw_offer_color = v_actor_color then
      raise exception 'CANNOT_ACCEPT_OWN_DRAW_OFFER';
    end if;

    update public.games
    set
      status = 'draw_agreement',
      result = '1/2-1/2',
      winner_color = null,
      draw_offer_by_id = null,
      draw_offer_by_username = null,
      draw_offer_color = null,
      version = v_game.version + 1,
      updated_at = v_now
    where id = p_game_id
    returning * into v_game;

    return jsonb_build_object('game', to_jsonb(v_game));
  end if;

  if p_action = 'decline_draw' then
    if v_game.draw_offer_color is null then
      raise exception 'NO_DRAW_OFFER';
    end if;
    if v_game.draw_offer_color = v_actor_color then
      raise exception 'CANNOT_DECLINE_OWN_DRAW_OFFER';
    end if;

    update public.games
    set
      draw_offer_by_id = null,
      draw_offer_by_username = null,
      draw_offer_color = null,
      version = v_game.version + 1,
      updated_at = v_now
    where id = p_game_id
    returning * into v_game;

    return jsonb_build_object('game', to_jsonb(v_game));
  end if;

  if p_action = 'resign' then
    if v_game.creator_id <> p_player_id and v_game.turn <> v_actor_color and coalesce(v_gp.moves_played, 0) = 0 then
      raise exception 'MUST_PARTICIPATE_OR_BE_ON_TURN';
    end if;

    update public.games
    set
      status = 'resigned',
      winner_color = v_opponent_color,
      result = case when v_opponent_color = 'w' then '1-0' else '0-1' end,
      resigned_by_id = p_player_id,
      resigned_by_username = p_player_username,
      resigned_color = v_actor_color,
      draw_offer_by_id = null,
      draw_offer_by_username = null,
      draw_offer_color = null,
      version = v_game.version + 1,
      updated_at = v_now
    where id = p_game_id
    returning * into v_game;

    return jsonb_build_object('game', to_jsonb(v_game));
  end if;

  raise exception 'UNKNOWN_ACTION';
end;
$$;

revoke all on function public.apply_game_action(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.apply_game_action(uuid, uuid, text, text) to service_role;
