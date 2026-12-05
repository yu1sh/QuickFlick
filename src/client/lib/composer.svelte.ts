import { romajiFeed } from './romaji';

/**
 * 入力欄の状態。日本語 IME の「未確定」を再現する。
 * text の先頭 confirmed 文字が確定済み、残りが未確定（下線つきで表示する）。
 * 確定済みの範囲に触れる編集（その手前への挿入・削除・小書き）をしたら、全体が未確定に戻る。
 */
export class Composer {
  text = $state('');
  caret = $state(0);
  confirmed = $state(0);

  /** 打ちかけの「n」は、続きが来ないなら「ん」にする（にほn → にほん） */
  #settleN() {
    const head = this.text.slice(0, this.caret);
    if (!/(?<![a-z])n$/.test(head)) return;
    this.text = head.slice(0, -1) + 'ん' + this.text.slice(this.caret);
  }

  insert(c: string) {
    this.#settleN();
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

  /** 「゛゜小」・連打: カーソルの直前の文字を、別の文字に置き換える */
  transform(fn: (c: string) => string) {
    if (this.caret === 0) return;
    if (this.caret <= this.confirmed) this.confirmed = 0;
    this.text = this.text.slice(0, this.caret - 1) + fn(this.text[this.caret - 1]!) + this.text.slice(this.caret);
  }

  /** ローマ字キー: カーソル直前の打ちかけの綴りに続けて、できるところまでかなにする */
  insertRoman(letter: string) {
    const pending = /[a-z]*$/.exec(this.text.slice(0, this.caret))![0];
    const { kana, rest } = romajiFeed(pending + letter);
    const start = this.caret - pending.length;
    if (start < this.confirmed) this.confirmed = 0;
    this.text = this.text.slice(0, start) + kana + rest + this.text.slice(this.caret);
    this.caret = start + kana.length + rest.length;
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
    this.#settleN();
    this.confirmed = this.text.length;
  }
}
