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

    const playerId = userData.user.id;
    const body = await req.json();
    const action = body?.action;

    if (action === "update_global") {
      const email = typeof body?.email === "string" ? body.email.trim() : "";
      const enabled = Boolean(body?.enabled);

      if (enabled && !isValidEmail(email)) {
        return jsonResponse({ error: "Please enter a valid email address." }, 400);
      }

      const { data, error } = await supabaseAdmin
        .from("notification_settings")
        .upsert({
          player_id: playerId,
          email: email || null,
          enabled,
          updated_at: new Date().toISOString(),
        })
        .select("*")
        .single();

      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ settings: data });
    }

    if (action === "upsert_subscription") {
      const gameId = typeof body?.gameId === "string" ? body.gameId : "";
      const email = typeof body?.email === "string" ? body.email.trim() : "";
      const enabled = Boolean(body?.enabled);
      const watchSide = ["w", "b", "both"].includes(body?.watchSide)
        ? body.watchSide
        : "both";

      if (!gameId) {
        return jsonResponse({ error: "gameId is required." }, 400);
      }
      if (enabled && !isValidEmail(email)) {
        return jsonResponse({ error: "Valid email is required to enable notifications." }, 400);
      }

      if (!enabled && !email) {
        await supabaseAdmin
          .from("notification_subscriptions")
          .update({ enabled: false, updated_at: new Date().toISOString() })
          .eq("game_id", gameId)
          .eq("player_id", playerId);

        return jsonResponse({ subscription: null });
      }

      // Also save global email convenience default if user didn't have one
      if (email && isValidEmail(email)) {
        await supabaseAdmin.from("notification_settings").upsert({
          player_id: playerId,
          email,
          enabled: true,
          updated_at: new Date().toISOString(),
        });
      }

      const { data, error } = await supabaseAdmin
        .from("notification_subscriptions")
        .upsert(
          {
            game_id: gameId,
            player_id: playerId,
            email,
            enabled,
            watch_side: watchSide,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "game_id,player_id" },
        )
        .select("*")
        .single();

      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ subscription: data });
    }

    return jsonResponse({ error: "Unsupported action." }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Notification settings failed." },
      500,
    );
  }
});
