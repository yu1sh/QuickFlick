import data from './scenes.json' with { type: 'json' };
import { ROUNDS, ROUND_LEVELS } from './constants';
import { levelOf, READING_PATTERN } from './judge';

/** 会話の 1 往復: 相手のメッセージ → プレイヤーが打つ返信 */
export interface Turn {
  /** 相手（メンヘラ）のメッセージ。表示のみ。 */
  message: string;
  /** 返信案。画面に出す。漢字・末尾の絵文字を含んでよい（カタカナは使わない）。 */
  reply: string;
  /** 返信案の読み。プレイヤーが打つ文字列。ひらがなと ー、？！のみ。replyの「。」は読みに含めない。 */
  reading: string;
}

/** 1 試合ぶんの会話。次のメッセージは直前の返信を受けた内容になっている。 */
export interface Scene {
  turns: Turn[];
}

export const SCENES: Scene[] = data;

export const pickScene = (scenes: Scene[], rand: () => number = Math.random): Scene =>
  scenes[Math.floor(rand() * scenes.length)]!;

/**
 * 会話として使えるかを検査する。問題があれば理由、なければ null。
 * 読みの正しさ（漢字→読み）そのものは検査できないので、
 * 「replyの漢字と「。」以外の文字が、readingに同じ順で含まれる」ことで取り違えを弾く。
 */
export function validateScene({ turns }: Scene): string | null {
  if (turns.length !== ROUNDS) return `ターン数が${ROUNDS}ではない: ${turns.length}`;
  for (const [i, { message, reply, reading }] of turns.entries()) {
    if (!message.trim() || message.length > 60) return `messageが空、または長すぎる: ${message}`;
    if (!READING_PATTERN.test(reading)) return `readingに使えない文字: ${reading}`;
    if (levelOf(reading) !== ROUND_LEVELS[i]) return `${i + 1}ターン目の長さが難易度${ROUND_LEVELS[i]}に合わない: ${reading}`;
    const plain = reply.replace(/\p{Extended_Pictographic}|️/gu, '');
    if (!/^[\p{Script=Han}ぁ-ゖー、。？！]+$/u.test(plain)) return `replyに使えない文字: ${reply}`;
    let at = 0;
    for (const c of [...plain].filter((c) => c !== '。' && !/\p{Script=Han}/u.test(c))) {
      at = reading.indexOf(c, at);
      if (at < 0) return `replyの「${c}」がreadingに対応していない: ${reply} / ${reading}`;
      at++;
    }
  }
  return null;
}
