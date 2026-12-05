<script lang="ts">
  import { onMount } from 'svelte';
  import { ROUNDS } from '../../shared/constants';
  import { sec } from '../lib/format';
  import { Composer } from '../lib/composer.svelte';
  import type { ChatItem } from '../lib/session.svelte';
  import type { ChatSession } from '../lib/session.svelte';
  import { MultiSession } from '../lib/multi.svelte';
  import Avatar from './Avatar.svelte';
  import FlickKeyboard from './FlickKeyboard.svelte';
  import Result from './Result.svelte';
  import type { KeyboardMode } from '../lib/storage';

  let { session, mode, hints, onexit, onrestart }: { session: ChatSession; mode: KeyboardMode; hints: boolean; onexit: () => void; onrestart: () => void } = $props();

  let list: HTMLDivElement;
  let content: HTMLDivElement;
  let confirmLeave = $state(false);
  let keyboard: FlickKeyboard | undefined = $state();
  let field: HTMLDivElement | undefined = $state();

  // 入力中の文字列・カーソル位置・確定済みの文字数。OS のキーボードは使わず、アプリ内のフリックキーボードが直接ここを書き換える。
  const composer = new Composer();

  const group = $derived(session.kind === 'multi');
  const lastMeId = $derived(session.items.findLast((i) => i.kind === 'me')?.id);
  const playing = $derived(session.phase === 'playing');
  /** 直前も相手の吹き出しなら、アイコンと名前は出さない（連投はひとかたまりに見せる） */
  const lastOfRun = (i: number, items: ChatItem[]) => items[i + 1]?.kind !== 'them' && items[i + 1]?.kind !== 'typing';
  const firstOfRun = (i: number, items: ChatItem[]) => items[i - 1]?.kind !== 'them' && items[i - 1]?.kind !== 'typing';

  // 常に最新のメッセージが見えるようにする（メッセージ追加・キーボードの表示切り替えで高さが変わる）
  onMount(() => {
    const toBottom = () => list.scrollTo({ top: list.scrollHeight });
    const ro = new ResizeObserver(toBottom);
    ro.observe(list);
    ro.observe(content);
    return () => ro.disconnect();
  });

  // ラウンド開始時に入力欄を空にする
  $effect(() => {
    session.roundSerial;
    composer.clear();
  });

  // 長文でも、キャレットが入力欄の表示範囲に入るようにする
  $effect(() => {
    composer.text;
    composer.caret;
    field?.querySelector('.caret')?.scrollIntoView({ block: 'nearest' });
  });

  function send() {
    if (!playing || !composer.text) return;
    const value = composer.text;
    composer.clear();
    void session.send(value);
  }

  const back = () => (session.phase === 'lobby' || session.phase === 'done' ? onexit() : (confirmLeave = true));
</script>

