import {
  GAME_END_DELAY_MS,
  GAME_START_DELAY_MS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  ROUNDS,
  ROUND_GAP_MS,
  ROUND_TIMEOUT_MS,
  TYPING_MS,
} from '../shared/constants';
import { CHARACTERS } from '../shared/characters';
import { isCorrect } from '../shared/judge';
import type { RoundRow, ServerMsg, StandingRow } from '../shared/protocol';
import { pickScene, SCENES, type Scene } from '../shared/scenes';

export interface Player {
  id: string;
  name: string;
  send: (msg: ServerMsg) => void;
  ready: boolean;
  /** 現在のラウンドで打ち間違えて送信した */
  missed: boolean;
  done: boolean;
  ms: number;
  totalPoints: number;
  totalCorrect: number;
}

export class Room {
  phase: 'lobby' | 'playing' = 'lobby';
  private players = new Map<string, Player>();
  private hostId = '';
  private scene!: Scene;
  private round = 0;
  private roundActive = false;
  private timer?: ReturnType<typeof setTimeout>;
  private history: { reply: string; rows: RoundRow[] }[] = [];

  constructor(
    readonly code: string,
    private onEmpty: () => void,
    private scenes: Scene[] = SCENES,
  ) {}

  /** 参加できなければ理由を返す。 */
  join(player: Player): string | null {
    if (this.phase !== 'lobby') return 'ゲーム中のため参加できません';
    if (this.players.size >= MAX_PLAYERS) return 'ルームが満員です';
    this.players.set(player.id, player);
    if (!this.hostId) this.hostId = player.id;
    this.broadcastRoom();
    return null;
  }

  leave(id: string) {
    if (!this.players.delete(id)) return;
    if (this.players.size === 0) {
      clearTimeout(this.timer);
      this.onEmpty();
      return;
    }
    if (this.hostId === id) this.hostId = this.players.keys().next().value!;
    this.broadcastRoom();
    if (this.roundActive && this.allDone()) this.endRound();
  }

  setReady(id: string, ready: boolean) {
    const p = this.players.get(id);
    if (!p || this.phase !== 'lobby') return;
    p.ready = ready;
    this.broadcastRoom();
  }

  start(id: string): string | null {
    if (id !== this.hostId || this.phase !== 'lobby') return null;
    if (this.players.size < MIN_PLAYERS) return `${MIN_PLAYERS}人以上で始められます`;
    if ([...this.players.values()].some((p) => p.id !== this.hostId && !p.ready)) return '全員が準備OKになるまで待ってください';
    this.phase = 'playing';
    this.round = 0;
    this.history = [];
    this.scene = pickScene(this.scenes);
    for (const p of this.players.values()) {
      p.totalPoints = 0;
      p.totalCorrect = 0;
    }
    const character = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]!;
    this.broadcast({ t: 'game_start', characterId: character.id, total: ROUNDS });
    this.broadcastRoom();
    this.timer = setTimeout(() => this.beginRound(), GAME_START_DELAY_MS);
    return null;
  }

  submit(id: string, text: string, elapsedMs: number) {
    const p = this.players.get(id);
    if (!p || !this.roundActive || p.done) return;
    // 送信は 1 ラウンドに 1 回だけ。打ち間違えたらそのラウンドは失敗で、再送はできない。
    p.done = true;
    p.missed = !isCorrect(this.scene.turns[this.round - 1]!.reading, text);
    p.ms = p.missed ? 0 : Math.min(Math.max(0, Math.round(elapsedMs)), ROUND_TIMEOUT_MS);
    p.send({ t: 'submit_result', ok: !p.missed, ms: p.ms });
    for (const other of this.players.values()) {
      if (other.id !== id) other.send({ t: 'player_done', id, name: p.name, missed: p.missed });
    }
    if (this.allDone()) this.endRound();
  }

  private allDone() {
    return [...this.players.values()].every((p) => p.done);
  }

  private beginRound() {
    this.round++;
    this.roundActive = true;
    for (const p of this.players.values()) {
      p.missed = false;
      p.ms = 0;
      p.done = false;
    }
    const { message, reply } = this.scene.turns[this.round - 1]!;
    this.broadcast({ t: 'round_start', round: this.round, total: ROUNDS, message, reply });
    this.timer = setTimeout(() => this.endRound(), TYPING_MS + ROUND_TIMEOUT_MS);
  }

  private endRound() {
    clearTimeout(this.timer);
    this.roundActive = false;
    // 順位は、正しく返信できた人を速い順に。ミス・時間切れは順位なしで 0 点。
    const players = [...this.players.values()];
    const solved = (p: Player) => p.done && !p.missed;
    const rows: RoundRow[] = players.map((p) => {
      const place = solved(p) ? 1 + players.filter((q) => solved(q) && q.ms < p.ms).length : null;
      const points = place === null ? 0 : players.length - place + 1;
      p.totalPoints += points;
      if (solved(p)) p.totalCorrect++;
      return { id: p.id, name: p.name, ms: p.ms, missed: p.missed, timedOut: !p.done, place, points };
    });
    rows.sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
    this.history.push({ reply: this.scene.turns[this.round - 1]!.reply, rows });
    this.broadcast({ t: 'round_end', round: this.round, rows });
    this.timer =
      this.round < ROUNDS
        ? setTimeout(() => this.beginRound(), ROUND_GAP_MS)
        : setTimeout(() => this.endGame(), GAME_END_DELAY_MS);
  }

  private endGame() {
    const sorted = [...this.players.values()].sort((a, b) => b.totalPoints - a.totalPoints);
    let rank = 0;
    const standings: StandingRow[] = sorted.map((p, i) => {
      if (i === 0 || sorted[i - 1]!.totalPoints !== p.totalPoints) rank = i + 1;
      return { id: p.id, name: p.name, rank, points: p.totalPoints, correct: p.totalCorrect };
    });
    this.phase = 'lobby';
    for (const p of this.players.values()) p.ready = false;
    this.broadcast({ t: 'game_end', standings, rounds: this.history });
    this.broadcastRoom();
  }

  private broadcast(msg: ServerMsg) {
    for (const p of this.players.values()) p.send(msg);
  }

  private broadcastRoom() {
    const players = [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      ready: p.id === this.hostId || p.ready,
      host: p.id === this.hostId,
    }));
    for (const p of this.players.values()) {
      p.send({ t: 'room', code: this.code, you: p.id, phase: this.phase, players });
    }
  }
}
