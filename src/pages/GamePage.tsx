import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  Palette,
  RefreshCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ChessBoard3D } from "../components/ChessBoard3D";
import { MoveHistoryPanel } from "../components/MoveHistoryPanel";
import { GameInfoPanel } from "../components/GameInfoPanel";
import { PromotionModal } from "../components/PromotionModal";
import { useAuth } from "../context/AuthContext";
import {
  fetchGameBundle,
  runGameAction,
  submitMove,
} from "../lib/gameApi";
import {
  INITIAL_FEN,
  isPromotionMove,
} from "../lib/chessHelpers";
import {
  playCaptureSound,
  playCastleSound,
  playCheckSound,
  playGameOverSound,
  playMoveSound,
  playSelectSound,
} from "../lib/sound";
import { supabase } from "../lib/supabase";
import type {
  CameraAngleId,
  ChessColor,
  GamePlayerRecord,
  GameRecord,
  MoveRecord,
  PromotionPiece,
} from "../types/chess";

interface GamePageProps {
  onOpenAuth: (mode?: "register" | "login", reason?: string) => void;
  onOpenCustomize: () => void;
}

export const GamePage: React.FC<GamePageProps> = ({
  onOpenAuth,
  onOpenCustomize,
}) => {
  const { roomCode = "" } = useParams<{ roomCode: string }>();
  const { profile, preferences, updatePreferences } = useAuth();

  const [game, setGame] = useState<GameRecord | null>(null);
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [players, setPlayers] = useState<GamePlayerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [viewPly, setViewPly] = useState<number | null>(null);
  const [submittingMove, setSubmittingMove] = useState(false);
  const [justSubmittedMove, setJustSubmittedMove] = useState(false);
  const [opponentJustMovedBanner, setOpponentJustMovedBanner] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
  } | null>(null);

  const lastKnownPlyRef = useRef<number>(0);

  const loadGame = useCallback(async () => {
    try {
      const bundle = await fetchGameBundle(roomCode);
      if (!bundle) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setNotFound(false);
      setGame(bundle.game);
      setMoves(bundle.moves);
      setPlayers(bundle.players);
      lastKnownPlyRef.current = bundle.game.ply_count;
      setLoading(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load room.");
      setLoading(false);
    }
  }, [roomCode]);

  useEffect(() => {
    setLoading(true);
    setViewPly(null);
    setJustSubmittedMove(false);
    setOpponentJustMovedBanner(null);
    loadGame();
  }, [loadGame]);

  // Record authenticated player joining the room
  useEffect(() => {
    if (!game?.id || !profile) return;
    runGameAction(game.id, "join").catch(() => {});
  }, [game?.id, profile?.id]);

  // Realtime subscription to games, moves, and game_players
  useEffect(() => {
    if (!game?.id) return;

    const channel = supabase
      .channel(`room-${game.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "games",
          filter: `id=eq.${game.id}`,
        },
        (payload) => {
          const updated = payload.new as GameRecord;
          setGame(updated);
          if (updated.ply_count > lastKnownPlyRef.current) {
            lastKnownPlyRef.current = updated.ply_count;
            if (updated.last_move_by_id && updated.last_move_by_id !== profile?.id) {
              setJustSubmittedMove(false);
              setOpponentJustMovedBanner(
                `@${updated.last_move_by_username} just played ${updated.last_move_san}! Your turn to respond.`,
              );
              if (updated.status !== "active") {
                playGameOverSound(preferences.soundEnabled);
              } else if (updated.is_check) {
                playCheckSound(preferences.soundEnabled);
              } else {
                playMoveSound(preferences.soundEnabled);
              }
            }
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "moves",
          filter: `game_id=eq.${game.id}`,
        },
        (payload) => {
          const newMove = payload.new as MoveRecord;
          setMoves((prev) => {
            if (prev.some((m) => m.id === newMove.id)) return prev;
            return [...prev, newMove].sort((a, b) => a.ply - b.ply);
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "game_players",
          filter: `game_id=eq.${game.id}`,
        },
        () => {
          fetchGameBundle(roomCode).then((bundle) => {
            if (bundle) setPlayers(bundle.players);
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [game?.id, profile?.id, preferences.soundEnabled, roomCode]);

  const playerSide: ChessColor | null = useMemo(() => {
    if (!game || !profile) return null;
    if (profile.id === game.creator_id) return game.creator_color;
    return game.creator_color === "w" ? "b" : "w";
  }, [game, profile]);

  const isPlayersTurn = useMemo(() => {
    if (!game || !playerSide) return false;
    return game.status === "active" && game.turn === playerSide;
  }, [game, playerSide]);

  const isViewingHistory = viewPly !== null && viewPly < moves.length;

  const displayedFen = useMemo(() => {
    if (!game) return INITIAL_FEN;
    if (viewPly === null) return game.fen;
    if (viewPly === 0) return INITIAL_FEN;
    return moves[viewPly - 1]?.fen_after ?? game.fen;
  }, [game, moves, viewPly]);

  const displayedLastMove = useMemo(() => {
    if (!game) return null;
    if (viewPly === 0) return null;
    const targetMove =
      viewPly !== null ? moves[viewPly - 1] : moves[moves.length - 1];
    if (targetMove) {
      return {
        from: targetMove.from_square,
        to: targetMove.to_square,
        color: targetMove.color,
      };
    }
    if (game.last_move_from && game.last_move_to && game.last_move_color) {
      return {
        from: game.last_move_from,
        to: game.last_move_to,
        color: game.last_move_color,
      };
    }
    return null;
  }, [game, moves, viewPly]);

  const executeMove = async (
    from: string,
    to: string,
    promotion?: PromotionPiece,
  ) => {
    if (!game) return;
    setErrorBanner(null);
    setSubmittingMove(true);

    try {
      const res = await submitMove({
        gameId: game.id,
        from,
        to,
        promotion,
        expectedVersion: game.version,
      });

      lastKnownPlyRef.current = res.game.ply_count;
      setGame(res.game);
      setMoves((prev) => {
        if (prev.some((m) => m.id === res.move.id)) return prev;
        return [...prev, res.move].sort((a, b) => a.ply - b.ply);
      });
      setViewPly(null);
      setJustSubmittedMove(true);
      setOpponentJustMovedBanner(null);

      // Refresh participant stats
      fetchGameBundle(roomCode).then((bundle) => {
        if (bundle) setPlayers(bundle.players);
      });

      if (res.game.status !== "active") {
        playGameOverSound(preferences.soundEnabled);
      } else if (res.move.is_check) {
        playCheckSound(preferences.soundEnabled);
      } else if (res.move.flags.includes("k") || res.move.flags.includes("q")) {
        playCastleSound(preferences.soundEnabled);
      } else if (res.move.captured) {
        playCaptureSound(preferences.soundEnabled);
      } else {
        playMoveSound(preferences.soundEnabled);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Could not submit move.");
      await loadGame();
    } finally {
      setSubmittingMove(false);
    }
  };

  const handleAttemptMove = (from: string, to: string) => {
    if (!game || !profile) {
      onOpenAuth("register", "Sign in or create a username to make your move.");
      return;
    }
    if (isViewingHistory || (viewPly === 0 && moves.length > 0)) {
      setViewPly(null);
      return;
    }
    if (!isPlayersTurn || submittingMove) return;

    if (isPromotionMove(game.fen, from, to)) {
      setPendingPromotion({ from, to });
      return;
    }
    executeMove(from, to);
  };

  const handleGameAction = async (
    action: "offer_draw" | "accept_draw" | "decline_draw" | "resign",
  ) => {
    if (!game) return;
    const updated = await runGameAction(game.id, action);
    setGame(updated);
    if (updated.status !== "active") {
      playGameOverSound(preferences.soundEnabled);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-white border-t-transparent" />
          <p className="mt-3 text-sm text-neutral-400">Loading 3D Chess Arena...</p>
        </div>
      </div>
    );
  }

  if (notFound || !game) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-white">Room Not Found</h1>
        <p className="mt-2 text-sm text-neutral-400">
          We couldn&apos;t find room code <span className="font-mono-code text-white">{roomCode}</span>.
          Double-check the link or create a new challenge!
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-black"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
      </div>
    );
  }

  const cameraPerspective: ChessColor =
    playerSide ?? (game.creator_color === "w" ? "b" : "w");

  return (
    <main className="mx-auto max-w-[1640px] px-3 py-4 sm:px-5">
      {/* Top Utility Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0a0a0d] px-3 py-1.5 text-xs font-semibold text-neutral-300 hover:border-white/30 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Rooms
          </Link>
          <span className="font-mono-code rounded-xl border border-white/15 bg-neutral-950 px-3 py-1.5 text-xs font-bold text-white">
            {game.room_code}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0a0a0d] p-1">
            <Camera className="ml-1.5 h-3.5 w-3.5 text-neutral-400" />
            {(
              [
                { id: "auto", label: "Auto" },
                { id: "white", label: "White" },
                { id: "black", label: "Black" },
                { id: "top", label: "Top" },
              ] as Array<{ id: CameraAngleId; label: string }>
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => updatePreferences({ cameraAngle: cam.id })}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                  preferences.cameraAngle === cam.id
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              updatePreferences({ soundEnabled: !preferences.soundEnabled })
            }
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0a0a0d] px-2.5 py-1.5 text-xs text-neutral-300 hover:text-white"
            title="Toggle sound"
          >
            {preferences.soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-neutral-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCustomize}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0a0a0d] px-3 py-1.5 text-xs font-semibold text-neutral-200 hover:border-white/30"
          >
            <Palette className="h-3.5 w-3.5 text-neutral-300" />
            Studio
          </button>

          <button
            type="button"
            onClick={loadGame}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0a0a0d] px-2.5 py-1.5 text-xs text-neutral-300 hover:text-white"
            title="Sync latest state"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {errorBanner && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-medium text-rose-200">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="ml-3 text-rose-300 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-Column Game Arena */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Panel: Move History & Historical Navigation */}
        <div className="order-2 lg:order-1 lg:col-span-3 lg:h-[calc(100vh-145px)]">
          <MoveHistoryPanel
            game={game}
            moves={moves}
            players={players}
            viewPly={viewPly}
            onSelectPly={setViewPly}
          />
        </div>

        {/* Center: 3D Chessboard */}
        <div className="order-1 lg:order-2 lg:col-span-6">
          <div className="relative h-[460px] sm:h-[560px] lg:h-[calc(100vh-145px)]">
            <ChessBoard3D
              fen={displayedFen}
              canInteract={
                isPlayersTurn &&
                !isViewingHistory &&
                !(viewPly === 0 && moves.length > 0) &&
                !submittingMove
              }
              allowedColor={playerSide}
              playerPerspective={cameraPerspective}
              lastMove={displayedLastMove}
              preferences={preferences}
              onAttemptMove={handleAttemptMove}
              onSelectSound={() => playSelectSound(preferences.soundEnabled)}
            />

            {/* Floating Board Overlay Badges */}
            {submittingMove && (
              <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full border border-white/25 bg-black/90 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
                Validating &amp; saving move...
              </div>
            )}

            {(isViewingHistory || (viewPly === 0 && moves.length > 0)) && (
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full border border-amber-400/50 bg-black/90 px-4 py-1.5 text-xs font-semibold text-amber-200 shadow-lg">
                <span>Viewing History (Read-Only)</span>
                <button
                  type="button"
                  onClick={() => setViewPly(null)}
                  className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-black"
                >
                  Back to Live
                </button>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-xl border border-white/10 bg-black/80 px-3 py-1.5 text-[11px] text-neutral-400 backdrop-blur-sm sm:block">
              Drag piece or click squares to move • Drag empty space to orbit • Scroll to zoom
            </div>
          </div>
        </div>

        {/* Right Panel: Player Status, Controls & Notifications */}
        <div className="order-3 lg:col-span-3 lg:overflow-y-auto lg:max-h-[calc(100vh-145px)]">
          <GameInfoPanel
            game={game}
            moves={moves}
            profile={profile}
            playerSide={playerSide}
            isPlayersTurn={isPlayersTurn}
            justSubmittedMove={justSubmittedMove}
            opponentJustMovedBanner={opponentJustMovedBanner}
            onRequireAuth={() =>
              onOpenAuth("register", "Create a quick username or log in to make a move.")
            }
            onGameAction={handleGameAction}
          />
        </div>
      </div>

      <PromotionModal
        open={Boolean(pendingPromotion)}
        color={playerSide ?? "w"}
        onSelect={(piece) => {
          if (!pendingPromotion) return;
          const { from, to } = pendingPromotion;
          setPendingPromotion(null);
          executeMove(from, to, piece);
        }}
        onCancel={() => setPendingPromotion(null)}
      />
    </main>
  );
};
