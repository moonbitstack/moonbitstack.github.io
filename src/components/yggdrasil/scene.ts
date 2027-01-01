import type { Skin } from '../../i18n'

export interface ModuleNode {
  id: string
  rank: number
  version: string
}
export interface Topology {
  nodes: ModuleNode[]
  edges: [number, number][]
}
export type Point = [number, number]
export const width = 720
export const height = 560
export const band = (rank: number) => (rank > 5 ? 0 : rank > 2 ? 1 : 2)
const tau = Math.PI * 2
const polar = (x: number, y: number, r: number, a: number): Point => [
  x + r * Math.cos(a),
  y + r * Math.sin(a),
]

// A stable layout across repaints and colour changes. Each group of points
// is sampled from the same branches that are stroked below.
export function drawScene(ctx: CanvasRenderingContext2D, skin: Skin, nodes: ModuleNode[]) {
  let seed = 7391
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const pick = (n: number) => (random() - 0.5) * n
  const style = getComputedStyle(ctx.canvas)
  const color = (key: string) => style.getPropertyValue('--plot-' + key).trim()
  const ink = color('ink'),
    jade = color('jade'),
    gold = color('gold'),
    paper = color('paper')
  const colors = [gold, jade, ink]
  const points: Point[] = []
  function path(d: string, stroke: string, weight = 1, alpha = 1, fill?: string) {
    const p = new Path2D(d)
    ctx.globalAlpha = alpha
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(p)
    }
    if (weight) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = weight
      ctx.stroke(p)
    }
  }
  function circle([x, y]: Point, r: number, paint: string, alpha = 1, stroke = 0) {
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    if (stroke) {
      ctx.strokeStyle = paint
      ctx.lineWidth = stroke
      ctx.stroke()
    } else {
      ctx.fillStyle = paint
      ctx.fill()
    }
  }
  function star([x, y]: Point, r: number) {
    path(
      `M${x} ${y - r}q1 ${r} ${r * 0.72} ${r}q-${r * 0.72} 1 -${r * 0.72} ${r}q-1 -${r} -${r * 0.72} -${r}q${r * 0.72} -1 ${r * 0.72} -${r}`,
      gold,
      0,
      0.95,
      gold,
    )
  }
  function orbit(x: number, y: number, r: number, ticks: number) {
    circle([x, y], r, gold, 0.63, 0.8)
    for (let i = 0; i < ticks; i++) {
      const a = (i * tau) / ticks
      const big = i % 12 === 0
      path(
        `M${polar(x, y, r + 2, a)}L${polar(x, y, r + (big ? 10 : 5), a)}`,
        gold,
        big ? 1 : 0.65,
        big ? 0.8 : 0.45,
      )
    }
  }

  function tree() {
    const cx = 316
    orbit(cx, 280, 243, 240)
    circle([cx, 280], 232, gold, 0.44, 0.6)
    circle([cx, 280], 186, jade, 0.25, 0.6)
    ctx.setLineDash([2, 5])
    circle([cx, 280], 255, ink, 0.45, 0.6)
    path('M316 12V549M26 280H604', gold, 0.7, 0.65)
    ctx.setLineDash([])
    for (const a of [-1.57, -0.79, 0.46, 1.57, 2.48, 3.84]) {
      const p = polar(cx, 280, 243, a)
      circle(p, 7, paper)
      circle(p, 7, gold, 0.8, 0.9)
      star(p, 6)
    }
    for (let i = 0; i < 740; i++) {
      const p = polar(cx, 271, Math.sqrt(random()) * 282, random() * tau)
      if (i % 47 === 0) star(p, random() * 4 + 3)
      else circle(p, random() * 1.35 + 0.25, i % 3 ? gold : jade, random() * 0.58 + 0.15)
    }
    const candidates: Point[][] = [[], [], []]
    // Sprays of finer offshoots break up the otherwise regular fan.
    function sprig(p: Point, angle: number, len: number, depth: number, root: boolean) {
      const q = polar(...p, len, angle)
      const m = polar(...p, len * 0.55, angle + pick(0.62))
      path(`M${p}Q${m} ${q}`, random() < 0.2 ? gold : ink, depth * 0.36 + 0.44, 0.55 + random() * 0.43)
      if (depth) {
        sprig(q, angle + pick(0.85), len * (0.55 + random() * 0.26), depth - 1, root)
        sprig(m, angle + (random() < 0.5 ? -1 : 1) * (0.36 + random() * 0.75), len * 0.68, depth - 1, root)
      } else if (!root) {
        for (let i = 0; i < 5; i++) {
          const a = angle + pick(3.8)
          const start = polar(...q, random() * 11, a)
          const end = polar(...start, random() * 6 + 2, a)
          const ctrl = polar(...start, 3, a + 0.86)
          path(
            `M${start}Q${ctrl} ${end}Z`,
            jade,
            0,
            0.45 + random() * 0.53,
            random() < 0.25 ? gold : random() < 0.65 ? jade : ink,
          )
        }
      }
    }
    // Multiple fine strands share a narrow waist, then diverge in both
    // directions. Sample the cubic to position forks and actual module pins.
    for (const root of [true, false]) {
      const count = root ? 23 : 31
      for (let i = 0; i < count; i++) {
        const t = (i / (count - 1)) * 2 - 1
        const side = Math.sign(t)
        const reach = Math.abs(t)
        const tip: Point = [
          cx + Math.sin(t * 1.45) * (239 + pick(55)),
          root ? 488 - 98 * reach ** 2 + pick(41) : 92 + 133 * reach ** 2 + pick(49),
        ]
        const base: Point = [cx + pick(34), root ? 266 + pick(30) : 340 + pick(16)]
        const c1: Point = [cx + (root ? 30 : -29) + pick(50), root ? 367 : 234]
        const c2: Point = [
          cx + side * (reach * (root ? 99 : 184) + pick(58)),
          root ? 361 + pick(57) : 214 + pick(85),
        ]
        const along = (u: number): Point => {
          const v = 1 - u
          const at = (k: number) =>
            base[k] * v ** 3 + 3 * c1[k] * u * v * v + 3 * c2[k] * u * u * v + tip[k] * u ** 3
          return [at(0), at(1)]
        }
        const strand = (off: number) => `C${c1[0] + off} ${c1[1]} ${c2[0] + off} ${c2[1]} ${tip}`
        const size = 2 + random() * 7
        path(
          `M${base} ${strand(size)}C${c2[0] - size * 0.5} ${c2[1]} ${c1[0] - size} ${c1[1]} ${base}`,
          ink,
          0.45,
          0.8,
          i % 4 ? ink : jade,
        )
        for (let j = 0; j < 4; j++) {
          path(
            `M${base[0] + pick(6)} ${base[1]} ${strand(pick(22))}`,
            j === 0 ? gold : j === 1 ? paper : ink,
            random() * 0.8 + 0.25,
            0.73,
          )
        }
        for (let j = 0; j < 6; j++) {
          const u = 0.51 + j * 0.09 + pick(0.07)
          const p = along(u)
          const [x, y] = along(u + 0.03)
          const a = Math.atan2(y - p[1], x - p[0]) + (j % 2 ? -1 : 1) * (0.32 + random() * 0.6)
          if (root || j > 1) candidates[root ? 2 : 0].push(p)
          if (j < 3) candidates[1].push(p)
          sprig(p, a, 12 + random() * 19, root ? 2 : 3, root)
        }
        for (let j = 1; j < 6; j++) candidates[1].push(along(0.1 * j))
      }
    }
    // Spread pins within each stratum without moving them off the branches.
    const used: Point[] = []
    function distance([x, y]: Point, [a, b]: Point) {
      return (x - a) ** 2 + (y - b) ** 2
    }
    for (const level of [0, 2, 1]) {
      const pool = candidates[level]
        .filter(([, y]) => (level === 0 ? y < 218 : level === 1 ? y > 220 && y < 365 : y > 368))
        .map((p) => ({ p, gap: Math.min(...used.map((q) => distance(p, q))) }))
      const chosen: Point[] = []
      const subset = nodes
        .map((n, i) => ({ ...n, i }))
        .filter((n) => band(n.rank) === level)
        .sort((a, b) => b.rank - a.rank)
      for (const _ of subset) {
        const best = pool.reduce((p, q) => (q.gap > p.gap ? q : p)).p
        chosen.push(best)
        used.push(best)
        for (const option of pool) option.gap = Math.min(option.gap, distance(option.p, best))
      }
      chosen.sort((a, b) => a[1] - b[1]).forEach((p, i) => (points[subset[i].i] = p))
    }
  }

  function gallery() {
    // Three arched cases with a shelf for each architectural layer.
    const layout = [
      [2, 1],
      [5, 4, 3],
      [8, 7, 6],
    ]
    for (let i = 0; i < 3; i++) {
      const x = 142 + 178 * i,
        y = i === 1 ? 143 : 202
      const arch = (r: number) => `M${x - r} 482V${y}a${r} ${r} 0 0 1 ${r * 2} 0V482Z`
      path(arch(91), ink, 1, 0.65, paper)
      path(arch(85), gold, 2, 0.87)
      path(arch(78), ink, 1, 0.95, ink)
      path(arch(72), gold, 0.75, 0.95)
      const light = ctx.createLinearGradient(x, y - 60, x, 475)
      light.addColorStop(0, '#f1bc693f')
      light.addColorStop(1, '#160d0ac9')
      ctx.fillStyle = light
      ctx.fill(new Path2D(arch(71)))
      for (let j = -5; j <= 5; j++) {
        path(`M${x} ${y}L${polar(x, y, 71, -Math.PI / 2 + j * 0.26)}`, gold, 0.75, 0.64)
      }
      circle([x, y], 29, ink)
      circle([x, y], 29, gold, 1, 1)
      ctx.fillStyle = '#f7d7a0'
      ctx.font = 'italic 24px Georgia'
      ctx.textAlign = 'center'
      ctx.fillText(['I', 'II', 'III'][i], x, y + 8)
      const shelfHeight = (440 - y) / layout[i].length
      layout[i].forEach((rank, j) => {
        const shelf = y + 26 + shelfHeight * (j + 1)
        const beam = ctx.createRadialGradient(x, shelf - shelfHeight + 9, 0, x, shelf - shelfHeight + 9, 108)
        beam.addColorStop(0, '#ffdb9877')
        beam.addColorStop(1, '#ffd07d00')
        ctx.fillStyle = beam
        ctx.fillRect(x - 70, shelf - shelfHeight + 4, 140, shelfHeight - 4)
        const exhibits = nodes.flatMap((n, k) => (n.rank === rank ? [k] : []))
        const cols = Math.ceil(Math.sqrt(exhibits.length * 1.6))
        const rows = Math.ceil(exhibits.length / cols)
        const step = Math.min(26, 122 / cols, (shelfHeight - 26) / rows)
        exhibits.forEach((k, m) => {
          const col = m % cols
          const count = Math.min(exhibits.length - m + col, cols)
          const a = x + (col - (count - 1) / 2) * step
          const b = shelf - 12 - Math.floor(m / cols) * step
          points[k] = [a, b]
          const h = step * 0.42
          path(
            `M${a} ${b - h}l${h * 0.8} ${h} -${h * 0.8} ${h} -${h * 0.8} -${h}Z`,
            gold,
            0.75,
            0.75,
            '#fbdb9d65',
          )
        })
        const plaque = shelf - shelfHeight + 13
        ctx.font = 'bold 11px monospace'
        ctx.fillStyle = '#fff0c9'
        ctx.globalAlpha = 1
        ctx.fillText('L' + rank, x, plaque + 4)
        path(`M${x - 52} ${plaque}h34m36 0h34`, gold, 0.7)
        path(`M${x - 71} ${shelf}h142m-142 3h142`, gold, 1)
      })
    }
    for (const x of [53, 231, 409, 587]) {
      const y = x === 53 || x === 587 ? 210 : 201
      path(`M${x - 5} ${y}h10v270h-10Z`, gold, 1, 1, paper)
      path(`M${x} ${y}V479`, gold, 2)
      for (const cap of [y - 7, 465]) path(`M${x - 12} ${cap}h24v9h-24Z`, ink, 0.8, 1, gold)
    }
    path('M39 482H601v9H39ZM30 495H610v10H30Z', ink, 1, 1, paper)
    path('M18 510H622M61 515H579', gold, 1)
  }

  function vinyl() {
    const x = 291,
      y = 277
    circle([x + 3, y + 8], 235, '#100800', 0.22)
    circle([x, y], 236, ink)
    circle([x, y], 232, gold, 1, 2)
    const grooves = ctx.createConicGradient(-0.4, x, y)
    for (let i = 0; i < 2; i++) {
      for (const [pos, c] of [
        [0, '#151515'],
        [0.24, '#262525'],
        [0.35, '#50504d'],
        [0.43, '#292927'],
        [0.77, '#111212'],
        [0.9, '#2a2929'],
      ] as const)
        grooves.addColorStop((i + pos) / 2, c)
    }
    ctx.fillStyle = grooves
    ctx.beginPath()
    ctx.arc(x, y, 227, 0, tau)
    ctx.fill()
    for (let r = 82; r < 226; r += 2.6) circle([x, y], r, '#000', 0.72, 1)
    for (const [i, r] of [209, 159, 106].entries()) {
      const tracks = nodes.flatMap((n, j) => (band(n.rank) === i ? [j] : []))
      circle([x, y], r, '#dfc59f', 0.65, 0.75)
      circle([x, y], r + 9, '#000', 0.85, 4)
      tracks.forEach((j, k) => (points[j] = polar(x, y, r, (tau * k) / tracks.length + 0.16)))
    }
    circle([x, y], 81, '#b64325')
    for (const r of [72, 68, 16]) circle([x, y], r, '#fff0ce', 0.8, 0.8)
    ctx.fillStyle = '#fff0ce'
    ctx.textAlign = 'center'
    ctx.font = 'bold italic 24px Georgia'
    ctx.fillText('MoonBit', x, y - 24)
    ctx.font = '12px monospace'
    ctx.fillText('S T A C K', x, y + 41)
    circle([x, y], 7, paper)
    for (const [r, c] of [
      [36, ink],
      [29, gold],
      [25, '#1f1d19'],
    ] as const)
      circle([550, 112], r, c)
    const arm = 'M546 79L570 316Q572 340 558 352L490 420'
    path(arm, '#0007', 16)
    path(arm, gold, 10)
    path(arm, '#ffedc2', 3)
    path('M499 391l17 17-41 44-23-23Z', gold, 2, 1, ink)
    circle([550, 112], 11, ink)
  }
  ctx.save()
  ctx.lineCap = 'round'
  if (skin === 'gallery') gallery()
  else if (skin === 'vinyl') vinyl()
  else tree()
  ctx.restore()

  points.forEach((p, i) => {
    const level = band(nodes[i].rank)
    const r = skin === 'yggdrasil' ? (level === 0 ? 4.2 : 3) : skin === 'gallery' ? 3.1 : 3.5
    const paint = skin === 'yggdrasil' ? colors[level] : ['#ffc98f', '#ffeac0', '#9ed9d5'][level]
    circle(p, r * 2.4, paint, 0.15)
    circle(p, r + 1.2, skin === 'yggdrasil' ? paper : '#1b1915')
    circle(p, r, paint)
    if (i % 3 === 0 || level === 0) circle(p, r * 0.45, '#fff5c6')
  })
  ctx.globalAlpha = 1
  return { points, ink, gold, jade, paper }
}
