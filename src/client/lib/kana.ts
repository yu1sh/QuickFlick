import { CYCLES, FLICK_KEYS } from '../../shared/flick';

const DAKUTEN = 'がぎぐげござじずぜぞだぢづでどばびぶべぼ';
const HANDAKUTEN = 'ぱぴぷぺぽ';
const SMALL = 'ぁぃぅぇぉっゃゅょ';

/** 「゛゜小」キーのタップ（順送り）と違い、フリックは狙った形に一発で変える。その形になれない文字はそのまま。 */
const pick = (forms: string) => (c: string) => [...(CYCLES.find((g) => g.includes(c)) ?? '')].find((x) => forms.includes(x)) ?? c;

export const toDakuten = pick(DAKUTEN);
export const toHandakuten = pick(HANDAKUTEN);
export const toSmall = pick(SMALL);

/** 同じキーを続けて押したと見なす間隔（ms） */
const TAP_WINDOW = 1000;

/** ガラケー式: 同じキーを続けて押すと、直前の文字が あ→い→う… と替わる */
export class MultiTap {
  #last: { key: string; index: number; at: number } | null = null;

  /** 次に入る文字。replace が true なら、直前の文字を置き換える */
  tap(key: string, now = Date.now()): { char: string; replace: boolean } {
    const chars = FLICK_KEYS[key]!.filter(Boolean);
    const last = this.#last;
    const again = !!last && last.key === key && now - last.at < TAP_WINDOW;
    const index = again ? (last.index + 1) % chars.length : 0;
    this.#last = { key, index, at: now };
    return { char: chars[index]!, replace: again };
  }

  /** ほかのキーや編集が入ったら、続けて押した扱いをやめる */
  reset() {
    this.#last = null;
  }
}