<div class="chat">
  <header>
    <button class="back" onclick={back} aria-label="戻る">
      <svg viewBox="0 0 24 24" width="26" height="26"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
    <Avatar character={session.avatar} online={!group} />
    <div class="who">
      <strong>{session.title}</strong>
      {#if session.subtitle}<small class="typing">{session.subtitle}</small>{/if}
    </div>
    {#if session.round > 0}
      <span class="clock" class:penalty={session.missed}>
        {#if session.missed}
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" /></svg>
        {:else}{sec(session.elapsedMs)}{/if}
      </span>
    {/if}
  </header>

  <div class="progress" class:hidden={session.phase === 'lobby'} aria-label="ラウンド {session.round} / {ROUNDS}">
    {#each { length: ROUNDS } as _, i (i)}
      <i class:done={i < session.round - 1 || (i === session.round - 1 && session.phase === 'between')} class:now={i === session.round - 1 && session.phase !== 'between'}></i>
    {/each}
  </div>

  {#if session.toast}<div class="toast">{session.toast}</div>{/if}

  <div class="list" class:none={session.phase === 'lobby'} bind:this={list}>
    <div class="content" bind:this={content}>
      {#each session.items as item, i (item.id)}
        {#if item.kind === 'system'}
          <p class="system">{item.text}</p>
        {:else if item.kind === 'ranking'}
          <div class="ranking">
            <strong>{item.title}</strong>
            <ol>
              {#each item.rows as r, j (j)}
                <li class:me={r.me}>
                  <span class="rank">{r.place ?? '－'}</span>
                  <span class="name">{r.name}</span>
                  <span class="time">{r.timedOut ? '時間切れ' : r.missed ? '失敗' : sec(r.ms)}</span>
                  <span class="pt">+{r.points}</span>
                </li>
              {/each}
            </ol>
          </div>
        {:else if item.kind === 'me'}
          <div class="row me">
            {#if item.failed}
              <svg class="fail" viewBox="0 0 24 24" width="22" height="22" aria-label="送信失敗"><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /></svg>
            {/if}
            <div class="bubble me" class:failed={item.failed}>{item.text}</div>
          </div>
          {#if item.id === lastMeId && item.seen}
            <p class="seen">{item.failed ? '送信できませんでした' : `既読 ${sec(item.ms ?? 0)}`}</p>
          {/if}
        {:else}
          <div class="row them">
            {#if lastOfRun(i, session.items)}
              <Avatar character={session.character} size={28} />
            {:else}
              <span class="gap"></span>
            {/if}
            <div class="col">
              {#if group && firstOfRun(i, session.items)}<small class="sender">{session.character.name}</small>{/if}
              {#if item.kind === 'typing'}
                <div class="bubble them dots"><i></i><i></i><i></i></div>
              {:else}
                <div class="bubble them">{item.text}</div>
              {/if}
            </div>
          </div>
        {/if}
      {/each}
    </div>
  </div>

  {#if session instanceof MultiSession && session.phase === 'lobby'}
    <div class="lobby">
      <div class="center">
      <div class="code">
        <span>{session.code}</span>
        <button class="share" onclick={() => session.copyInvite()} aria-label="招待リンクを送る">
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" /></svg>
        </button>
      </div>
      <ul class="members">
        {#each session.members as m, i (i)}
          <li class:ready={m.ready} class:me={m.me}>
            <span class="face">
              {m.name[0]}
              {#if m.host}<svg viewBox="0 0 24 24" width="16" height="16" class="crown"><path d="M4 8l4 4 4-6 4 6 4-4-2 10H6z" fill="currentColor" stroke="none" /></svg>{/if}
              {#if m.ready}<svg viewBox="0 0 24 24" width="16" height="16" class="tick"><circle cx="12" cy="12" r="11" fill="var(--ok)" stroke="none" /><path d="M7 12.5l3.5 3.5L17 9" stroke="#fff" /></svg>{/if}
            </span>
            <span class="name">{m.name}</span>
          </li>
        {/each}
      </ul>
      </div>
      <div class="actions">
        {#each session.actions as a (a.label)}
          <button class="btn" class:primary={a.primary} disabled={a.disabled} onclick={a.run}>{a.label}</button>
        {/each}
      </div>
    </div>
  {:else}
    {#if session.suggestion && playing}
      <div class="suggest" aria-label="返信案">
        <p>{session.suggestion}</p>
      </div>
    {/if}

    <div class="compose">
      <div class="field" bind:this={field} class:idle={!playing} role="textbox" aria-readonly="true" aria-label="入力中のメッセージ">
        {#if composer.text}
          {#each [...composer.text] as ch, i (i)}{#if i === composer.caret}<i class="caret"></i>{/if}<span class:pending={i >= composer.confirmed}>{ch}</span>{/each}{#if composer.caret === composer.text.length}<i class="caret"></i>{/if}
        {:else if playing}
          <i class="caret"></i><span class="ph">ひらがなで返信</span>
        {:else}
          <span class="wait"><i></i><i></i><i></i></span>
        {/if}
      </div>
      <button
        class="send"
        class:empty={!composer.text}
        disabled={!playing}
        onpointerdown={(e) => {
          e.preventDefault();
          keyboard?.press(() => {
            composer.confirm();
            send();
          });
        }}
        aria-label="送信"
      >
        <svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
      </button>
    </div>

    <FlickKeyboard
      bind:this={keyboard}
      disabled={!playing}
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
  {/if}

  {#if session.showResult && session.result}
    <Result
      result={session.result}
      primaryLabel={session instanceof MultiSession ? 'ルームに戻る' : 'もう一度'}
      onprimary={session instanceof MultiSession ? () => session.backToLobby() : onrestart}
      {onexit}
    />
  {/if}

  {#if session instanceof MultiSession && session.disconnected}
    <div class="backdrop">
      <div class="sheet">
        <p>接続が切れました</p>
        <button class="btn primary" onclick={onexit}>ホームへ戻る</button>
      </div>
    </div>
  {:else if confirmLeave}
    <div class="backdrop">
      <div class="sheet">
        <button class="btn" onclick={() => (confirmLeave = false)}>続ける</button>
        <button class="btn danger" onclick={onexit}>やめる</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .chat { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }

  header { flex: none; display: flex; align-items: center; gap: 10px; padding: calc(6px + env(safe-area-inset-top)) 16px 8px 4px; }
  .back { width: 44px; height: 44px; display: grid; place-items: center; }
  .who { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .who strong { font-size: var(--fs-md); }
  .who small { color: var(--accent); font-size: var(--fs-sm); }
  .clock { flex: none; min-width: 4.4ch; text-align: right; font-size: var(--fs-lg); font-weight: 800; font-variant-numeric: tabular-nums; }
  .clock.penalty { color: var(--danger); }

  /* ストーリーのような 5 分割バー。いまのラウンドが光り、終わったラウンドが埋まる */
  .progress { flex: none; display: flex; gap: 4px; padding: 0 16px 8px; border-bottom: 1px solid var(--line); }
  .progress.hidden { visibility: hidden; }
  .progress i { flex: 1; height: 3px; border-radius: 2px; background: var(--line); transition: background-color 240ms var(--ease); }
  .progress i.done { background: var(--fg); }
  .progress i.now { background: var(--grad); }

  .toast { position: absolute; top: 72px; left: 50%; transform: translateX(-50%); z-index: 20; padding: 8px 14px; border-radius: 999px; background: var(--fg); color: var(--bg); font-size: var(--fs-sm); }

  .list { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 12px; }
  .list.none { flex: none; }
  .content { display: flex; flex-direction: column; gap: 4px; padding: 12px 0; min-height: 100%; justify-content: flex-end; }

  .row { display: flex; align-items: flex-end; gap: 8px; animation: pop 240ms var(--ease); }
  .row.me { justify-content: flex-end; align-items: center; }
  .gap { flex: none; width: 28px; }
  .col { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .sender { color: var(--sub); font-size: var(--fs-sm); margin: 6px 0 0 4px; }
  .bubble { max-width: 78%; padding: 10px 14px; border-radius: 22px; font-size: var(--fs-md); line-height: 1.45; overflow-wrap: anywhere; }
  .col .bubble { max-width: 100%; }
  .row.them { padding-right: 18%; }
  .bubble.them { background: var(--bubble-them); -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .bubble.me { background: var(--grad); color: #fff; }
  .bubble.me.failed { background: none; border: 1.5px solid var(--danger); color: var(--danger); }
  .fail { flex: none; color: var(--danger); }
  .seen { margin: 0 4px 6px 0; text-align: right; font-size: var(--fs-sm); color: var(--sub); font-variant-numeric: tabular-nums; }
  @keyframes pop { from { opacity: 0; transform: translateY(8px) scale(0.97); } }

  .dots { display: flex; gap: 4px; padding: 14px 16px; }
  .dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--sub); animation: blink 1.1s infinite; }
  .dots i:nth-child(2) { animation-delay: 0.18s; }
  .dots i:nth-child(3) { animation-delay: 0.36s; }
  @keyframes blink { 0%, 60%, 100% { opacity: 0.3; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-3px); } }

  .system { margin: 10px 0 6px; text-align: center; font-size: var(--fs-sm); color: var(--sub); }

  .ranking { align-self: center; width: 88%; margin: 6px 0; padding: 12px 14px; border-radius: 16px; background: var(--surface); border: 1px solid var(--line); font-size: var(--fs-sm); animation: pop 240ms var(--ease); }
  .ranking strong { font-size: var(--fs-md); }
  .ranking ol { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .ranking li { display: grid; grid-template-columns: 22px 1fr auto 32px; gap: 8px; padding: 6px; border-radius: 8px; font-size: var(--fs-md); }
  .pt { text-align: right; font-weight: 800; }
  .ranking li.me { background: var(--bubble-them); font-weight: 700; }
  .rank { text-align: center; font-weight: 800; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .time { font-variant-numeric: tabular-nums; }

  /* ロビー（グループのみ）: ルームコード・メンバーの顔・ボタンだけ */
  .lobby { flex: 1; min-height: 0; padding: 16px 16px calc(16px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 16px; }
  .center { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 36px; }
  .code { display: flex; align-items: center; justify-content: center; gap: 12px; padding-left: 44px; }
  .code span { font-size: 56px; font-weight: 800; letter-spacing: 0.25em; text-indent: 0.25em; background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .share { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; background: var(--bubble-them); }
  .members { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; }
  .members li { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 56px; font-size: var(--fs-sm); color: var(--sub); }
  .members li.me { color: var(--fg); }
  .face { position: relative; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; font-size: var(--fs-lg); font-weight: 800; color: #fff; background: var(--grad); opacity: 0.4; transition: opacity 240ms var(--ease); }
  .members li.ready .face { opacity: 1; }
  .crown { position: absolute; top: -10px; left: 50%; margin-left: -8px; color: #ffc53d; }
  .tick { position: absolute; right: -2px; bottom: -2px; }
  .members .name { max-width: 100%; }
  .actions { display: flex; flex-direction: column; gap: 8px; }
  .actions .btn { padding: 14px 16px; }

  /* 返信案: 引用返信のように、左に線を引いた帯。これを読んで下で打つ */
  .suggest { flex: none; margin: 0 12px 8px; padding: 4px 0 4px 12px; border-left: 3px solid var(--accent); -webkit-user-select: none; user-select: none; animation: pop 240ms var(--ease); }
  .suggest p { margin: 0; font-size: var(--fs-lg); font-weight: 800; line-height: 1.4; overflow-wrap: anywhere; }

  .compose { flex: none; display: flex; align-items: flex-end; gap: 8px; margin: 0 12px 8px; }
  .send { flex: none; width: 48px; height: 48px; display: grid; place-items: center; border-radius: 50%; background: var(--grad); color: #fff; transition: opacity 140ms var(--ease); }
  .send.empty, .send:disabled { opacity: 0.35; }
  .field { flex: 1; min-width: 0; min-height: 48px; max-height: 96px; overflow-y: auto; padding: 12px 18px; border: 1px solid var(--line); border-radius: 24px; background: var(--surface); font-size: var(--fs-lg); line-height: 1.4; overflow-wrap: anywhere; -webkit-user-select: none; user-select: none; transition: opacity 240ms var(--ease); }
  .field:not(.idle) { border-color: var(--accent); }
  .field.idle { opacity: 0.5; }
  .pending { text-decoration: underline; text-underline-offset: 3px; }
  .ph { color: var(--sub); }
  .caret { display: inline-block; width: 2px; height: 1.2em; margin: 0 1px; vertical-align: text-bottom; background: var(--accent); animation: caret 1s steps(1) infinite; }
  @keyframes caret { 50% { opacity: 0; } }
  .wait { display: inline-flex; gap: 4px; height: 1.4em; align-items: center; }
  .wait i { width: 6px; height: 6px; border-radius: 50%; background: var(--sub); animation: blink 1.1s infinite; }
  .wait i:nth-child(2) { animation-delay: 0.18s; }
  .wait i:nth-child(3) { animation-delay: 0.36s; }

  .backdrop { position: absolute; inset: 0; z-index: 30; background: rgb(0 0 0 / 0.6); display: grid; align-items: end; }
  .sheet { padding: 20px 20px calc(20px + env(safe-area-inset-bottom)); border-radius: 20px 20px 0 0; background: var(--surface); display: flex; flex-direction: column; gap: 10px; }
  .sheet p { margin: 0 0 4px; text-align: center; font-weight: 700; }
  .btn.danger { color: var(--danger); }
</style>
