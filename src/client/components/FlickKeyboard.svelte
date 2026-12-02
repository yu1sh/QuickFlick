<script lang="ts">
  import { FLICK_KEYS } from '../../shared/flick';
  import { FlickInput } from '../lib/flick-input.svelte';

  interface Props {
    /** 打てない間（相手のメッセージを待っているとき）は、キーを無効にして見た目だけ残す */
    disabled?: boolean;
    /** キーの四辺に、フリックで入る文字をうっすら出す */
    hints: boolean;
    onchar: (c: string) => void;
    onsmall: () => void;
    onback: () => void;
    onclear: () => void;
    onleft: () => void;
    onright: () => void;
    onconfirm: () => void;
  }
  let { disabled = false, hints, onchar, onsmall, onback, onclear, onleft, onright, onconfirm }: Props = $props();

  /** [キー, 行, 列]。1列目と5列目は機能キー。 */
  const FLICK_POSITIONS: [string, number, number][] = [
    ['あ', 1, 2], ['か', 1, 3], ['さ', 1, 4],
    ['た', 2, 2], ['な', 2, 3], ['は', 2, 4],
    ['ま', 3, 2], ['や', 3, 3], ['ら', 3, 4],
    ['わ', 4, 3], ['、', 4, 4],
  ];
  const DIR_NAMES = ['center', 'left', 'up', 'right', 'down'];
  const flick = new FlickInput((c) => onchar(c));
  const active = $derived(flick.active);

  /** 外のボタン（送信）からも、押し中の文字を先に確定してから動かせるようにする */
  export function press(fn: () => void) {
    if (!disabled) flick.press(fn);
  }

  function down(e: PointerEvent, key: string) {
    e.preventDefault();
    if (disabled) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    flick.down(e.pointerId, key, e.clientX, e.clientY);
  }

  /** タップで即反応する機能キー（クリック待ちの遅れを避けるため pointerdown で動かす） */
  const tap = (fn: () => void) => (e: PointerEvent) => {
    e.preventDefault();
    if (!disabled) flick.press(fn);
  };

  // 削除は、押し続けると連続で消える
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let repeatTimer: ReturnType<typeof setInterval> | undefined;
  function backDown(e: PointerEvent) {
    e.preventDefault();
    if (disabled) return;
    flick.press(onback);
    holdTimer = setTimeout(() => (repeatTimer = setInterval(onback, 70)), 400);
  }
  function backUp() {
    clearTimeout(holdTimer);
    clearInterval(repeatTimer);
  }
</script>

<div class="kb" class:disabled oncontextmenu={(e) => e.preventDefault()} role="group" aria-label="フリックキーボード">
  <button class="key fn" style="grid-area: 1 / 1" onpointerdown={tap(onclear)} aria-label="全部消す">全消</button>
  <button class="key fn" style="grid-area: 2 / 1" onpointerdown={tap(onleft)} aria-label="カーソルを左へ">
    <svg viewBox="0 0 24 24" width="22" height="22"><path d="M15 5l-7 7 7 7" /></svg>
  </button>
  <button class="key fn" style="grid-area: 3 / 1" onpointerdown={tap(onright)} aria-label="カーソルを右へ">
    <svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 5l7 7-7 7" /></svg>
  </button>

  {#each FLICK_POSITIONS as [k, r, c] (k)}
    <button
      class="key"
      class:pressed={active?.key === k}
      data-key={k}
      style="grid-area: {r} / {c}"
      onpointerdown={(e) => down(e, k)}
      onpointermove={(e) => flick.move(e.pointerId, e.clientX, e.clientY)}
      onpointerup={(e) => flick.up(e.pointerId)}
      onpointercancel={(e) => flick.cancel(e.pointerId)}
    >
      {k}
      {#if active?.key === k}
        <span class="pop">
          {#each FLICK_KEYS[k]! as ch, i (i)}
            {#if ch}<span class="cell {DIR_NAMES[i]}" class:hot={active.dir === i}>{ch}</span>{/if}
          {/each}
        </span>
      {:else if hints}
        <!-- 四隅ではなく四辺に、フリックで出る文字をうっすら置く -->
        {#each FLICK_KEYS[k]!.slice(1) as ch, i (i)}
          {#if ch}<span class="hint {DIR_NAMES[i + 1]}">{ch}</span>{/if}
        {/each}
      {/if}
    </button>
  {/each}
  <button class="key fn" style="grid-area: 4 / 2" onpointerdown={tap(onsmall)} aria-label="濁点・半濁点・小書き">゛゜小</button>

  <button class="key fn" style="grid-area: 1 / 5" onpointerdown={backDown} onpointerup={backUp} onpointercancel={backUp} onpointerleave={backUp} aria-label="削除">
    <svg viewBox="0 0 24 24" width="24" height="24"><path d="M9 6h11v12H9l-6-6zM12.5 9.5l5 5M17.5 9.5l-5 5" /></svg>
  </button>
  <button class="key confirm" style="grid-area: 2 / 5 / 5 / 6" {disabled} onpointerdown={tap(onconfirm)} aria-label="確定">確定</button>
</div>

<style>
  .kb {
    --key-h: clamp(46px, 7.2vh, 58px);
    flex: none;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    grid-auto-rows: var(--key-h);
    gap: 6px;
    padding: 8px 6px calc(8px + env(safe-area-inset-bottom));
    background: var(--surface);
    border-top: 1px solid var(--line);
    /* ドラッグをスクロールに取られない・長押しメニューや選択を出さない */
    touch-action: none;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    transition: opacity 240ms var(--ease);
  }
  .kb.disabled { opacity: 0.45; }

  .key {
    position: relative;
    display: grid;
    place-items: center;
    border-radius: 10px;
    background: var(--key);
    box-shadow: 0 1px 0 rgb(0 0 0 / 0.35);
    font-size: var(--fs-lg);
    font-weight: 600;
    touch-action: none;
    transition: background-color 140ms var(--ease);
  }
  .key.fn { background: var(--key-fn); font-size: var(--fs-sm); color: var(--sub); }
  .key.confirm { background: var(--grad); color: #fff; box-shadow: none; transition: opacity 140ms var(--ease); }
  .key.confirm:disabled { opacity: 0.35; }
  .key.pressed { z-index: 5; }
  .key:active:not(.confirm):not(.pressed) { background: var(--line); }

  /* フリックで出る文字のヒント。タップする文字より小さく、薄く */
  .hint { position: absolute; font-size: 10px; font-weight: 500; line-height: 1; color: var(--sub); opacity: 0.8; pointer-events: none; }
  .hint.left { left: 5px; top: 50%; translate: 0 -50%; }
  .hint.right { right: 5px; top: 50%; translate: 0 -50%; }
  .hint.up { top: 4px; left: 50%; translate: -50% 0; }
  .hint.down { bottom: 4px; left: 50%; translate: -50% 0; }

  /* フリック中の候補。押したキーを中心に、上下左右へ広げる */
  .pop { position: absolute; inset: 0; pointer-events: none; }
  .cell {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    border-radius: 10px;
    background: var(--key);
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.4);
    font-size: 24px;
  }
  .cell.center { z-index: 1; }
  .cell.left { transform: translateX(-108%); }
  .cell.right { transform: translateX(108%); }
  .cell.up { transform: translateY(-108%); }
  .cell.down { transform: translateY(108%); }
  .cell.hot { background: var(--grad); color: #fff; z-index: 2; }
</style>
