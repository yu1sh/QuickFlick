import { TYPABLE } from '../../shared/flick';

const ROWS: [string, string][] = [
  ['', 'あいうえお'], ['k', 'かきくけこ'], ['s', 'さしすせそ'], ['t', 'たちつてと'], ['n', 'なにぬねの'],
  ['h', 'はひふへほ'], ['m', 'まみむめも'], ['r', 'らりるれろ'], ['g', 'がぎぐげご'], ['z', 'ざじずぜぞ'],
  ['d', 'だぢづでど'], ['b', 'ばびぶべぼ'], ['p', 'ぱぴぷぺぽ'], ['x', 'ぁぃぅぇぉ'], ['l', 'ぁぃぅぇぉ'],
];
const VOWELS = 'aiueo';

const entries: [string, string][] = [
  ['nn', 'ん'], ['wa', 'わ'], ['wo', 'を'], ['ya', 'や'], ['yu', 'ゆ'], ['yo', 'よ'],
  ['shi', 'し'], ['chi', 'ち'], ['tsu', 'つ'], ['fu', 'ふ'], ['ji', 'じ'],
  ['xya', 'ゃ'], ['xyu', 'ゅ'], ['xyo', 'ょ'], ['lya', 'ゃ'], ['lyu', 'ゅ'], ['lyo', 'ょ'],
  ['xtu', 'っ'], ['ltu', 'っ'], ['xtsu', 'っ'], ['ltsu', 'っ'],
];
for (const [p, kana] of ROWS) [...kana].forEach((k, i) => entries.push([p + VOWELS[i], k]));
// 拗音: きゃ・しゃ・ちゃ・じゃ など
const YOUON: [string, string][] = [
  ['ky', 'き'], ['sy', 'し'], ['ty', 'ち'], ['ny', 'に'], ['hy', 'ひ'], ['my', 'み'], ['ry', 'り'], ['gy', 'ぎ'], ['zy', 'じ'], ['by', 'び'], ['py', 'ぴ'], ['dy', 'ぢ'],
  ['sh', 'し'], ['ch', 'ち'], ['j', 'じ'],
];
for (const [p, k] of YOUON) [...'ゃゅょ'].forEach((s, i) => entries.push([p + 'auo'[i], k + s]));

/** ローマ字 → かな。キーボードで打てない文字（TYPABLE 外）になるものは入れない */
export const ROMAJI = new Map(entries.filter(([, v]) => [...v].every((c) => TYPABLE.has(c))));
/** 続きを打てば かな になる、途中の綴り */
const PREFIXES = new Set([...ROMAJI.keys()].flatMap((k) => [...k].map((_, i) => k.slice(0, i + 1))));

/**
 * 打ちかけのローマ字を、できるところまでかなにする。
 * rest は、まだ かな に決まらない末尾（続きを待つ綴り）。
 */
export function romajiFeed(buf: string): { kana: string; rest: string } {
  let kana = '';
  let s = buf;
  while (s) {
    const key = [4, 3, 2, 1].map((n) => s.slice(0, n)).find((k) => ROMAJI.has(k));
    if (key) {
      kana += ROMAJI.get(key);
      s = s.slice(key.length);
    } else if (s[0] === s[1] && /[^aiueon]/.test(s[0]!)) {
      kana += 'っ';
      s = s.slice(1);
    } else if (s[0] === 'n' && s.length > 1 && !'aiueoyn'.includes(s[1]!)) {
      kana += 'ん';
      s = s.slice(1);
    } else if (PREFIXES.has(s)) {
      break;
    } else {
      s = s.slice(1); // 打てない綴りは捨てる
    }
  }
  return { kana, rest: s };
}

/** 綴りに使う英字。ここに無い英字（q・v）は、押してもかなにならない */
export const ROMAJI_LETTERS: ReadonlySet<string> = new Set([...ROMAJI.keys()].join(''));
