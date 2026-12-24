import React from "react";
import { RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import {
  BACKGROUND_THEMES,
  BOARD_THEME_PRESETS,
  LIGHTING_PRESETS,
  PIECE_COLOR_PRESETS,
} from "../lib/customization";
import { useAuth } from "../context/AuthContext";
import type {
  AnimationSpeedId,
  BackgroundThemeId,
  BoardTextureId,
  BoardThemeId,
  CameraAngleId,
  CharacterThemeId,
  ExpressionId,
  LightingPresetId,
  PieceColorThemeId,
  PieceDesignId,
  PieceMaterialId,
} from "../types/chess";

interface CustomizationDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const CustomizationDrawer: React.FC<CustomizationDrawerProps> = ({
  open,
  onClose,
}) => {
  const { preferences, updatePreferences, resetPreferences } = useAuth();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0a0a0d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Board &amp; Piece Studio
            </h2>
            <p className="text-xs text-neutral-400">
              Visual customization saves automatically. Rules remain standard chess.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close customization panel"
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5 text-sm">
          {/* Board Theme */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-neutral-300 uppercase">
              Board Theme &amp; Texture
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(BOARD_THEME_PRESETS) as Array<Exclude<BoardThemeId, "custom">>).map(
                (id) => {
                  const preset = BOARD_THEME_PRESETS[id];
                  const active = preferences.boardTheme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        updatePreferences({
                          boardTheme: id,
                          boardTexture: preset.defaultTexture,
                        })
                      }
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? "border-white bg-white/10 text-white"
                          : "border-white/10 bg-black text-neutral-300 hover:border-white/25"
                      }`}
                    >
                      <span className="flex h-5 w-5 overflow-hidden rounded border border-white/20">
                        <span className="h-full w-1/2" style={{ background: preset.light }} />
                        <span className="h-full w-1/2" style={{ background: preset.dark }} />
                      </span>
                      <span className="text-xs font-semibold">{preset.label}</span>
                    </button>
                  );
                },
              )}
              <button
                type="button"
                onClick={() => updatePreferences({ boardTheme: "custom" })}
                className={`col-span-2 rounded-xl border px-3 py-2 text-center text-xs font-semibold transition ${
                  preferences.boardTheme === "custom"
                    ? "border-white bg-white/10 text-white"
                    : "border-white/10 bg-black text-neutral-300 hover:border-white/25"
                }`}
              >
                Custom Square Colors
              </button>
            </div>

            {preferences.boardTheme === "custom" && (
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black p-3">
                <label className="text-[11px] text-neutral-400">
                  Light
                  <input
                    type="color"
                    value={preferences.customLightSquare}
                    onChange={(e) =>
                      updatePreferences({ customLightSquare: e.target.value })
                    }
                    className="mt-1 h-8 w-full cursor-pointer rounded bg-transparent"
                  />
                </label>
                <label className="text-[11px] text-neutral-400">
                  Dark
                  <input
                    type="color"
                    value={preferences.customDarkSquare}
                    onChange={(e) =>
                      updatePreferences({ customDarkSquare: e.target.value })
                    }
                    className="mt-1 h-8 w-full cursor-pointer rounded bg-transparent"
                  />
                </label>
                <label className="text-[11px] text-neutral-400">
                  Frame
                  <input
                    type="color"
                    value={preferences.customBoardTrim}
                    onChange={(e) =>
                      updatePreferences({ customBoardTrim: e.target.value })
                    }
                    className="mt-1 h-8 w-full cursor-pointer rounded bg-transparent"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: "woodgrain", label: "Wood" },
                  { id: "marble_vein", label: "Marble" },
                  { id: "matte_stone", label: "Stone" },
                  { id: "smooth", label: "Smooth" },
                ] as Array<{ id: BoardTextureId; label: string }>
              ).map((tex) => (
                <button
                  key={tex.id}
                  type="button"
                  onClick={() => updatePreferences({ boardTexture: tex.id })}
                  className={`rounded-lg border py-1.5 text-xs font-semibold ${
                    preferences.boardTexture === tex.id
                      ? "border-white bg-white/15 text-white"
                      : "border-white/10 bg-black text-neutral-400"
                  }`}
                >
                  {tex.label}
                </button>
              ))}
            </div>
          </section>

          {/* 3D Pieces & Funny Faces */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-neutral-300 uppercase">
              Funny 3D Pieces
            </h3>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">3D Piece Design</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "classic_royal", label: "Classic" },
                    { id: "chunky_toon", label: "Chunky" },
                    { id: "sleek_modern", label: "Sleek" },
                  ] as Array<{ id: PieceDesignId; label: string }>
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => updatePreferences({ pieceDesign: d.id })}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      preferences.pieceDesign === d.id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 bg-black text-neutral-400"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">Facial Expression Mood</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "goofy", label: "Goofy" },
                    { id: "dramatic", label: "Fierce" },
                    { id: "chill", label: "Chill" },
                    { id: "chaotic", label: "Chaotic" },
                  ] as Array<{ id: ExpressionId; label: string }>
                ).map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => updatePreferences({ expression: ex.id })}
                    className={`rounded-lg border py-1.5 text-xs font-semibold ${
                      preferences.expression === ex.id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 bg-black text-neutral-400"
                    }`}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">Character Theme</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "royal_court", label: "Royal Court" },
                    { id: "cosmic_clowns", label: "Clown Circus" },
                    { id: "stone_golems", label: "Glow Golems" },
                  ] as Array<{ id: CharacterThemeId; label: string }>
                ).map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => updatePreferences({ characterTheme: ch.id })}
                    className={`rounded-lg border py-1.5 text-xs font-semibold ${
                      preferences.characterTheme === ch.id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 bg-black text-neutral-400"
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">Piece Material</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "satin", label: "Satin" },
                    { id: "glossy", label: "Glossy" },
                    { id: "metallic", label: "Metal" },
                    { id: "matte", label: "Matte" },
                  ] as Array<{ id: PieceMaterialId; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updatePreferences({ pieceMaterial: m.id })}
                    className={`rounded-lg border py-1.5 text-xs font-semibold ${
                      preferences.pieceMaterial === m.id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 bg-black text-neutral-400"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">Piece Colors</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  Object.keys(PIECE_COLOR_PRESETS) as Array<
                    Exclude<PieceColorThemeId, "custom">
                  >
                ).map((id) => {
                  const preset = PIECE_COLOR_PRESETS[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => updatePreferences({ pieceColorTheme: id })}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                        preferences.pieceColorTheme === id
                          ? "border-white bg-white/10 text-white"
                          : "border-white/10 bg-black text-neutral-300"
                      }`}
                    >
                      <span className="flex h-4 w-4 overflow-hidden rounded-full border border-white/20">
                        <span className="h-full w-1/2" style={{ background: preset.white }} />
                        <span className="h-full w-1/2" style={{ background: preset.black }} />
                      </span>
                      {preset.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => updatePreferences({ pieceColorTheme: "custom" })}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    preferences.pieceColorTheme === "custom"
                      ? "border-white bg-white/10 text-white"
                      : "border-white/10 bg-black text-neutral-300"
                  }`}
                >
                  Custom Colors
                </button>
              </div>
              {preferences.pieceColorTheme === "custom" && (
                <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black p-3">
                  <label className="text-[11px] text-neutral-400">
                    White Side
                    <input
                      type="color"
                      value={preferences.customWhitePiece}
                      onChange={(e) =>
                        updatePreferences({ customWhitePiece: e.target.value })
                      }
                      className="mt-1 h-8 w-full cursor-pointer rounded bg-transparent"
                    />
                  </label>
                  <label className="text-[11px] text-neutral-400">
                    Black Side
                    <input
                      type="color"
                      value={preferences.customBlackPiece}
                      onChange={(e) =>
                        updatePreferences({ customBlackPiece: e.target.value })
                      }
                      className="mt-1 h-8 w-full cursor-pointer rounded bg-transparent"
                    />
                  </label>
                </div>
              )}
            </div>
          </section>

          {/* Environment, Camera, Motion, Audio */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-neutral-300 uppercase">
              Atmosphere, Camera &amp; Audio
            </h3>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">Background Theme</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(BACKGROUND_THEMES) as BackgroundThemeId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updatePreferences({ backgroundTheme: id })}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                      preferences.backgroundTheme === id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 bg-black text-neutral-400"
                    }`}
                  >
                    {BACKGROUND_THEMES[id].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">Lighting Preset</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(Object.keys(LIGHTING_PRESETS) as LightingPresetId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => updatePreferences({ lightingPreset: id })}
                    className={`rounded-lg border py-1.5 text-xs font-semibold ${
                      preferences.lightingPreset === id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 bg-black text-neutral-400"
                    }`}
                  >
                    {LIGHTING_PRESETS[id].label.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">Camera Angle</div>
              <div className="grid grid-cols-4 gap-1.5">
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
                    className={`rounded-lg border py-1.5 text-xs font-semibold ${
                      preferences.cameraAngle === cam.id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 bg-black text-neutral-400"
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs text-neutral-400">Animation Speed</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "cinematic", label: "Cinematic" },
                    { id: "snappy", label: "Snappy" },
                    { id: "reduced", label: "Instant" },
                  ] as Array<{ id: AnimationSpeedId; label: string }>
                ).map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => updatePreferences({ animationSpeed: sp.id })}
                    className={`rounded-lg border py-1.5 text-xs font-semibold ${
                      preferences.animationSpeed === sp.id
                        ? "border-white bg-white/15 text-white"
                        : "border-white/10 bg-black text-neutral-400"
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                updatePreferences({ soundEnabled: !preferences.soundEnabled })
              }
              className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-black px-4 py-3 text-xs font-semibold text-white"
            >
              <span className="flex items-center gap-2">
                {preferences.soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <VolumeX className="h-4 w-4 text-neutral-500" />
                )}
                Sound Effects
              </span>
              <span
                className={
                  preferences.soundEnabled ? "text-emerald-400" : "text-neutral-500"
                }
              >
                {preferences.soundEnabled ? "ON" : "OFF"}
              </span>
            </button>
          </section>
        </div>

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={resetPreferences}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-black py-2.5 text-xs font-semibold text-neutral-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>
    </div>
  );
};
