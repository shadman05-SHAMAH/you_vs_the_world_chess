import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Clock3,
  Globe2,
  KeyRound,
  Palette,
  RefreshCw,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { HeroBoard3D } from "../components/HeroBoard3D";
import { useAuth } from "../context/AuthContext";
import { fetchLobbyGames } from "../lib/gameApi";
import { formatGameStatusText, formatRelativeTime } from "../lib/chessHelpers";
import type { GameRecord } from "../types/chess";

interface LandingPageProps {
  onOpenAuth: (mode?: "register" | "login") => void;
  onOpenCreate: () => void;
  onOpenCustomize: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  onOpenCreate,
  onOpenCustomize,
}) => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [roomInput, setRoomInput] = useState("");
  const [games, setGames] = useState<GameRecord[]>([]);
  const [loadingGames, setLoadingGames] = useState(true);

  const loadGames = async () => {
    setLoadingGames(true);
    try {
      const list = await fetchLobbyGames();
      setGames(list);
    } catch {
      // ignore initial empty/network errors
    } finally {
      setLoadingGames(false);
    }
  };

  useEffect(() => {
    loadGames();
  }, []);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomInput.trim();
    if (!cleaned) return;
    // Support pasting either full URL (/game/WORLD-1234) or bare room code (WORLD-1234)
    const match = cleaned.match(/(WORLD-[A-Z0-9]+)/i);
    const code = match ? match[1].toUpperCase() : cleaned.toUpperCase();
    navigate(`/game/${code}`);
  };

  return (
    <main className="relative overflow-hidden bg-[#030305]">
      {/* Subtle monochrome obsidian glow */}
      <div className="pointer-events-none absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-white/[0.04] blur-[140px]" />
      <div className="pointer-events-none absolute top-40 right-1/5 h-96 w-96 rounded-full bg-neutral-400/[0.03] blur-[140px]" />

      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:py-14">
        {/* Hero Split */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold tracking-wider text-neutral-300 uppercase">
              <Sparkles className="h-3.5 w-3.5 text-white" />
              One move at a time • Play whenever you want
            </div>

            <h1 className="font-display text-4xl leading-tight font-extrabold tracking-wide text-white sm:text-5xl lg:text-6xl">
              YOU <span className="text-neutral-500">vs</span> THE WORLD{" "}
              <span className="bg-gradient-to-r from-white via-neutral-200 to-neutral-500 bg-clip-text text-transparent">
                CHESS
              </span>
            </h1>

            <p className="text-lg font-medium text-neutral-300 sm:text-xl">
              &ldquo;Your move. Their move. Whenever.&rdquo;
            </p>

            <p className="max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-base">
              Create a room, play your move on a 3D chessboard packed with expressive
              funny-faced pieces, and leave whenever you like. Anyone in the world can
              step up to answer from the exact latest position—every single move carries
              the player&apos;s real username forever.
            </p>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenCreate}
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-extrabold text-black shadow-xl shadow-white/10 transition hover:scale-[1.02] hover:bg-neutral-200"
              >
                <Swords className="h-4 w-4" />
                Challenge the World
              </button>

              {!profile ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("register")}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-neutral-950 px-5 py-3.5 text-sm font-bold text-white transition hover:border-white/40"
                  >
                    Create Username
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black px-4 py-3.5 text-sm font-semibold text-neutral-300 transition hover:border-white/25 hover:text-white"
                  >
                    <KeyRound className="h-4 w-4 text-neutral-300" />
                    Log In
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenCustomize}
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-neutral-950 px-5 py-3.5 text-sm font-semibold text-neutral-200 transition hover:border-white/40 hover:text-white"
                >
                  <Palette className="h-4 w-4 text-neutral-300" />
                  Customize Board &amp; Faces
                </button>
              )}
            </div>

            {/* Join by Room Code */}
            <form
              onSubmit={handleJoinSubmit}
              className="flex max-w-md flex-col gap-2 rounded-2xl border border-white/10 bg-neutral-950/90 p-3 sm:flex-row"
            >
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="Enter Room Code (e.g. WORLD-4821)"
                className="flex-1 rounded-xl border border-white/10 bg-black px-3.5 py-2.5 font-mono-code text-sm text-white placeholder-neutral-500 outline-none focus:border-white/40"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-black transition hover:bg-neutral-200"
              >
                Join Game
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* 3D Hero Chessboard Preview */}
          <div className="h-[420px] sm:h-[470px] lg:col-span-6">
            <HeroBoard3D />
          </div>
        </section>

        {/* How Asynchronous Chess Works */}
        <section className="mt-14 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: <Clock3 className="h-5 w-5 text-white" />,
              title: "No Clocks, No Simultaneous Lobby",
              desc: "Make your move and close the browser. Minutes, hours, or days later, return right where you left off—zero forfeits.",
            },
            {
              icon: <Users className="h-5 w-5 text-neutral-200" />,
              title: "Open to the Entire World",
              desc: "Your game isn't locked to one opponent. Any registered player can step in on The World's turn—every move credits who played it.",
            },
            {
              icon: <Globe2 className="h-5 w-5 text-neutral-300" />,
              title: "Instant Return & Email Alerts",
              desc: "Optionally add an email to be notified when The World responds, or watch live updates via Realtime if both sides are online.",
            },
          ].map((card) => (
            <div
              key={card.title}
              className="rounded-2xl border border-white/10 bg-[#0a0a0d] p-5 backdrop-blur-sm"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-black">
                {card.icon}
              </div>
              <h3 className="mt-3 text-base font-bold text-white">{card.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">
                {card.desc}
              </p>
            </div>
          ))}
        </section>

        {/* Active World Challenges Feed */}
        <section className="mt-14">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Active World Rooms
              </h2>
              <p className="text-sm text-neutral-400">
                Jump into any public game waiting for a move, or inspect recent battles.
              </p>
            </div>
            <button
              type="button"
              onClick={loadGames}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-xs font-semibold text-neutral-300 hover:border-white/30 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingGames ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {loadingGames ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-32 animate-pulse rounded-2xl border border-white/10 bg-neutral-950"
                />
              ))}
            </div>
          ) : games.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#0a0a0d] p-10 text-center">
              <p className="text-sm text-neutral-400">
                No rooms created yet. Be the first protagonist!
              </p>
              <button
                type="button"
                onClick={onOpenCreate}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-black"
              >
                <Swords className="h-4 w-4" />
                Challenge the World
              </button>
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {games.map((g) => {
                const isWorldTurn = g.status === "active" && g.turn !== g.creator_color;
                const isCreator = profile?.id === g.creator_id;
                const canMoveNow =
                  g.status === "active" &&
                  ((isCreator && g.turn === g.creator_color) ||
                    (!isCreator && g.turn !== g.creator_color));

                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => navigate(`/game/${g.room_code}`)}
                    className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0a0a0d] p-4 text-left transition hover:border-white/30 hover:bg-neutral-950"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code text-xs font-bold text-neutral-200">
                        {g.room_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          g.status !== "active"
                            ? "bg-amber-500/15 text-amber-300"
                            : canMoveNow
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-neutral-900 text-neutral-400"
                        }`}
                      >
                        {g.status !== "active"
                          ? formatGameStatusText(g)
                          : isWorldTurn
                            ? "World's Turn"
                            : `@${g.creator_username}'s Turn`}
                      </span>
                    </div>

                    <div className="mt-3">
                      <div className="text-sm font-bold text-white">
                        @{g.creator_username} ({g.creator_color === "w" ? "White" : "Black"}) vs
                        The World
                      </div>
                      <div className="mt-1 text-xs text-neutral-400">
                        {g.last_move_san
                          ? `Last: ${g.last_move_san} by @${g.last_move_by_username}`
                          : "Opening position"}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-neutral-400">
                      <span>{g.ply_count} plies played</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-white transition group-hover:translate-x-0.5">
                        {formatRelativeTime(g.updated_at)}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
