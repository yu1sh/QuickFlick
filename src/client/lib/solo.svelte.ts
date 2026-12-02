import { ROUNDS, SOLO_ROUND_GAP_MS } from '../../shared/constants';
import type { Character } from '../../shared/characters';
import { isCorrect } from '../../shared/judge';
import { pickScene, SCENES } from '../../shared/scenes';
import { ChatSession, type SubmitResult } from './session.svelte';
import { loadRecord, saveRecord } from './storage';

export class SoloSession extends ChatSession {
  readonly kind = 'solo';

  private turns = pickScene(SCENES).turns;
  private done: { reply: string; ms: number; ok: boolean; timedOut: boolean; place: number | null }[] = [];

  constructor(character: Character) {
    super();
    this.character = character;
  }

  get title() {
    return this.character.name;
  }
  get subtitle() {
    return this.phase === 'typing' ? '入力中…' : '';
  }

  async start() {
    this.resetChat();
    this.phase = 'typing';
    this.push({ kind: 'system', text: this.character.intro });
    await this.sleep(700);
    if (!this.disposed) await this.presentRound(1, this.turns[0]!.message, this.turns[0]!.reply);
  }

  protected async submit(text: string, elapsedMs: number): Promise<SubmitResult> {
    return isCorrect(this.turns[this.round - 1]!.reading, text) ? { ok: true, ms: Math.round(elapsedMs) } : { ok: false, ms: 0 };
  }

  protected async afterRound({ ok, ms }: SubmitResult) {
    this.done.push({ reply: this.turns[this.round - 1]!.reply, ms, ok, timedOut: false, place: ok ? 1 : null });
    await this.sleep(SOLO_ROUND_GAP_MS);
    if (this.disposed) return;
    if (this.round < ROUNDS) return this.presentRound(this.round + 1, this.turns[this.round]!.message, this.turns[this.round]!.reply);

    const correct = this.done.filter((r) => r.ok).length;
    const totalMs = this.done.reduce((sum, r) => sum + r.ms, 0);
    const isNewBest = saveRecord({ correct, ms: totalMs });
    this.push({ kind: 'them', text: this.character.outro });
    await this.sleep(1800);
    if (this.disposed) return;
    this.phase = 'done';
    this.result = {
      standings: [{ rank: 1, name: 'あなた', points: correct, correct, me: true }],
      rounds: this.done,
      solo: { totalMs, isNewBest, best: loadRecord()! },
    };
    this.showResult = true;
    this.done = [];
  }
}
