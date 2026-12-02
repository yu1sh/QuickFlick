import { TYPING_MS } from '../../shared/constants';
import { CHARACTERS, type Character } from '../../shared/characters';

export interface RankRow {
  /** 正しく返信できなかった（ミス・時間切れ）ときは null */
  place: number | null;
  name: string;
  ms: number;
  points: number;
  me: boolean;
  missed: boolean;
  timedOut: boolean;
}

type Body =
  | { kind: 'them'; text: string }
  /** ms は正解したときの所要時間、failed は打ち間違えて送信したとき */
  | { kind: 'me'; text: string; seen: boolean; ms?: number; failed?: boolean }
  | { kind: 'system'; text: string }
  | { kind: 'typing' }
  | { kind: 'ranking'; title: string; rows: RankRow[] };
export type ChatItem = Body & { id: number };

export type Phase = 'lobby' | 'typing' | 'playing' | 'between' | 'done';

export interface Member {
  name: string;
  ready: boolean;
  host: boolean;
  me: boolean;
}

export interface ResultData {
  /** points: 合計ポイント（ソロは成功数）, correct: 正しく返信できたラウンドの数 */
  standings: { rank: number; name: string; points: number; correct: number; me: boolean }[];
  /** 自分のラウンド別。place は速さの順位で、ミス・時間切れは null */
  rounds: { reply: string; ms: number; ok: boolean; timedOut: boolean; place: number | null }[];
  /** ソロのみ: 成功したラウンドの合計時間と自己ベスト */
  solo?: { totalMs: number; isNewBest: boolean; best: { correct: number; ms: number } };
}

export interface Action {
  label: string;
  run: () => void;
  primary?: boolean;
  disabled?: boolean;
}

export interface SubmitResult {
  ok: boolean;
  /** 返信にかかった時間（打ち間違えたときは 0） */
  ms: number;
}

export abstract class ChatSession {
  abstract readonly kind: 'solo' | 'multi';
  abstract readonly title: string;
  /** ヘッダーのタイトル下に出す状態。空なら出さない。 */
  abstract readonly subtitle: string;
  members = $state<Member[]>([]);

  /** ヘッダーとプロフィールに出すアイコン */
  get avatar(): Character {
    return this.character;
  }

  character = $state<Character>(CHARACTERS[0]!);
  items = $state<ChatItem[]>([]);
  phase = $state<Phase>('lobby');
  round = $state(0);
  /** お題が出てからの経過（ペナルティは含まない） */
  elapsedMs = $state(0);
  /** このラウンドで打ち間違えて送信した */
  missed = $state(false);
  /** この試合で打ち間違えたラウンドの数 */
  totalMisses = $state(0);
  result = $state<ResultData | null>(null);
  showResult = $state(false);
  /** いま打つ返信案（相手のメッセージへの返信）。打てるあいだだけ出す。 */
  suggestion = $state('');
  toast = $state('');
  /** ラウンド開始のたびに増える。入力欄のクリアに使う。 */
  roundSerial = $state(0);

  protected disposed = false;
  protected pending = false;
  private nextId = 1;
  private t0 = 0;
  private clock?: ReturnType<typeof setInterval>;
  private toastTimer?: ReturnType<typeof setTimeout>;

  protected abstract submit(text: string, elapsedMs: number): Promise<SubmitResult>;
  /** 自分の送信でラウンドが終わった後の進行（次のラウンドへ進む／結果を待つ） */
  protected abstract afterRound(res: SubmitResult): Promise<void>;

  dispose() {
    this.disposed = true;
    clearInterval(this.clock);
    clearTimeout(this.toastTimer);
  }

  async send(text: string) {
    if (this.phase !== 'playing' || this.pending || !text) return;
    const elapsed = performance.now() - this.t0;
    this.pending = true;
    const mine = this.push({ kind: 'me', text, seen: false });
    const res = await this.submit(text, elapsed);
    if (this.disposed) return;
    this.pending = false;
    // 送信は 1 回きり。正解でも打ち間違いでも、このラウンドの自分の分はここで確定する。
    this.stopClock();
    this.phase = 'between';
    this.suggestion = '';
    this.missed = !res.ok;
    this.replace(mine.id, { kind: 'me', text, seen: true, ms: res.ok ? res.ms : undefined, failed: !res.ok });
    if (res.ok) {
      this.elapsedMs = res.ms;
    } else {
      this.totalMisses++;
      await this.reply(this.character.angry[Math.min(this.totalMisses, this.character.angry.length) - 1]!);
    }
    await this.afterRound(res);
  }

  protected async presentRound(round: number, message: string, reply: string) {
    this.round = round;
    this.suggestion = '';
    this.missed = false;
    this.elapsedMs = 0;
    this.pending = false;
    this.phase = 'typing';
    const typing = this.push({ kind: 'typing' });
    await this.sleep(TYPING_MS);
    if (this.disposed) return;
    this.replace(typing.id, { kind: 'them', text: message });
    this.suggestion = reply;
    this.phase = 'playing';
    this.roundSerial++;
    this.startClock();
  }

  protected async reply(text: string) {
    const typing = this.push({ kind: 'typing' });
    await this.sleep(600);
    if (!this.disposed) this.replace(typing.id, { kind: 'them', text });
  }

  protected push(body: Body): ChatItem {
    const item = { ...body, id: this.nextId++ } as ChatItem;
    this.items.push(item);
    return item;
  }

  protected replace(id: number, body: Body) {
    const i = this.items.findIndex((x) => x.id === id);
    if (i >= 0) this.items[i] = { ...body, id } as ChatItem;
  }

  protected resetChat() {
    this.items = [];
    this.round = 0;
    this.elapsedMs = 0;
    this.missed = false;
    this.totalMisses = 0;
    this.result = null;
    this.showResult = false;
    this.suggestion = '';
  }

  protected startClock() {
    this.t0 = performance.now();
    clearInterval(this.clock);
    this.clock = setInterval(() => (this.elapsedMs = performance.now() - this.t0), 50);
  }

  protected stopClock() {
    if (!this.clock) return;
    clearInterval(this.clock);
    this.clock = undefined;
    this.elapsedMs = performance.now() - this.t0;
  }

  protected sleep(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  protected showToast(message: string) {
    this.toast = message;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toast = ''), 3000);
  }
}
