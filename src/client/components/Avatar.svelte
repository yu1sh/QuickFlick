<script lang="ts">
  import type { Character } from '../../shared/characters';

  let { character, size = 36, online = false }: { character: Character; size?: number; online?: boolean } = $props();
</script>

<div class="avatar" style:--h={character.hue} style:--s="{size}px">
  {character.emoji}
  {#if online}<i></i>{/if}
</div>

<style>
  .avatar {
    position: relative;
    flex: none;
    width: var(--s);
    height: var(--s);
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: calc(var(--s) * 0.5);
    background: linear-gradient(135deg, hsl(var(--h) 85% 62%), hsl(calc(var(--h) + 45) 85% 52%));
  }
  i {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 26%;
    height: 26%;
    border-radius: 50%;
    background: var(--ok);
    border: max(2px, calc(var(--s) * 0.05)) solid var(--bg);
    box-sizing: content-box;
  }
</style>
