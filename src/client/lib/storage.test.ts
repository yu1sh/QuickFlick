import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHints, loadMode, saveHints, saveMode } from './storage';

describe('キーの補助表示の設定', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });

  it('未設定ならオン', () => {
    expect(loadHints()).toBe(true);
  });

  it('保存した値が次の読み込みで保たれる', () => {
    saveHints(false);
    expect(loadHints()).toBe(false);
    saveHints(true);
    expect(loadHints()).toBe(true);
  });
});

describe('入力方式の設定', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });

  it('未設定ならフリック', () => {
    expect(loadMode()).toBe('flick');
  });

  it('保存した値が次の読み込みで保たれる', () => {
    saveMode('all');
    expect(loadMode()).toBe('all');
  });

  it('知らない値はフリックに戻る', () => {
    localStorage.setItem('quickflick.keyboard-mode', 'qwerty');
    expect(loadMode()).toBe('flick');
  });
});
