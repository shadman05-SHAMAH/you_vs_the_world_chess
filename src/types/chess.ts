export type ChessColor = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type PromotionPiece = "q" | "r" | "b" | "n";

export type GameStatus =
  | "active"
  | "checkmate"
  | "stalemate"
  | "draw_repetition"
  | "draw_fifty_move"
  | "draw_insufficient"
  | "draw_agreement"
  | "resigned";

export interface Profile {
  id: string;
  username: string;
  username_lower: string;
  created_at?: string;
}

export interface GameRecord {
  id: string;
  room_code: string;
  creator_id: string;
  creator_username: string;
  creator_color: ChessColor;
  status: GameStatus;
  result: "1-0" | "0-1" | "1/2-1/2" | null;
  winner_color: ChessColor | null;
  fen: string;
  turn: ChessColor;
  ply_count: number;
  move_count: number;
  is_check: boolean;
  last_move_san: string | null;
  last_move_uci: string | null;
  last_move_from: string | null;
  last_move_to: string | null;
  last_move_color: ChessColor | null;
  last_move_by_id: string | null;
  last_move_by_username: string | null;
  last_move_at: string | null;
  draw_offer_by_id: string | null;
  draw_offer_by_username: string | null;
  draw_offer_color: ChessColor | null;
  resigned_by_id: string | null;
  resigned_by_username: string | null;
  resigned_color: ChessColor | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface MoveRecord {
  id: string;
  game_id: string;
  ply: number;
  move_number: number;
  color: ChessColor;
  piece: PieceType;
  san: string;
  uci: string;
  from_square: string;
  to_square: string;
  promotion: PromotionPiece | null;
  captured: Exclude<PieceType, "k"> | null;
  flags: string;
  is_check: boolean;
  is_checkmate: boolean;
  fen_before: string;
  fen_after: string;
  player_id: string;
  player_username: string;
  created_at: string;
}

export interface GamePlayerRecord {
  id: string;
  game_id: string;
  player_id: string;
  player_username: string;
  role: "creator" | "participant";
  sides_played: ChessColor[];
  moves_played: number;
  joined_at: string;
  last_moved_at: string | null;
}

export interface NotificationSettingsRecord {
  player_id: string;
  email: string | null;
  enabled: boolean;
  updated_at: string;
}

export interface NotificationSubscriptionRecord {
  id: string;
  game_id: string;
  player_id: string;
  email: string;
  enabled: boolean;
  watch_side: "w" | "b" | "both";
  created_at: string;
  updated_at: string;
}

export type BoardThemeId = "classic_wood" | "marble" | "dark" | "colorful" | "custom";
export type BoardTextureId = "smooth" | "woodgrain" | "marble_vein" | "matte_stone";
export type PieceDesignId = "classic_royal" | "chunky_toon" | "sleek_modern";
export type ExpressionId = "goofy" | "dramatic" | "chill" | "chaotic";
export type PieceColorThemeId = "ivory_obsidian" | "gold_cobalt" | "mint_crimson" | "custom";
export type PieceMaterialId = "satin" | "glossy" | "metallic" | "matte";
export type CharacterThemeId = "royal_court" | "cosmic_clowns" | "stone_golems";
export type BackgroundThemeId =
  | "obsidian_void"
  | "starlight_cosmos"
  | "warm_library"
  | "aurora_arena";
export type LightingPresetId = "cinematic" | "studio" | "sunset" | "neon";
export type CameraAngleId = "auto" | "white" | "black" | "top";
export type AnimationSpeedId = "snappy" | "cinematic" | "reduced";

export interface PlayerPreferences {
  boardTheme: BoardThemeId;
  boardTexture: BoardTextureId;
  customLightSquare: string;
  customDarkSquare: string;
  customBoardTrim: string;
  pieceDesign: PieceDesignId;
  expression: ExpressionId;
  pieceColorTheme: PieceColorThemeId;
  customWhitePiece: string;
  customBlackPiece: string;
  pieceMaterial: PieceMaterialId;
  characterTheme: CharacterThemeId;
  backgroundTheme: BackgroundThemeId;
  lightingPreset: LightingPresetId;
  cameraAngle: CameraAngleId;
  animationSpeed: AnimationSpeedId;
  soundEnabled: boolean;
}
