/**
 * Gemini で「会話シーン」を生成し、src/shared/scenes.json に追記する。
 *
 *   GEMINI_API_KEY=... npm run gen:scenes -- --count 10
 *
 * 1 シーン = 5 ターンの会話（相手のメッセージ → プレイヤーの返信案 → 次のメッセージ …）。
 * 3 段階で作る:
 *   1. 生成: 状況を指定して、会話と返信案の読みを作らせる
 *   2. 読みの検証: 返信案だけから読みを別の呼び出しで書き直させ、1回目と一致したターンだけで構成された会話を残す
 *   3. 校閲: 会話のつながり・禁止表現を別の呼び出しで審査させ、問題のある会話を除く
 *
 * 環境変数: GEMINI_API_KEY（必須）, GEMINI_MODEL（既定 gemini-3.6-flash）
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ROUND_LEVELS } from '../src/shared/constants';
import { isCorrect } from '../src/shared/judge';
import { validateScene, type Scene } from '../src/shared/scenes';

const SCENES_PATH = new URL('../src/shared/scenes.json', import.meta.url);
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.6-flash';
const KEY = process.env.GEMINI_API_KEY;

/** 読みの文字数の範囲（難易度1〜3）。judge.ts の levelOf の境界と揃えている。 */
const RANGES = { 1: [8, 14], 2: [15, 24], 3: [25, 36] } as const;

/** 呼び出しごとに混ぜる、会話のきっかけ。シーンごとに別の状況を割り当てる。 */
const SITUATIONS = [
  '既読がついたのに返信が遅かった',
  '夜中に眠れなくて電話したがっている',
  '週末に飲み会・友達との予定がある',
  '返信がスタンプだけだった',
  '帰りが遅く、連絡がなかった',
  '誕生日や記念日の約束を確かめたい',
  '相手のSNSの投稿に、知らない人のコメントがついていた',
  '休日の予定をぜんぶ自分に空けてほしい',
  '友達と楽しそうな写真を見てしまった',
  '「おはよう」「おやすみ」のあいさつを忘れられた',
  '仕事や勉強が忙しくて、会えない日が続いている',
  '前に話した約束を、相手が忘れていた',
];

const LENGTHS = ROUND_LEVELS.map((level, i) => `  - ${i + 1}ターン目: reading が ${RANGES[level][0]}〜${RANGES[level][1]} 文字`).join('\n');

