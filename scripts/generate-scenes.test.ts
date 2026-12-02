import { describe, expect, it } from 'vitest';
import { SCENES } from '../src/shared/scenes';
import { buildGeneratePrompt, buildReadingPrompt, buildReviewPrompt } from './generate-scenes';

describe('Gemini プロンプト', () => {
  it('ターンごとの文字数・禁止事項・状況・例が入る', () => {
    const p = buildGeneratePrompt(['既読スルー', '飲み会'], [SCENES[0]!]);
    expect(p).toContain('1ターン目: reading が 8〜14 文字');
    expect(p).toContain('5ターン目: reading が 25〜36 文字');
    expect(p).toContain('自傷');
    expect(p).toContain('返信を急かす');
    expect(p).toContain('カタカナは打てない');
    expect(p).toContain('シーン2の状況: 飲み会');
    expect(p).toContain(`reply: ${SCENES[0]!.turns[0]!.reply}`);
    expect(buildReadingPrompt(['今なに？'])).toContain('1. 今なに？');
    expect(buildReviewPrompt([SCENES[0]!])).toContain('## シーン0');
  });
});
