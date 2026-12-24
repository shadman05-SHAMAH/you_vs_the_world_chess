-- Add covering indexes for optional foreign keys flagged by performance advisor
create index if not exists idx_games_last_move_by_id on public.games (last_move_by_id);
create index if not exists idx_games_draw_offer_by_id on public.games (draw_offer_by_id);
create index if not exists idx_games_resigned_by_id on public.games (resigned_by_id);
create index if not exists idx_notification_subs_player_id on public.notification_subscriptions (player_id);
create index if not exists idx_notification_events_subscription_id on public.notification_events (subscription_id);
