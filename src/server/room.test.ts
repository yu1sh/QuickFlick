import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_END_DELAY_MS, GAME_START_DELAY_MS, ROUNDS, ROUND_GAP_MS, ROUND_TIMEOUT_MS, TYPING_MS } from '../shared/constants';
import type { ServerMsg } from '../shared/protocol';
import type { Scene } from '../shared/scenes';
import { Room, type Player } from './room';

const turns = [3, 3, 16, 16, 30].map((n, i) => ({ message: `相手${i + 1}`, reply: `返信${i + 1}`, reading: 'あ'.repeat(n) + 'い'.repeat(i) }));
const pool: Scene[] = [{ turns }];

type TestPlayer = Player & { log: ServerMsg[] };
function mkPlayer(id: string): TestPlayer {
  const log: ServerMsg[] = [];
  return { id, name: id, send: (m) => log.push(m), ready: false, missed: false, done: false, ms: 0, totalPoints: 0, totalCorrect: 0, log };
}
const last = <T extends ServerMsg['t']>(p: { log: ServerMsg[] }, t: T) =>
  [...p.log].reverse().find((m): m is Extract<ServerMsg, { t: T }> => m.t === t);

/** 現在のラウンドの正しい読み（a の画面に出た返信案から引く） */
const reading = (p: { log: ServerMsg[] }) => turns.find((t) => t.reply === last(p, 'round_start')!.reply)!.reading;

function startGame(room: Room, ...players: TestPlayer[]) {
  for (const p of players.slice(1)) room.setReady(p.id, true);
  expect(room.start(players[0]!.id)).toBeNull();
  vi.advanceTimersByTime(GAME_START_DELAY_MS);
}

describe('Room', () => {
  let room: Room;
  let a: TestPlayer, b: TestPlayer, c: TestPlayer;

  beforeEach(() => {
    vi.useFakeTimers();
    room = new Room('ABCD', () => {}, pool);
    [a, b, c] = [mkPlayer('a'), mkPlayer('b'), mkPlayer('c')] as [TestPlayer, TestPlayer, TestPlayer];
    room.join(a);
    room.join(b);
  });
  afterEach(() => vi.useRealTimers());

  it('全員が準備OKになるまで開始できない', () => {
    expect(room.start('a')).toMatch(/準備OK/);
    expect(room.start('b')).toBeNull(); // ホスト以外は無視
    room.setReady('b', true);
    expect(room.start('a')).toBeNull();
    expect(room.phase).toBe('playing');
  });

  it('送信は1回だけ。打ち間違えたらそのラウンドは失敗で、再送できない', () => {
    startGame(room, a, b);
    const good = reading(a);
    room.submit('a', 'ちがう', 1000);
    expect(last(a, 'submit_result')).toEqual({ t: 'submit_result', ok: false, ms: 0 });
    expect(last(b, 'player_done')).toMatchObject({ name: 'a', missed: true });

    const sent = a.log.length;
    room.submit('a', good, 1500); // 正解を送り直しても無視される
    expect(a.log).toHaveLength(sent);
  });

  it('順位は返信が早かった順。ミスは順位なし・0点で、秒数ではなく順番がポイントになる', () => {
    room.join(c);
    startGame(room, a, b, c);
    const good = reading(a);
    room.submit('c', good, 4000); // 速さ: b < c、a はミス
    room.submit('b', good, 1500);
    expect(last(a, 'round_end')).toBeUndefined();
    room.submit('a', 'ちがう', 100); // ミスは速く送っても順位に関係しない

    expect(last(a, 'round_end')!.rows).toMatchObject([
      { id: 'b', place: 1, points: 3, ms: 1500 },
      { id: 'c', place: 2, points: 2, ms: 4000 },
      { id: 'a', place: null, points: 0, missed: true, timedOut: false },
    ]);
    vi.advanceTimersByTime(ROUND_GAP_MS);
    expect(last(a, 'round_start')!.round).toBe(2);
  });

  it('同時間は同順位で、同じポイントになる', () => {
    room.join(c);
    startGame(room, a, b, c);
    const good = reading(a);
    room.submit('a', good, 2000);
    room.submit('b', good, 2000);
    room.submit('c', good, 3000);
    expect(last(a, 'round_end')!.rows.map((r) => [r.place, r.points])).toEqual([[1, 3], [1, 3], [3, 1]]);
  });

  it('時間切れは順位なし・0点。5ラウンド後に合計ポイントで順位が出て、ロビーへ戻る', () => {
    startGame(room, a, b);
    for (let r = 1; r <= ROUNDS; r++) {
      room.submit('a', reading(a), 1000);
      vi.advanceTimersByTime(TYPING_MS + ROUND_TIMEOUT_MS); // b は放置
      expect(last(a, 'round_end')!.rows.at(-1)).toMatchObject({ id: 'b', timedOut: true, place: null, points: 0 });
      vi.advanceTimersByTime(r < ROUNDS ? ROUND_GAP_MS : GAME_END_DELAY_MS);
    }
    const end = last(a, 'game_end')!;
    expect(end.standings).toMatchObject([
      { id: 'a', rank: 1, points: 2 * ROUNDS, correct: ROUNDS },
      { id: 'b', rank: 2, points: 0, correct: 0 },
    ]);
    expect(end.rounds).toHaveLength(ROUNDS);
    expect(room.phase).toBe('lobby');
    expect(last(b, 'room')!.players.find((p) => p.id === 'b')!.ready).toBe(false);
  });

  it('合計ポイントが同じなら、合計の秒数が違っても同順位', () => {
    startGame(room, a, b);
    for (let r = 1; r <= ROUNDS; r++) {
      const good = reading(a);
      if (r === ROUNDS) {
        room.submit('a', good, 3000); // 最終ラウンドは同時間 → 同順位で 2 点ずつ
        room.submit('b', good, 3000);
      } else {
        const [first, second] = r % 2 ? [a, b] : [b, a]; // 1〜4 は交互に 1 位
        room.submit(first.id, good, 500);
        room.submit(second.id, good, r === 2 ? 20_000 : 900); // 秒数は大きく違っていても関係ない
      }
      vi.advanceTimersByTime(r < ROUNDS ? ROUND_GAP_MS : GAME_END_DELAY_MS);
    }
    expect(last(a, 'game_end')!.standings.map((s) => [s.id, s.rank, s.points])).toEqual([['a', 1, 8], ['b', 1, 8]]);
  });

  it('ゲーム中に最後の未回答者が抜けるとラウンドが進み、ホストは引き継がれる', () => {
    startGame(room, a, b);
    room.submit('b', reading(a), 1000);
    room.leave('a');
    expect(last(b, 'round_end')!.rows.map((r) => r.id)).toEqual(['b']);
    expect(last(b, 'room')!.players[0]).toMatchObject({ id: 'b', host: true });
  });

  it('ゲーム中は参加できず、空になったら片付く', () => {
    const onEmpty = vi.fn();
    const r = new Room('WXYZ', onEmpty, pool);
    r.join(mkPlayer('x'));
    r.join(mkPlayer('y'));
    r.setReady('y', true);
    r.start('x');
    expect(r.join(mkPlayer('z'))).toMatch(/ゲーム中/);
    r.leave('x');
    r.leave('y');
    expect(onEmpty).toHaveBeenCalledOnce();
  });
});
