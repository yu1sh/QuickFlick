import { FLICK_KEYS } from '../../shared/flick';

/** この距離（px）以上ドラッグしたら、その方向のフリックとみなす */
const THRESHOLD = 22;

export function directionOf(dx: number, dy: number): number {
  if (Math.hypot(dx, dy) < THRESHOLD) return 0;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 3) : dy < 0 ? 2 : 4;
}

/**
 * 文字キーの押下状態。指が重なる速い入力でも押した順に入力されるよう、
 * 次の押下（別の文字キー・機能キー）が来た時点で、押し中のキーを先に確定する。
 */
export class FlickInput {
  /** x, y は指の現在位置（画面座標）。スライド中の候補を、指の先に出すのに使う */
  active = $state<{ key: string; dir: number; x: number; y: number } | null>(null);
  #pointerId = -1;
  #origin = { x: 0, y: 0 };
  #onchar: (c: string, key: string, dir: number) => void;
  #keys: Record<string, readonly string[]>;

  /** keys は押せるキーごとの [タップ, 左, 上, 右, 下] */
  constructor(onchar: (c: string, key: string, dir: number) => void, keys: Record<string, readonly string[]> = FLICK_KEYS) {
    this.#onchar = onchar;
    this.#keys = keys;
  }

  down(pointerId: number, key: string, x: number, y: number) {
    this.commit();
    this.#pointerId = pointerId;
    this.#origin = { x, y };
    this.active = { key, dir: 0, x, y };
  }

  move(pointerId: number, x: number, y: number) {
    if (this.active && pointerId === this.#pointerId) {
      this.active.dir = directionOf(x - this.#origin.x, y - this.#origin.y);
      this.active.x = x;
      this.active.y = y;
    }
  }

  /** すでに次の押下で確定済みの指の離れは、ここで無視される */
  up(pointerId: number) {
    if (pointerId === this.#pointerId) this.commit();
  }

  cancel(pointerId: number) {
    if (pointerId === this.#pointerId) this.active = null;
  }

  /** 押し中の文字キーを確定する */
  commit() {
    if (!this.active) return;
    const { key, dir } = this.active;
    const c = this.#keys[key]![dir];
    this.active = null;
    if (c) this.#onchar(c, key, dir);
  }

  /** 機能キー（゛゜小・削除など）の押下。押し中の文字を先に確定してから動かす */
  press(fn: () => void) {
    this.commit();
    fn();
  }
}
