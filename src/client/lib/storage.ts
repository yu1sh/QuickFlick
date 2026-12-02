const NAME_KEY = 'quickflick.name';
const RECORD_KEY = 'quickflick.record';
const HINTS_KEY = 'quickflick.hints';

export const loadName = () => localStorage.getItem(NAME_KEY) ?? '';
export const saveName = (name: string) => localStorage.setItem(NAME_KEY, name);

/** キーのヒント表示。未設定ならオン */
export const loadHints = () => localStorage.getItem(HINTS_KEY) !== 'off';
export const saveHints = (on: boolean) => localStorage.setItem(HINTS_KEY, on ? 'on' : 'off');

/** ソロの自己ベスト: 成功したラウンドが多いほど上、同じなら合計時間が短いほど上 */
export interface Score {
  correct: number;
  ms: number;
}

export const loadRecord = (): Score | null => {
  const raw = localStorage.getItem(RECORD_KEY);
  return raw ? (JSON.parse(raw) as Score) : null;
};

/** 自己ベストを更新したら true */
export function saveRecord(score: Score): boolean {
  const best = loadRecord();
  if (best && (best.correct > score.correct || (best.correct === score.correct && best.ms <= score.ms))) return false;
  localStorage.setItem(RECORD_KEY, JSON.stringify(score));
  return true;
}
