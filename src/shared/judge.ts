import { TYPABLE } from './flick';

/** お題の「読み」に使える文字。アプリ内フリックキーボードで打てる、ひらがなと ー、。？！ だけ。 */
export const READING_PATTERN = new RegExp(`^[${[...TYPABLE].join('')}]+$`);

/** キーボードが出す文字は決まっているので、一言一句の完全一致で判定する。 */
export const isCorrect = (reading: string, input: string): boolean => reading === input;

/** 読みの長さから難易度区分（1〜3）を返す。 */
export function levelOf(reading: string): 1 | 2 | 3 {
  const n = reading.length;
  return n <= 14 ? 1 : n <= 24 ? 2 : 3;
}
