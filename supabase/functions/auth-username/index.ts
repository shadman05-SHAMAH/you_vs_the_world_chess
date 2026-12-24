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
    // Fallback to SUPABASE_SERVICE_ROLE_KEY
  }

  let publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  try {
    const pubKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    if (pubKeysRaw) {
      const parsed = JSON.parse(pubKeysRaw);
      if (parsed?.default) publicKey = parsed.default;
    }
  } catch {
    // Fallback to SUPABASE_ANON_KEY
  }

  return { url, serviceKey, publicKey };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const { action, username, password } = await req.json();
    const rawUsername = typeof username === "string" ? username.trim() : "";
    const rawPassword = typeof password === "string" ? password : "";

    if (!rawUsername || !/^[A-Za-z0-9_-]{3,24}$/.test(rawUsername)) {
      return jsonResponse(
        { error: "Username must be 3-24 characters using letters, numbers, _ or -." },
        400,
      );
    }
    if (!rawPassword || rawPassword.length < 6 || rawPassword.length > 128) {
      return jsonResponse({ error: "Password must be 6-128 characters." }, 400);
    }

    const { url, serviceKey, publicKey } = getEnvKeys();
    const supabaseAdmin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const supabasePublic = createClient(url, publicKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const usernameLower = rawUsername.toLowerCase();

    if (action === "register") {
      const { data: existing } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("username_lower", usernameLower)
        .maybeSingle();

      if (existing) {
        return jsonResponse({ error: "That username is already taken." }, 409);
      }

      const syntheticEmail = `u_${crypto.randomUUID().replaceAll("-", "")}@users.youvstheworld.local`;
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: syntheticEmail,
        password: rawPassword,
        email_confirm: true,
        user_metadata: { username: rawUsername },
      });

      if (createErr || !created.user) {
        return jsonResponse({ error: createErr?.message ?? "Failed to create account." }, 400);
      }

      const userId = created.user.id;

      const { error: profileErr } = await supabaseAdmin.from("profiles").insert({
        id: userId,
        username: rawUsername,
        username_lower: usernameLower,
      });

      if (profileErr) {
        await supabaseAdmin.auth.admin.deleteUser(userId);
        const isDuplicate = profileErr.code === "23505";
        return jsonResponse(
          { error: isDuplicate ? "That username is already taken." : profileErr.message },
          isDuplicate ? 409 : 400,
        );
      }

      const { error: credErr } = await supabaseAdmin.rpc("_internal_save_user_credential", {
        p_user_id: userId,
        p_synthetic_email: syntheticEmail,
      });

      if (credErr) {
        await supabaseAdmin.from("profiles").delete().eq("id", userId);
        await supabaseAdmin.auth.admin.deleteUser(userId);
        return jsonResponse({ error: "Failed to store account credentials." }, 500);
      }

      const { data: signInData, error: signInErr } =
        await supabasePublic.auth.signInWithPassword({
          email: syntheticEmail,
          password: rawPassword,
        });

      if (signInErr || !signInData.session) {
        return jsonResponse({ error: "Account created, please log in." }, 201);
      }

      return jsonResponse({
        session: signInData.session,
        user: signInData.user,
        profile: { id: userId, username: rawUsername, username_lower: usernameLower },
      });
    }

    if (action === "login") {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("id, username, username_lower")
        .eq("username_lower", usernameLower)
        .maybeSingle();

      if (!profile) {
        return jsonResponse({ error: "Invalid username or password." }, 401);
      }

      const { data: syntheticEmail, error: emailErr } = await supabaseAdmin.rpc(
        "_internal_get_synthetic_email",
        { p_user_id: profile.id },
      );

      if (emailErr || !syntheticEmail) {
        return jsonResponse({ error: "Invalid username or password." }, 401);
      }

      const { data: signInData, error: signInErr } =
        await supabasePublic.auth.signInWithPassword({
          email: syntheticEmail as string,
          password: rawPassword,
        });

      if (signInErr || !signInData.session) {
        return jsonResponse({ error: "Invalid username or password." }, 401);
      }

      return jsonResponse({
        session: signInData.session,
        user: signInData.user,
        profile,
      });
    }

    return jsonResponse({ error: "Unsupported action." }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Unexpected auth error." },
      500,
    );
  }
});
