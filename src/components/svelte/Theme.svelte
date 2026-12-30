<script lang="ts">
  // Svelte, because it compiles its reactivity away: this sits at the top of
  // the first screen and handles the four-state theme (system / light / dark /
  // scheduled 07:00-19:00 with custom IANA timezone) plus the bilingual toggle.
  // Preferences live in sessionStorage so a fresh visit follows the system.

  import { onMount } from 'svelte'
  import { dict, getLang, setLang, STORAGE_THEME, STORAGE_TZ, type Lang } from '../../i18n'

  type Choice = 'system' | 'light' | 'dark' | 'scheduled'

  const order: readonly Choice[] = ['system', 'light', 'dark', 'scheduled']
  const commonTzs = [
    'UTC',
    'Asia/Shanghai',
    'Asia/Tokyo',
    'Asia/Singapore',
    'Europe/London',
    'Europe/Berlin',
    'America/New_York',
    'America/Los_Angeles',
  ]

  let choice = $state<Choice>('system')
  let tz = $state('UTC')
  let lang = $state<Lang>('en')
  let tzOpen = $state(false)
  let ready = $state(false)
  let timer: ReturnType<typeof setInterval> | undefined

  function browserTz(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    } catch {
      return 'UTC'
    }
  }

  function resolveScheduled(zone: string): 'light' | 'dark' {
    try {
      const hour = Number(
        new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: zone }).format(
          new Date(),
        ),
      )
      return hour >= 7 && hour < 19 ? 'light' : 'dark'
    } catch {
      const hour = new Date().getHours()
      return hour >= 7 && hour < 19 ? 'light' : 'dark'
    }
  }

  function applyTheme(mode: Choice, zone: string) {
    const root = document.documentElement
    if (mode === 'system') {
      delete root.dataset.theme
      delete root.dataset.themeMode
    } else if (mode === 'scheduled') {
      root.dataset.themeMode = 'scheduled'
      root.dataset.theme = resolveScheduled(zone)
    } else {
      root.dataset.themeMode = mode
      root.dataset.theme = mode
    }
  }

  function onLangEvent(e: Event) {
    const detail = (e as CustomEvent<Lang>).detail
    if (detail === 'en' || detail === 'zh') lang = detail
  }

  onMount(() => {
    lang = getLang()
    tz = browserTz()
    try {
      const savedTheme = sessionStorage.getItem(STORAGE_THEME)
      if (savedTheme === 'system' || savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'scheduled') {
        choice = savedTheme
      }
      const savedTz = sessionStorage.getItem(STORAGE_TZ)
      if (savedTz) tz = savedTz
    } catch {}
    applyTheme(choice, tz)
    ready = true
    window.addEventListener('ms:lang', onLangEvent)
    timer = setInterval(() => {
      if (choice === 'scheduled') applyTheme('scheduled', tz)
    }, 60_000)
    return () => {
      window.removeEventListener('ms:lang', onLangEvent)
      if (timer) clearInterval(timer)
    }
  })

  $effect(() => {
    if (!ready) return
    applyTheme(choice, tz)
    try {
      sessionStorage.setItem(STORAGE_THEME, choice)
      sessionStorage.setItem(STORAGE_TZ, tz)
    } catch {}
  })

  const nextTheme = () => {
    choice = order[(order.indexOf(choice) + 1) % order.length]
  }

  const toggleLang = () => {
    setLang(lang === 'en' ? 'zh' : 'en')
  }

  const tzOptions = $derived.by(() => {
    const base = browserTz()
    return commonTzs.includes(base) ? commonTzs : [base, ...commonTzs]
  })
</script>

<span class="controls">
  <button
    type="button"
    class="ctl"
    onclick={nextTheme}
    aria-label="{dict[lang].themeLabel}: {dict[lang].themes[choice]}"
    title="{dict[lang].themeLabel}: {dict[lang].themes[choice]}"
  >
    {dict[lang].themes[choice]}
  </button>

  {#if choice === 'scheduled'}
    <span class="tz-wrap">
      <button
        type="button"
        class="ctl tz-btn"
        onclick={() => (tzOpen = !tzOpen)}
        aria-expanded={tzOpen}
        aria-label="{dict[lang].tzLabel}: {tz}"
      >
        {tz.split('/').pop()?.replaceAll('_', ' ') ?? tz}
      </button>
      {#if tzOpen}
        <span class="tz-menu" role="listbox" aria-label={dict[lang].tzLabel}>
          {#each tzOptions as zone}
            <button
              type="button"
              class="tz-opt"
              class:active={zone === tz}
              onclick={() => {
                tz = zone
                tzOpen = false
              }}
            >
              {zone}
            </button>
          {/each}
        </span>
      {/if}
    </span>
  {/if}

  <button
    type="button"
    class="ctl lang-btn"
    onclick={toggleLang}
    aria-label="{dict[lang].langLabel}: {lang === 'en' ? 'English' : '中文'}"
  >
    {lang === 'en' ? '中文' : 'EN'}
  </button>
</span>

<style lang="scss">
  .controls {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    position: relative;
  }

  .ctl {
    font: inherit;
    font-size: 15.5px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--soft);
    cursor: pointer;
    transition: color 120ms ease;

    &:hover {
      color: var(--ink);
    }
  }

  .tz-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
  }

  .tz-btn {
    font-size: 13.5px;
    color: var(--mark);
  }

  .tz-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 40;
    display: flex;
    flex-direction: column;
    min-width: 170px;
    padding: 4px;
    border: 1px solid var(--rule);
    border-radius: 8px;
    background: var(--sheet);
    box-shadow: 0 10px 28px color-mix(in oklab, var(--ink) 12%, transparent);
  }

  .tz-opt {
    font: inherit;
    font-size: 13px;
    text-align: left;
    padding: 5px 8px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--soft);
    cursor: pointer;

    &:hover,
    &.active {
      color: var(--ink);
      background: var(--code);
    }
  }

  .lang-btn {
    font-size: 14px;
  }
</style>
