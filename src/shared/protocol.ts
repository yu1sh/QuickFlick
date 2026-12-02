export interface PlayerInfo {
  id: string;
  name: string;
  ready: boolean;
  host: boolean;
}

export interface RoundRow {
  id: string;
  name: string;
  /** 返信にかかった時間。参考表示で、順位には使わない。ミス・時間切れは意味を持たない。 */
  ms: number;
  /** 打ち間違えて送信した */
  missed: boolean;
  timedOut: boolean;
  /** 正解した人の中での速さの順位（同時間は同順位）。ミス・時間切れは null（正しく返信できなかった扱い）。 */
  place: number | null;
  /** このラウンドで得たポイント（人数 - 順位 + 1。ミス・時間切れは 0） */
  points: number;
}

export interface StandingRow {
  id: string;
  name: string;
  /** 合計ポイントの順位（同点は同順位。秒数は使わない） */
  rank: number;
  points: number;
  /** 正しく返信できたラウンドの数 */
  correct: number;
}

export type ClientMsg =
  | { t: 'create'; name: string }
  | { t: 'join'; code: string; name: string }
  | { t: 'ready'; ready: boolean }
  | { t: 'start' }
  | { t: 'submit'; text: string; elapsedMs: number }
  | { t: 'leave' };

export type ServerMsg =
  | { t: 'room'; code: string; you: string; phase: 'lobby' | 'playing'; players: PlayerInfo[] }
  | { t: 'game_start'; characterId: string; total: number }
  | { t: 'round_start'; round: number; total: number; message: string; reply: string }
  | { t: 'submit_result'; ok: boolean; ms: number }
  | { t: 'player_done'; id: string; name: string; missed: boolean }
  | { t: 'round_end'; round: number; rows: RoundRow[] }
  | { t: 'game_end'; standings: StandingRow[]; rounds: { reply: string; rows: RoundRow[] }[] }
  | { t: 'error'; message: string };
