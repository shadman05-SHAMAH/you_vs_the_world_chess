import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  History,
  Radio,
  Users,
} from "lucide-react";
import type { GamePlayerRecord, GameRecord, MoveRecord } from "../types/chess";
import { formatRelativeTime } from "../lib/chessHelpers";

interface MoveHistoryPanelProps {
  game: GameRecord;
  moves: MoveRecord[];
  players: GamePlayerRecord[];
  viewPly: number | null; // null = live latest position; 0 = initial board; >=1 = after ply N
  onSelectPly: (ply: number | null) => void;
}

export const MoveHistoryPanel: React.FC<MoveHistoryPanelProps> = ({
  game,
  moves,
  players,
  viewPly,
  onSelectPly,
}) => {
  const totalPlies = moves.length;
  const activePly = viewPly === null ? totalPlies : viewPly;
  const isViewingHistory = viewPly !== null && viewPly < totalPlies;

  const displayedMove =
    activePly > 0 ? moves[activePly - 1] ?? null : null;

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#0a0a0d] backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-neutral-300" />
          <h2 className="text-sm font-bold tracking-wide text-white">
            Move Attribution
          </h2>
        </div>
        <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 font-mono-code text-[11px] text-neutral-300">
          {totalPlies} {totalPlies === 1 ? "ply" : "plies"}
        </span>
      </div>

      {/* Prominent Last Move Banner */}
      <div className="border-b border-white/10 p-3.5">
        {displayedMove ? (
          <div
            className={`rounded-xl border p-3 ${
              displayedMove.color === "w"
                ? "border-sky-500/40 bg-sky-500/10"
                : "border-orange-500/40 bg-orange-500/10"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase">
              <span
                className={
                  displayedMove.color === "w" ? "text-sky-300" : "text-orange-300"
                }
              >
                {isViewingHistory ? `Move #${displayedMove.ply}` : "Last Move"} (
                {displayedMove.color === "w" ? "White • Blue" : "Black • Orange"})
              </span>
              <span className="text-neutral-400">
                {formatRelativeTime(displayedMove.created_at)}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="font-mono-code text-lg font-bold text-white">
                {displayedMove.move_number}
                {displayedMove.color === "w" ? ". " : "... "}
                {displayedMove.san}
              </span>
              <span className="font-mono-code text-xs text-neutral-300">
                {displayedMove.from_square} → {displayedMove.to_square}
              </span>
            </div>
            <div className="mt-1 text-xs text-neutral-300">
              Played by{" "}
              <span className="font-bold text-white">
                @{displayedMove.player_username}
              </span>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-black/70 p-3 text-xs text-neutral-400">
            {totalPlies === 0
              ? "Opening position — waiting for White's first move."
              : "Inspecting initial starting position (Ply 0)."}
          </div>
        )}

        {/* Historical Navigation Controls */}
        <div className="mt-2.5 flex items-center justify-between gap-1.5">
          <button
            type="button"
            disabled={activePly === 0}
            onClick={() => onSelectPly(0)}
            title="Start position"
            className="flex-1 rounded-lg border border-white/10 bg-black py-1.5 text-neutral-300 transition hover:border-white/30 hover:text-white disabled:opacity-35"
          >
            <ChevronsLeft className="mx-auto h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={activePly <= 0}
            onClick={() => onSelectPly(Math.max(0, activePly - 1))}
            title="Previous move"
            className="flex-1 rounded-lg border border-white/10 bg-black py-1.5 text-neutral-300 transition hover:border-white/30 hover:text-white disabled:opacity-35"
          >
            <ChevronLeft className="mx-auto h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!isViewingHistory && viewPly !== 0}
            onClick={() => {
              const next = activePly + 1;
              onSelectPly(next >= totalPlies ? null : next);
            }}
            title="Next move"
            className="flex-1 rounded-lg border border-white/10 bg-black py-1.5 text-neutral-300 transition hover:border-white/30 hover:text-white disabled:opacity-35"
          >
            <ChevronRight className="mx-auto h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={viewPly === null}
            onClick={() => onSelectPly(null)}
            title="Return to live position"
            className="flex-1 rounded-lg border border-white/10 bg-black py-1.5 text-neutral-300 transition hover:border-white/40 hover:text-white disabled:opacity-35"
          >
            <ChevronsRight className="mx-auto h-4 w-4" />
          </button>
        </div>

        {(isViewingHistory || (viewPly === 0 && totalPlies > 0)) && (
          <button
            type="button"
            onClick={() => onSelectPly(null)}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
          >
            <Radio className="h-3.5 w-3.5" />
            Return to Live Position
          </button>
        )}
      </div>

      {/* Move list */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5 max-h-[380px] lg:max-h-none">
        {moves.length === 0 ? (
          <div className="py-10 text-center text-xs text-neutral-500">
            No moves played yet. Make the opening move!
          </div>
        ) : (
          moves.map((m) => {
            const isSelected = activePly === m.ply;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectPly(m.ply === totalPlies ? null : m.ply)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                  isSelected
                    ? m.color === "w"
                      ? "border-sky-400 bg-sky-500/15"
                      : "border-orange-400 bg-orange-500/15"
                    : "border-white/10 bg-black/60 hover:border-white/25"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      m.color === "w" ? "bg-sky-400" : "bg-orange-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-xs font-bold text-white">
                        {m.move_number}
                        {m.color === "w" ? "." : "..."} {m.san}
                      </span>
                      <span className="font-mono-code text-[11px] text-neutral-400">
                        {m.from_square}→{m.to_square}
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-neutral-300">
                      @{m.player_username}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 flex items-center gap-1 text-[10px] text-neutral-500">
                  <Clock className="h-3 w-3" />
                  {formatRelativeTime(m.created_at)}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Contributors */}
      <div className="border-t border-white/10 p-3.5">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-neutral-400">
          <span className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-neutral-300" />
            Participants ({players.length})
          </span>
          <span className="text-[11px] font-mono-code">{game.room_code}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {players.map((p) => (
            <span
              key={p.id}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] ${
                p.role === "creator"
                  ? "border-white/25 bg-white/10 text-white"
                  : "border-white/10 bg-black text-neutral-300"
              }`}
            >
              @{p.player_username}
              <span className="text-neutral-500">({p.moves_played})</span>
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
};
