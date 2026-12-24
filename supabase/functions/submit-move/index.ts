import { createClient } from "npm:@supabase/supabase-js@2";
import { Chess } from "npm:chess.js@1.4.0";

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

function sanitizeBaseUrl(candidate: unknown): string {
  const fallback = Deno.env.get("APP_BASE_URL") ?? "http://localhost:5173";
  if (typeof candidate !== "string" || !candidate.trim()) return fallback;
  try {
    const u = new URL(candidate);
    if (u.protocol === "http:" || u.protocol === "https:") {
      return u.origin;
    }
  } catch {
    // ignore invalid URL
  }
  return fallback;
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
      return jsonResponse({ error: "Authentication required to make a move." }, 401);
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
    const from = typeof body?.from === "string" ? body.from.trim().toLowerCase() : "";
    const to = typeof body?.to === "string" ? body.to.trim().toLowerCase() : "";
    const promotion =
      typeof body?.promotion === "string" && ["q", "r", "b", "n"].includes(body.promotion)
        ? (body.promotion as "q" | "r" | "b" | "n")
        : undefined;
    const expectedVersion =
      typeof body?.expectedVersion === "number" ? body.expectedVersion : undefined;

    if (!gameId || !from || !to) {
      return jsonResponse({ error: "Missing gameId, from, or to square." }, 400);
    }

    // Load authoritative game + complete move history for repetition/50-move accuracy
    const { data: game, error: gameErr } = await supabaseAdmin
      .from("games")
      .select("*")
      .eq("id", gameId)
      .single();

    if (gameErr || !game) {
      return jsonResponse({ error: "Game not found." }, 404);
    }

    if (game.status !== "active") {
      return jsonResponse({ error: "This game has already ended." }, 409);
    }

    if (expectedVersion !== undefined && game.version !== expectedVersion) {
      return jsonResponse(
        { error: "Another player just moved! Syncing to the latest board." },
        409,
      );
    }

    // Verify turn ownership: creator plays creator_color; any other authenticated player plays the World side
    const isCreator = game.creator_id === profile.id;
    if (isCreator && game.turn !== game.creator_color) {
      return jsonResponse({ error: "It is The World's turn, not yours right now." }, 403);
    }
    if (!isCreator && game.turn === game.creator_color) {
      return jsonResponse(
        { error: `It is ${game.creator_username}'s turn right now.` },
        403,
      );
    }

    const { data: priorMoves, error: movesErr } = await supabaseAdmin
      .from("moves")
      .select("from_square, to_square, promotion")
      .eq("game_id", gameId)
      .order("ply", { ascending: true });

    if (movesErr) {
      return jsonResponse({ error: "Could not load authoritative move history." }, 500);
    }

    const chess = new Chess();
    for (const m of priorMoves ?? []) {
      const replayed = chess.move({
        from: m.from_square,
        to: m.to_square,
        promotion: m.promotion ?? undefined,
      });
      if (!replayed) {
        return jsonResponse({ error: "Corrupted move history on server." }, 500);
      }
    }

    const fenBefore = chess.fen();
    let resultMove;
    try {
      resultMove = chess.move({ from, to, promotion });
    } catch {
      return jsonResponse({ error: "Illegal chess move." }, 400);
    }

    if (!resultMove) {
      return jsonResponse({ error: "Illegal chess move." }, 400);
    }

    const fenAfter = chess.fen();
    const isCheck = chess.inCheck();
    const isCheckmate = chess.isCheckmate();
    let nextStatus = "active";
    let result: string | null = null;
    let winnerColor: string | null = null;

    if (isCheckmate) {
      nextStatus = "checkmate";
      winnerColor = resultMove.color;
      result = resultMove.color === "w" ? "1-0" : "0-1";
    } else if (chess.isStalemate()) {
      nextStatus = "stalemate";
      result = "1/2-1/2";
    } else if (chess.isThreefoldRepetition()) {
      nextStatus = "draw_repetition";
      result = "1/2-1/2";
    } else if (chess.isInsufficientMaterial()) {
      nextStatus = "draw_insufficient";
      result = "1/2-1/2";
    } else if (chess.isDraw()) {
      nextStatus = "draw_fifty_move";
      result = "1/2-1/2";
    }

    const uci = `${resultMove.from}${resultMove.to}${resultMove.promotion ?? ""}`;
    const nextTurn = chess.turn();
    const nextMoveCount = chess.moveNumber();

    const { data: committed, error: commitErr } = await supabaseAdmin.rpc("commit_chess_move", {
      p_game_id: game.id,
      p_expected_version: game.version,
      p_player_id: profile.id,
      p_player_username: profile.username,
      p_color: resultMove.color,
      p_piece: resultMove.piece,
      p_san: resultMove.san,
      p_uci: uci,
      p_from_square: resultMove.from,
      p_to_square: resultMove.to,
      p_promotion: resultMove.promotion ?? null,
      p_captured: resultMove.captured ?? null,
      p_flags: resultMove.flags ?? "",
      p_is_check: isCheck,
      p_is_checkmate: isCheckmate,
      p_fen_before: fenBefore,
      p_fen_after: fenAfter,
      p_next_turn: nextTurn,
      p_next_move_count: nextMoveCount,
      p_next_status: nextStatus,
      p_result: result,
      p_winner_color: winnerColor,
    });

    if (commitErr) {
      const msg = commitErr.message ?? "";
      if (msg.includes("CONCURRENT_MOVE")) {
        return jsonResponse(
          { error: "Another player just moved! Syncing to the latest position." },
          409,
        );
      }
      if (msg.includes("WRONG_TURN") || msg.includes("FORBIDDEN_SIDE")) {
        return jsonResponse({ error: "Not your turn to move." }, 403);
      }
      if (msg.includes("GAME_NOT_ACTIVE")) {
        return jsonResponse({ error: "This game has already finished." }, 409);
      }
      return jsonResponse({ error: msg || "Could not commit move." }, 400);
    }

    const committedGame = committed.game;
    const committedMove = committed.move;

    // Optional Resend email notifications (never fails gameplay)
    const notificationsSummary: Array<{ recipient: string; status: string }> = [];
    try {
      const { data: subs } = await supabaseAdmin
        .from("notification_subscriptions")
        .select("id, player_id, email, watch_side")
        .eq("game_id", game.id)
        .eq("enabled", true)
        .neq("player_id", profile.id);

      const eligibleSubs = (subs ?? []).filter(
        (sub) => sub.watch_side === nextTurn || sub.watch_side === "both",
      );

      if (eligibleSubs.length > 0) {
        const baseUrl = sanitizeBaseUrl(body?.appBaseUrl ?? req.headers.get("origin"));
        const gameUrl = `${baseUrl}/game/${committedGame.room_code}`;
        const resendApiKey = Deno.env.get("RESEND_API_KEY");
        const fromEmail =
          Deno.env.get("RESEND_FROM_EMAIL") ?? "YOU vs THE WORLD CHESS <onboarding@resend.dev>";

        for (const sub of eligibleSubs) {
          // Deduplicate strictly via UNIQUE(move_id, recipient_player_id)
          const { data: eventRow, error: eventInsertErr } = await supabaseAdmin
            .from("notification_events")
            .insert({
              game_id: committedGame.id,
              move_id: committedMove.id,
              subscription_id: sub.id,
              recipient_player_id: sub.player_id,
              recipient_email: sub.email,
              status: "pending",
              provider: "resend",
            })
            .select("id")
            .single();

          if (eventInsertErr || !eventRow) {
            continue;
          }

          if (!resendApiKey) {
            await supabaseAdmin
              .from("notification_events")
              .update({
                status: "skipped_unconfigured",
                error_message: "RESEND_API_KEY secret is not configured in Supabase.",
              })
              .eq("id", eventRow.id);
            notificationsSummary.push({ status: "skipped_unconfigured", recipient: sub.email });
            continue;
          }

          const isGameOver = committedGame.status !== "active";
          const subject = isGameOver
            ? `Game over (${committedGame.result})! ${committedGame.creator_username} vs The World`
            : `Your turn! ${committedGame.creator_username} vs The World`;

          const headline = isGameOver
            ? `${profile.username} played ${committedMove.san} (${committedGame.status.replaceAll("_", " ")}).`
            : `${profile.username} just made their move (${committedMove.san}).`;

          const callToAction = isGameOver
            ? "See the final board:"
            : "It's your turn to respond. The World is waiting.";

          const textBody = `${headline}\n\n${callToAction}\n\nYour game: ${committedGame.room_code}\nContinue playing: ${gameUrl}`;
          const htmlBody = `
            <div style="font-family:Inter,system-ui,sans-serif;background:#0b1020;color:#f8fafc;padding:28px;border-radius:12px;max-width:540px">
              <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#38bdf8;font-weight:700">YOU vs THE WORLD CHESS</div>
              <h2 style="margin:10px 0 8px;color:#ffffff">${subject}</h2>
              <p style="color:#cbd5e1;line-height:1.55">${headline}</p>
              <p style="color:#e2e8f0;font-weight:600">${callToAction}</p>
              <p style="color:#94a3b8;font-size:14px">Room code: <strong style="color:#ffffff">${committedGame.room_code}</strong></p>
              <a href="${gameUrl}" style="display:inline-block;margin-top:12px;padding:12px 20px;background:#38bdf8;color:#082f49;text-decoration:none;font-weight:700;border-radius:8px">Continue Playing</a>
            </div>
          `;

          try {
            const resendResp = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${resendApiKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: fromEmail,
                to: [sub.email],
                subject,
                text: textBody,
                html: htmlBody,
              }),
            });

            const resendJson = await resendResp.json().catch(() => ({}));

            if (resendResp.ok) {
              await supabaseAdmin
                .from("notification_events")
                .update({
                  status: "sent",
                  provider_message_id: resendJson?.id ?? null,
                  sent_at: new Date().toISOString(),
                })
                .eq("id", eventRow.id);
              notificationsSummary.push({ status: "sent", recipient: sub.email });
            } else {
              await supabaseAdmin
                .from("notification_events")
                .update({
                  status: "failed",
                  error_message: resendJson?.message ?? `HTTP ${resendResp.status}`,
                })
                .eq("id", eventRow.id);
              notificationsSummary.push({ status: "failed", recipient: sub.email });
            }
          } catch (sendErr) {
            await supabaseAdmin
              .from("notification_events")
              .update({
                status: "failed",
                error_message: sendErr instanceof Error ? sendErr.message : "Network error",
              })
              .eq("id", eventRow.id);
            notificationsSummary.push({ status: "failed", recipient: sub.email });
          }
        }
      }
    } catch {
      // Never block or fail chess gameplay due to notification issues
    }

    return jsonResponse({
      game: committedGame,
      move: committedMove,
      notificationsSummary,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Failed to submit move." },
      500,
    );
  }
});
