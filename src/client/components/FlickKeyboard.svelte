<script lang="ts">
  import { FLICK_KEYS, TYPABLE, cycleChar } from '../../shared/flick';
  import { directionOf, FlickInput } from '../lib/flick-input.svelte';
  import { MultiTap, toDakuten, toHandakuten, toSmall } from '../lib/kana';
  import { ROMAJI_LETTERS } from '../lib/romaji';
  import type { KeyboardMode } from '../lib/storage';

  interface Props {
    mode: KeyboardMode;
    /** 打てない間（相手のメッセージを待っているとき）は、キーを無効にして見た目だけ残す */
    disabled?: boolean;
    /** キーの四辺に、フリックで入る文字をうっすら出す */
    hints: boolean;
    onchar: (c: string) => void;
    /** カーソルの直前の文字を置き換える（゛゜小・連打） */
    ontransform: (fn: (c: string) => string) => void;
    onroman: (letter: string) => void;
    onback: () => void;
    onclear: () => void;
    onleft: () => void;
    onright: () => void;
    onconfirm: () => void;
  }
  let { mode, disabled = false, hints, onchar, ontransform, onroman, onback, onclear, onleft, onright, onconfirm }: Props = $props();

  /** 「゛゜小」キー。タップは順送り、左・上・下のフリックは ゛・゜・小書き */
  const MOD = '゛゜小';
  const KEYS: Record<string, readonly string[]> = { ...FLICK_KEYS, [MOD]: [MOD, '゛', '゜', '', '小'] };
  const MODIFIERS: Record<string, (c: string) => string> = { [MOD]: cycleChar, '゛': toDakuten, '゜': toHandakuten, 小: toSmall };

  /** [キー, 行, 列]。1列目と5列目は機能キー。 */
  const FLICK_POSITIONS: [string, number, number][] = [
    ['あ', 1, 2], ['か', 1, 3], ['さ', 1, 4],
    ['た', 2, 2], ['な', 2, 3], ['は', 2, 4],
    ['ま', 3, 2], ['や', 3, 3], ['ら', 3, 4],
    [MOD, 4, 2], ['わ', 4, 3], ['、', 4, 4],
  ];
  /** ローマ字キーボードは 20 列のグリッド。1 キーは 2 列で、2 段目は半キー、3 段目は 1.5 キー内側から始まる（下の段ほど狭い） */
  const PUNCT = ['、', '。', '？', '！'].filter((c) => TYPABLE.has(c));
  const ROW_1 = [...'qwertyuiop'];
  const ROW_2 = [...'asdfghjkl'];
  const ROW_3 = [...'zxcvbnm'];
  const cell = (row: number, col: number, span: number) => `grid-area: ${row} / ${col} / auto / span ${span}`;
  const LEFT = 'M15 5l-7 7 7 7';
  const RIGHT = 'M9 5l7 7-7 7';
  const DIR_NAMES = ['center', 'left', 'up', 'right', 'down'];

  const flickable = $derived(mode === 'flick' || mode === 'all');
  const multitap = $derived(mode === 'multitap' || mode === 'all');
  /** 全部入りは、かな（フリック・連打）とローマ字の 2 面をキーで切り替える */
  let allRoman = $state(false);
  const roman = $derived(mode === 'romaji' || (mode === 'all' && allRoman));
  /** 最下段（左から）: [あ（全部入りのみ）] ー 、？！ ◀ ▶ 削除 確定（残り全部）。列の位置は左の個数で決まる */
  const bottomAt = $derived((mode === 'all' ? 3 : 1) + 2 * (1 + PUNCT.length));

  /** 押しているキー。スライド中の候補を、このキーの位置から出す */
  let pressedEl: HTMLElement | null = null;
  const BUBBLE = 72;
  /**
   * スライドした方向の候補を、指の少し先に大きく出す。キーから離れた固定の位置を最低限とし、
   * 指がそれより先まで動いたら、指の先を追う（指で隠れない）。位置は画面の中に収め、
   * 最下段の下スライドは、画面の外に出るので上に出す。
   */
  function bubbleStyle({ dir, x: fx, y: fy }: { dir: number; x: number; y: number }): string {
    const r = pressedEl!.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const AHEAD = BUBBLE / 2 + 28;
    let x = r.x + r.width / 2;
    let y = r.y + r.height / 2;
    if (dir === 1) x = Math.min(x - 96, fx - AHEAD);
    else if (dir === 3) x = Math.max(x + 96, fx + AHEAD);
    else if (dir === 2) y = Math.min(y - 90, fy - AHEAD);
    else y = y + 90 + BUBBLE / 2 > vh ? y - 90 : Math.max(y + 90, fy + AHEAD);
    const place = (cx: number, cy: number) => [Math.min(Math.max(cx - BUBBLE / 2, 4), vw - BUBBLE - 4), Math.min(Math.max(cy - BUBBLE / 2, 4), vh - BUBBLE - 4)] as const;
    let [left, top] = place(x, y);
    // 画面の端に押し戻されて指に重なるときは、指の真上に出す
    if (Math.hypot(Math.max(left - fx, 0, fx - (left + BUBBLE)), Math.max(top - fy, 0, fy - (top + BUBBLE))) < 14) [left, top] = place(fx, fy - AHEAD);
    return `left: ${left}px; top: ${top}px; width: ${BUBBLE}px; height: ${BUBBLE}px`;
  }

  const tapper = new MultiTap();
  const flick = new FlickInput((c, key, dir) => {
    const modifier = MODIFIERS[c];
    if (modifier) {
      tapper.reset();
      ontransform(modifier);
    } else if (dir === 0 && multitap) {
      const t = tapper.tap(key);
      if (t.replace) ontransform(() => t.char);
      else onchar(t.char);
    } else {
      tapper.reset();
      onchar(c);
    }
  }, KEYS);
  const active = $derived(flick.active);
  // 打てなくなる・打てるようになる（ラウンドの切れ目）では、入力欄が外から空になるので、連打の続きをやめる
  $effect(() => {
    disabled;
    tapper.reset();
  });

  /** 押し中の文字を先に確定してから動かす。連打の続きも、ここで切れる */
  function run(fn: () => void) {
    flick.press(() => {
      tapper.reset();
      fn();
    });
  }

  /** 外のボタン（送信）からも、押し中の文字を先に確定してから動かせるようにする */
  export function press(fn: () => void) {
    if (!disabled) run(fn);
  }

  function down(e: PointerEvent, key: string) {
    e.preventDefault();
    if (disabled) return;
    pressedEl = e.currentTarget as HTMLElement;
    pressedEl.setPointerCapture(e.pointerId);
    flick.down(e.pointerId, key, e.clientX, e.clientY);
  }

  /** タップで即反応する機能キー（クリック待ちの遅れを避けるため pointerdown で動かす） */
  const tap = (fn: () => void) => (e: PointerEvent) => {
    e.preventDefault();
    if (!disabled) run(fn);
  };

  // 削除は、押し続けると連続で消える。左へフリックすると全部消える
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let repeatTimer: ReturnType<typeof setInterval> | undefined;
  let backOrigin: { id: number; x: number; y: number } | null = null;
  function backDown(e: PointerEvent) {
    e.preventDefault();
    if (disabled) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    backUp();
    backOrigin = { id: e.pointerId, x: e.clientX, y: e.clientY };
    run(onback);
    holdTimer = setTimeout(() => (repeatTimer = setInterval(onback, 70)), 400);
  }
  function backMove(e: PointerEvent) {
    if (backOrigin?.id !== e.pointerId || directionOf(e.clientX - backOrigin.x, e.clientY - backOrigin.y) !== 1) return;
    backUp();
    run(onclear);
  }
  function backUp() {
    backOrigin = null;
    clearTimeout(holdTimer);
    clearInterval(repeatTimer);
  }
