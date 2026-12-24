# YOU vs THE WORLD CHESS — Architecture & Deployment Guide

## Overview

**YOU vs THE WORLD CHESS** is a 3D asynchronous chess web application built with **React, TypeScript, Tailwind CSS, Three.js, chess.js**, and **Supabase** (Postgres, Auth, Edge Functions, Realtime, and Resend email notifications).

Players register with a globally unique username and password (no email verification or mandatory email required), create shareable chess rooms (`WORLD-XXXX`), make moves at any time, leave, and return whenever they want. Any authenticated player can step in on The World's turn and continue from the latest authoritative board state.

---

## Database Architecture (`public` & `private_auth`)

Migrations live in `supabase/migrations/`:

1. **`private_auth.user_credentials_map`** (hidden from Data API; accessible only via `service_role` internal RPCs): Maps `user_id` to an internal synthetic Auth email so players register and log in using only `username + password` while relying on Supabase Auth (`auth.users`) for bcrypt/argon2 password hashing and JWT sessions.
2. **`public.profiles`**: Public player identity (`id`, `username`, `username_lower` unique). No emails or password hashes are stored here.
3. **`public.games`**: Authoritative room state (`room_code`, `creator_id`, `creator_color`, `status`, `result`, `winner_color`, `fen`, `turn`, `ply_count`, `move_count`, `is_check`, `last_move_*`, `draw_offer_*`, `resigned_*`, `version`).
4. **`public.game_players`**: Tracks every authenticated participant who joined or moved in a game (`role`, `sides_played`, `moves_played`, `joined_at`, `last_moved_at`).
5. **`public.moves`**: Complete permanent move history (`ply`, `move_number`, `color`, `piece`, `san`, `uci`, `from_square`, `to_square`, `promotion`, `captured`, `flags`, `is_check`, `is_checkmate`, `fen_before`, `fen_after`, `player_id`, `player_username`, `created_at`).
6. **`public.player_preferences`**: Per-player JSONB customization preferences (board theme/texture, 3D piece design, facial expression mood, character theme, material, background, lighting, camera angle, animation speed, sound).
7. **`public.notification_settings`** & **`public.notification_subscriptions`**: Private RLS-protected tables storing optional email addresses and per-game notification subscriptions (`watch_side`: `'w' | 'b' | 'both'`).
8. **`public.notification_events`**: Delivery audit log with `UNIQUE (move_id, recipient_player_id)` to prevent duplicate emails for the same move.

### Row Level Security & Atomic Transactions

- Direct client writes to `games`, `moves`, `game_players`, and `notification_events` are blocked.
- All moves and game actions (`join`, `offer_draw`, `accept_draw`, `decline_draw`, `resign`) execute inside `commit_chess_move` and `apply_game_action` Postgres functions using `SELECT ... FOR UPDATE` row locking and optimistic `version` checks to prevent concurrent-move race conditions.
- `notification_settings`, `notification_subscriptions`, `notification_events`, and `player_preferences` restrict access strictly to `(select auth.uid()) = player_id` (or `recipient_player_id`).

---

## Supabase Edge Functions (`supabase/functions/`)

- **`auth-username`**: Registers unique usernames (`register`) and logs in (`login`) via Supabase Auth without requiring email.
- **`create-game`**: Generates unique `WORLD-XXXX` room codes, records creator color (`w`, `b`, or random), and saves optional turn email subscriptions.
- **`submit-move`**: Authenticates the player, replays stored moves in `chess.js` to validate legality (including castling, en passant, promotion, checkmate, stalemate, threefold repetition, 50-move rule, insufficient material), commits atomically via `commit_chess_move`, and dispatches optional Resend emails without blocking gameplay.
- **`game-action`**: Executes `join`, `offer_draw`, `accept_draw`, `decline_draw`, and `resign` atomically.
- **`manage-notifications`**: Updates global and per-room optional email alert preferences.

---

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` (see `.env.example`):
   ```env
   VITE_SUPABASE_URL=https://mrpakuirpxdxhgwnrbvg.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Build for production or run unit tests:
   ```bash
   npm run build
   npm test
   ```

---

## Enabling Live Resend Email Delivery

The `submit-move` Edge Function sends turn notification emails via **Resend** (`https://api.resend.com/emails`) whenever `RESEND_API_KEY` is set in Supabase Edge Function secrets. Without that key, gameplay continues normally and events are logged as `skipped_unconfigured`.

To enable live emails:
1. Add `RESEND_API_KEY` in Supabase Dashboard → **Edge Functions → Secrets** (or via `create_edge_function_secret`).
2. Optionally set `RESEND_FROM_EMAIL` (e.g. `YOU vs THE WORLD CHESS <moves@yourdomain.com>`) and `APP_BASE_URL` (e.g. `https://your-production-domain.com` or `http://localhost:5173`).
