// Export a deterministic, compact static snapshot from `tasks/arch/atlas.json`
// into `public/arch-graph.json` for the zero-backend `/arch` explorer.
//
// Usage: node scripts/export-arch.mjs

import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const ATLAS = resolve(import.meta.dirname, '../../../tasks/arch/atlas.json')
const OUT = resolve(import.meta.dirname, '../public/arch-graph.json')

const atlas = JSON.parse(await readFile(ATLAS, 'utf8'))

const patternByModule = new Map()
for (const pat of atlas.patterns ?? []) {
  for (const mod of pat.modules ?? []) {
    const list = patternByModule.get(mod) ?? []
    list.push(pat.patternId)
    patternByModule.set(mod, list)
  }
}

const contractsByModule = new Map()
for (const c of atlas.contracts ?? []) {
  for (const role of [c.definer, ...(c.implementers ?? [])]) {
    if (!role) continue
    const list = contractsByModule.get(role) ?? []
    if (!list.includes(c.contractId)) list.push(c.contractId)
    contractsByModule.set(role, list)
  }
}

const nodes = (atlas.modules ?? [])
  .map(m => ({
    id: m.moduleId,
    pkg: m.packageName,
    group: m.groupId,
    layer: m.layerId,
    rank: m.layerRank,
    stage: m.stage,
    version: m.version ?? null,
    depth: m.topoDepth ?? m.layerRank,
    patterns: [...new Set(patternByModule.get(m.moduleId) ?? [])].sort(),
    contracts: [...new Set(contractsByModule.get(m.moduleId) ?? [])].sort(),
  }))
  .sort((a, b) => a.rank - b.rank || a.group.localeCompare(b.group) || a.id.localeCompare(b.id))

const edges = (atlas.active_edges ?? [])
  .map(e => ({ src: e.src, dst: e.dst, note: e.note ?? '' }))
  .sort((a, b) => a.src.localeCompare(b.src) || a.dst.localeCompare(b.dst))

const snapshot = {
  meta: {
    source: 'tasks/arch/atlas.json',
    modules: nodes.length,
    edges: edges.length,
    contracts: (atlas.contracts ?? []).length,
    patterns: (atlas.patterns ?? []).length,
  },
  layers: (atlas.layers ?? []).map(l => ({
    id: l.layerId,
    rank: l.rank,
    name: l.name,
    responsibility: l.responsibility,
  })),
  groups: (atlas.groups ?? []).map(g => ({
    id: g.groupId,
    name: g.name,
    focus: g.focus,
  })),
  patterns: (atlas.patterns ?? []).map(p => ({
    id: p.patternId,
    name: p.name,
    tier: p.tier,
    summary: p.problemSolved ?? '',
  })),
  contracts: (atlas.contracts ?? []).map(c => ({
    id: c.contractId,
    name: c.name,
    definer: c.definer,
    kind: c.kind,
    summary: c.summary,
  })),
  nodes,
  edges,
}

await writeFile(OUT, JSON.stringify(snapshot) + '\n', 'utf8')
console.log(`exported ${nodes.length} nodes, ${edges.length} edges, ${snapshot.contracts.length} contracts, ${snapshot.patterns.length} patterns -> ${OUT}`)
