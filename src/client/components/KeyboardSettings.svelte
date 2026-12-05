<script lang="ts">
  import { Composer } from '../lib/composer.svelte';
  import type { KeyboardMode } from '../lib/storage';
  import FlickKeyboard from './FlickKeyboard.svelte';

  let { mode = $bindable(), hints = $bindable(), onback }: { mode: KeyboardMode; hints: boolean; onback: () => void } = $props();

  const MODES: { id: KeyboardMode; label: string; note: string }[] = [
    { id: 'flick', label: 'フリック', note: 'キーを押したまま、上下左右にスライド' },
    { id: 'multitap', label: 'ガラケー', note: '同じキーを続けて押して あ→い→う…' },
    { id: 'romaji', label: 'ローマ字', note: 'QWERTY 配列で ka → か' },
    { id: 'all', label: '全部入り', note: 'フリックと連打を併用。ABC キーでローマ字へ' },
  ];

  // 試し打ち欄。Chat と同じく、OS のキーボードは使わず、アプリ内キーボードが直接書き換える
  const composer = new Composer();
  let field: HTMLDivElement | undefined = $state();
  $effect(() => {
    composer.text;
    composer.caret;
    field?.querySelector('.caret')?.scrollIntoView({ block: 'nearest' });
  });
</script>

<main>
  <header>
    <button class="back" onclick={onback} aria-label="戻る">
      <svg viewBox="0 0 24 24" width="26" height="26"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
    <h2>キーボード設定</h2>
  </header>

  <div class="body">
    <div role="radiogroup" aria-label="入力方式">
      {#each MODES as m (m.id)}
        <button class="mode" role="radio" aria-checked={mode === m.id} onclick={() => (mode = m.id)}>
          <i class="dot"></i>
          <span class="text"><strong>{m.label}</strong><small>{m.note}</small></span>
        </button>
      {/each}
    </div>

    <button class="switch" role="switch" aria-checked={hints} onclick={() => (hints = !hints)}>
      <span>キーの補助表示</span>
      <i class="track"></i>
    </button>
    <p class="build">ビルド {__BUILD__}（JST）</p>
  </div>

  <div class="field" bind:this={field} role="textbox" aria-readonly="true" aria-label="試し打ち">
    {#if composer.text}
      {#each [...composer.text] as ch, i (i)}{#if i === composer.caret}<i class="caret"></i>{/if}<span class:pending={i >= composer.confirmed}>{ch}</span>{/each}{#if composer.caret === composer.text.length}<i class="caret"></i>{/if}
    {:else}
      <i class="caret"></i><span class="ph">ここで試し打ち</span>
    {/if}
  </div>

  <FlickKeyboard
    {mode}
    {hints}
    onchar={(c) => composer.insert(c)}
    ontransform={(fn) => composer.transform(fn)}
    onroman={(l) => composer.insertRoman(l)}
    onback={() => composer.backspace()}
    onclear={() => composer.clear()}
    onleft={() => composer.left()}
    onright={() => composer.right()}
    onconfirm={() => composer.confirm()}
  />
</main>

<style>
  main { flex: 1; min-height: 0; display: flex; flex-direction: column; padding-top: env(safe-area-inset-top); }
  header { flex: none; display: flex; align-items: center; gap: 6px; padding: 6px 16px 8px 4px; }
  .back { width: 44px; height: 44px; display: grid; place-items: center; }
  h2 { margin: 0; font-size: var(--fs-lg); font-weight: 800; }

  .body { flex: 1; min-height: 0; overflow-y: auto; }
  .mode { width: 100%; display: flex; align-items: center; gap: 14px; padding: 12px 20px; text-align: left; transition: background-color 140ms var(--ease); }
  .mode:active { background: var(--surface); }
  .dot { flex: none; width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--line); transition: border-color 140ms var(--ease), border-width 140ms var(--ease); }
  .mode[aria-checked='true'] .dot { border: 6px solid var(--accent); }
  .text { display: flex; flex-direction: column; gap: 2px; }
  strong { font-size: var(--fs-md); }
  small { color: var(--sub); font-size: var(--fs-sm); }

  .switch { width: calc(100% - 40px); display: flex; align-items: center; justify-content: space-between; margin: 4px 20px 8px; padding: 4px 14px; font-size: var(--fs-sm); font-weight: 600; color: var(--sub); }
  .track { position: relative; width: 36px; height: 20px; border-radius: 999px; background: var(--surface); border: 1px solid var(--line); transition: background-color 140ms var(--ease); }
  .track::after { content: ''; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--sub); transition: translate 140ms var(--ease), background-color 140ms var(--ease); }
  .switch[aria-checked='true'] .track { border-color: var(--accent); }
  .switch[aria-checked='true'] .track::after { translate: 16px 0; background: var(--accent); }

  .build { margin: 8px 20px; font-size: var(--fs-sm); color: var(--sub); }

  .field { flex: none; min-height: 48px; max-height: 96px; overflow-y: auto; margin: 0 12px 8px; padding: 12px 18px; border: 1px solid var(--accent); border-radius: 24px; background: var(--surface); font-size: var(--fs-lg); line-height: 1.4; overflow-wrap: anywhere; -webkit-user-select: none; user-select: none; }
  .pending { text-decoration: underline; text-underline-offset: 3px; }
  .ph { color: var(--sub); }
  .caret { display: inline-block; width: 2px; height: 1.2em; margin: 0 1px; vertical-align: text-bottom; background: var(--accent); animation: caret 1s steps(1) infinite; }
  @keyframes caret { 50% { opacity: 0; } }
</style>