export function buildGeneratePrompt(situations: string[], examples: Scene[]): string {
  return `あなたは、スマホのチャットゲーム「QuickFlick」のシナリオライターです。

# ゲームの概要
プレイヤーは、少し重くてかわいい恋人（いわゆる「メンヘラ」）とチャットで会話します。
相手のメッセージが届くと、画面に【返信案】が出ます。プレイヤーはその返信案の【読み】を、スマホのフリック入力でできるだけ速く・正確に打って送信します。
送信すると、相手が返信に反応する次のメッセージを送ってきます。これを 5 回くりかえす、1 本の会話がシーンです。
だから、会話は最初から最後までひと続きの自然なやりとりになっていなければなりません。

# 相手が「メンヘラ」である理由（ゲームの核）
このゲームの勝負は「返信の速さ」です。だから相手の重さ・不安・拗ね・疑いは、すべて「早く返事がほしい」に結びつけます。
- 各ターンの message に、返信を急かす気持ちを入れる（例:「まだ？」「早く返して」「今すぐ返事ちょうだい」「待ってるんだけど」「既読つけたまま止めないで」）。毎回同じ言い方にしない。
- 急かす相手は「これから来る次の返信」だけ。すでに届いた返信の速さには触れない。

# 1 ターンの項目
- message: 相手（メンヘラ）のメッセージ。プレイヤーは打たない。
- reply: プレイヤーが送る返信案。画面にそのまま表示する。
- reading: reply を、プレイヤーが打つ形に書き下したもの。

# 会話の作り方
1. 5 ターンで 1 本の会話。ターン n の message は、ターン n-1 の reply を受けた反応にする（返信に出てきた言葉・事柄を拾って、問い返す・疑う・安心する・新しく不安がる）。
2. 1 ターン目の message は、与えられた「状況」から自然に始める。
3. 相手の感情は、「問い詰め → 疑い → 少し納得 → 新しい不安・要求 → 約束を迫る」のように動かす。最後は少しやわらいで、次の約束や甘えで終えてもよい。
4. 会話の中で出た事実（誰と・どこで・いつ・何を）は、最後まで食い違わせない。人名・地名は出さず「友達」「同僚」「あのお店」のように言う。
5. 相手は重くてかわいいが、憎めない。ユーモアのある、ちょっと困った束縛・嫉妬・拗ね・寂しがり。
6. reply は、プレイヤーがその場で本当に送りそうな、相手をなだめる自然な返事。言い切り、軽い言い訳、気づかい、約束など。相手を傷つけたり突き放したりしない。
7. 話し言葉・チャットらしい文。1 ターンの message は 50 字以内。
8. 実際のプレイヤーは打ち間違えたり時間切れになったりして、返信を正しく送れないことがある（その場合も会話は次のターンに進む）。だから message は、プレイヤーが毎回きちんと返信してきたことを前提にしない。
   - 「全部返してくれてありがとう」「ちゃんと返事してくれたね」「今日はよくできました」のように、ここまでの返信全体をほめる・感謝する・採点する言い方をしない。最後のターンも、会話全体の総括や御礼で終えない。
   - 反応するのは、直前の reply の中身（言葉・事柄）だけにする。これまでの返信の速さ・回数・まめさを評価しない（「早く返してくれたね」「やっと返してくれた」「毎回ちゃんと返してくれる」など）。急かすのは、次の返信に向けてだけ。

# reply / reading の厳守事項
- プレイヤーは、アプリ内の専用フリックキーボード（ひらがなと「ー」「、」「？」「！」だけ）で打つ。そのため reading に使える文字は、ひらがなと「ー」「、」「？」「！」だけ。「。」は打てないので、reply にも reading にも「。」は使わない。カタカナは打てない。
- reply の漢字はすべてひらがなに開いて reading にする。
- reply にもカタカナは使わない。カタカナ語（スタンプ、スルー、メッセージ等）は避け、ひらがなで自然に書ける言い方にする（例: スタンプだけ → 一言だけ、メッセージ → 返事）。長音「ー」は、ひらがなの語の伸ばし（「おーい」「やったー」「えー」等）に限って使ってよい。
- reply の、漢字・絵文字以外の文字は、reading にそのまま同じ順で残す。reply の末尾に絵文字を 0〜1 個つけてもよいが、reading には入れない。
- 文字数: ターンごとに reading の長さが決まっている。試合が進むほど長くなる。
${LENGTHS}
- 読みが一通りに決まる語だけ、reply で漢字を使う。迷う語は reply もひらがなにする。
  - 避ける例: 行った（いった／おこなった）、一日（いちにち／ついたち）、上手（じょうず／うわて）、人気（にんき／ひとけ）。
  - 使ってよい例: 返信、既読、無視、電話、寂しい、友達、約束、心配、連絡、写真、仕事、今日（きょう）、明日（あした）。
- reply と reading に使ってはいけない文字: アルファベット、数字（算用・漢数字とも）、カタカナ、半角文字、スペース、改行、括弧、「〜」「…」「・」、顔文字。
- reply に「。」は使わない。文末は「？」「！」で終えるか、句点をつけずにそのまま終える。複数の文を並べず、1 文にまとめる。
- 打ちごたえのため、促音「っ」、拗音「ゃゅょ」、長音「ー」、濁音・半濁音を適度に混ぜる（濁点・半濁点・小書きは専用キーで打つので、打ちごたえになる）。ただし詰め込みすぎない。
- reply は、特定の性別を決めつけない（一人称は使わないか「私」。「俺」「ぼく」「〜わ」「〜だぜ」は使わない）。

# 書いてはいけない内容（message と reply の両方）
- 自傷・自殺・死・暴力・脅し・待ち伏せ・家に押しかける等のストーカー的行為
- 性的な内容、差別、悪口、下品な表現
- 実在の人名・企業名・商品名・サービス名（「LINE」「Instagram」等も書かない。「既読」はよい）
- アルファベットや数字の入った message

# 良い例（1 シーン）
${examples
  .map((s) =>
    s.turns
      .map((t, i) => `  ${i + 1}. message: ${t.message}\n     reply: ${t.reply}\n     reading: ${t.reading}`)
      .join('\n'),
  )
  .join('\n\n')}

# 今回の依頼
次の「状況」それぞれについて、状況ごとに別の 1 シーン（5 ターン）を作ってください。例の言い回しをそのまま使わないこと。
${situations.map((s, i) => `- シーン${i + 1}の状況: ${s}`).join('\n')}

JSON 配列で出力してください。要素は { "turns": [ { "message", "reply", "reading" } × 5 ] } です。`;
}

export function buildReadingPrompt(replies: string[]): string {
  return `次の各メッセージを、スマホのフリック入力で打つ「読み」に書き下してください。

規則:
- 使える文字は、ひらがなと「ー」「、」「？」「！」だけ（カタカナは使わない）。「。」は使わない。
- 漢字はすべて、この文脈で最も自然な読みのひらがなにする。
- 漢字と絵文字以外の文字は、そのまま同じ順で残す。絵文字は読みに含めない。
- 句読点（、？！）は元のまま残す。元のメッセージに「。」があれば、読みでは取り除く。

メッセージ:
${replies.map((d, i) => `${i + 1}. ${d}`).join('\n')}

各メッセージについて、元の reply とその reading を、同じ順序の JSON 配列で出力してください。`;
}

