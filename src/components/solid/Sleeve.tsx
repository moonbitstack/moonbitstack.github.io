/** @jsxImportSource solid-js */
// Solid keeps the same jacket artwork when switching languages, filtering
// a shelf or opening its liner notes. All dimensions use the sleeve as a unit.
import { createSignal, For, Show } from 'solid-js'
import devGallery from '../../data/dev-gallery.json'
import { byGroup, groups, type Entry } from '../../data/packages'
import { dict, type Lang } from '../../i18n'

type GalleryItem = {
  repo: string
  main_logo: string | null
  variants: { url: string; is_egg?: boolean }[]
}

const logoByRepo = new Map(
  (devGallery as GalleryItem[]).map(item => [
    item.repo,
    {
      main: item.main_logo,
      eggs: item.variants.filter(v => v.is_egg).map(v => v.url),
    },
  ]),
)

const chosenLogos = new Map<string, string | null>()

function resolveSleeveLogo(entry: Entry): string | null {
  if (chosenLogos.has(entry.name)) return chosenLogos.get(entry.name) ?? null
  let rec = logoByRepo.get(entry.name)
  if (!rec && entry.docsUrl) {
    const m = entry.docsUrl.match(/^https:\/\/moonbitstack\.github\.io\/([^/?#]+)/)
    if (m) rec = logoByRepo.get(m[1])
  }
  let url = rec?.main ?? null
  if (rec && rec.eggs.length > 0 && Math.random() < 0.05) {
    url = rec.eggs[Math.floor(Math.random() * rec.eggs.length)]
  }
  chosenLogos.set(entry.name, url)
  return url
}

const paper = '#f4e6c9'
const black = '#1c2026'
const swatches = [
  [paper, black, '#d54324', '#ec9a28'],
  ['#1d3646', '#f6e7c6', '#e98662', '#65bdb0'],
  ['#e1ad2b', '#251d1d', '#f7e8ca', '#cb4132'],
  ['#a3c6bd', '#182d38', '#e24b2b', '#fff2d6'],
  ['#822d33', '#ffefd4', '#f3924a', '#eecc97'],
  ['#292a37', '#fff0cc', '#bdafda', '#fd754a'],
  ['#e8b2a4', '#232637', '#bd3424', '#f9ecca'],
  ['#274133', '#f3dfb4', '#efbb40', '#d56537'],
  ['#d55531', '#1c1818', '#ffedcc', '#f5af4a'],
  ['#e4d6bd', '#13253c', '#236681', '#df542d'],
  ['#35302e', '#f5e6c4', '#d3a044', '#e05741'],
  ['#adbfcc', '#132848', '#f8f2df', '#3d6c89'],
]

// Catalogue numbers refer to the original release order, never the search order.
const pressings = new Map(
  groups.flatMap((group, g) =>
    (byGroup[group.id] ?? []).map((entry, i) => {
      let seed = 0
      for (const c of entry.name) seed = (seed * 31 + c.charCodeAt(0)) >>> 0
      const number = String(i + 1).padStart(2, '0')
      return [
        entry.name,
        {
          number,
          code: 'MS–' + String(g + 1).padStart(2, '0') + '.' + number,
          colors: swatches[(g * 3 + i + Math.floor(i / 12)) % swatches.length],
          motif: (i + 5 * g) % 10,
          seed,
        },
      ] as const
    }),
  ),
)

function Print(props: { motif: number; seed: number }) {
  const accent = 'var(--accent)'
  const second = 'var(--second)'
  const ink = 'var(--print)'
  const base = 'var(--stock)'
  const step = props.seed % 9
  const run = (n: number) => Array.from({ length: n }, (_, i) => i)
  const inks = [ink, accent, second]
  switch (props.motif) {
    case 0:
      return (
        <>
          <circle cx={132 - step} cy="40" r="33" fill={second} />
          <For each={run(10)}>
            {(i) => (
              <circle
                cx={55 + i * 9}
                cy="63"
                r={53 - i * 1.7}
                fill={i < 5 ? ink : accent}
                stroke={base}
                stroke-width="1.2"
              />
            )}
          </For>
        </>
      )
    case 1:
      return (
        <>
          <circle cx="100" cy="60" r="58" fill={accent} />
          <For each={run(16)}>
            {(i) => (
              <path
                d={`M-4 ${45 + 4 * i} Q45 ${137 - i} 91 ${62 + i * 3} T204 ${49 + 4 * i}`}
                fill="none"
                stroke={i < 8 ? ink : second}
                stroke-width="2.5"
              />
            )}
          </For>
        </>
      )
    case 2:
      return (
        <For each={run(15)}>
          {(i) => (
            <g
              transform={`translate(${(i % 5) * 40 + 20} ${Math.floor(i / 5) * 40 + 20}) rotate(${(i * step + (i % 4)) * 90})`}
            >
              <path d="M-20-20H20A40 40 0 0 1-20 20Z" fill={inks[(i + step) % 3]} />
              <circle cx="-9" cy="-9" r="6" fill={base} />
            </g>
          )}
        </For>
      )
    case 3:
      return (
        <>
          <circle cx="129" cy="61" r="53" fill={second} />
          <For each={run(12)}>
            {(i) => (
              <rect
                x={i * 15 + 10}
                y={10 + 18 * Math.cos(i * 0.68 + step)}
                height={72 + 26 * Math.sin(i * 0.58)}
                width="10"
                rx="5"
                fill={i < 6 ? ink : accent}
              />
            )}
          </For>
        </>
      )
    case 4:
      return (
        <>
          <For each={run(18)}>
            {(i) => (
              <ellipse
                cx="100"
                cy="60"
                rx={82 + step}
                ry="22"
                stroke={i % 2 ? ink : second}
                stroke-width="1.6"
                transform={`rotate(${10 * i} 100 60)`}
                fill="none"
              />
            )}
          </For>
          <circle cx="100" cy="60" r="25" fill={accent} />
          <circle cx="100" cy="60" r="6" fill={base} />
        </>
      )
    case 5:
      return (
        <>
          <circle cx="148" cy="36" r="30" fill={second} />
          <For each={run(10)}>
            {(i) => (
              <path
                d={`M-10 ${136 - i * 3}L${i * 12 + 35} ${(i * 17 + step) % 40}L${i * 12 + 120} 130Z`}
                fill={i % 3 === 0 ? accent : ink}
                stroke={base}
                stroke-width="1.3"
              />
            )}
          </For>
        </>
      )
    case 6:
      return (
        <For each={run(40)}>
          {(i) => (
            <circle
              cx={12.5 + 25 * (i % 8)}
              cy={12 + 24 * Math.floor(i / 8)}
              r={7 + 5 * Math.sin(i * 0.57 + step)}
              fill={inks[(i + Math.floor(i / 8)) % 3]}
            />
          )}
        </For>
      )
    case 7:
      return (
        <For each={run(9)}>
          {(i) => (
            <rect
              x={40 + 6 * i}
              y={6 * i}
              width={120 - 12 * i}
              height={120 - 12 * i}
              transform={`rotate(${i * (8 + step)} 100 60)`}
              fill={inks[i % 3]}
            />
          )}
        </For>
      )
    case 8:
      return (
        <For each={run(6)}>
          {(i) => (
            <path
              transform={`translate(${i * 27} 0)`}
              d="M0 0H27L65 60 27 120H0L38 60Z"
              fill={inks[(i + step) % 3]}
            />
          )}
        </For>
      )
    default:
      return (
        <For each={run(19)}>
          {(i) => (
            <path
              d={`M${i * 10} 120V${65 + 30 * Math.sin(i / 4)} Q${i * 10} 0 200 ${4 + 5 * i}`}
              fill="none"
              stroke={inks[(step + Math.floor(i / 4)) % 3]}
              stroke-width="5"
            />
          )}
        </For>
      )
  }
}

export default function Sleeve(props: { entry: Entry; lang: Lang }) {
  const { entry } = props
  const pressing = pressings.get(entry.name)!
  const [stock, print, accent, second] = pressing.colors
  const t = () => dict[props.lang]
  const logoUrl = resolveSleeveLogo(entry)
  const [showLogo, setShowLogo] = createSignal(Boolean(logoUrl))
  return (
    <span
      class="pressing"
      aria-hidden="true"
      style={{ '--stock': stock, '--print': print, '--accent': accent, '--second': second }}
    >
      <span class="disc">
        <span>{pressing.number}</span>
      </span>
      <span class="jacket">
        <svg viewBox="0 0 200 200" fill="var(--print)">
          <text x="11" y="15" class="imprint">
            MOONBIT STACK
          </text>
          <text x="189" y="15" text-anchor="end" class="imprint">
            {pressing.code}
          </text>
          <path d="M11 21H189" stroke="currentColor" />
          <text x="10" y="45" class="album-name" font-size={String(Math.min(25, 285 / entry.name.length))}>
            {entry.name}
          </text>
          <svg x="10" y="54" width="180" height="112" viewBox="0 0 200 120" overflow="hidden">
            <g opacity={showLogo() ? '0.2' : '1'}>
              <Print motif={pressing.motif} seed={pressing.seed} />
            </g>
          </svg>
          <path d="M11 175H189" stroke="currentColor" />
          <text x="11" y="190" class="edition">
            {entry.version
              ? 'v' + entry.version
              : entry.planned
                ? t().inDesign
                : entry.unpublished === 'a template'
                  ? t().template
                  : t().example}
          </text>
          <text x="189" y="190" class="edition" text-anchor="end">
            {entry.lts ? 'LTS   /   ' : ''}
            {entry.group.toUpperCase()}
          </text>
        </svg>
        <Show when={showLogo() && logoUrl}>
          <span class="sleeve-art">
            <img src={logoUrl!} alt="" loading="lazy" decoding="async" onError={() => setShowLogo(false)} />
          </span>
        </Show>
      </span>
    </span>
  )
}
