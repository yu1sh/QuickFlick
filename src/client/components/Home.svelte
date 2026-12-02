<script lang="ts">
  import { CHARACTERS, type Character } from '../../shared/characters';
  import { NAME_MAX, ROUNDS } from '../../shared/constants';
  import { sec } from '../lib/format';
  import { loadRecord } from '../lib/storage';
  import Avatar from './Avatar.svelte';

  let { name = $bindable(), hints = $bindable(), onsolo, onmulti }: { name: string; hints: boolean; onsolo: (c: Character) => void; onmulti: () => void } = $props();
  const best = loadRecord();
</script>

<main>
  <header>
    <h1>QuickFlick</h1>
    {#if best && best.correct > 0}
      <span class="best">
        <svg viewBox="0 0 24 24" width="16" height="16"><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 14v4M8 20h8" /></svg>
        {best.correct}/{ROUNDS} <small>{sec(best.ms)}</small>
      </span>
    {/if}
  </header>

  <ul>
    {#each CHARACTERS as c (c.id)}
      <li>
        <button onclick={() => onsolo(c)}>
          <Avatar character={c} size={60} online />
          <span class="text">
            <strong>{c.name}</strong>
            <span class="preview">{c.preview}</span>
          </span>
          <i class="unread"></i>
        </button>
      </li>
    {/each}
    <li>
      <button onclick={onmulti}>
        <span class="group">
          <Avatar character={CHARACTERS[0]!} size={34} />
          <Avatar character={CHARACTERS[2]!} size={34} />
        </span>
        <span class="text"><strong>グループ</strong></span>
        <svg viewBox="0 0 24 24" width="22" height="22" class="plus"><path d="M12 5v14M5 12h14" /></svg>
      </button>
    </li>
  </ul>

  <button class="hints" role="switch" aria-checked={hints} onclick={() => (hints = !hints)}>
    <span>キーの補助表示</span>
    <i class="track"></i>
  </button>

  <label class="me">
    <span class="mine">{(name || 'ゲ')[0]}</span>
    <input bind:value={name} maxlength={NAME_MAX} placeholder="ゲスト" autocomplete="off" enterkeyhint="done" aria-label="ニックネーム" />
    <svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" /></svg>
  </label>
</main>

<style>
  main { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); }
  header { display: flex; align-items: center; justify-content: space-between; padding: 20px 20px 12px; }
  h1 { margin: 0; font-size: 30px; font-weight: 800; letter-spacing: -0.03em; background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .best { display: flex; align-items: center; gap: 6px; font-size: var(--fs-md); font-weight: 700; font-variant-numeric: tabular-nums; }
  .best small { color: var(--sub); font-size: var(--fs-sm); font-weight: 600; }

  ul { flex: 1; overflow-y: auto; list-style: none; margin: 0; padding: 0; }
  li button { width: 100%; display: flex; align-items: center; gap: 14px; padding: 12px 20px; text-align: left; transition: background-color 140ms var(--ease); }
  li button:active { background: var(--surface); }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  strong { font-size: var(--fs-md); }
  .preview { font-size: var(--fs-md); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .unread { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--accent); }
  .group { flex: none; position: relative; width: 60px; height: 60px; }
  .group :global(.avatar) { position: absolute; border: 2px solid var(--bg); box-sizing: content-box; }
  .group :global(.avatar:first-child) { left: 0; top: 0; }
  .group :global(.avatar:last-child) { right: -4px; bottom: -4px; }
  .plus { flex: none; color: var(--sub); }

  .hints { flex: none; display: flex; align-items: center; justify-content: space-between; margin: 0 20px 8px; padding: 4px 14px; font-size: var(--fs-sm); font-weight: 600; color: var(--sub); }
  .track { position: relative; width: 36px; height: 20px; border-radius: 999px; background: var(--surface); border: 1px solid var(--line); transition: background-color 140ms var(--ease); }
  .track::after { content: ''; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--sub); transition: translate 140ms var(--ease), background-color 140ms var(--ease); }
  .hints[aria-checked='true'] .track { border-color: var(--accent); }
  .hints[aria-checked='true'] .track::after { translate: 16px 0; background: var(--accent); }

  .me { flex: none; display: flex; align-items: center; gap: 12px; margin: 0 20px 12px; padding: 8px 14px 8px 8px; border-radius: 999px; background: var(--surface); border: 1px solid var(--line); color: var(--sub); }
  .me:focus-within { border-color: var(--accent); }
  .mine { flex: none; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--grad); color: #fff; font-weight: 800; }
  input { flex: 1; min-width: 0; font-size: var(--fs-md); font-weight: 700; background: none; border: 0; outline: none; color: var(--fg); }
</style>
