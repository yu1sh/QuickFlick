export interface Character {
  id: string;
  name: string;
  emoji: string;
  hue: number;
  /** DM 一覧に出る、相手の最新メッセージ風の一言 */
  preview: string;
  /** 打ち間違えた回数（その試合の通算）に応じた怒り。回数が足りなければ最後を使う。 */
  angry: string[];
  intro: string;
  outro: string;
}

export const CHARACTERS: Character[] = [
  {
    id: 'mio',
    name: 'みお',
    emoji: '🌙',
    hue: 270,
    preview: 'ねえ、起きてる？',
    angry: ['え、今の適当に返事してない…？', 'ねえ、ちゃんと私のこと見てよ…', 'もういい。やっぱり私のことどうでもいいんだ'],
    intro: 'みおがオンラインになりました',
    outro: 'もう遅いから、そろそろ寝るね。ずっと一緒にいてね🌙',
  },
  {
    id: 'yuina',
    name: 'ゆいな',
    emoji: '🔒',
    hue: 335,
    preview: '今どこ？誰といるの？',
    angry: ['は？今の適当に返したでしょ', '誰と話しながら返信してるの？', 'ちゃんと見てるからね。やり直し'],
    intro: 'ゆいながオンラインになりました',
    outro: '今日はここまでにしてあげる♡ 明日もちゃんと連絡してね',
  },
  {
    id: 'ren',
    name: 'れん',
    emoji: '😤',
    hue: 205,
    preview: '別にいいけど。',
    angry: ['あー、適当に返事してる…', '別にいいけどさ。どうせ僕なんて', '…もういい。知らない'],
    intro: 'れんがオンラインになりました',
    outro: '別に、楽しかったとかじゃないから。…また明日ね',
  },
];

export const characterById = (id: string): Character => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]!;
