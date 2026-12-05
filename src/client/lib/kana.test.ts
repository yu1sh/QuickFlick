import { describe, expect, it } from 'vitest';
import { FLICK_KEYS } from '../../shared/flick';
import { MultiTap, toDakuten, toHandakuten, toSmall } from './kana';

describe('濁点・半濁点・小書きへのフリック', () => {
  it('狙った形にする', () => {
    expect(toDakuten('か')).toBe('が');
    expect(toDakuten('は')).toBe('ば');
    expect(toHandakuten('は')).toBe('ぱ');
    expect(toSmall('つ')).toBe('っ');
    expect(toSmall('や')).toBe('ゃ');
    expect(toSmall('あ')).toBe('ぁ');
  });

  it('すでにその形でも、別の形からでも、その形になる', () => {
    expect(toDakuten('が')).toBe('が');
    expect(toDakuten('ぱ')).toBe('ば');
    expect(toHandakuten('ば')).toBe('ぱ');
    expect(toSmall('っ')).toBe('っ');
  });

  it('なれない文字はそのまま', () => {
    expect(toDakuten('あ')).toBe('あ');
    expect(toHandakuten('か')).toBe('か');
    expect(toSmall('か')).toBe('か');
    expect(toDakuten('、')).toBe('、');
  });
});

describe('MultiTap', () => {
  it('同じキーを続けて押すと、直前の文字が順に替わって一周する', () => {
    const t = new MultiTap();
    expect(t.tap('あ', 0)).toEqual({ char: 'あ', replace: false });
    expect(t.tap('あ', 100)).toEqual({ char: 'い', replace: true });
    expect(t.tap('あ', 200)).toEqual({ char: 'う', replace: true });
    expect(t.tap('あ', 300).char).toBe('え');
    expect(t.tap('あ', 400).char).toBe('お');
    expect(t.tap('あ', 500)).toEqual({ char: 'あ', replace: true });
  });

  it('空きのある行は詰めて回る', () => {
    const t = new MultiTap();
    expect(['や', 'や', 'や', 'や'].map((k, i) => t.tap(k, i).char)).toEqual(['や', 'ゆ', 'よ', 'や']);
  });

  it('別のキー・間隔が空いたとき・reset のあとは、新しく入れる', () => {
    const t = new MultiTap();
    t.tap('あ', 0);
    expect(t.tap('か', 100)).toEqual({ char: 'か', replace: false });
    expect(t.tap('か', 5000)).toEqual({ char: 'か', replace: false });
    t.reset();
    expect(t.tap('か', 5100)).toEqual({ char: 'か', replace: false });
  });

  it('連打で、フリックで打てる文字がすべて打てる', () => {
    for (const [key, chars] of Object.entries(FLICK_KEYS)) {
      const t = new MultiTap();
      const typed = new Set(chars.map((_, i) => t.tap(key, i).char));
      expect([...typed].sort()).toEqual(chars.filter(Boolean).sort());
    }
  });
});
