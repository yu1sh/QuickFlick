import { describe, expect, it } from 'vitest';
import { ROUNDS } from './constants';
import { cycleChar, TYPABLE } from './flick';
import { isCorrect, READING_PATTERN } from './judge';
import { pickScene, SCENES, validateScene, type Scene } from './scenes';

describe('judge', () => {
  it('一言一句の一致だけを正解にする', () => {
    expect(isCorrect('いまなにしてるの？', 'いまなにしてるの？')).toBe(true);
    expect(isCorrect('いまなにしてるの？', 'いまなにしてるの')).toBe(false);
    expect(isCorrect('いまなにしてるの？', '今なにしてるの？')).toBe(false);
    expect(isCorrect('いまなにしてるの？', 'いまなにしてるの?')).toBe(false); // 半角は別の文字
    expect(isCorrect('ありがとう', 'ありがとう ')).toBe(false);
  });
});

describe('scenes', () => {
  it('全てのシーンが検査を通る', () => {
    expect(SCENES.length).toBeGreaterThan(0);
    expect(SCENES.map(validateScene).filter(Boolean)).toEqual([]);
  });

  it('1試合ぶんの会話を丸ごと選ぶ', () => {
    for (let i = 0; i < 20; i++) expect(pickScene(SCENES).turns).toHaveLength(ROUNDS);
  });

  it('漢字の読み違い・打ち漏れ・長さ違いを検出する', () => {
    const ok = SCENES[0]!;
    const withTurn = (i: number, patch: Partial<Scene['turns'][number]>): Scene => ({
      turns: ok.turns.map((t, j) => (j === i ? { ...t, ...patch } : t)),
    });
    expect(validateScene(withTurn(2, { reading: 'しごとのあとにともだちとごはんきてたべたよ' }))).toMatch(/対応していない/);
    expect(validateScene(withTurn(2, { reading: 'しごとのあとにともだちとごはんたべてきたよ。' }))).toMatch(/使えない文字/);
    expect(validateScene(withTurn(0, { reply: 'ごめんね。' }))).toMatch(/replyに使えない文字/);
    expect(validateScene(withTurn(0, { reading: 'ABC' }))).toMatch(/使えない文字/);
    expect(validateScene(withTurn(0, { reading: 'ごめんね'.repeat(5) }))).toMatch(/難易度/);
    expect(validateScene({ turns: ok.turns.slice(1) })).toMatch(/ターン数/);
  });
});

describe('フリックキーボード', () => {
  it('濁点・半濁点・小書きを順番に切り替える', () => {
    expect(['か', 'が', 'は', 'ば', 'ぱ', 'つ', 'っ', 'づ', 'や', 'ゃ', 'あ', 'ぁ'].map(cycleChar)).toEqual(['が', 'か', 'ば', 'ぱ', 'は', 'っ', 'づ', 'つ', 'ゃ', 'や', 'ぁ', 'あ']);
    expect(cycleChar('ん')).toBe('ん');
  });

  it('打てる文字は、ひらがなと ー、？！ だけ', () => {
    expect([...TYPABLE].every((c) => /[ぁ-んー、？！]/.test(c))).toBe(true);
    for (const c of 'ぱっゃがづ、？！をんー') expect(TYPABLE.has(c)).toBe(true);
    for (const c of 'ア?!ゔ。') expect(TYPABLE.has(c)).toBe(false);
    expect(READING_PATTERN.test('ごめんね、ねてた！')).toBe(true);
    expect(READING_PATTERN.test('スタンプ')).toBe(false);
    expect(READING_PATTERN.test('おーい')).toBe(true);
  });

  it('お題の読みは、すべてキーボードで打てる', () => {
    for (const { turns } of SCENES) for (const t of turns) expect([...t.reading].filter((c) => !TYPABLE.has(c))).toEqual([]);
  });
});
