/** @jsxImportSource solid-js */

// Solid, because this is the one place on the page where a keystroke redraws a
// list: a signal is wired straight to the nodes it feeds, so typing touches the
// entries that changed and nothing else. It is rendered at build time, so the
// whole catalogue is in the HTML and reads with the runtime switched off.

import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { byGroup, entries, groups, unlistedGroups, type Entry } from '../../data/packages'
import { dict, getLang, type Lang } from '../../i18n'

import { LinerNotes, RecordShelf, type Selection } from './Records'
import { band } from '../yggdrasil/scene'
import { zhBlurbs } from '../../i18n/blurbs'

function Icon(props: { name: string }) {
  return (
    <svg class="icon" aria-hidden="true">
      <use href={'#i-' + props.name} />
    </svg>
  )
}

function Item(props: { rank?: number; readonly entry: Entry; readonly lang: () => Lang }) {
  const entry = props.entry
  const t = () => dict[props.lang()]
  return (
    <article
      class={['item', entry.planned && 'unwritten', entry.unlisted && 'unlisted'].filter(Boolean).join(' ')}
    >
      <h3>
        <Show when={!entry.unlisted} fallback={entry.name}>
          <a href={entry.repoUrl}>{entry.name}</a>
        </Show>
        <span class="state">
          {entry.version
            ? 'v' + entry.version
            : entry.planned
              ? t().inDesign
              : entry.unpublished === 'a template'
                ? t().template
                : t().example}
          <Show when={entry.lts}>
            <abbr class="lts" title={t().ltsTitle}>
              LTS
            </abbr>
          </Show>
        </span>
      </h3>
      <p>{props.lang() === 'zh' ? (zhBlurbs[entry.name] ?? entry.blurb) : entry.blurb}</p>
      <Show when={entry.after}>
        {(after) => (
          <p class="after">
            {t().after} {after()}
          </p>
        )}
      </Show>
      <Show when={!entry.unlisted}>
        <p class="more">
          <Show
            when={entry.name === 'moonkit'}
            fallback={
              <Show when={entry.docsUrl}>
                {(url) => (
                  <a href={url()}>
                    {t().docs} <Icon name="out" />
                  </a>
                )}
              </Show>
            }
          >
            <a href={entry.repoUrl}>{t().github}</a>
          </Show>
          <Show when={entry.modUrl}>
            {(url) => (
              <a href={url()}>
                {t().mooncakes} <Icon name="out" />
              </a>
            )}
          </Show>
          <Show when={props.rank}>
            <a class="dep" href={'/arch/?module=' + entry.name} title={t().dependencies}>
              <Icon name="arch" /> L{props.rank}
            </a>
          </Show>
        </p>
      </Show>
    </article>
  )
}

