import { cycleChar } from '../../shared/flick';

/**
 * 入力欄の状態。日本語 IME の「未確定」を再現する。
 * text の先頭 confirmed 文字が確定済み、残りが未確定（下線つきで表示する）。
 * 確定済みの範囲に触れる編集（その手前への挿入・削除・小書き）をしたら、全体が未確定に戻る。
 */
export class Composer {
  text = $state('');
  caret = $state(0);
  confirmed = $state(0);

  insert(c: string) {
    if (this.caret < this.confirmed) this.confirmed = 0;
    this.text = this.text.slice(0, this.caret) + c + this.text.slice(this.caret);
    this.caret++;
  }

  backspace() {
    if (this.caret === 0) return;
    if (this.caret <= this.confirmed) this.confirmed = 0;
    this.text = this.text.slice(0, this.caret - 1) + this.text.slice(this.caret);
    this.caret--;
  }

  /** 「゛゜小」: カーソルの直前の文字を、濁点・半濁点・小書きに切り替える */
  small() {
    if (this.caret === 0) return;
    if (this.caret <= this.confirmed) this.confirmed = 0;
    this.text = this.text.slice(0, this.caret - 1) + cycleChar(this.text[this.caret - 1]!) + this.text.slice(this.caret);
  }

  /** 全消。未確定・確定の両方を消す */
  clear() {
    this.text = '';
    this.caret = 0;
    this.confirmed = 0;
  }

  left() {
    this.caret = Math.max(0, this.caret - 1);
  }

  right() {
    this.caret = Math.min(this.text.length, this.caret + 1);
  }

  /** 確定キー: 入力文章を確定する（送信はしない） */
  confirm() {
    this.confirmed = this.text.length;
  }
}