</script>

{#snippet arrowKey(area: string, label: string, fn: () => void, path: string)}
  <button class="key fn" style={area} onpointerdown={tap(fn)} aria-label={label}>
    <svg viewBox="0 0 24 24" width="22" height="22"><path d={path} /></svg>
  </button>
{/snippet}

{#snippet backKey(area: string)}
  <button class="key fn" style={area} onpointerdown={backDown} onpointermove={backMove} onpointerup={backUp} onpointercancel={backUp} aria-label="削除">
    <svg viewBox="0 0 24 24" width="24" height="24"><path d="M9 6h11v12H9l-6-6zM12.5 9.5l5 5M17.5 9.5l-5 5" /></svg>
    {#if hints}<span class="hint clear">全消</span>{/if}
  </button>
{/snippet}

{#snippet letter(ch: string, row: number, col: number)}
  {#if ROMAJI_LETTERS.has(ch)}
    <button class="key" style={cell(row, col, 2)} onpointerdown={tap(() => onroman(ch))}>{ch}</button>
  {:else}
    <!-- q・v は打てるかなが無い。位置だけ普通の QWERTY に合わせて、押しても何も起きない -->
    <button class="key dead" style={cell(row, col, 2)} aria-disabled="true" tabindex="-1">{ch}</button>
  {/if}
{/snippet}

{#snippet confirmKey(area: string)}
  <button class="key confirm" style={area} {disabled} onpointerdown={tap(onconfirm)} aria-label="確定">確定</button>
{/snippet}

<div class="kb" class:roman class:disabled oncontextmenu={(e) => e.preventDefault()} role="group" aria-label="キーボード">
  {#if roman}
    {#each ROW_1 as ch, i (ch)}{@render letter(ch, 1, 1 + i * 2)}{/each}
    {#each ROW_2 as ch, i (ch)}{@render letter(ch, 2, 2 + i * 2)}{/each}
    {#each ROW_3 as ch, i (ch)}{@render letter(ch, 3, 4 + i * 2)}{/each}

    {#if mode === 'all'}
      <button class="key fn" style={cell(4, 1, 2)} onpointerdown={tap(() => (allRoman = false))} aria-label="かなキーボードに切り替え">あ</button>
    {/if}
    {#each ['ー', ...PUNCT] as ch, i (ch)}
      <button class="key" style={cell(4, (mode === 'all' ? 3 : 1) + i * 2, 2)} onpointerdown={tap(() => onchar(ch))}>{ch}</button>
    {/each}
    {@render arrowKey(cell(4, bottomAt, 2), 'カーソルを左へ', onleft, LEFT)}
    {@render arrowKey(cell(4, bottomAt + 2, 2), 'カーソルを右へ', onright, RIGHT)}
    {@render backKey(cell(4, bottomAt + 4, 3))}
    {@render confirmKey(`grid-area: 4 / ${bottomAt + 7} / auto / 21`)}
  {:else}
    {#if mode === 'all'}
      <button class="key fn" style="grid-area: 1 / 1" onpointerdown={tap(() => (allRoman = true))} aria-label="ローマ字キーボードに切り替え">ABC</button>
    {/if}
    {@render arrowKey('grid-area: 2 / 1', 'カーソルを左へ', onleft, LEFT)}
    {@render arrowKey('grid-area: 3 / 1', 'カーソルを右へ', onright, RIGHT)}

    {#each FLICK_POSITIONS as [k, r, c] (k)}
      <button
        class="key"
        class:fn={k === MOD}
        class:mod={k === MOD}
        class:pressed={active?.key === k}
        data-key={k}
        style="grid-area: {r} / {c}"
        aria-label={k === MOD ? '濁点・半濁点・小書き' : undefined}
        onpointerdown={(e) => down(e, k)}
        onpointermove={flickable ? (e) => flick.move(e.pointerId, e.clientX, e.clientY) : undefined}
        onpointerup={(e) => flick.up(e.pointerId)}
        onpointercancel={(e) => flick.cancel(e.pointerId)}
      >
        {k}
        {#if active?.key === k && flickable}
          <!-- 動かすまでは、全方向の候補を押したキーの周りに出す。スライドしたら、その方向の 1 つだけを別に出す（下のバブル） -->
          {#if active.dir === 0}
            <span class="pop">
              {#each KEYS[k]! as ch, i (i)}
                {#if ch}<span class="cell {DIR_NAMES[i]}">{ch}</span>{/if}
              {/each}
            </span>
          {/if}
        {:else if hints && flickable}
          <!-- 四隅ではなく四辺に、フリックで出る文字をうっすら置く -->
          {#each KEYS[k]!.slice(1) as ch, i (i)}
            {#if ch}<span class="hint {DIR_NAMES[i + 1]}">{ch}</span>{/if}
          {/each}
        {/if}
      </button>
    {/each}

    {@render backKey('grid-area: 1 / 5')}
    {@render confirmKey('grid-area: 2 / 5 / 5 / 6')}
  {/if}

  {#if active && active.dir !== 0 && flickable && KEYS[active.key]![active.dir]}
    <span class="bubble" style={bubbleStyle(active)}>{KEYS[active.key]![active.dir]}</span>
  {/if}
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
  .key.confirm { padding-inline: 0; white-space: nowrap; background: var(--grad); color: #fff; box-shadow: none; transition: opacity 140ms var(--ease); }
  .key.confirm:disabled { opacity: 0.35; }
  .key.pressed { z-index: 5; }
  .key:active:not(.confirm):not(.pressed) { background: var(--line); }

  /* フリックで出る文字のヒント。タップする文字より小さく、薄く */
  .hint { position: absolute; font-size: 10px; font-weight: 500; line-height: 1; color: var(--sub); opacity: 0.8; pointer-events: none; }
  .hint.left { left: 5px; top: 50%; translate: 0 -50%; }
  .hint.right { right: 5px; top: 50%; translate: 0 -50%; }
  .hint.up { top: 4px; left: 50%; translate: -50% 0; }
  .hint.clear { left: 5px; bottom: 4px; }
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

  /* スライド中の候補。指の先に大きく出し、画面の外に出ない */
  .bubble { position: fixed; z-index: 10; display: grid; place-items: center; border-radius: 18px; background: var(--key); box-shadow: 0 4px 16px rgb(0 0 0 / 0.4); font-size: 36px; font-weight: 600; pointer-events: none; }
  /* 最下段の「゛゜小」は、下の候補が画面の外に出るので、候補をひとつ上にずらして、下の候補をキーの位置に出す */
  .mod .pop { translate: 0 -108%; }
  .mod .cell { font-size: 20px; }

  /* ローマ字キーボード */
  .kb.roman { grid-template-columns: repeat(20, 1fr); }
  .key.dead { opacity: 0.35; }
</style>
