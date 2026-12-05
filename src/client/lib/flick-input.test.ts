import { describe, expect, it } from 'vitest';
import { directionOf, FlickInput } from './flick-input.svelte';

function setup() {
  const log: string[] = [];
  const flick = new FlickInput((c) => log.push(c));
  const small = () => flick.press(() => log.push('小'));
  return { log, flick, small };
}

describe('FlickInput', () => {
  it('単独のタップとフリックは、離したときに入力される', () => {
    const { log, flick } = setup();
    flick.down(1, 'か', 100, 100);
    flick.up(1);
    flick.down(2, 'か', 100, 100);
    flick.move(2, 70, 100);
    flick.up(2);
    expect(log).toEqual(['か', 'き']);
  });

  it('文字キーを離す前に「小」を押しても、直前の文字に小が付く順になる', () => {
    const { log, flick, small } = setup();
    flick.down(1, 'か', 100, 100);
    small();
    flick.up(1);
    expect(log).toEqual(['か', '小']);
  });

  it('前の指が離れる前に次の文字キーを押しても、押した順に入力される', () => {
    const { log, flick } = setup();
    flick.down(1, 'か', 100, 100);
    flick.down(2, 'は', 200, 100);
    flick.up(1);
    flick.up(2);
    expect(log).toEqual(['か', 'は']);
  });

  it('次のキーを押す前に動かしたフリック方向は、前のキーの確定に使われる', () => {
    const { log, flick } = setup();
    flick.down(1, 'か', 100, 100);
    flick.move(1, 70, 100);
    flick.down(2, 'さ', 200, 100);
    flick.up(2);
    flick.up(1);
    expect(log).toEqual(['き', 'さ']);
  });

  it('確定済みの指が動いても、次の指のフリック方向は変わらない', () => {
    const { log, flick } = setup();
    flick.down(1, 'か', 100, 100);
    flick.down(2, 'さ', 200, 100);
    flick.move(1, 0, 100);
    flick.up(2);
    expect(log).toEqual(['か', 'さ']);
  });

  it('押したキーと方向も、文字といっしょに渡される', () => {
    const calls: [string, string, number][] = [];
    const flick = new FlickInput((c, key, dir) => calls.push([c, key, dir]), { か: ['か', 'き', 'く', 'け', 'こ'] });
    flick.down(1, 'か', 100, 100);
    flick.move(1, 100, 70);
    flick.up(1);
    expect(calls).toEqual([['く', 'か', 2]]);
  });
});

describe('FlickInput の指の位置', () => {
  it('スライド中の指の位置を覚え、離したら消える', () => {
    const flick = new FlickInput(() => {});
    flick.down(1, 'か', 100, 100);
    expect(flick.active).toMatchObject({ dir: 0, x: 100, y: 100 });
    flick.move(1, 60.5, 104);
    expect(flick.active).toMatchObject({ dir: 1, x: 60.5, y: 104 });
    flick.up(1);
    expect(flick.active).toBeNull();
  });
});

describe('directionOf', () => {
  it('しきい値未満はタップ、超えたら大きく動いた軸の方向', () => {
    expect(directionOf(5, -5)).toBe(0);
    expect(directionOf(-30, 5)).toBe(1);
    expect(directionOf(5, -30)).toBe(2);
    expect(directionOf(30, 5)).toBe(3);
    expect(directionOf(5, 30)).toBe(4);
  });
});
