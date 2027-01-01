import { dict, getLang, type Lang } from '../../i18n'

interface ArchNode {
  id: string
  pkg: string
  group: string
  layer: string
  rank: number
  stage: string
  version: string | null
  depth: number
  patterns: string[]
  contracts: string[]
}

interface ArchEdge {
  src: string
  dst: string
  note: string
}

interface ArchLayer {
  id: string
  rank: number
  name: string
  responsibility: string
}

interface ArchGroup {
  id: string
  name: string
  focus: string
}

interface ArchPattern {
  id: string
  name: string
  tier: string
  summary: string
}

interface ArchContract {
  id: string
  name: string
  definer: string
  kind: string
  summary: string
}

interface ArchSnapshot {
  meta: {
    modules: number
    edges: number
    contracts: number
    patterns: number
  }
  layers: ArchLayer[]
  groups: ArchGroup[]
  patterns: ArchPattern[]
  contracts: ArchContract[]
  nodes: ArchNode[]
  edges: ArchEdge[]
}

interface PlacedNode extends ArchNode {
  x: number
  y: number
}

const patternsEn: Record<string, string> = {
  P01: 'Open strategies and bidirectional dialect bridges',
  P02: 'Kleisli middleware composition',
  P03: 'Capability descriptors and custom variants',
  P04: 'Base records and flat configuration overrides',
  P05: 'Sans-I/O state machines with an effect layer',
  P06: 'Generational handles and phantom permissions',
  P07: 'Dual front ends and progressive IR lowering',
  P08: 'Reactive ECS hooks, observers and conflict-free scheduling',
  P09: 'Three-state role slots',
  P10: 'Zero-copy payloads and segmented random access',
  P11: 'Three-way errors and independent certificate checks',
  P12: 'Resilient orchestration with commands and actors',
  P13: 'Direct writes, algebraic concurrency and streams',
}

const WORLD_W = 1600
const WORLD_H = 980
const PAD_X = 76
const PAD_Y = 58

// Canvas requires concrete colours. Resolve light-dark() on an element in
// the active scheme, once per palette change and never during pointer moves.
function palette(root: HTMLElement) {
  const probe = document.createElement('span')
  root.append(probe)
  function resolve(name: string) {
    probe.style.color = 'var(--' + name + ')'
    return getComputedStyle(probe).color
  }
  const result = [
    'paper',
    'sheet',
    'ink',
    'soft',
    'rule',
    'mark',
    'tree-root',
    'tree-trunk',
    'tree-canopy',
  ].map(resolve)
  probe.remove()
  return result
}

function cone(startId: string, adj: Map<string, string[]>): Set<string> {
  const visited = new Set<string>()
  const queue = [startId]
  while (queue.length > 0) {
    const cur = queue.shift()!
    for (const next of adj.get(cur) ?? []) {
      if (next !== startId && !visited.has(next)) {
        visited.add(next)
        queue.push(next)
      }
    }
  }
  return visited
}

