<script lang="ts">
  import type { Character } from '../shared/characters';
  import Chat from './components/Chat.svelte';
  import Home from './components/Home.svelte';
  import MultiEntry from './components/MultiEntry.svelte';
  import type { MultiSession } from './lib/multi.svelte';
  import type { ChatSession } from './lib/session.svelte';
  import { SoloSession } from './lib/solo.svelte';
  import { loadHints, loadName, saveHints, saveName } from './lib/storage';

  // 招待リンク（/?room=ABCD）から来たら、参加画面を開く
  const invite = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
  if (invite) history.replaceState(null, '', '/');

  let screen = $state<'home' | 'multi' | 'chat'>(invite ? 'multi' : 'home');
  let session = $state.raw<ChatSession | null>(null);
  let name = $state(loadName());
  let hints = $state(loadHints());

  $effect(() => saveName(name));
  $effect(() => saveHints(hints));

  const open = (s: ChatSession) => {
    session = s;
    screen = 'chat';
  };
  const playSolo = (c: Character) => {
    const solo = new SoloSession(c);
    open(solo);
    void solo.start();
  };
  const exit = () => {
    session?.dispose();
    session = null;
    screen = 'home';
  };
  /** 画面を作り直さず、セッションだけ差し替えてその場で開始する */
  const restart = () => {
    if (!(session instanceof SoloSession)) return;
    const next = new SoloSession(session.character);
    session.dispose();
    session = next;
    void next.start();
  };
</script>

{#if screen === 'home'}
  <Home bind:name bind:hints onsolo={playSolo} onmulti={() => (screen = 'multi')} />
{:else if screen === 'multi'}
  <MultiEntry {name} initialCode={invite} onjoined={(s: MultiSession) => open(s)} onback={() => (screen = 'home')} />
{:else if session}
  <Chat {session} {hints} onexit={exit} onrestart={restart} />
{/if}
