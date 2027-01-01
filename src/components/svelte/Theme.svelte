<script lang="ts">
  // Svelte keeps the header controls small and updates the active mark,
  // language and palette without rerendering the catalogue.
  import { onMount } from 'svelte'
  import { dict, getLang, setLang, STORAGE_SKIN, type Skin, type Lang } from '../../i18n'

  const skins: Skin[] = ['yggdrasil', 'gallery', 'vinyl']
  let controls: HTMLDivElement
  let skin = $state<Skin>('yggdrasil')
  let open = $state(false)
  let lang = $state<Lang>('en')
  let dark = $state(false)
  const next = $derived(dark ? 'light' : 'dark')

  onMount(() => {
    const root = document.documentElement
    skin = (root.dataset.skin as Skin) || 'yggdrasil'
    dark = root.dataset.theme === 'dark'
    lang = getLang()
  })

  function switchLanguage() {
    open = false
    lang = lang === 'en' ? 'zh' : 'en'
    setLang(lang)
  }

  function toggleTheme() {
    open = false
    document.documentElement.dataset.theme = next
    dark = !dark
  }

  function selectSkin(next: Skin) {
    skin = next
    open = false
    document.documentElement.dataset.skin = next
    try { sessionStorage.setItem(STORAGE_SKIN, next) } catch {}
    const url = new URL(location.href)
    if (url.searchParams.has('skin')) {
      url.searchParams.set('skin', next)
      history.replaceState(history.state, '', url)
    }
  }

  function dismiss(event: Event) {
    if (!controls.contains(event.target as Node)) open = false
  }
</script>

<svelte:window onpointerdown={dismiss} onfocusin={dismiss} onkeydown={e => { if (e.key === 'Escape') open = false }} />

{#snippet icon(id: string)}
  <svg class="icon" aria-hidden="true"><use href={'#i-' + id} /></svg>
{/snippet}

<div class="controls" bind:this={controls}>
  <button class="exhibit" type="button" aria-expanded={open}
    title={dict[lang].skinLabel} onclick={() => open = !open}>
    {@render icon(skin)} {dict[lang].skins[skin]} {@render icon('chevron')}
  </button>
  <button class="lang-btn" type="button" aria-label={dict[lang].langLabel} onclick={switchLanguage}>
    {@render icon('lang')}<span>{lang === 'en' ? '中文' : 'EN'}</span>
  </button>
  <button class="mode" type="button" aria-label={dict[lang].themes[next]} title={dict[lang].themes[next]} onclick={toggleTheme}>
    {@render icon(next)}
  </button>
  {#if open}
    <div class="popover">
      <strong>{dict[lang].skinLabel}</strong>
      {#each skins as key}
        <button type="button" data-skin-btn={key} aria-pressed={key === skin} onclick={() => selectSkin(key)}>
          {@render icon(key)} {dict[lang].skins[key]} {#if key === skin}{@render icon('check')}{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style lang="scss">
  .controls, button {
    display: flex;
    align-items: center;
  }
  .controls { gap: clamp(6px, 1vw, 18px); position: relative; z-index: 12; }
  button {
    gap: 7px;
    font-size: 14px;
    min-height: 36px;
    padding: 0 4px;
    &:hover, &[aria-expanded=true] { color: var(--mark); }
  }
  .mode { justify-content: center; width: 32px; }
  .exhibit {
    background: var(--sheet);
    border: 1px solid var(--rule);
    border-radius: var(--corner);
    padding: 0 12px;
    svg:first-child { color: var(--mark); }
    svg:last-child { width: 14px; }
  }
  .popover {
    position: absolute;
    left: 0;
    top: calc(100% + 12px);
    width: 182px;
    padding: 9px;
    border: 1px solid var(--rule);
    background: var(--sheet);
    color: var(--ink);
    border-radius: var(--corner);
    box-shadow: 0 10px 40px #00171822;
    button {
      width: 100%; padding: 0 10px; gap: 10px; text-transform: capitalize;
      &:hover, &[aria-pressed=true] { background: var(--code); color: var(--mark); }
      svg:nth-of-type(2) { margin-left: auto; width: 16px; }
    }
    strong { display: block; color: var(--soft); font-size: 12px; padding: 7px 10px; }

  }
  @media (width < 1050px) { .lang-btn span { display: none; } }
  @media (width < 600px) {
    .controls { gap: 4px; }
    .exhibit { font-size: 12px; padding: 0 6px; gap: 4px; }
    .popover { left: auto; right: 0; }
  }
</style>
