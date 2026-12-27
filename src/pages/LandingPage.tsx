import React, { useEffect, useRef, useState } from "react";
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
  const [introComplete, setIntroComplete] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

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

  const finishIntro = () => {
    const video = heroVideoRef.current;
    if (video && Number.isFinite(video.duration) && video.duration > 0) {
      video.pause();
      video.currentTime = video.duration;
    }
    setIntroComplete(true);
  };

  useEffect(() => {
    if (introComplete) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionPreference.matches) {
      setIntroComplete(true);
      return;
    }

    const timeoutId = window.setTimeout(finishIntro, 7800);
    const handleMotionPreference = (event: MediaQueryListEvent) => {
      if (event.matches) {
        window.clearTimeout(timeoutId);
        setIntroComplete(true);
      }
    };

    motionPreference.addEventListener("change", handleMotionPreference);
    return () => {
      window.clearTimeout(timeoutId);
      motionPreference.removeEventListener("change", handleMotionPreference);
    };
  }, [introComplete]);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomInput.trim();
    if (!cleaned) return;
    // Support pasting either full URL (/game/WORLD-1234) or bare room code (WORLD-1234)
    const match = cleaned.match(/(WORLD-[A-Z0-9]+)/i);
    const code = match ? match[1].toUpperCase() : cleaned.toUpperCase();
    navigate("/game/" + code);
  };

  return (
    <main className="landing-page">
      <section className={"hero-stage " + (introComplete ? "is-ready" : "is-intro")}>
        <video
          ref={heroVideoRef}
          className="hero-video"
          autoPlay={!introComplete}
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          onEnded={finishIntro}
          onLoadedMetadata={(event) => {
            if (introComplete && Number.isFinite(event.currentTarget.duration)) {
              event.currentTarget.pause();
              event.currentTarget.currentTime = event.currentTarget.duration;
            }
          }}
        >
          <source src="/assets/chess-clash.mp4" type="video/mp4" />
        </video>
        <div className="hero-vignette" aria-hidden="true" />
        <div className="hero-edge-tint" aria-hidden="true" />

        {!introComplete && (
          <button type="button" className="skip-intro" onClick={finishIntro}>
            Skip Intro
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <div className="hero-shell">
          <div className="hero-copy" aria-hidden={!introComplete}>
            <div className="hero-kicker hero-reveal">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>One move at a time · Play whenever you want</span>
            </div>

            <h1 className="hero-title hero-reveal">
              YOU <span className="hero-vs">vs</span> THE WORLD{" "}
              <span className="hero-title-last">CHESS</span>
            </h1>

            <p className="hero-subtitle hero-reveal">
              &ldquo;Your move. Their move. Whenever.&rdquo;
            </p>

            <p className="hero-description hero-reveal">
              Create a room, play your move on a 3D chessboard packed with expressive
              funny-faced pieces, and leave whenever you like. Anyone in the world can
              step up to answer from the exact latest position—every single move carries
              the player&apos;s real username forever.
            </p>

            <div className="hero-actions hero-reveal">
              <button type="button" onClick={onOpenCreate} className="button-primary">
                <Swords className="h-4 w-4" aria-hidden="true" />
                Challenge the World
              </button>

              {!profile ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("register")}
                    className="button-secondary"
                  >
                    Create Username
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="button-quiet"
                  >
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    Log In
                  </button>
                </>
              ) : (
                <button type="button" onClick={onOpenCustomize} className="button-secondary">
                  <Palette className="h-4 w-4" aria-hidden="true" />
                  Customize Board &amp; Faces
                </button>
              )}
            </div>

            <form onSubmit={handleJoinSubmit} className="hero-joinbar hero-reveal">
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="Enter Room Code (e.g. WORLD-4821)"
                aria-label="Room code"
                className="room-code-input"
              />
              <button type="submit" className="button-join">
                Join Game
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="hero-board-dock">
            <HeroBoard3D />
          </div>
        </div>
      </section>

      <div className="landing-content">
        <section className="feature-section">
          <div className="section-heading">
            <p className="section-marker">01 / THE FORMAT</p>
            <h2>Chess on the world&apos;s time</h2>
          </div>

          <div className="feature-grid">
            {[
              {
                icon: <Clock3 className="h-5 w-5" aria-hidden="true" />,
                title: "No Clocks, No Simultaneous Lobby",
                desc: "Make your move and close the browser. Minutes, hours, or days later, return right where you left off—zero forfeits.",
              },
              {
                icon: <Users className="h-5 w-5" aria-hidden="true" />,
                title: "Open to the Entire World",
                desc: "Your game isn't locked to one opponent. Any registered player can step in on The World's turn—every move credits who played it.",
              },
              {
                icon: <Globe2 className="h-5 w-5" aria-hidden="true" />,
                title: "Instant Return & Email Alerts",
                desc: "Optionally add an email to be notified when The World responds, or watch live updates via Realtime if both sides are online.",
              },
            ].map((card) => (
              <article key={card.title} className="feature-card">
                <div className="feature-icon">{card.icon}</div>
                <h3>{card.title}</h3>
                <p>{card.desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="rooms-section">
          <div className="rooms-heading">
            <div>
              <p className="section-marker">02 / LIVE LOBBY</p>
              <h2>Active World Rooms</h2>
              <p className="section-description">
                Jump into any public game waiting for a move, or inspect recent battles.
              </p>
            </div>
            <button type="button" onClick={loadGames} className="button-refresh">
              <RefreshCw className={"h-3.5 w-3.5 " + (loadingGames ? "is-spinning" : "")} />
              Refresh
            </button>
          </div>

          {loadingGames ? (
            <div className="room-grid" aria-label="Loading active rooms">
              {[0, 1, 2].map((i) => (
                <div key={i} className="room-skeleton" />
              ))}
            </div>
          ) : games.length === 0 ? (
            <div className="rooms-empty">
              <p>No rooms created yet. Be the first protagonist.</p>
              <button type="button" onClick={onOpenCreate} className="button-primary">
                <Swords className="h-4 w-4" aria-hidden="true" />
                Challenge the World
              </button>
            </div>
          ) : (
            <div className="room-grid">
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
                    onClick={() => navigate("/game/" + g.room_code)}
                    className={
                      "room-card " +
                      (g.status === "active" ? "is-active" : "is-finished")
                    }
                  >
                    <div className="room-card-top">
                      <span className="room-code">{g.room_code}</span>
                      <span
                        className={
                          "room-status " +
                          (g.status !== "active"
                            ? "is-finished"
                            : isWorldTurn
                              ? "is-world-turn"
                              : canMoveNow
                                ? "is-current-turn"
                                : "is-waiting")
                        }
                      >
                        {g.status !== "active"
                          ? formatGameStatusText(g)
                          : isWorldTurn
                            ? "World's Turn"
                            : "@" + g.creator_username + "'s Turn"}
                      </span>
                    </div>

                    <div className="room-card-body">
                      <div className="room-matchup">
                        @{g.creator_username} (
                        {g.creator_color === "w" ? "White" : "Black"}) vs The World
                      </div>
                      <div className="room-last-move">
                        {g.last_move_san
                          ? "Last: " +
                            g.last_move_san +
                            " by @" +
                            g.last_move_by_username
                          : "Opening position"}
                      </div>
                    </div>

                    <div className="room-card-footer">
                      <span>{g.ply_count} plies played</span>
                      <span className="room-time">
                        {formatRelativeTime(g.updated_at)}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