export async function mountArchExplorer(root: HTMLElement): Promise<void> {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-arch-canvas]')
  const inspector = root.querySelector<HTMLElement>('[data-arch-inspector]')
  const layerBar = root.querySelector<HTMLElement>('[data-arch-layers]')
  const groupBar = root.querySelector<HTMLElement>('[data-arch-groups]')
  const searchInput = root.querySelector<HTMLInputElement>('[data-arch-search]')
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-arch-reset]')
  const statsEl = root.querySelector<HTMLElement>('[data-arch-stats]')
  if (!canvas || !inspector || !layerBar || !groupBar || !searchInput || !resetBtn) return

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const catalogue: Record<string, { docsUrl?: string; repoUrl: string; version?: string }> = JSON.parse(
    root.dataset.sites || '{}',
  )
  let paints = palette(root)
  const snap: ArchSnapshot = await fetch('/arch-graph.json').then((r) => r.json())

  const nodeMap = new Map<string, PlacedNode>()
  const upstream = new Map<string, string[]>()
  const downstream = new Map<string, string[]>()
  const patternMap = new Map(snap.patterns.map((p) => [p.id, p]))
  const contractMap = new Map(snap.contracts.map((c) => [c.id, c]))

  // Layout nodes: Y by layer rank (L8 at top, L1 at bottom), X evenly spread per layer ordered by group.
  const byRank = new Map<number, ArchNode[]>()
  for (const n of snap.nodes) {
    const list = byRank.get(n.rank) ?? []
    list.push(n)
    byRank.set(n.rank, list)
  }
  const groupOrder = new Map(snap.groups.map((g, i) => [g.id, i]))
  const maxRank = Math.max(...snap.layers.map((l) => l.rank), 8)
  const minRank = Math.min(...snap.layers.map((l) => l.rank), 1)

  for (const [rank, list] of byRank) {
    list.sort(
      (a, b) => (groupOrder.get(a.group) ?? 99) - (groupOrder.get(b.group) ?? 99) || a.id.localeCompare(b.id),
    )
    const t = maxRank === minRank ? 0.5 : (maxRank - rank) / (maxRank - minRank)
    const y = PAD_Y + t * (WORLD_H - PAD_Y * 2)
    list.forEach((n, idx) => {
      const x = list.length === 1 ? WORLD_W / 2 : PAD_X + (idx / (list.length - 1)) * (WORLD_W - PAD_X * 2)
      const jitter = (idx % 2 === 0 ? -1 : 1) * 10
      nodeMap.set(n.id, { ...n, x, y: y + jitter })
    })
  }

  for (const e of snap.edges) {
    if (!nodeMap.has(e.src) || !nodeMap.has(e.dst)) continue
    const up = upstream.get(e.src) ?? []
    up.push(e.dst)
    upstream.set(e.src, up)
    const dn = downstream.get(e.dst) ?? []
    dn.push(e.src)
    downstream.set(e.dst, dn)
  }

  const placed = [...nodeMap.values()]
  let lang: Lang = getLang()
  let activeLayer = ''
  let activeGroup = ''
  let query = ''
  const requested = new URLSearchParams(location.search).get('module') ?? ''
  let selectedId = nodeMap.has(requested) ? requested : ''
  function syncUrl() {
    const url = new URL(location.href)
    if (selectedId) url.searchParams.set('module', selectedId)
    else url.searchParams.delete('module')
    if (url.href !== location.href) history.replaceState(history.state, '', url)
  }
  let hoveredId = ''

  // View transform in CSS pixel space.
  let scale = 1
  let panX = 0
  let panY = 0
  let width = 800
  let height = 520
  let dragging = false
  let travel = 0
  let lastX = 0
  let lastY = 0

  function fitView() {
    const sx = (width - 24) / WORLD_W
    const sy = (height - 24) / WORLD_H
    scale = Math.min(sx, sy)
    panX = (width - WORLD_W * scale) / 2
    panY = (height - WORLD_H * scale) / 2
  }

  function resize() {
    const rect = canvas!.getBoundingClientRect()
    width = Math.max(240, rect.width)
    height = rect.height
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas!.width = Math.round(width * dpr)
    canvas!.height = Math.round(height * dpr)
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
    fitView()
    draw()
  }

  function matchesFilter(n: PlacedNode): boolean {
    if (activeLayer && n.layer !== activeLayer) return false
    if (activeGroup && n.group !== activeGroup) return false
    if (query) {
      const q = query.toLowerCase()
      const hit =
        n.id.toLowerCase().includes(q) ||
        n.group.toLowerCase().includes(q) ||
        n.layer.toLowerCase().includes(q) ||
        n.patterns.some((p) => p.toLowerCase().includes(q))
      if (!hit) return false
    }
    return true
  }

  function draw() {
    const [paper, sheet, ink, soft, rule, mark, rootColor, trunkColor, canopyColor] = paints

    ctx!.save()
    ctx!.fillStyle = sheet
    ctx!.fillRect(0, 0, width, height)

    ctx!.translate(panX, panY)
    ctx!.scale(scale, scale)

    // Layer guide bands.
    for (const l of snap.layers) {
      const t = maxRank === minRank ? 0.5 : (maxRank - l.rank) / (maxRank - minRank)
      const y = PAD_Y + t * (WORLD_H - PAD_Y * 2)
      ctx!.strokeStyle = rule
      ctx!.lineWidth = 1
      ctx!.beginPath()
      ctx!.moveTo(28, y)
      ctx!.lineTo(WORLD_W - 28, y)
      ctx!.stroke()

      ctx!.fillStyle = soft
      ctx!.font = '500 ' + Math.max(13, 11 / scale) + 'px monospace'
      ctx!.fillText(l.id, 14, y - 6)
    }

    const focusId = hoveredId || selectedId
    const upCone = focusId ? cone(focusId, upstream) : null
    const dnCone = focusId ? cone(focusId, downstream) : null
    const visible = new Set(placed.filter(matchesFilter).map((n) => n.id))

    // Edges.
    for (const e of snap.edges) {
      const a = nodeMap.get(e.src)
      const b = nodeMap.get(e.dst)
      if (!a || !b) continue
      const inFilter = visible.has(a.id) && visible.has(b.id)
      if (!inFilter && !focusId) continue

      let stroke = soft
      let alpha = inFilter ? 0.46 : 0.05
      let lw = 1.05

      if (focusId && upCone && dnCone) {
        const isDirectUp = e.src === focusId && upCone.has(e.dst)
        const isDirectDn = e.dst === focusId && dnCone.has(e.src)
        const isConeUp = (e.src === focusId || upCone.has(e.src)) && upCone.has(e.dst)
        const isConeDn = dnCone.has(e.src) && (e.dst === focusId || dnCone.has(e.dst))
        if (isDirectUp || isConeUp) {
          stroke = rootColor
          alpha = isDirectUp ? 0.92 : 0.52
          lw = isDirectUp ? 2.2 : 1.3
        } else if (isDirectDn || isConeDn) {
          stroke = canopyColor
          alpha = isDirectDn ? 0.92 : 0.52
          lw = isDirectDn ? 2.2 : 1.3
        } else {
          alpha = 0.04
        }
      }

      ctx!.globalAlpha = alpha
      ctx!.strokeStyle = stroke
      ctx!.lineWidth = lw
      ctx!.beginPath()
      ctx!.moveTo(a.x, a.y)
      ctx!.lineTo(b.x, b.y)
      ctx!.stroke()
    }

    // Draw labels after all points so a neighbouring node never covers a name.
    const labels: { n: PlacedNode; radius: number }[] = []
    for (const n of placed) {
      const inFilter = visible.has(n.id)
      const isFocus = n.id === focusId
      const isUp = upCone?.has(n.id) ?? false
      const isDn = dnCone?.has(n.id) ?? false

      let fill = n.rank <= 2 ? rootColor : n.rank <= 5 ? trunkColor : canopyColor
      let alpha = inFilter ? 0.92 : 0.14
      let radius = Math.max(isFocus ? 9.5 : n.contracts.length >= 2 ? 7 : 5.4, (isFocus ? 5 : 2) / scale)

      if (focusId) {
        if (isFocus) {
          fill = mark
          alpha = 1
        } else if (isUp) {
          fill = rootColor
          alpha = 0.96
          radius = Math.max(6.8, 2.2 / scale)
        } else if (isDn) {
          fill = canopyColor
          alpha = 0.96
          radius = Math.max(6.8, 2.2 / scale)
        } else {
          alpha = inFilter ? 0.16 : 0.06
        }
      }

      ctx!.globalAlpha = alpha
      ctx!.fillStyle = fill
      ctx!.beginPath()
      ctx!.arc(n.x, n.y, radius, 0, Math.PI * 2)
      ctx!.fill()

      if (isFocus) {
        ctx!.strokeStyle = paper
        ctx!.lineWidth = 2.2
        ctx!.stroke()
      }

      const showLabel =
        isFocus ||
        (focusId && (isUp || isDn) && upCone!.size + dnCone!.size <= 28) ||
        (inFilter && !focusId && (scale > 1.15 || activeLayer || activeGroup || query))
      if (showLabel) {
        if (isFocus) labels.unshift({ n, radius })
        else labels.push({ n, radius })
      }
    }
    const occupied: { x: number; y: number; w: number }[] = []
    const size = Math.max(12, 12 / scale)
    for (const { n, radius } of labels) {
      const focus = n.id === focusId
      ctx!.font = `${focus ? '600' : '400'} ${size}px "JetBrains Mono Variable", monospace`
      const w = ctx!.measureText(n.id).width
      const left = n.x + radius + 4 / scale
      const x = left + w > (width - panX) / scale ? n.x - radius - 4 / scale - w : left
      const y = n.y
      if (occupied.some((p) => Math.abs(p.y - y) < size * 1.25 && x < p.x + p.w + size && x + w + size > p.x))
        continue
      occupied.push({ x, y, w })
      ctx!.globalAlpha = focus ? 1 : 0.9
      ctx!.fillStyle = ink
      ctx!.strokeStyle = sheet
      ctx!.lineWidth = 4 / scale
      ctx!.strokeText(n.id, x, y + size * 0.32)
      ctx!.fillText(n.id, x, y + size * 0.32)
    }
    ctx!.restore()
  }

  function renderInspector() {
    syncUrl()
    inspector!.scrollTop = 0
    const t = dict[lang]
    const n = selectedId ? nodeMap.get(selectedId) : undefined
    if (!n) {
      inspector!.innerHTML = `<p class="arch-hint">${t.archSelectHint}</p>`
      if (query || activeLayer || activeGroup) {
        const matches = placed.filter(matchesFilter)
        const list = document.createElement('div')
        list.className = 'arch-tags'
        for (const match of matches) {
          const button = document.createElement('button')
          button.type = 'button'
          button.textContent = match.id
          button.className = 'arch-chip'
          button.dataset.jump = match.id
          list.append(button)
        }
        inspector!.querySelector('p')!.textContent = matches.length
          ? t.modules + ' · ' + matches.length
          : t.findEmpty
        inspector!.append(list)
      }
      return
    }
    const upList = upstream.get(n.id) ?? []
    const dnList = downstream.get(n.id) ?? []
    const info = catalogue[n.id]
    const docsUrl = info?.docsUrl
    const repo = n.id === 'site' ? 'moonbitstack.github.io' : n.id === 'dotgithub' ? '.github' : n.id
    const repoUrl = info?.repoUrl ?? 'https://github.com/moonbitstack/' + repo
    const version = info?.version ?? (n.version === 'unversioned' ? null : n.version)

    const chips = (ids: string[]) =>
      ids.length === 0
        ? '<span class="arch-none">—</span>'
        : ids.map((id) => `<button type="button" class="arch-chip" data-jump="${id}">${id}</button>`).join('')

    const patTags = n.patterns
      .map((id) => {
        const p = patternMap.get(id)
        const name = lang === 'en' ? patternsEn[id] : p?.name
        return `<span class="arch-tag pat" title="${lang === 'zh' && p ? p.summary : id}">${id}${name ? ` · ${name}` : ''}</span>`
      })
      .join('')

    const conTags = n.contracts
      .map((id) => {
        const c = contractMap.get(id)
        return `<span class="arch-tag con" title="${c ? c.summary : id}">${c ? c.name : id}</span>`
      })
      .join('')

    inspector!.innerHTML = `
      <div class="arch-detail">
        <h3>${n.id} <span class="arch-ver">${version ? `v${version}` : ''}</span></h3>
        <p class="arch-meta">${n.layer} · ${n.group} · ${t.depth} ${n.depth}</p>
        <div class="arch-actions">
          ${docsUrl ? `<a href="${docsUrl}" target="_blank" rel="noopener">${t.archOpenDocs}</a>` : ''}
          <a href="${repoUrl}" target="_blank" rel="noopener">${t.archOpenRepo}</a>
        </div>
        ${patTags ? `<h4>${t.archPatterns}</h4><div class="arch-tags">${patTags}</div>` : ''}
        ${conTags ? `<h4>${t.archContracts}</h4><div class="arch-tags">${conTags}</div>` : ''}
        <h4>${t.archUpstream} (${upList.length})</h4>
        <div class="arch-tags">${chips(upList)}</div>
        <h4>${t.archDownstream} (${dnList.length})</h4>
        <div class="arch-tags">${chips(dnList)}</div>
      </div>
    `
  }

  inspector.addEventListener('click', (event) => {
    const btn = (event.target as Element).closest<HTMLButtonElement>('[data-jump]')
    if (!btn) return
    selectedId = btn.dataset.jump || ''
    renderInspector()
    draw()
  })

  function renderFilterBars() {
    const t = dict[lang]
    layerBar!.innerHTML =
      `<button type="button" class="pill${!activeLayer ? ' active' : ''}" data-layer="">${t.archAllLayers}</button>` +
      snap.layers
        .map(
          (l) =>
            `<button type="button" class="pill${activeLayer === l.id ? ' active' : ''}" data-layer="${l.id}" title="${l.name}">${l.id}</button>`,
        )
        .join('')

    groupBar!.innerHTML =
      `<button type="button" class="pill${!activeGroup ? ' active' : ''}" data-group="">${t.archAllGroups}</button>` +
      snap.groups
        .map(
          (g) =>
            `<button type="button" class="pill${activeGroup === g.id ? ' active' : ''}" data-group="${g.id}" title="${g.name}">${g.id}</button>`,
        )
        .join('')

    layerBar!.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeLayer = btn.dataset.layer || ''
        renderFilterBars()
        updateSelection()
      })
    })
    groupBar!.querySelectorAll<HTMLButtonElement>('[data-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeGroup = btn.dataset.group || ''
        renderFilterBars()
        updateSelection()
      })
    })

    if (statsEl) {
      statsEl.textContent = `${snap.meta.modules} ${t.modules} · ${snap.meta.edges} ${t.edges} · ${snap.meta.contracts} ${t.archContracts} · ${snap.meta.patterns} ${t.archPatterns}`
    }
    searchInput!.placeholder = t.archSearch
    searchInput!.ariaLabel = t.archSearch
    resetBtn!.textContent = t.archReset
  }

  function pickNode(clientX: number, clientY: number): PlacedNode | null {
    const rect = canvas!.getBoundingClientRect()
    const wx = (clientX - rect.left - panX) / scale
    const wy = (clientY - rect.top - panY) / scale
    let best: PlacedNode | null = null
    let bestD = 16 / Math.max(0.4, scale)
    for (const n of placed) {
      if (!matchesFilter(n)) continue
      const d = Math.hypot(n.x - wx, n.y - wy)
      if (d < bestD) {
        bestD = d
        best = n
      }
    }
    return best
  }

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true
    travel = 0
    lastX = e.clientX
    lastY = e.clientY
    canvas.setPointerCapture(e.pointerId)
  })

  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      travel += Math.hypot(dx, dy)
      panX += dx
      panY += dy
      lastX = e.clientX
      lastY = e.clientY
      draw()
      return
    }
    const hit = pickNode(e.clientX, e.clientY)
    const nextHover = hit?.id ?? ''
    if (nextHover !== hoveredId) {
      hoveredId = nextHover
      canvas.style.cursor = hit ? 'pointer' : 'grab'
      draw()
    }
  })

  canvas.addEventListener('pointerleave', () => {
    hoveredId = ''
    draw()
  })
  canvas.addEventListener('pointercancel', () => {
    dragging = false
  })

  canvas.addEventListener('pointerup', (e) => {
    if (!dragging) return
    dragging = false
    canvas.releasePointerCapture(e.pointerId)
    if (travel < 5) {
      const hit = pickNode(e.clientX, e.clientY)
      selectedId = hit?.id ?? ''
      renderInspector()
      draw()
    }
  })

  function zoom(factor: number, cx: number, cy: number) {
    const next = Math.max(0.12, Math.min(4.5, scale * factor))
    panX = cx - ((cx - panX) * next) / scale
    panY = cy - ((cy - panY) * next) / scale
    scale = next
    draw()
  }
  root.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((button) => {
    button.onclick = () => {
      const n = nodeMap.get(selectedId)
      const x = n ? n.x * scale + panX : width / 2
      const y = n ? n.y * scale + panY : height / 2
      zoom(Number(button.dataset.zoom), x, y)
    }
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const cx = e.clientX - rect.left
      const cy = e.clientY - rect.top
      const factor = e.deltaY < 0 ? 1.14 : 0.88
      zoom(factor, cx, cy)
    },
    { passive: false },
  )

  searchInput.addEventListener('input', () => {
    query = searchInput.value.trim()
    updateSelection()
  })

  function updateSelection() {
    const visible = placed.filter(matchesFilter)
    selectedId = visible.length === 1 ? visible[0].id : ''
    hoveredId = ''
    renderInspector()
    draw()
  }

  resetBtn.addEventListener('click', () => {
    activeLayer = ''
    activeGroup = ''
    query = ''
    selectedId = ''
    searchInput.value = ''
    fitView()
    renderFilterBars()
    renderInspector()
    draw()
  })

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && selectedId) {
      selectedId = ''
      renderInspector()
      draw()
    }
  })

  window.addEventListener('ms:lang', (e) => {
    const next = (e as CustomEvent<Lang>).detail
    if (next === 'en' || next === 'zh') {
      lang = next
      renderFilterBars()
      renderInspector()
      draw()
    }
  })

  function repaint() {
    paints = palette(root)
    draw()
  }
  const observer = new MutationObserver(repaint)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-skin'],
  })

  window.addEventListener('resize', resize)
  renderFilterBars()
  renderInspector()
  resize()
}
