import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  INITIAL_FEN,
  computeCapturedPieces,
  getBoardPiecesFromFen,
  getKingSquareInCheck,
  getLegalMovesForSquare,
  isPromotionMove,
} from "../chessHelpers";
import type { MoveRecord } from "../../types/chess";

describe("chessHelpers", () => {
  it("computes legal moves from initial position", () => {
    const e2Moves = getLegalMovesForSquare(INITIAL_FEN, "e2");
    expect(e2Moves).toEqual(expect.arrayContaining(["e3", "e4"]));
    expect(e2Moves).toHaveLength(2);
  });

  it("detects pawn promotion squares accurately", () => {
    const promoFen = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
    expect(isPromotionMove(promoFen, "a7", "a8")).toBe(true);
    expect(isPromotionMove(INITIAL_FEN, "e2", "e4")).toBe(false);
  });

  it("detects king square in check", () => {
    const chess = new Chess();
    chess.move("e4");
    chess.move("e5");
    chess.move("Qh5");
    chess.move("Nc6");
    chess.move("Bc4");
    chess.move("Nf6");
    chess.move("Qxf7");
    expect(getKingSquareInCheck(chess.fen())).toBe("e8");
  });

  it("computes captured material and advantage", () => {
    const mockMoves: Array<Pick<MoveRecord, "color" | "captured">> = [
      { color: "w", captured: "p" },
      { color: "w", captured: "n" },
      { color: "b", captured: "p" },
    ];
    const res = computeCapturedPieces(mockMoves as MoveRecord[]);
    expect(res.capturedByWhite).toEqual(["n", "p"]);
    expect(res.capturedByBlack).toEqual(["p"]);
    expect(res.materialAdvantage).toBe(3);
  });

  it("parses all 32 starting pieces from initial FEN", () => {
    expect(getBoardPiecesFromFen(INITIAL_FEN)).toHaveLength(32);
  });
});
