<script lang="ts">
  // Svelte keeps the header controls small and updates the active language and
  // palette without rerendering the catalogue.
  import { onMount } from 'svelte'
  import { dict, getLang, setLang, type Lang } from '../../i18n'

  let lang = $state<Lang>('en')
  let dark = $state(false)
  const next = $derived(dark ? 'light' : 'dark')

  onMount(() => {
    const root = document.documentElement
    dark = root.dataset.theme === 'dark'
    lang = getLang()
  })

  function switchLanguage() {
    lang = lang === 'en' ? 'zh' : 'en'
    setLang(lang)
  }

  function toggleTheme() {
    document.documentElement.dataset.theme = next
    dark = !dark
  }
</script>

{#snippet icon(id: string)}
  <svg class="icon" aria-hidden="true"><use href={'#i-' + id} /></svg>
{/snippet}

<div class="controls">
  <button class="lang-btn" type="button" aria-label={dict[lang].langLabel} onclick={switchLanguage}>
    {@render icon('lang')}<span>{lang === 'en' ? '中文' : 'EN'}</span>
  </button>
  <button class="mode" type="button" aria-label={dict[lang].themes[next]} title={dict[lang].themes[next]} onclick={toggleTheme}>
    {@render icon(next)}
  </button>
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
    &:hover { color: var(--mark); }
  }
  .mode { justify-content: center; width: 32px; }
  @media (width < 1050px) { .lang-btn span { display: none; } }
  @media (width < 600px) {
    .controls { gap: 4px; }
  }
</style>
