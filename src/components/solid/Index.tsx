/** @jsxImportSource solid-js */

// Solid, because this is the one place on the page where a keystroke redraws a
// list: a signal is wired straight to the nodes it feeds, so typing touches the
// entries that changed and nothing else. It is rendered at build time, so the
// whole catalogue is in the HTML and reads with the runtime switched off.

import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { byGroup, entries, groups, unlistedGroups, type Entry } from '../../data/packages'
import { dict, getLang, type Lang } from '../../i18n'

function Item(props: { readonly entry: Entry; readonly lang: () => Lang }) {
  const entry = props.entry
  const t = () => dict[props.lang()]
  return (
    <article class={['item', entry.planned && 'unwritten', entry.unlisted && 'unlisted'].filter(Boolean).join(' ')}>
      <h3>
        <Show when={!entry.unlisted} fallback={entry.name}>
          <a href={entry.repoUrl}>{entry.name}</a>
        </Show>
        <span class="state">
          {entry.version ?? (entry.planned ? t().inDesign : entry.unpublished)}
          <Show when={entry.lts}>
            <abbr class="lts" title={t().ltsTitle}>LTS</abbr>
          </Show>
        </span>
      </h3>
      <p>{entry.blurb}</p>
      <Show when={entry.after}>{after => <p class="after">{t().after} {after()}</p>}</Show>
      <Show when={entry.docsUrl || entry.modUrl || entry.name === 'moonkit'}>
        <p class="more">
          <Show when={entry.name === 'moonkit'} fallback={<Show when={entry.docsUrl}>{url => <a href={url()}>{t().docs}</a>}</Show>}>
            <a href={entry.repoUrl}>{t().github}</a>
          </Show>
          <Show when={entry.modUrl}>{url => <a href={url()}>{t().mooncakes}</a>}</Show>
        </p>
      </Show>
    </article>
  )
}

export default function Index() {
  const [query, setQuery] = createSignal('')
  const [lang, setLang] = createSignal<Lang>('en')

  onMount(() => {
    setLang(getLang())
    const onLang = (e: Event) => {
      const next = (e as CustomEvent<Lang>).detail
      if (next === 'en' || next === 'zh') setLang(next)
    }
    window.addEventListener('ms:lang', onLang)
    onCleanup(() => window.removeEventListener('ms:lang', onLang))
  })

  const pool = () =>
    typeof document !== 'undefined' && document.documentElement.hasAttribute('data-full')
      ? entries
      : entries.filter(entry => !entry.unlisted)

  const hits = createMemo(() => {
    const words = query().toLowerCase().split(/\s+/).filter(Boolean)
    return words.length === 0 ? null : pool().filter(entry => words.every(word => entry.haystack.includes(word)))
  })

  createEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.toggleAttribute('data-searching', hits() !== null)
    }
  })

  const t = () => dict[lang()]

  return (
    <>
      <div class="finder">
        <input
          type="search"
          value={query()}
          placeholder={t().findPlaceholder}
          aria-label={t().findPlaceholder}
          onInput={event => setQuery(event.currentTarget.value)}
        />
        <Show when={hits()}>
          {found => (
            <span class="count">
              {found().length} {t().of} {pool().length}
            </span>
          )}
        </Show>
      </div>

      <Show when={hits()}>
        {found => (
          <section class="found" aria-live="polite">
            <Show
              when={found().length > 0}
              fallback={<p class="empty">{t().findEmpty}</p>}
            >
              <div class="items">
                <For each={found()}>{entry => <Item entry={entry} lang={lang} />}</For>
              </div>
            </Show>
          </section>
        )}
      </Show>

      <div class="strata">
        <For each={groups}>
          {group => (
            <section id={group.id} class={unlistedGroups.has(group.id) ? 'unlisted' : undefined}>
              <header class="layer">
                <h2>{t().groups[group.id]?.title ?? group.title}</h2>
                <p>{t().groups[group.id]?.note ?? group.note}</p>
              </header>
              <div class="items">
                <For each={byGroup[group.id]}>{entry => <Item entry={entry} lang={lang} />}</For>
              </div>
            </section>
          )}
        </For>
      </div>
    </>
  )
}
