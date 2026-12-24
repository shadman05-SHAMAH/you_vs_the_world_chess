import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  Copy,
  Flag,
  Globe2,
  Handshake,
  Hourglass,
  LogIn,
  Sparkles,
} from "lucide-react";
import type {
  ChessColor,
  GameRecord,
  MoveRecord,
  NotificationSubscriptionRecord,
  Profile,
} from "../types/chess";
import {
  PIECE_UNICODE,
  computeCapturedPieces,
  formatGameStatusText,
} from "../lib/chessHelpers";
import { fetchMyNotificationState, saveGameSubscription } from "../lib/gameApi";

interface GameInfoPanelProps {
  game: GameRecord;
  moves: MoveRecord[];
  profile: Profile | null;
  playerSide: ChessColor | null;
  isPlayersTurn: boolean;
  justSubmittedMove: boolean;
  opponentJustMovedBanner: string | null;
  onRequireAuth: () => void;
  onGameAction: (
    action: "offer_draw" | "accept_draw" | "decline_draw" | "resign",
  ) => Promise<void>;
}

export const GameInfoPanel: React.FC<GameInfoPanelProps> = ({
  game,
  moves,
  profile,
  playerSide,
  isPlayersTurn,
  justSubmittedMove,
  opponentJustMovedBanner,
  onRequireAuth,
  onGameAction,
}) => {
  const [copied, setCopied] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Notification subscription state
  const [sub, setSub] = useState<NotificationSubscriptionRecord | null>(null);
  const [notifEmail, setNotifEmail] = useState("");
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [watchSide, setWatchSide] = useState<"w" | "b" | "both">("both");
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) {
      setSub(null);
      return;
    }
    const defaultSide: "w" | "b" | "both" =
      playerSide ?? (game.creator_color === "w" ? "b" : "w");

    fetchMyNotificationState(profile.id, game.id).then(({ settings, subscription }) => {
      if (subscription) {
        setSub(subscription);
        setNotifEmail(subscription.email);
        setNotifEnabled(subscription.enabled);
        setWatchSide(subscription.watch_side);
      } else {
        setSub(null);
        setNotifEmail(settings?.email ?? "");
        setNotifEnabled(false);
        setWatchSide(defaultSide);
      }
    });
  }, [profile, game.id, playerSide, game.creator_color]);

  const { capturedByWhite, capturedByBlack, materialAdvantage } =
    computeCapturedPieces(moves);

  const worldColor: ChessColor =
    playerSide ? (playerSide === "w" ? "b" : "w") : game.creator_color === "w" ? "b" : "w";
  const youColor: ChessColor =
    playerSide ?? (game.creator_color === "w" ? "b" : "w");

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/game/${game.room_code}`
      : `/game/${game.room_code}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAction = async (
    action: "offer_draw" | "accept_draw" | "decline_draw" | "resign",
  ) => {
    setActionError(null);
    setActionBusy(true);
    try {
      await onGameAction(action);
      setConfirmResign(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    setNotifMsg(null);
    setNotifSaving(true);
    try {
      const saved = await saveGameSubscription({
        gameId: game.id,
        email: notifEmail.trim(),
        enabled: notifEnabled,
        watchSide,
      });
      setSub(saved);
      setNotifMsg(
        notifEnabled
          ? "Turn email notifications enabled for this room."
          : "Notifications disabled for this room.",
      );
    } catch (err) {
      setNotifMsg(err instanceof Error ? err.message : "Failed to save notification setting.");
    } finally {
      setNotifSaving(false);
    }
  };

  const hasIncomingDrawOffer =
    game.status === "active" &&
    Boolean(game.draw_offer_color) &&
    Boolean(playerSide) &&
    game.draw_offer_color !== playerSide;

  const hasOutgoingDrawOffer =
    game.status === "active" &&
    Boolean(game.draw_offer_color) &&
    Boolean(playerSide) &&
    game.draw_offer_color === playerSide;

  return (
    <aside className="flex h-full flex-col gap-3.5">
      {/* Matchup Card: YOU vs THE WORLD */}
      <div className="rounded-2xl border border-white/10 bg-[#0a0a0d] p-4 backdrop-blur-md">
        <div className="flex items-center justify-between text-xs text-neutral-400">
          <span className="font-mono-code font-bold text-white">
            {game.room_code}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              game.status === "active"
                ? game.is_check
                  ? "bg-rose-500/20 text-rose-300"
                  : "bg-emerald-500/20 text-emerald-300"
                : "bg-amber-500/20 text-amber-300"
            }`}
          >
            {formatGameStatusText(game)}
          </span>
        </div>

        <div className="mt-3 space-y-2.5">
          {/* YOU row */}
          <div
            className={`flex items-center justify-between rounded-xl border p-3 ${
              game.status === "active" && game.turn === youColor
                ? "border-sky-400/70 bg-sky-500/10"
                : "border-white/10 bg-black/70"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="text-2xl leading-none">
                {youColor === "w" ? "♔" : "♚"}
              </span>
              <div>
                <div className="text-xs font-bold tracking-wider text-white uppercase">
                  YOU {profile ? `(${profile.username})` : "(Log in to play)"}
                </div>
                <div className="text-[11px] text-neutral-400">
                  Playing {youColor === "w" ? "White" : "Black"}
                  {profile?.id === game.creator_id ? " • Room Creator" : " • Challenger"}
                </div>
              </div>
            </div>
            {game.status === "active" && game.turn === youColor && (
              <span className="rounded-lg bg-white px-2 py-0.5 text-[10px] font-extrabold text-black uppercase">
                Turn
              </span>
            )}
          </div>

          {/* THE WORLD row */}
          <div
            className={`flex items-center justify-between rounded-xl border p-3 ${
              game.status === "active" && game.turn === worldColor
                ? "border-orange-400/70 bg-orange-500/10"
                : "border-white/10 bg-black/70"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Globe2 className="h-6 w-6 text-orange-300" />
              <div>
                <div className="text-xs font-bold tracking-wider text-orange-300 uppercase">
                  THE WORLD{" "}
                  {profile?.id !== game.creator_id
                    ? `(${game.creator_username})`
                    : ""}
                </div>
                <div className="text-[11px] text-neutral-400">
                  Playing {worldColor === "w" ? "White" : "Black"}
                  {game.last_move_by_username
                    ? ` • Last: @${game.last_move_by_username}`
                    : ""}
                </div>
              </div>
            </div>
            {game.status === "active" && game.turn === worldColor && (
              <span className="rounded-lg bg-orange-400 px-2 py-0.5 text-[10px] font-extrabold text-black uppercase">
                Turn
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Turn / Asynchronous Waiting State Card */}
      <div className="rounded-2xl border border-white/10 bg-[#0a0a0d] p-4 backdrop-blur-md">
        {!profile ? (
          <div className="space-y-3 text-center">
            <div className="text-sm font-bold text-white">
              Ready to step in against @{game.creator_username}?
            </div>
            <p className="text-xs text-neutral-400">
              Create a quick username &amp; password (no email needed) to play moves
              and attach your name to chess history.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-xs font-bold text-black hover:bg-neutral-200"
            >
              <LogIn className="h-4 w-4" />
              Log In / Create Username to Move
            </button>
          </div>
        ) : game.status !== "active" ? (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-center">
            <div className="font-display text-base font-bold text-amber-200">
              {formatGameStatusText(game)}
            </div>
            <div className="mt-1 text-xs text-amber-100/80">
              Final result: <span className="font-mono-code font-bold">{game.result}</span>
            </div>
          </div>
        ) : isPlayersTurn ? (
          <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
              <Sparkles className="h-4 w-4" />
              {game.is_check ? "Check! It's Your Turn!" : "Your Turn!"}
            </div>
            <p className="mt-1 text-xs text-emerald-100/80">
              {opponentJustMovedBanner ??
                "Drag or click a piece to make your move. No clock — take all the time you need."}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-white/15 bg-black p-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Hourglass className="h-4 w-4 animate-pulse text-neutral-300" />
              {justSubmittedMove
                ? "Move submitted. Waiting for the world."
                : "The World's Turn — Waiting"}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
              {justSubmittedMove
                ? "Your move has been saved permanently! Share this room link or close the browser and return anytime."
                : profile.id === game.creator_id
                  ? "Any player in the world can make the next move. Come back whenever you want."
                  : `Waiting for @${game.creator_username} to respond.`}
            </p>
          </div>
        )}
      </div>

      {/* Captured Pieces */}
      <div className="rounded-2xl border border-white/10 bg-[#0a0a0d] p-4 backdrop-blur-md">
        <h3 className="text-xs font-bold tracking-wider text-neutral-400 uppercase">
          Captured Material
        </h3>
        <div className="mt-2.5 space-y-2 text-xs">
          <div className="flex items-center justify-between rounded-lg bg-black/80 px-3 py-1.5">
            <span className="text-neutral-400">White took:</span>
            <span className="text-base tracking-wider text-neutral-100">
              {capturedByWhite.length
                ? capturedByWhite.map((p, i) => (
                    <span key={i}>{PIECE_UNICODE.b[p]}</span>
                  ))
                : "—"}
              {materialAdvantage > 0 && (
                <span className="ml-1.5 font-mono-code text-xs text-emerald-400">
                  +{materialAdvantage}
                </span>
              )}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-black/80 px-3 py-1.5">
            <span className="text-neutral-400">Black took:</span>
            <span className="text-base tracking-wider text-neutral-100">
              {capturedByBlack.length
                ? capturedByBlack.map((p, i) => (
                    <span key={i}>{PIECE_UNICODE.w[p]}</span>
                  ))
                : "—"}
              {materialAdvantage < 0 && (
                <span className="ml-1.5 font-mono-code text-xs text-emerald-400">
                  +{Math.abs(materialAdvantage)}
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Share & Game Controls */}
      <div className="rounded-2xl border border-white/10 bg-[#0a0a0d] p-4 space-y-3 backdrop-blur-md">
        <div>
          <label className="mb-1.5 block text-xs font-bold tracking-wider text-neutral-400 uppercase">
            Share Room Link
          </label>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={shareUrl}
              className="w-full rounded-xl border border-white/10 bg-black px-3 py-2 font-mono-code text-xs text-neutral-300 outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-neutral-900 px-3 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        {/* Incoming Draw Offer */}
        {hasIncomingDrawOffer && (
          <div className="rounded-xl border border-amber-400/50 bg-amber-500/15 p-3">
            <div className="text-xs font-bold text-amber-200">
              @{game.draw_offer_by_username} offered a draw!
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleAction("accept_draw")}
                className="rounded-lg bg-emerald-400 py-1.5 text-xs font-bold text-black"
              >
                Accept Draw
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleAction("decline_draw")}
                className="rounded-lg border border-white/15 bg-black py-1.5 text-xs font-semibold text-neutral-200"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {hasOutgoingDrawOffer && (
          <div className="rounded-xl border border-white/15 bg-black/80 p-2.5 text-xs text-neutral-300">
            Draw offer sent — waiting for the opposing side to respond.
          </div>
        )}

        {profile && game.status === "active" && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={actionBusy || Boolean(game.draw_offer_color)}
              onClick={() => handleAction("offer_draw")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-black py-2 text-xs font-semibold text-neutral-200 transition hover:border-amber-400/60 hover:text-amber-200 disabled:opacity-45"
            >
              <Handshake className="h-3.5 w-3.5" />
              Offer Draw
            </button>

            {!confirmResign ? (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setConfirmResign(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-black py-2 text-xs font-semibold text-rose-300 transition hover:border-rose-500/60 hover:bg-rose-500/10"
              >
                <Flag className="h-3.5 w-3.5" />
                Resign
              </button>
            ) : (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleAction("resign")}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-rose-500 py-2 text-xs font-bold text-white"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Confirm Resign
              </button>
            )}
          </div>
        )}

        {actionError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {actionError}
          </div>
        )}
      </div>

      {/* Email Turn Notifications */}
      <form
        onSubmit={handleSaveNotif}
        className="rounded-2xl border border-white/10 bg-[#0a0a0d] p-4 space-y-2.5 backdrop-blur-md"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-neutral-300 uppercase">
            {notifEnabled ? (
              <Bell className="h-3.5 w-3.5 text-white" />
            ) : (
              <BellOff className="h-3.5 w-3.5 text-neutral-500" />
            )}
            Turn Email Alerts
          </div>
          {sub?.enabled && (
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
              Active
            </span>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-300">
          <input
            type="checkbox"
            checked={notifEnabled}
            onChange={(e) => setNotifEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-black text-white"
          />
          Notify me by email when a move arrives
        </label>

        {notifEnabled && (
          <>
            <input
              type="email"
              required
              value={notifEmail}
              onChange={(e) => setNotifEmail(e.target.value)}
              placeholder="your-email@example.com"
              className="w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-xs text-white placeholder-neutral-500 outline-none focus:border-white/40"
            />
            <select
              value={watchSide}
              onChange={(e) => setWatchSide(e.target.value as "w" | "b" | "both")}
              className="w-full rounded-xl border border-white/15 bg-black px-3 py-2 text-xs text-neutral-200 outline-none focus:border-white/40"
            >
              <option value="w">When it&apos;s White&apos;s turn</option>
              <option value="b">When it&apos;s Black&apos;s turn</option>
              <option value="both">On every move (White &amp; Black)</option>
            </select>
          </>
        )}

        <button
          type="submit"
          disabled={notifSaving}
          className="w-full rounded-xl border border-white/15 bg-black py-2 text-xs font-semibold text-white transition hover:border-white/40"
        >
          {notifSaving ? "Saving..." : profile ? "Save Alert Preferences" : "Log In to Subscribe"}
        </button>

        {notifMsg && (
          <p className="text-[11px] text-neutral-400">{notifMsg}</p>
        )}
      </form>
    </aside>
  );
};