export default function Index(props: { ranks: Record<string, number> }) {
  const [vinyl, setVinyl] = createSignal(false)
  const [selection, inspect] = createSignal<Selection>()
  const [level, setLevel] = createSignal(-1)
  const [full, setFull] = createSignal(false)
  const [layout, setLayout] = createSignal<'grid' | 'list'>('grid')
  let input!: HTMLInputElement
  const [query, setQuery] = createSignal('')
  const [lang, setLang] = createSignal<Lang>('en')

  onMount(() => {
    setLang(getLang())
    const syncSkin = () => setVinyl(document.documentElement.dataset.skin === 'vinyl')
    syncSkin()
    const observer = new MutationObserver(syncSkin)
    observer.observe(document.documentElement, { attributeFilter: ['data-skin'] })
    onCleanup(() => observer.disconnect())
    const syncFull = () => setFull(document.documentElement.hasAttribute('data-full'))
    function navigate(event: MouseEvent) {
      const a = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
      if (!a || a.hash === '#top' || event.ctrlKey || event.metaKey || event.shiftKey) return
      setQuery('')
      setLevel(a.dataset.band ? Number(a.dataset.band) : -1)
    }
    function shortcut(e: KeyboardEvent) {
      if (
        !selection() &&
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault()
        input.focus()
      }
    }
    syncFull()
    window.addEventListener('hashchange', syncFull)
    document.addEventListener('click', navigate)
    document.addEventListener('keydown', shortcut)
    onCleanup(() => {
      window.removeEventListener('hashchange', syncFull)
      document.removeEventListener('click', navigate)
      document.removeEventListener('keydown', shortcut)
    })
    const onLang = (e: Event) => {
      const next = (e as CustomEvent<Lang>).detail
      if (next === 'en' || next === 'zh') setLang(next)
    }
    window.addEventListener('ms:lang', onLang)
    onCleanup(() => window.removeEventListener('ms:lang', onLang))
  })

  const pool = createMemo(() => (full() ? entries : entries.filter((e) => !e.unlisted)))
  const hits = createMemo(() => {
    const words = query().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0 && level() < 0) return null
    return pool().filter((e) => {
      const rank = props.ranks[e.name]
      if (level() >= 0 && (!rank || !e.version || band(rank) !== level())) return false
      const text = [
        e.haystack,
        zhBlurbs[e.name],
        rank && 'L' + rank,
        e.version,
        dict.zh.groups[e.group].title,
        dict.en.groups[e.group].title,
      ]
        .join(' ')
        .toLowerCase()
      return words.every((word) => text.includes(word))
    })
  })

  createEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.toggleAttribute('data-searching', hits() !== null)
    }
  })

  const t = () => dict[lang()]
  const shelves = () => vinyl() && layout() === 'grid'
  const view = (v: 'grid' | 'list') => (vinyl() && v === 'grid' ? t().shelf : t()[v])
  const details = (entry: Entry) => <Item entry={entry} rank={props.ranks[entry.name]} lang={lang} />
  const collection = (source: () => readonly Entry[]) => {
    const albums = createMemo(() => Object.groupBy(source(), (entry) => entry.group))
    return (
      <For each={groups}>
        {(group) => (
          <Show when={albums()[group.id]} keyed>
            {(releases) => (
              <RecordShelf group={group.id} releases={releases} lang={lang()} inspect={inspect} />
            )}
          </Show>
        )}
      </For>
    )
  }

  return (
    <div class="body" data-layout={layout()}>
      <div class="finder">
        <label class="search">
          <Icon name="search" />
          <input
            ref={input}
            type="search"
            value={query()}
            placeholder={t().findPlaceholder}
            aria-label={t().findPlaceholder}
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
          <Show when={!query()}>
            <kbd>/</kbd>
          </Show>
        </label>
        <div class="views">
          <For each={['grid', 'list'] as const}>
            {(v) => (
              <button
                type="button"
                title={view(v)}
                aria-label={view(v)}
                aria-pressed={layout() === v}
                onClick={() => setLayout(v)}
              >
                <Icon name={vinyl() && v === 'grid' ? 'vinyl' : v} />
              </button>
            )}
          </For>
        </div>
      </div>

      <Show when={hits()}>
        {(found) => (
          <section class="found" aria-live="polite">
            <header class="layer">
              <h2>
                {['L6–L8', 'L3–L5', 'L1–L2'][level()]} {found().length} {t().of} {pool().length}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setLevel(-1)
                }}
              >
                {t().clear} <Icon name="close" />
              </button>
            </header>
            <Show when={found().length > 0} fallback={<p class="empty">{t().findEmpty}</p>}>
              <Show
                when={shelves()}
                fallback={
                  <div class="items">
                    <For each={found()}>{details}</For>
                  </div>
                }
              >
                {collection(found)}
              </Show>
            </Show>
          </section>
        )}
      </Show>

      <Show when={selection()}>
        {(active) => (
          <LinerNotes
            selection={active()}
            lang={lang()}
            details={details}
            dismiss={() => inspect(undefined)}
          />
        )}
      </Show>

      <div class="strata">
        <For each={groups}>
          {(group) => (
            <section id={group.id} class={unlistedGroups.has(group.id) ? 'unlisted' : undefined}>
              <Show
                when={shelves()}
                fallback={
                  <>
                    <header class="layer">
                      <h2>{t().groups[group.id].title}</h2>
                      <p>{t().groups[group.id].note}</p>
                    </header>
                    <div class="items">
                      <For each={byGroup[group.id]}>{details}</For>
                    </div>
                  </>
                }
              >
                <RecordShelf
                  group={group.id}
                  lang={lang()}
                  releases={(byGroup[group.id] ?? []).filter((entry) => full() || !entry.unlisted)}
                  inspect={inspect}
                />
              </Show>
            </section>
          )}
        </For>
      </div>
    </div>
  )
}
