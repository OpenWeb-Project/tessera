import type { MemoryFact, Workspace } from './types'
import type { PlanSource } from './planning/automation'

export type NodeKind = 'project' | 'issue' | 'page' | 'source'
export interface GraphNode { id: string; kind: NodeKind; label: string; ref: string; sub?: string }
export interface GraphEdge { from: string; to: string; label: string }

/** Read-only link map derived from native records; nothing is stored. */
export function buildGraph(ws: Workspace) {
  const nodes = new Map<string, GraphNode>()
  const edges: GraphEdge[] = []
  const add = (n: GraphNode) => { if (!nodes.has(n.id)) nodes.set(n.id, n) }
  const pages = new Map(ws.pages.filter(p => !p.archived).map(p => [p.id, p]))
  const space = (id: string) => ws.spaces.find(s => s.id === id)
  const pageNode = (id: string) => { const p = pages.get(id); if (!p) return false; add({ id: `page:${p.id}`, kind: 'page', label: `${p.emoji} ${p.title}`, ref: p.id, sub: space(p.spaceId)?.key ?? '' }); return true }
  for (const pr of ws.projects) {
    add({ id: `project:${pr.id}`, kind: 'project', label: pr.name, ref: pr.key })
    const home = pr.spaceId ? space(pr.spaceId)?.homePageId : undefined
    if (home && pageNode(home)) edges.push({ from: `project:${pr.id}`, to: `page:${home}`, label: 'docs space' })
  }
  const linked = ws.issues.filter(i => i.docIds.length || i.links.length || i.type === 'epic')
  for (const i of linked) {
    add({ id: `issue:${i.id}`, kind: 'issue', label: `${i.key} ${i.title}`, ref: i.id })
    edges.push({ from: `project:${i.projectId}`, to: `issue:${i.id}`, label: 'contains' })
    for (const d of i.docIds) if (pageNode(d)) edges.push({ from: `issue:${i.id}`, to: `page:${d}`, label: 'documented in' })
  }
  for (const i of linked) for (const l of i.links) {
    if (nodes.has(`issue:${l.issueId}`) && i.id < l.issueId) edges.push({ from: `issue:${i.id}`, to: `issue:${l.issueId}`, label: l.type })
  }
  const draft = ws.automation
  for (const src of ws.library ?? []) {
    add({ id: `source:${src.id}`, kind: 'source', label: src.name, ref: src.id })
    if (draft?.sources.some(s => s.id === src.id)) {
      for (const p of ws.pages) if (pages.has(p.id) && p.title && draft.sources.length && (p.body.includes(src.name))) edges.push({ from: `source:${src.id}`, to: `page:${p.id}`, label: 'cited in' })
    }
  }
  return { nodes: [...nodes.values()], edges: edges.filter(e => nodes.has(e.from) && nodes.has(e.to)) }
}

export interface VaultHit { kind: 'page' | 'source' | 'memory' | 'issue'; id: string; title: string; text: string; ref: string }
const strip = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

/** Search across docs, saved sources, planner memory and issues. Every term must match. */
export function searchVault(ws: Workspace, query: string): VaultHit[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  const all: VaultHit[] = [
    ...(ws.memory ?? []).map(m => ({ kind: 'memory' as const, id: m.id, title: m.tags.length ? m.tags.join(', ') : 'Memory', text: m.text, ref: m.id })),
    ...ws.pages.filter(p => !p.archived).map(p => ({ kind: 'page' as const, id: p.id, title: `${p.emoji} ${p.title}`, text: strip(p.body), ref: `${ws.spaces.find(s => s.id === p.spaceId)?.key ?? ''}/${p.id}` })),
    ...(ws.library ?? []).map(s => ({ kind: 'source' as const, id: s.id, title: s.name, text: s.text, ref: s.id })),
    ...ws.issues.map(i => ({ kind: 'issue' as const, id: i.id, title: `${i.key} ${i.title}`, text: strip(i.description), ref: i.id })),
  ]
  if (!terms.length) return all.filter(h => h.kind !== 'issue').slice(0, 40)
  return all.filter(h => { const c = `${h.title} ${h.text}`.toLowerCase(); return terms.every(t => c.includes(t)) }).slice(0, 60)
}

export function memorySource(facts: MemoryFact[]): PlanSource {
  return { id: 'planner-memory', kind: 'library', name: `Planner memory (${facts.length})`, text: facts.map(f => `- ${f.text}${f.tags.length ? ` [${f.tags.join(', ')}]` : ''}`).join('\n') }
}
