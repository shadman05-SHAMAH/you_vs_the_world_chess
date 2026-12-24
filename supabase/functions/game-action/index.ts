import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getEnvKeys() {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  try {
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (secretKeysRaw) {
      const parsed = JSON.parse(secretKeysRaw);
      if (parsed?.default) serviceKey = parsed.default;
    }
  } catch {
    // fallback
  }
  return { url, serviceKey };
}

const VALID_ACTIONS = new Set([
  "join",
  "offer_draw",
  "accept_draw",
  "decline_draw",
  "resign",
]);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return jsonResponse({ error: "Authentication required." }, 401);
    }

    const { url, serviceKey } = getEnvKeys();
    const supabaseAdmin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userData.user) {
      return jsonResponse({ error: "Invalid or expired session." }, 401);
    }

    const { data: profile, error: profileErr } = await supabaseAdmin
      .from("profiles")
      .select("id, username")
      .eq("id", userData.user.id)
      .single();

    if (profileErr || !profile) {
      return jsonResponse({ error: "Player profile not found." }, 404);
    }

    const body = await req.json();
    const gameId = typeof body?.gameId === "string" ? body.gameId : "";
    const action = typeof body?.action === "string" ? body.action : "";

    if (!gameId || !VALID_ACTIONS.has(action)) {
      return jsonResponse({ error: "Invalid gameId or action." }, 400);
    }

    const { data, error } = await supabaseAdmin.rpc("apply_game_action", {
      p_game_id: gameId,
      p_player_id: profile.id,
      p_player_username: profile.username,
      p_action: action,
    });

    if (error) {
      const msg = error.message ?? "Action failed.";
      if (msg.includes("MUST_PARTICIPATE_OR_BE_ON_TURN")) {
        return jsonResponse(
          { error: "Make a move or wait for The World's turn to offer draw or resign." },
          403,
        );
      }
      if (msg.includes("CANNOT_ACCEPT_OWN_DRAW_OFFER") || msg.includes("CANNOT_DECLINE_OWN_DRAW_OFFER")) {
        return jsonResponse({ error: "Waiting for the opposing side to respond." }, 403);
      }
      return jsonResponse({ error: msg }, 400);
    }

    return jsonResponse({ game: data.game });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Failed to run game action." },
      500,
    );
  }
});