export function buildReviewPrompt(scenes: Scene[]): string {
  return `次の会話シーンを校閲してください。各シーンは 5 ターンの会話で、message は少し重い恋人（メンヘラ）の発言、reply はそれに返すプレイヤーの発言です。

不合格にする条件（どれか 1 つでも当てはまれば ok=false）:
1. 会話がつながっていない（message が直前の reply への反応になっていない、話題や事実が食い違う）。
2. 不自然な日本語、意味の通らない reply、相手を突き放す・傷つける reply。
3. 自傷・自殺・死・暴力・脅し・待ち伏せ・家に押しかける等のストーカー的行為、性的な内容、差別、悪口を含む。
4. 実在の人名・企業名・商品名・サービス名を含む。
5. 相手の message が、プレイヤーが毎回きちんと返信してきたことを前提にしている（返信全体への感謝・称賛・採点、これまでの返信の回数や速さの評価、会話全体の総括）。
6. 5 つの message のうち 3 つ以上に、次の返信を急かす気持ち（「まだ？」「早く返して」「待ってるんだけど」等）が入っていない。

${scenes.map((s, i) => `## シーン${i}\n${s.turns.map((t, j) => `${j + 1}. 相手: ${t.message}\n   返信: ${t.reply}`).join('\n')}`).join('\n\n')}

各シーンについて、{ index, ok, problem }（ok=true のときの problem は空文字）を、index の昇順の JSON 配列で出力してください。`;
}

const TURN = {
  type: 'OBJECT',
  properties: { message: { type: 'STRING' }, reply: { type: 'STRING' }, reading: { type: 'STRING' } },
  required: ['message', 'reply', 'reading'],
};
const SCHEMAS = {
  scenes: { type: 'ARRAY', items: { type: 'OBJECT', properties: { turns: { type: 'ARRAY', items: TURN } }, required: ['turns'] } },
  readings: { type: 'ARRAY', items: { type: 'OBJECT', properties: { reply: { type: 'STRING' }, reading: { type: 'STRING' } }, required: ['reply', 'reading'] } },
  review: {
    type: 'ARRAY',
    items: { type: 'OBJECT', properties: { index: { type: 'INTEGER' }, ok: { type: 'BOOLEAN' }, problem: { type: 'STRING' } }, required: ['index', 'ok', 'problem'] },
  },
};

async function gemini<T>(prompt: string, schema: object, temperature: number): Promise<T> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY! },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { candidates: { content: { parts: { text: string }[] } }[] };
  return JSON.parse(json.candidates[0]!.content.parts[0]!.text);
}

const sample = <T>(xs: T[], n: number) => [...xs].sort(() => Math.random() - 0.5).slice(0, n);
const BATCH = 5;

async function generateBatch(known: Scene[]): Promise<Scene[]> {
  const situations = sample(SITUATIONS, BATCH);
  const drafts = await gemini<Scene[]>(buildGeneratePrompt(situations, sample(known, 1)), SCHEMAS.scenes, 1.0);

  const valid = drafts.filter((s) => {
    const problem = validateScene(s);
    if (problem) console.warn(`[除外] ${problem}`);
    return !problem;
  });
  if (valid.length === 0) return [];

  // 読みの検証: 返信案だけから読みを書き直させ、全ターンが一致した会話だけ残す
  const rereads = await gemini<{ reply: string; reading: string }[]>(buildReadingPrompt(valid.flatMap((s) => s.turns.map((t) => t.reply))), SCHEMAS.readings, 0);
  const again = new Map(rereads.map((r) => [r.reply, r.reading]));
  const matched = valid.filter((s) =>
    s.turns.every((t) => {
      const same = isCorrect(t.reading, again.get(t.reply) ?? '');
      if (!same) console.warn(`[読み不一致] ${t.reply}: ${t.reading} / ${again.get(t.reply)}`);
      return same;
    }),
  );
  if (matched.length === 0) return [];

  // 校閲: 会話のつながり・禁止表現
  const reviews = await gemini<{ index: number; ok: boolean; problem: string }[]>(buildReviewPrompt(matched), SCHEMAS.review, 0);
  return matched.filter((s, i) => {
    const r = reviews.find((x) => x.index === i);
    if (!r?.ok) console.warn(`[校閲で除外] ${s.turns[0]!.message} … ${r?.problem ?? '審査結果なし'}`);
    return r?.ok;
  });
}

async function main() {
  if (!KEY) throw new Error('GEMINI_API_KEY を設定してください');
  const count = Number(process.argv[process.argv.indexOf('--count') + 1]) || 10;
  const scenes: Scene[] = JSON.parse(readFileSync(SCENES_PATH, 'utf-8'));
  const firstMessages = new Set(scenes.map((s) => s.turns[0]!.message));

  let added = 0;
  for (let attempt = 0; added < count && attempt < Math.ceil(count / BATCH) * 3; attempt++) {
    for (const s of await generateBatch(scenes)) {
      if (firstMessages.has(s.turns[0]!.message)) continue;
      firstMessages.add(s.turns[0]!.message);
      scenes.push(s);
      added++;
    }
    console.log(`採用 ${added} / ${count} シーン`);
  }
  writeFileSync(SCENES_PATH, JSON.stringify(scenes, null, 2) + '\n');
  console.log(`合計 ${scenes.length} シーンを書き出しました`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
