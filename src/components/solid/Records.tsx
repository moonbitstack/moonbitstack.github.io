/** @jsxImportSource solid-js */
// Solid shares the catalogue's filters and locale. Each shelf owns only its
// scroll position, while a single dialog handles the selected pressing.
import { createSignal, For, onCleanup, onMount, Show, type JSX } from 'solid-js'
import type { Entry, GroupId } from '../../data/packages'
import { dict, type Lang } from '../../i18n'
import Sleeve from './Sleeve'

function Arrow(props: { previous?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 12h16m-7-7 7 7-7 7"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        transform={props.previous ? 'rotate(180 12 12)' : undefined}
      />
    </svg>
  )
}

export interface Selection {
  row: HTMLDivElement
  releases: readonly Entry[]
  index: number
}

export function RecordShelf(props: {
  group: GroupId
  lang: Lang
  releases: readonly Entry[]
  inspect: (selection: Selection) => void
}) {
  const t = () => dict[props.lang]
  const title = () => t().groups[props.group].title
  let row!: HTMLDivElement
  let track!: HTMLDivElement
  let drag: { id: number; x: number; left: number; handle: boolean } | null = null
  let moved = false
  const [start, setStart] = createSignal(0)
  const [capacity, setCapacity] = createSignal(3)
  const total = () => props.releases.length
  const end = () => Math.min(total(), start() + capacity())

  function measure() {
    const first = row.firstElementChild
    if (!first || !row.clientWidth) return
    const max = row.scrollWidth - row.clientWidth
    track.style.setProperty(
      '--progress',
      String(max > 0 ? Math.min(1, Math.max(0, row.scrollLeft / max)) : 0),
    )
    const space = first.getBoundingClientRect().width
    setStart(Math.max(0, Math.round(Math.min(max, row.scrollLeft) / space)))
    setCapacity(Math.max(1, Math.round(row.clientWidth / space)))
  }

  onMount(() => {
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    onCleanup(() => observer.disconnect())
  })

  function startDrag(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary) return
    const handle = event.currentTarget === track
    moved = false
    // Touch scrolling on the records keeps the platform's native inertia.
    if (!handle && event.pointerType !== 'mouse') return
    if (row.scrollWidth <= row.clientWidth) return
    drag = { id: event.pointerId, x: event.clientX, left: row.scrollLeft, handle }
    if (handle) {
      track.setPointerCapture(event.pointerId)
      const grip = track.firstElementChild!.getBoundingClientRect()
      // Clicking beside the handle pages in that direction. Dragging from
      // the handle itself keeps its grab point under the pointer.
      if (event.clientX < grip.left || event.clientX > grip.right) {
        turn(event.clientX < grip.left ? -1 : 1)
        drag = null
      }
    }
  }
  function move(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    if (!moved && Math.abs(dx) < 4) return
    if (!moved) {
      if (!drag.handle) row.setPointerCapture(event.pointerId)
      row.classList.add('pulling')
      moved = true
    }
    const ratio = drag.handle
      ? (row.scrollWidth - row.clientWidth) / (track.clientWidth - track.firstElementChild!.clientWidth)
      : -1
    row.scrollLeft = drag.left + dx * ratio
  }
  function finish(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    drag = null
    if (!moved) return
    const step = row.firstElementChild!.getBoundingClientRect().width
    const nearest = Math.round(row.scrollLeft / step) * step
    row.classList.remove('pulling')
    row.scrollTo({ left: nearest })
  }

  function turn(direction: number) {
    row.scrollBy({ left: direction * row.clientWidth })
  }
  return (
    <div class="crate" data-domain={props.group}>
      <header class="crate-head">
        <h2>{title()}</h2>
        <div class="turns">
          <span>
            {start() + 1}
            {end() > start() + 1 ? '–' + end() : ''} / {total()}
          </span>
          <button
            type="button"
            aria-label={t().prevRecords}
            disabled={start() === 0}
            onClick={() => turn(-1)}
          >
            <Arrow previous />
          </button>
          <button
            type="button"
            aria-label={t().nextRecords}
            disabled={end() >= total()}
            onClick={() => turn(1)}
          >
            <Arrow />
          </button>
        </div>
      </header>
      <div class="drawer">
        <div
          ref={row}
          class="records"
          role="group"
          aria-label={title()}
          onScroll={measure}
          onPointerDown={startDrag}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          onPointerLeave={(event) => {
            if (!moved && drag?.id === event.pointerId) drag = null
          }}
        >
          <For each={props.releases}>
            {(entry, i) => (
              <button
                class="record"
                type="button"
                aria-label={entry.name}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    event.preventDefault()
                    const index = i() + (event.key === 'ArrowLeft' ? -1 : 1)
                    row.querySelectorAll('button')[index]?.focus()
                  }
                }}
                onClick={(event) => {
                  if (!moved || event.detail === 0)
                    props.inspect({ row, releases: props.releases, index: i() })
                }}
              >
                <Sleeve entry={entry} lang={props.lang} />
              </button>
            )}
          </For>
        </div>
        <div class="drawer-front">
          <div
            ref={track}
            aria-hidden="true"
            class="groove"
            classList={{ fixed: total() <= capacity() }}
            onPointerDown={startDrag}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
          >
            <span class="grip"></span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function LinerNotes(props: {
  selection: Selection
  lang: Lang
  details: (entry: Entry) => JSX.Element
  dismiss: () => void
}) {
  let dialog!: HTMLDialogElement
  const { releases, index, row } = props.selection
  const [current, setCurrent] = createSignal(index)
  const t = () => dict[props.lang]
  const entry = () => releases[current()]
  let swipe: { x: number; y: number } | undefined
  function beginSwipe(event: TouchEvent) {
    const touch = event.touches[0]
    swipe =
      event.touches.length === 1 && (event.target as Element).closest('.pressing')
        ? { x: touch.clientX, y: touch.clientY }
        : undefined
  }
  function endSwipe(event: TouchEvent) {
    if (!swipe) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - swipe.x
    const dy = touch.clientY - swipe.y
    swipe = undefined
    if (Math.abs(dx) > 42 && Math.abs(dx) > 1.6 * Math.abs(dy)) advance(dx < 0 ? 1 : -1)
  }
  function advance(direction: number) {
    setCurrent((i) => Math.min(releases.length - 1, Math.max(0, i + direction)))
  }
  function close() {
    const last = row.querySelectorAll<HTMLButtonElement>('.record')[current()]
    props.dismiss()
    if (!last) return
    last.focus({ preventScroll: true })
    last.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'instant' })
  }
  onMount(() => dialog.showModal())
  return (
    <dialog
      class="liner"
      ref={dialog}
      onClose={close}
      onTouchStart={beginSwipe}
      onTouchEnd={endSwipe}
      onTouchCancel={() => {
        swipe = undefined
      }}
      aria-label={entry().name}
      onClick={(e) => {
        if (e.target === dialog) dialog.close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') advance(1)
        if (e.key === 'ArrowLeft') advance(-1)
      }}
    >
      <div class="liner-inside">
        <button type="button" class="dismiss" aria-label={t().close} onClick={() => dialog.close()}>
          <svg class="icon" aria-hidden="true">
            <use href="#i-close" />
          </svg>
        </button>
        <Show when={entry()} keyed>
          {(active) => (
            <>
              <Sleeve entry={active} lang={props.lang} />
              <div class="notes" aria-live="polite">
                <small>{t().groups[active.group].title}</small>
                {props.details(active)}
              </div>
            </>
          )}
        </Show>
        <div class="turns">
          <button
            type="button"
            aria-label={t().prevRecord}
            disabled={current() === 0}
            onClick={() => advance(-1)}
          >
            <Arrow previous />
          </button>
          <span>
            {current() + 1} / {releases.length}
          </span>
          <button
            type="button"
            aria-label={t().nextRecord}
            disabled={current() + 1 === releases.length}
            onClick={() => advance(1)}
          >
            <Arrow />
          </button>
        </div>
      </div>
    </dialog>
  )
}
