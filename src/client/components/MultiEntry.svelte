<script lang="ts">
  import { NAME_MAX, ROOM_CODE_LEN } from '../../shared/constants';
  import { MultiSession } from '../lib/multi.svelte';

  let {
    name,
    initialCode = '',
    onjoined,
    onback,
  }: { name: string; initialCode?: string; onjoined: (s: MultiSession) => void; onback: () => void } = $props();

  // svelte-ignore state_referenced_locally
  let code = $state(initialCode);
  let busy = $state(false);
  let error = $state('');

  async function enter(kind: 'create' | 'join') {
    busy = true;
    error = '';
    const nick = name.trim().slice(0, NAME_MAX) || `ゲスト${Math.floor(Math.random() * 90 + 10)}`;
    try {
      onjoined(await MultiSession.enter(kind === 'create' ? { t: 'create', name: nick } : { t: 'join', code, name: nick }));
    } catch (e) {
      error = (e as Error).message;
      busy = false;
    }
  }
</script>

<main>
  <header>
    <button class="back" onclick={onback} aria-label="戻る">
      <svg viewBox="0 0 24 24" width="26" height="26"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
  </header>

  <button class="btn primary" disabled={busy} onclick={() => enter('create')}>ルームを作る</button>

  <hr />

  <form
    onsubmit={(e) => {
      e.preventDefault();
      enter('join');
    }}
  >
    <input
      bind:value={code}
      maxlength={ROOM_CODE_LEN}
      placeholder="ABCD"
      aria-label="ルームコード"
      autocapitalize="characters"
      autocomplete="off"
      autocorrect="off"
      spellcheck="false"
      enterkeyhint="go"
    />
    <button class="go" aria-label="参加する" disabled={busy || code.trim().length !== ROOM_CODE_LEN}>
      <svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </button>
  </form>

  {#if error}<p class="error">{error}</p>{/if}
</main>

<style>
  main { flex: 1; overflow-y: auto; padding: calc(8px + env(safe-area-inset-top)) 20px 24px; display: flex; flex-direction: column; gap: 20px; }
  header { display: flex; align-items: center; height: 48px; margin-left: -10px; }
  .back { width: 44px; height: 44px; display: grid; place-items: center; }
  form { display: flex; align-items: stretch; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); overflow: hidden; }
  form:focus-within { border-color: var(--accent); }
  input { flex: 1; min-width: 0; font-size: 36px; font-weight: 800; letter-spacing: 0.3em; text-indent: 0.3em; text-align: center; text-transform: uppercase; padding: 22px 0; border: 0; background: none; outline: none; }
  input::placeholder { color: var(--line); }
  .go { flex: none; width: 72px; display: grid; place-items: center; background: var(--grad); color: #fff; transition: opacity 140ms var(--ease); }
  .go:disabled { opacity: 0.25; }
  hr { width: 100%; margin: 4px 0; border: 0; border-top: 1px solid var(--line); }
  .error { margin: 0; color: var(--danger); font-size: var(--fs-sm); text-align: center; }
</style>
