import { Chess, type Square } from "chess.js";
import type { ChessColor, GameRecord, MoveRecord, PieceType } from "../types/chess";

export const INITIAL_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const PIECE_VALUES: Record<Exclude<PieceType, "k">, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

export const PIECE_UNICODE: Record<ChessColor, Record<PieceType, string>> = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" },
};

export function getLegalMovesForSquare(fen: string, square: string): string[] {
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ square: square as Square, verbose: true });
    return Array.from(new Set(moves.map((m) => m.to)));
  } catch {
    return [];
  }
}

export function isPromotionMove(fen: string, from: string, to: string): boolean {
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ square: from as Square, verbose: true });
    return moves.some((m) => m.to === to && Boolean(m.promotion));
  } catch {
    return false;
  }
}

export function getBoardPiecesFromFen(fen: string): Array<{
  square: string;
  type: PieceType;
  color: ChessColor;
}> {
  const chess = new Chess(fen);
  const board = chess.board();
  const result: Array<{ square: string; type: PieceType; color: ChessColor }> = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (piece) {
        result.push({
          square: piece.square,
          type: piece.type,
          color: piece.color,
        });
      }
    }
  }
  return result;
}

export function getKingSquareInCheck(fen: string): string | null {
  try {
    const chess = new Chess(fen);
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === "k" && p.color === turn) {
          return p.square;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function computeCapturedPieces(moves: MoveRecord[]): {
  capturedByWhite: Array<Exclude<PieceType, "k">>;
  capturedByBlack: Array<Exclude<PieceType, "k">>;
  materialAdvantage: number; // positive = white ahead, negative = black ahead
} {
  const capturedByWhite: Array<Exclude<PieceType, "k">> = [];
  const capturedByBlack: Array<Exclude<PieceType, "k">> = [];
  let whitePoints = 0;
  let blackPoints = 0;

  for (const m of moves) {
    if (!m.captured) continue;
    if (m.color === "w") {
      capturedByWhite.push(m.captured);
      whitePoints += PIECE_VALUES[m.captured];
    } else {
      capturedByBlack.push(m.captured);
      blackPoints += PIECE_VALUES[m.captured];
    }
  }

  const order = { q: 0, r: 1, b: 2, n: 3, p: 4 };
  capturedByWhite.sort((a, b) => order[a] - order[b]);
  capturedByBlack.sort((a, b) => order[a] - order[b]);

  return {
    capturedByWhite,
    capturedByBlack,
    materialAdvantage: whitePoints - blackPoints,
  };
}

export function formatGameStatusText(game: GameRecord): string {
  switch (game.status) {
    case "active":
      return game.is_check ? "Check!" : "In Progress";
    case "checkmate":
      return `Checkmate! ${game.winner_color === "w" ? "White" : "Black"} wins`;
    case "stalemate":
      return "Draw by Stalemate";
    case "draw_repetition":
      return "Draw by Threefold Repetition";
    case "draw_fifty_move":
      return "Draw by Fifty-Move Rule";
    case "draw_insufficient":
      return "Draw by Insufficient Material";
    case "draw_agreement":
      return "Draw by Mutual Agreement";
    case "resigned":
      return `${game.resigned_color === "w" ? "White" : "Black"} resigned — ${
        game.winner_color === "w" ? "White" : "Black"
      } wins`;
  }
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const sec = Math.max(0, Math.floor(diffMs / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}
