export const ROUNDS = 5;
/** ラウンドごとのお題の長さ区分（1=短い, 2=中, 3=長い）。 */
export const ROUND_LEVELS = [1, 1, 2, 2, 3] as const;
/** メンヘラが「入力中…」を出している時間。お題表示の瞬間から計測を始める。 */
export const TYPING_MS = 1200;
export const ROUND_TIMEOUT_MS = 60_000;
/** 対戦で、ラウンド結果を見せてから次のお題を出すまでの間。 */
export const ROUND_GAP_MS = 5000;
export const SOLO_ROUND_GAP_MS = 2200;
export const GAME_START_DELAY_MS = 1500;
export const GAME_END_DELAY_MS = 3000;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const NAME_MAX = 8;
export const ROOM_CODE_LEN = 4;
