import { describe, expect, it } from 'vitest'
import { buildGraph, searchVault, memorySource } from '@/lib/tessera/knowledge'
import { makeDemoWorkspace } from '@/lib/tessera/seed'

describe('knowledge', () => {
  it('maps issues to the docs they link', () => {
    const ws = makeDemoWorkspace()
    const issue = ws.issues.find(i => i.docIds.length)!
    const g = buildGraph(ws)
    expect(g.edges.some(e => e.from === `issue:${issue.id}` && e.to === `page:${issue.docIds[0]}`)).toBe(true)
  })
  it('vault search requires every term and finds memory', () => {
    const ws = { ...makeDemoWorkspace(), memory: [{ id: 'm1', text: 'Forecast uses tariff API', tags: [], createdAt: '', createdBy: 'u' }] }
    expect(searchVault(ws, 'tariff forecast').some(h => h.kind === 'memory')).toBe(true)
    expect(searchVault(ws, 'tariff zzzqq')).toHaveLength(0)
  })
  it('memory becomes one plan source', () => {
    expect(memorySource([{ id: 'a', text: 'X', tags: ['t'], createdAt: '', createdBy: 'u' }]).text).toBe('- X [t]')
  })
})
