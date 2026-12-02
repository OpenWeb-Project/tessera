import { Link, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/tessera/primitives'
import { A, useWs } from '@/lib/tessera/store'
import { buildGraph, searchVault, type GraphNode, type NodeKind } from '@/lib/tessera/knowledge'

type Tab = 'vault' | 'memory' | 'graph'
const KIND_LABEL = { page: 'Doc', source: 'Source', memory: 'Memory', issue: 'Issue' } as const

export function KnowledgePage() {
  const [tab, setTab] = useState<Tab>('vault')
  return (
    <div>
      <PageHeader title="Knowledge" sub="Team knowledge saved in this workspace: docs, sources, planner memory and how they connect." />
      <div className="px-4 pt-3" role="tablist" aria-label="Knowledge views">
        <div className="inline-flex rounded-md border p-0.5 text-[13px]">
          {(['vault', 'memory', 'graph'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`rounded px-3 py-1 ${tab === t ? 'bg-muted font-medium' : 'text-muted-foreground'}`}>
              {{ vault: 'Vault', memory: 'Planner memory', graph: 'Link map' }[t]}
            </button>
          ))}
        </div>
      </div>
      <div className="p-4">{tab === 'vault' ? <Vault /> : tab === 'memory' ? <Memory /> : <Graph />}</div>
    </div>
  )
}

