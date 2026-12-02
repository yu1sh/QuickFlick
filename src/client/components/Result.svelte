<script lang="ts">
  import { ROUNDS } from '../../shared/constants';
  import { sec } from '../lib/format';
  import type { ResultData } from '../lib/session.svelte';

  let {
    result,
    primaryLabel,
    onprimary,
    onexit,
  }: { result: ResultData; primaryLabel: string; onprimary: () => void; onexit: () => void } = $props();

  const me = $derived(result.standings.find((s) => s.me));
  const group = $derived(result.standings.length > 1);
</script>

<div class="result">
  <div class="scroll">
    {#if group && me}
      <p class="big">{me.rank}<small>位</small></p>
      <p class="sub">{me.points}<small>pt</small></p>
    {:else if me}
      <p class="big">{me.correct}<small>/ {ROUNDS}</small></p>
      {#if result.solo}
        <p class="sub">{sec(result.solo.totalMs)}<small>秒</small></p>
      {/if}
    {/if}
    {#if result.solo && result.solo.best.correct > 0}
      <p class="best" class:new={result.solo.isNewBest}>
        <svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 14v4M8 20h8" /></svg>
        {result.solo.best.correct}/{ROUNDS} <small>{sec(result.solo.best.ms)}</small>
      </p>
    {/if}

    {#if group}
      <ol class="standings">
        {#each result.standings as s (s.rank + s.name)}
          <li class:me={s.me}>
            <span class="rank">{s.rank}</span>
            <span class="name">{s.name}</span>
            <span class="pts">{s.points}pt</span>
          </li>
        {/each}
      </ol>
    {/if}

    <ol class="rounds">
      {#each result.rounds as r, i (i)}
        <li class:bad={!r.ok}>
          <span class="mark">
            {#if r.ok}
              <svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            {:else}
              <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" /></svg>
            {/if}
          </span>
          <span class="msg">{r.reply}</span>
          <span class="time">
            {#if r.ok}{#if group && r.place}<b>{r.place}位</b> {/if}{sec(r.ms)}{/if}
          </span>
        </li>
      {/each}
    </ol>
  </div>

  <div class="buttons">
    <button class="btn primary" onpointerdown={(e) => e.preventDefault()} onclick={onprimary}>{primaryLabel}</button>
    <button class="btn" onclick={onexit}>ホームへ</button>
  </div>
</div>

<style>
  .result { position: absolute; inset: 0; z-index: 10; background: var(--bg); display: flex; flex-direction: column; animation: rise 320ms var(--ease); }
  @keyframes rise { from { opacity: 0; transform: translateY(24px); } }
  .scroll { flex: 1; overflow-y: auto; padding: calc(40px + env(safe-area-inset-top)) 20px 12px; text-align: center; }
  .big { margin: 0; font-size: 96px; font-weight: 800; font-variant-numeric: tabular-nums; background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; line-height: 1.05; letter-spacing: -0.04em; }
  .big small { font-size: var(--fs-lg); margin-left: 6px; letter-spacing: 0; }
  .sub { margin: 4px 0 0; font-size: var(--fs-lg); font-weight: 700; font-variant-numeric: tabular-nums; }
  .sub small, .best small { color: var(--sub); font-size: var(--fs-sm); font-weight: 600; margin-left: 2px; }
  .best { display: inline-flex; align-items: center; gap: 6px; margin: 16px 0 0; padding: 6px 14px; border-radius: 999px; border: 1px solid var(--line); font-size: var(--fs-md); font-weight: 700; font-variant-numeric: tabular-nums; }
  .best.new { color: var(--ok); border-color: var(--ok); }
  ol { list-style: none; margin: 28px 0 0; padding: 0; text-align: left; }
  .standings li { display: grid; grid-template-columns: 28px 1fr auto; gap: 10px; align-items: center; padding: 12px; border-radius: 12px; font-size: var(--fs-md); }
  .standings li.me { background: var(--surface); outline: 1px solid var(--accent); font-weight: 700; }
  .rank { font-weight: 800; text-align: center; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pts { font-weight: 800; font-variant-numeric: tabular-nums; }
  .rounds li { display: grid; grid-template-columns: 24px 1fr auto; gap: 10px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--line); font-size: var(--fs-md); }
  .mark { color: var(--ok); }
  .bad .mark { color: var(--danger); }
  .msg { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bad .msg { color: var(--sub); }
  .time { font-size: var(--fs-sm); color: var(--sub); font-variant-numeric: tabular-nums; }
  .time b { color: var(--fg); font-size: var(--fs-md); margin-right: 4px; }
  .buttons { padding: 12px 20px calc(16px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; }
</style>
