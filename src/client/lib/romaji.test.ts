import { describe, expect, it } from 'vitest';
import { TYPABLE } from '../../shared/flick';
import { ROMAJI, romajiFeed } from './romaji';

/** 1 文字ずつ打って、入力欄に残る文字列を返す */
function typeRoman(s: string): string {
  let pending = '';
  let out = '';
  for (const ch of s) {
    const { kana, rest } = romajiFeed(pending + ch);
    out += kana;
    pending = rest;
  }
  return out + pending;
}

describe('romajiFeed', () => {
  it.each([
    ['ka', 'か'],
    ['shi', 'し'],
    ['si', 'し'],
    ['kya', 'きゃ'],
    ['sha', 'しゃ'],
    ['ja', 'じゃ'],
    ['tta', 'った'],
    ['kitte', 'きって'],
    ['nn', 'ん'],
    ['nka', 'んか'],
    ['konnnichiha', 'こんにちは'],
    ['xtu', 'っ'],
    ['ltsu', 'っ'],
    ['xtsu', 'っ'],
    ['la', 'ぁ'],
    ['wo', 'を'],
  ])('%s → %s', (roman, kana) => {
    expect(typeRoman(roman)).toBe(kana);
  });

  it('途中の綴りは、そのまま残る', () => {
    expect(romajiFeed('k')).toEqual({ kana: '', rest: 'k' });
    expect(romajiFeed('sh')).toEqual({ kana: '', rest: 'sh' });
    expect(romajiFeed('kk')).toEqual({ kana: 'っ', rest: 'k' });
  });

  it('かなにならない英字は、そのまま残る', () => {
    expect(romajiFeed('q')).toEqual({ kana: 'q', rest: '' });
    expect(romajiFeed('qa')).toEqual({ kana: 'qあ', rest: '' });
    expect(romajiFeed('vu')).toEqual({ kana: 'vう', rest: '' });
    expect(romajiFeed('kq')).toEqual({ kana: 'kq', rest: '' });
    expect(romajiFeed('qq')).toEqual({ kana: 'qq', rest: '' });
  });

  it('キーボードで打てない文字（ゔ など）は出さない', () => {
    for (const v of ROMAJI.values()) for (const c of v) expect(TYPABLE.has(c)).toBe(true);
  });

  it('ローマ字で、かな（ひらがな）の打てる文字がすべて打てる', () => {
    const reachable = new Set([...ROMAJI.values()].flatMap((v) => [...v]));
    const missing = [...TYPABLE].filter((c) => /[ぁ-ん]/.test(c) && !reachable.has(c));
    expect(missing).toEqual([]);
  });
});