function Vault() {
  const ws = useWs(); const [q, setQ] = useState('')
  const hits = useMemo(() => searchVault(ws, q), [ws, q])
  return (
    <div className="mx-auto max-w-3xl">
      <input className="field w-full" placeholder="Search docs, sources, memory and issues…" aria-label="Search knowledge" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-3 divide-y rounded-md border">
        {hits.length === 0 && <li className="p-3 text-[13px] text-muted-foreground">Nothing matches. Try fewer words.</li>}
        {hits.map((h) => (
          <li key={`${h.kind}${h.id}`} className="px-3 py-2 text-[13px]">
            <div className="flex items-center gap-2">
              <span className="rounded border px-1.5 text-[11px] text-muted-foreground">{KIND_LABEL[h.kind]}</span>
              {h.kind === 'page' ? <Link to="/s/$key/$pageId" params={{ key: h.ref.split('/')[0] ?? '', pageId: h.id }} className="truncate font-medium hover:underline">{h.title}</Link>
                : h.kind === 'issue' ? <button type="button" className="truncate text-left font-medium hover:underline" onClick={() => A.openIssue(h.id)}>{h.title}</button>
                : h.kind === 'source' ? <Link to="/automation/sources" search={{ source: h.id }} className="truncate font-medium hover:underline">{h.title}</Link>
                : <span className="truncate font-medium">{h.title}</span>}
            </div>
            <p className="mt-0.5 line-clamp-2 text-muted-foreground">{h.text.slice(0, 240)}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Memory() {
  const ws = useWs(); const facts = ws.memory ?? []
  const [text, setText] = useState(''); const [tags, setTags] = useState('')
  const save = () => { if (!text.trim()) return; A.addMemory(text, tags.split(',')); setText(''); setTags('') }
  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-[13px] text-muted-foreground">Decisions and facts the Planner should remember. On Automation, choose <b>Use memory</b> to add them to a plan as a cited source.</p>
      <div className="mt-3 grid gap-2 rounded-md border p-3">
        <textarea className="field min-h-16" aria-label="Fact to remember" placeholder="e.g. Forecasts must use the bill forecast API, not client-side estimates." value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex gap-2">
          <input className="field flex-1" aria-label="Tags" placeholder="Tags, comma separated" value={tags} onChange={(e) => setTags(e.target.value)} />
          <button type="button" className="btn btn-primary" disabled={!text.trim()} onClick={save}>Remember</button>
        </div>
      </div>
      <ul className="mt-3 divide-y rounded-md border">
        {facts.length === 0 && <li className="p-3 text-[13px] text-muted-foreground">No memories yet.</li>}
        {facts.map((f) => (
          <li key={f.id} className="flex items-start justify-between gap-2 px-3 py-2 text-[13px]">
            <div><p>{f.text}</p><p className="text-[11px] text-muted-foreground">{f.tags.join(' · ')}{f.tags.length ? ' · ' : ''}{new Date(f.createdAt).toLocaleDateString()}</p></div>
            <button type="button" className="btn btn-ghost h-7 px-2" aria-label="Forget this memory" onClick={() => { if (confirm('Forget this memory?')) A.deleteMemory(f.id) }}><Trash2 className="size-3.5" /></button>
          </li>
        ))}
      </ul>
    </div>
  )
}

const COLS: NodeKind[] = ['project', 'issue', 'page', 'source']
const COL_TITLE = { project: 'Projects', issue: 'Issues', page: 'Docs', source: 'Sources' }
const COLOR = { project: 'var(--primary)', issue: 'var(--foreground)', page: 'oklch(0.6 0.12 160)', source: 'oklch(0.65 0.13 60)' }
const ROW = 30, W = 230, GAP = 70

function Graph() {
  const ws = useWs(); const navigate = useNavigate()
  const { nodes, edges } = useMemo(() => buildGraph(ws), [ws])
  const [hover, setHover] = useState<string | null>(null)
  const pos = new Map<string, { x: number; y: number }>()
  COLS.forEach((k, c) => nodes.filter((n) => n.kind === k).forEach((n, r) => pos.set(n.id, { x: c * (W + GAP), y: 30 + r * ROW })))
  const height = Math.max(...COLS.map((k) => nodes.filter((n) => n.kind === k).length), 1) * ROW + 40
  const near = new Set(hover ? edges.flatMap((e) => (e.from === hover || e.to === hover ? [e.from, e.to] : [])) : [])
  const open = (n: GraphNode) => {
    const pid = n.id.split(':')[1] ?? ''
    if (n.kind === 'issue') A.openIssue(n.ref)
    else if (n.kind === 'project') void navigate({ to: '/p/$key/board', params: { key: n.ref } })
    else if (n.kind === 'page') void navigate({ to: '/s/$key/$pageId', params: { key: n.sub ?? '', pageId: pid } })
    else void navigate({ to: '/automation/sources', search: { source: n.ref } })
  }
  if (!nodes.length) return <p className="text-[13px] text-muted-foreground">Nothing to map yet. Link docs to issues to see connections.</p>
  return (
    <div className="overflow-x-auto rounded-md border">
      <svg width={COLS.length * (W + GAP)} height={height} role="img" aria-label={`Link map with ${nodes.length} items and ${edges.length} connections`} className="text-[11px]">
        {COLS.map((k, c) => <text key={k} x={c * (W + GAP) + 8} y={18} className="fill-muted-foreground font-medium">{COL_TITLE[k]}</text>)}
        {edges.map((e, i) => { const a = pos.get(e.from), b = pos.get(e.to); if (!a || !b) return null
          const on = hover && (e.from === hover || e.to === hover)
          const x1 = a.x + W, x2 = b.x, same = a.x === b.x
          const d = same ? `M${a.x + W} ${a.y + 10} C${a.x + W + 40} ${a.y + 10} ${b.x + W + 40} ${b.y + 10} ${b.x + W} ${b.y + 10}` : `M${x1} ${a.y + 10} C${x1 + 35} ${a.y + 10} ${x2 - 35} ${b.y + 10} ${x2} ${b.y + 10}`
          return <path key={i} d={d} fill="none" stroke="currentColor" strokeOpacity={on ? 0.7 : hover ? 0.05 : 0.18} strokeWidth={on ? 1.5 : 1}><title>{e.label}</title></path> })}
        {nodes.map((n) => { const p = pos.get(n.id); if (!p) return null; const dim = hover && !near.has(n.id) && hover !== n.id
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} opacity={dim ? 0.3 : 1} className="cursor-pointer" tabIndex={0} role="button" aria-label={`Open ${n.label}`}
              onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(n.id)} onBlur={() => setHover(null)}
              onClick={() => open(n)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(n) } }}>
              <rect width={W} height={22} rx={6} className="fill-background stroke-border" />
              <circle cx={10} cy={11} r={3.5} fill={COLOR[n.kind]} />
              <text x={20} y={15} className="fill-foreground">{n.label.length > 34 ? `${n.label.slice(0, 33)}…` : n.label}</text>
            </g>) })}
      </svg>
    </div>
  )
}
