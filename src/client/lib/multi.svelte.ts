import { characterById, type Character } from '../../shared/characters';
import { MIN_PLAYERS } from '../../shared/constants';
import type { ClientMsg, RoundRow, ServerMsg } from '../../shared/protocol';
import { Net } from './net';
import { ChatSession, type Action, type RankRow, type SubmitResult } from './session.svelte';

const GROUP_AVATAR: Character = { ...characterById(''), emoji: '👥', hue: 230 };

export class MultiSession extends ChatSession {
  readonly kind = 'multi';

  code = '';
  disconnected = $state(false);
  private you = '';
  private waiter?: (res: SubmitResult) => void;

  private constructor(private net: Net) {
    super();
  }

  /** ルームを作る／ルームに入る。入れなかったら理由つきで reject する。 */
  static async enter(msg: Extract<ClientMsg, { t: 'create' | 'join' }>): Promise<MultiSession> {
    const net = await Net.open();
    const session = new MultiSession(net);
    return new Promise((resolve, reject) => {
      net.onclose = () => reject(new Error('サーバーにつながりませんでした'));
      net.onmessage = (m) => {
        if (m.t === 'error') {
          net.close();
          reject(new Error(m.message));
          return;
        }
        if (m.t !== 'room') return;
        net.onmessage = (next) => session.handle(next);
        net.onclose = () => (session.disconnected = true);
        session.handle(m);
        resolve(session);
      };
      net.send(msg);
    });
  }

  get title() {
    return 'グループ';
  }
  get avatar() {
    return GROUP_AVATAR;
  }
  get subtitle() {
    return this.phase === 'typing' ? '入力中…' : '';
  }
  get inviteUrl() {
    return `${location.origin}/?room=${this.code}`;
  }
  private get me() {
    return this.members.find((m) => m.me);
  }

  /** ロビー（開始前）に出すボタン */
  get actions(): Action[] {
    const readyOthers = this.members.every((m) => m.ready);
    const list: Action[] = this.me?.host
      ? [{ label: 'スタート', run: () => this.net.send({ t: 'start' }), primary: true, disabled: this.members.length < MIN_PLAYERS || !readyOthers }]
      : [{ label: this.me?.ready ? '準備OKを取り消す' : '準備OK', run: () => this.net.send({ t: 'ready', ready: !this.me?.ready }), primary: !this.me?.ready }];
    return list;
  }

  dispose() {
    super.dispose();
    if (!this.disconnected) {
      this.net.send({ t: 'leave' });
      this.net.close();
    }
  }

  backToLobby() {
    this.resetChat();
    this.phase = 'lobby';
  }

  async copyInvite() {
    const data = { title: 'QuickFlick', text: `QuickFlick のルーム ${this.code} に集合！`, url: this.inviteUrl };
    if (navigator.share) await navigator.share(data).catch(() => {});
    else {
      await navigator.clipboard.writeText(this.inviteUrl);
      this.showToast('招待リンクをコピーしました');
    }
  }

  protected submit(text: string, elapsedMs: number): Promise<SubmitResult> {
    return new Promise((resolve) => {
      this.waiter = resolve;
      this.net.send({ t: 'submit', text, elapsedMs });
    });
  }

  protected async afterRound() {}

  private handle(m: ServerMsg) {
    switch (m.t) {
      case 'room':
        this.code = m.code;
        this.you = m.you;
        this.members = m.players.map((p) => ({ name: p.name, ready: p.ready, host: p.host, me: p.id === m.you }));
        break;
      case 'game_start':
        this.resetChat();
        this.character = characterById(m.characterId);
        this.phase = 'typing';
        this.push({ kind: 'system', text: this.character.intro });
        break;
      case 'round_start':
        void this.presentRound(m.round, m.message, m.reply);
        break;
      case 'submit_result':
        this.waiter?.(m);
        break;
      case 'player_done':
        this.push({ kind: 'system', text: `${m.name} が${m.missed ? '打ち間違えました' : '返信しました'}` });
        break;
      case 'round_end':
        this.stopClock();
        this.phase = 'between';
        this.push({ kind: 'ranking', title: `ラウンド${m.round} の結果`, rows: this.rank(m.rows) });
        break;
      case 'game_end': {
        this.push({ kind: 'them', text: this.character.outro });
        this.phase = 'done';
        this.result = {
          standings: m.standings.map((s) => ({ rank: s.rank, name: s.name, points: s.points, correct: s.correct, me: s.id === this.you })),
          rounds: m.rounds.map((r) => {
            const row = r.rows.find((x) => x.id === this.you);
            return { reply: r.reply, ms: row?.ms ?? 0, ok: !!row && !row.missed && !row.timedOut, timedOut: row?.timedOut ?? true, place: row?.place ?? null };
          }),
        };
        this.showResult = true;
        break;
      }
      case 'error':
        this.showToast(m.message);
        break;
    }
  }

  private rank(rows: RoundRow[]): RankRow[] {
    return rows.map((r) => ({ place: r.place, name: r.name, ms: r.ms, points: r.points, me: r.id === this.you, missed: r.missed, timedOut: r.timedOut }));
  }
}
