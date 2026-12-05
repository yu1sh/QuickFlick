import { describe, expect, it } from 'vitest';
import { cycleChar } from '../../shared/flick';
import { Composer } from './composer.svelte';

const type = (c: Composer, s: string) => [...s].forEach((ch) => c.insert(ch));

describe('Composer', () => {
  it('打った文字は未確定で、確定キーで確定する', () => {
    const c = new Composer();
    type(c, 'あい');
    expect(c.confirmed).toBe(0);
    c.confirm();
    expect(c.text).toBe('あい');
    expect(c.confirmed).toBe(2);
  });

  it('確定のあとに打った文字は、また未確定になる', () => {
    const c = new Composer();
    type(c, 'あい');
    c.confirm();
    type(c, 'う');
    expect(c.text).toBe('あいう');
    expect(c.confirmed).toBe(2);
  });

  it('削除で確定済みの文字に入ると、全体が未確定に戻る', () => {
    const c = new Composer();
    type(c, 'あい');
    c.confirm();
    type(c, 'う');
    c.backspace();
    expect(c.confirmed).toBe(2);
    c.backspace();
    expect(c.text).toBe('あ');
    expect(c.confirmed).toBe(0);
  });

  it('カーソルが確定位置より左のとき、挿入・小書きも確定を未確定に戻す', () => {
    const c = new Composer();
    type(c, 'あい');
    c.confirm();
    c.left();
    c.insert('う');
    expect(c.text).toBe('あうい');
    expect(c.confirmed).toBe(0);

    c.confirm();
    c.left();
    c.transform(cycleChar);
    expect(c.text).toBe('ぁうい');
    expect(c.confirmed).toBe(0);
  });

  it('全消は、未確定・確定の両方を消す', () => {
    const c = new Composer();
    type(c, 'あい');
    c.confirm();
    type(c, 'う');
    c.clear();
    expect(c.text).toBe('');
    expect(c.caret).toBe(0);
    expect(c.confirmed).toBe(0);
  });

  it('打つ→確定→打つ→削除で未確定に戻る→全消の流れ', () => {
    const c = new Composer();
    type(c, 'こん');
    c.confirm();
    type(c, 'に');
    expect([c.text, c.confirmed]).toEqual(['こんに', 2]);
    c.backspace();
    c.backspace();
    expect([c.text, c.confirmed]).toEqual(['こ', 0]);
    c.clear();
    expect([c.text, c.confirmed]).toEqual(['', 0]);
  });

  it('ローマ字は、打ちかけの綴りがかなに変わるまで入力欄に残る', () => {
    const c = new Composer();
    c.insertRoman('k');
    expect(c.text).toBe('k');
    c.insertRoman('a');
    expect(c.text).toBe('か');
    expect(c.caret).toBe(1);
  });

  it('ローマ字は、カーソルより前の綴りだけを使う', () => {
    const c = new Composer();
    type(c, 'あk');
    c.left();
    c.insertRoman('i');
    expect(c.text).toBe('あいk');
    expect(c.caret).toBe(2);
  });

  it('確定済みの綴りを書き換えたら、全体が未確定に戻る', () => {
    const c = new Composer();
    c.insertRoman('k');
    c.confirm();
    c.insertRoman('a');
    expect(c.text).toBe('か');
    expect(c.confirmed).toBe(0);
  });

  it('打ちかけの n は、確定すると ん になる', () => {
    const c = new Composer();
    for (const l of 'nihon') c.insertRoman(l);
    expect(c.text).toBe('にほn');
    c.confirm();
    expect(c.text).toBe('にほん');
    expect(c.confirmed).toBe(3);
  });

  it('打ちかけの n に、かな・記号が続いたら ん になる', () => {
    const c = new Composer();
    c.insertRoman('n');
    c.insert('ー');
    expect(c.text).toBe('んー');
  });

  it('n のあとに子音・母音が続くときは、ふつうに綴りになる', () => {
    const c = new Composer();
    for (const l of 'nana') c.insertRoman(l);
    expect(c.text).toBe('なな');
    c.confirm();
    expect(c.text).toBe('なな');
  });

  it('q・v はかなにならず、英字のまま入力欄に残り、削除で消せる', () => {
    const c = new Composer();
    c.insertRoman('q');
    c.insertRoman('a');
    expect(c.text).toBe('qあ');
    c.backspace();
    c.backspace();
    expect(c.text).toBe('');
    c.insertRoman('v');
    expect(c.text).toBe('v');
    expect(c.caret).toBe(1);
  });
});
