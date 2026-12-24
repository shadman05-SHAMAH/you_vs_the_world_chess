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

function generateRoomCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const num = 1000 + (arr[0] % 9000);
  return `WORLD-${num}`;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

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
    const preferredColor = body?.preferredColor ?? "random";
    const notificationEmail =
      typeof body?.notificationEmail === "string" ? body.notificationEmail.trim() : "";
    const enableNotifications = Boolean(body?.enableNotifications);

    let creatorColor: "w" | "b";
    if (preferredColor === "w" || preferredColor === "b") {
      creatorColor = preferredColor;
    } else {
      const rand = new Uint8Array(1);
      crypto.getRandomValues(rand);
      creatorColor = rand[0] % 2 === 0 ? "w" : "b";
    }

    if (enableNotifications && notificationEmail && !isValidEmail(notificationEmail)) {
      return jsonResponse({ error: "Please enter a valid notification email." }, 400);
    }

    let createdGame = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      const roomCode =
        attempt < 5
          ? generateRoomCode()
          : `WORLD-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

      const { data: game, error: insertErr } = await supabaseAdmin
        .from("games")
        .insert({
          room_code: roomCode,
          creator_id: profile.id,
          creator_username: profile.username,
          creator_color: creatorColor,
          status: "active",
          turn: "w",
        })
        .select("*")
        .single();

      if (!insertErr && game) {
        createdGame = game;
        break;
      }
      if (insertErr && insertErr.code !== "23505") {
        return jsonResponse({ error: insertErr.message }, 400);
      }
    }

    if (!createdGame) {
      return jsonResponse({ error: "Could not allocate a unique room code." }, 500);
    }

    await supabaseAdmin.from("game_players").insert({
      game_id: createdGame.id,
      player_id: profile.id,
      player_username: profile.username,
      role: "creator",
      sides_played: [],
      moves_played: 0,
    });

    // Subscribe creator if they provided an email (or have enabled global settings)
    let emailToUse = notificationEmail;
    let shouldEnable = enableNotifications && Boolean(emailToUse);

    if (!emailToUse) {
      const { data: globalSetting } = await supabaseAdmin
        .from("notification_settings")
        .select("email, enabled")
        .eq("player_id", profile.id)
        .maybeSingle();

      if (globalSetting?.enabled && globalSetting.email) {
        emailToUse = globalSetting.email;
        shouldEnable = true;
      }
    } else if (enableNotifications) {
      await supabaseAdmin.from("notification_settings").upsert({
        player_id: profile.id,
        email: emailToUse,
        enabled: true,
        updated_at: new Date().toISOString(),
      });
    }

    if (shouldEnable && emailToUse) {
      await supabaseAdmin.from("notification_subscriptions").upsert({
        game_id: createdGame.id,
        player_id: profile.id,
        email: emailToUse,
        enabled: true,
        watch_side: creatorColor,
        updated_at: new Date().toISOString(),
      });
    }

    return jsonResponse({ game: createdGame }, 201);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Failed to create game." },
      500,
    );
  }
});
