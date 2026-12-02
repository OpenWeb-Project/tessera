import { kinds, priorities, newPlanItem, type PlanItem, type PlanKind } from './automation'
import type { Priority } from './types'

export interface Evidence { id: string; name: string; text: string }
export interface RawItem { kind: string; title: string; body: string; priority: string; ownerName: string | null; dueDate: string | null; citations: { sourceId: string; quote: string }[] }
const squash = (v: string) => v.toLowerCase().replace(/\s+/g, ' ').trim()

/** Keeps only citations that name evidence the caller could read and quote text that actually appears in it. */
export function validateItems(raw: RawItem[], evidence: Evidence[]): { items: PlanItem[]; dropped: number } {
  const byId = new Map(evidence.map(e => [e.id, squash(e.text)]))
  let dropped = 0
  const items: PlanItem[] = []
  for (const r of raw.slice(0, 20)) {
    const title = (r.title ?? '').trim().slice(0, 160)
    if (!title || !(kinds as readonly string[]).includes(r.kind)) { dropped++; continue }
    const ids = new Set<string>()
    for (const c of r.citations ?? []) {
      const text = byId.get(c.sourceId); const quote = squash(c.quote ?? '')
      if (text && quote.length >= 3 && text.includes(quote)) ids.add(c.sourceId); else dropped++
    }
    const item = newPlanItem(r.kind as PlanKind, title, (r.body ?? '').slice(0, 4000), [...ids])
    item.priority = (priorities as string[]).includes(r.priority) ? r.priority as Priority : 'medium'
    if (r.ownerName) item.ownerName = r.ownerName.slice(0, 80)
    if (r.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(r.dueDate)) item.dueDate = r.dueDate
    items.push(item)
  }
  return { items, dropped }
}
