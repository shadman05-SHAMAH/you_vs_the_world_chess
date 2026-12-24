import type {
  BackgroundThemeId,
  BoardThemeId,
  LightingPresetId,
  PieceColorThemeId,
  PlayerPreferences,
} from "../types/chess";

export const DEFAULT_PREFERENCES: PlayerPreferences = {
  boardTheme: "dark",
  boardTexture: "matte_stone",
  customLightSquare: "#3a3d46",
  customDarkSquare: "#131419",
  customBoardTrim: "#060608",
  pieceDesign: "classic_royal",
  expression: "goofy",
  pieceColorTheme: "ivory_obsidian",
  customWhitePiece: "#f5f5f5",
  customBlackPiece: "#18191f",
  pieceMaterial: "satin",
  characterTheme: "royal_court",
  backgroundTheme: "obsidian_void",
  lightingPreset: "cinematic",
  cameraAngle: "auto",
  animationSpeed: "cinematic",
  soundEnabled: true,
};

export const BOARD_THEME_PRESETS: Record<
  Exclude<BoardThemeId, "custom">,
  { label: string; light: string; dark: string; trim: string; defaultTexture: PlayerPreferences["boardTexture"] }
> = {
  classic_wood: {
    label: "Classic Wood",
    light: "#ead4b4",
    dark: "#7d4f2c",
    trim: "#3d2413",
    defaultTexture: "woodgrain",
  },
  marble: {
    label: "Royal Marble",
    light: "#eef2f6",
    dark: "#3b4859",
    trim: "#1e2633",
    defaultTexture: "marble_vein",
  },
  dark: {
    label: "Obsidian Dark",
    light: "#3b3e47",
    dark: "#121318",
    trim: "#050507",
    defaultTexture: "matte_stone",
  },
  colorful: {
    label: "Cyber Arcade",
    light: "#38bdf8",
    dark: "#fb7185",
    trim: "#1e1b4b",
    defaultTexture: "smooth",
  },
};

export const PIECE_COLOR_PRESETS: Record<
  Exclude<PieceColorThemeId, "custom">,
  { label: string; white: string; black: string }
> = {
  ivory_obsidian: { label: "Ivory & Obsidian", white: "#f5efe0", black: "#272d3d" },
  gold_cobalt: { label: "Gold & Cobalt", white: "#facc15", black: "#1d4ed8" },
  mint_crimson: { label: "Mint & Crimson", white: "#6ee7b7", black: "#be123c" },
};

export const BACKGROUND_THEMES: Record<
  BackgroundThemeId,
  { label: string; bgHex: string; fogHex: string; cssGradient: string }
> = {
  obsidian_void: {
    label: "Obsidian Void",
    bgHex: "#030305",
    fogHex: "#030305",
    cssGradient: "radial-gradient(circle at 50% 25%, #121216 0%, #020203 70%)",
  },
  starlight_cosmos: {
    label: "Starlight Cosmos",
    bgHex: "#09071a",
    fogHex: "#09071a",
    cssGradient: "radial-gradient(circle at 45% 20%, #2a1752 0%, #09071a 72%)",
  },
  warm_library: {
    label: "Warm Lounge",
    bgHex: "#18100c",
    fogHex: "#18100c",
    cssGradient: "radial-gradient(circle at 50% 25%, #3d2415 0%, #160e0a 72%)",
  },
  aurora_arena: {
    label: "Aurora Arena",
    bgHex: "#051418",
    fogHex: "#051418",
    cssGradient: "radial-gradient(circle at 50% 20%, #0e3a42 0%, #051418 72%)",
  },
};

export const LIGHTING_PRESETS: Record<
  LightingPresetId,
  { label: string; ambient: number; keyColor: string; keyIntensity: number; rimColor: string; rimIntensity: number }
> = {
  cinematic: {
    label: "Cinematic",
    ambient: 0.55,
    keyColor: "#fff6e5",
    keyIntensity: 1.8,
    rimColor: "#38bdf8",
    rimIntensity: 0.95,
  },
  studio: {
    label: "Bright Studio",
    ambient: 0.9,
    keyColor: "#ffffff",
    keyIntensity: 1.5,
    rimColor: "#e2e8f0",
    rimIntensity: 0.7,
  },
  sunset: {
    label: "Golden Hour",
    ambient: 0.55,
    keyColor: "#ffb870",
    keyIntensity: 2.0,
    rimColor: "#f43f5e",
    rimIntensity: 0.85,
  },
  neon: {
    label: "Neon Duel",
    ambient: 0.45,
    keyColor: "#7dd3fc",
    keyIntensity: 1.65,
    rimColor: "#fb923c",
    rimIntensity: 1.3,
  },
};

export function resolveBoardColors(prefs: PlayerPreferences) {
  if (prefs.boardTheme === "custom") {
    return {
      light: prefs.customLightSquare,
      dark: prefs.customDarkSquare,
      trim: prefs.customBoardTrim,
    };
  }
  const preset = BOARD_THEME_PRESETS[prefs.boardTheme];
  return { light: preset.light, dark: preset.dark, trim: preset.trim };
}

export function resolvePieceColors(prefs: PlayerPreferences) {
  if (prefs.pieceColorTheme === "custom") {
    return {
      white: prefs.customWhitePiece,
      black: prefs.customBlackPiece,
    };
  }
  const preset = PIECE_COLOR_PRESETS[prefs.pieceColorTheme];
  return { white: preset.white, black: preset.black };
}

const LOCAL_PREFS_KEY = "yvw_chess_preferences_v1";

export function loadLocalPreferences(): PlayerPreferences {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveLocalPreferences(prefs: PlayerPreferences): void {
  try {
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}
