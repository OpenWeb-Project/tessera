import { describe, expect, it } from 'vitest'
import { validateItems } from '@/lib/tessera/planning/ai-citations'

const evidence = [{ id: 's1', name: 'Notes', text: 'Customers want a bill forecast on the home card by March.' }]
const raw = (citations: { sourceId: string; quote: string }[], kind = 'ticket') => ({ kind, title: 'Forecast card', body: '', priority: 'high', ownerName: null, dueDate: null, citations })

describe('AI plan citation validation', () => {
  it('keeps a citation whose quote appears in readable evidence', () => {
    expect(validateItems([raw([{ sourceId: 's1', quote: 'bill  forecast on the HOME card' }])], evidence).items[0]?.sourceIds).toEqual(['s1'])
  })
  it('drops citations to sources the caller cannot read', () => {
    const r = validateItems([raw([{ sourceId: 'other-workspace', quote: 'bill forecast' }])], evidence)
    expect(r.items[0]?.sourceIds).toEqual([]); expect(r.dropped).toBe(1)
  })
  it('drops quotes that are not in the source', () => {
    expect(validateItems([raw([{ sourceId: 's1', quote: 'solar export bug' }])], evidence).items[0]?.sourceIds).toEqual([])
  })
  it('rejects unknown proposal kinds', () => {
    expect(validateItems([raw([], 'invoice')], evidence).items).toHaveLength(0)
  })
})
