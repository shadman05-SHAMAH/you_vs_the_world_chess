import { invokeEdgeFunction, supabase } from "./supabase";
import type {
  GamePlayerRecord,
  GameRecord,
  MoveRecord,
  NotificationSettingsRecord,
  NotificationSubscriptionRecord,
  PromotionPiece,
} from "../types/chess";

export async function createGame(params: {
  preferredColor: "w" | "b" | "random";
  notificationEmail?: string;
  enableNotifications?: boolean;
}): Promise<GameRecord> {
  const res = await invokeEdgeFunction<{ game: GameRecord }>("create-game", params, {
    requireAuth: true,
  });
  return res.game;
}

export async function fetchGameBundle(roomCode: string): Promise<{
  game: GameRecord;
  moves: MoveRecord[];
  players: GamePlayerRecord[];
} | null> {
  const normalized = roomCode.trim().toUpperCase();
  const { data: game, error } = await supabase
    .from("games")
    .select("*")
    .eq("room_code", normalized)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!game) return null;

  const [{ data: moves, error: movesErr }, { data: players, error: playersErr }] =
    await Promise.all([
      supabase
        .from("moves")
        .select("*")
        .eq("game_id", game.id)
        .order("ply", { ascending: true }),
      supabase
        .from("game_players")
        .select("*")
        .eq("game_id", game.id)
        .order("moves_played", { ascending: false }),
    ]);

  if (movesErr) throw new Error(movesErr.message);
  if (playersErr) throw new Error(playersErr.message);

  return {
    game: game as GameRecord,
    moves: (moves ?? []) as MoveRecord[],
    players: (players ?? []) as GamePlayerRecord[],
  };
}

export async function fetchLobbyGames(): Promise<GameRecord[]> {
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(24);

  if (error) throw new Error(error.message);
  return (data ?? []) as GameRecord[];
}

export async function submitMove(params: {
  gameId: string;
  from: string;
  to: string;
  promotion?: PromotionPiece;
  expectedVersion: number;
}): Promise<{
  game: GameRecord;
  move: MoveRecord;
  notificationsSummary?: Array<{ recipient: string; status: string }>;
}> {
  return invokeEdgeFunction(
    "submit-move",
    {
      ...params,
      appBaseUrl: typeof window !== "undefined" ? window.location.origin : undefined,
    },
    { requireAuth: true },
  );
}

export async function runGameAction(
  gameId: string,
  action: "join" | "offer_draw" | "accept_draw" | "decline_draw" | "resign",
): Promise<GameRecord> {
  const res = await invokeEdgeFunction<{ game: GameRecord }>(
    "game-action",
    { gameId, action },
    { requireAuth: true },
  );
  return res.game;
}

export async function fetchMyNotificationState(
  playerId: string,
  gameId: string,
): Promise<{
  settings: NotificationSettingsRecord | null;
  subscription: NotificationSubscriptionRecord | null;
}> {
  const [{ data: settings }, { data: subscription }] = await Promise.all([
    supabase
      .from("notification_settings")
      .select("*")
      .eq("player_id", playerId)
      .maybeSingle(),
    supabase
      .from("notification_subscriptions")
      .select("*")
      .eq("game_id", gameId)
      .eq("player_id", playerId)
      .maybeSingle(),
  ]);

  return {
    settings: (settings as NotificationSettingsRecord) ?? null,
    subscription: (subscription as NotificationSubscriptionRecord) ?? null,
  };
}

export async function saveGameSubscription(params: {
  gameId: string;
  email: string;
  enabled: boolean;
  watchSide: "w" | "b" | "both";
}): Promise<NotificationSubscriptionRecord | null> {
  const res = await invokeEdgeFunction<{ subscription: NotificationSubscriptionRecord | null }>(
    "manage-notifications",
    {
      action: "upsert_subscription",
      ...params,
    },
    { requireAuth: true },
  );
  return res.subscription;
}
