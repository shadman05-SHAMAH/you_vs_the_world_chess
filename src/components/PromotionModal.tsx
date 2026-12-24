import React from "react";
import type { ChessColor, PromotionPiece } from "../types/chess";
import { PIECE_UNICODE } from "../lib/chessHelpers";

interface PromotionModalProps {
  open: boolean;
  color: ChessColor;
  onSelect: (piece: PromotionPiece) => void;
  onCancel: () => void;
}

export const PromotionModal: React.FC<PromotionModalProps> = ({
  open,
  color,
  onSelect,
  onCancel,
}) => {
  if (!open) return null;

  const options: Array<{ piece: PromotionPiece; label: string }> = [
    { piece: "q", label: "Queen" },
    { piece: "r", label: "Rook" },
    { piece: "b", label: "Bishop" },
    { piece: "n", label: "Knight" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-[#0a0a0d] p-5 text-center shadow-2xl">
        <h3 className="font-display text-lg font-bold text-white">
          Pawn Promotion!
        </h3>
        <p className="mt-1 text-xs text-neutral-400">
          Choose your piece transformation:
        </p>

        <div className="mt-4 grid grid-cols-4 gap-2">
          {options.map((opt) => (
            <button
              key={opt.piece}
              type="button"
              onClick={() => onSelect(opt.piece)}
              className="flex flex-col items-center rounded-xl border border-white/10 bg-black p-3 transition hover:border-white/50 hover:bg-white/10"
            >
              <span className="text-3xl">{PIECE_UNICODE[color][opt.piece]}</span>
              <span className="mt-1 text-xs font-semibold text-neutral-200">
                {opt.label}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="mt-4 text-xs text-neutral-400 hover:text-white"
        >
          Cancel move
        </button>
      </div>
    </div>
  );
};
