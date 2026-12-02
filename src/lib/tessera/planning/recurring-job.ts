import type { Workspace } from '../types'
import { planningData } from './data'
import { latestWeeklySlot, routineDue, runRoutine, type Suggestion } from './recurring'

export interface ScheduledRun {
  slotKey: string
  recurring: NonNullable<Workspace['recurring']>
  proposals: { kind: 'triage' | 'roadmap'; dedupe_key: string; title: string; payload: Suggestion }[]
}
function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}
/** Stable slot for a due run: the weekly slot date in the routine's time zone, plus the set of unscanned sources. */
export function dueSlotKey(ws: Workspace, at: Date): string | null {
  const routine = ws.recurring
  const data = planningData(ws)
  if (!routine || !routineDue(data, routine, at)) return null
  const scanned = new Map(routine.inbox.map(e => [e.sourceId, e.version]))
  const pending = routine.settings.triage ? data.library.filter(s => scanned.get(s.id) !== s.importedAt).map(s => `${s.id}@${s.importedAt}`).sort() : []
  const weekly = routine.settings.summary || routine.settings.roadmap ? latestWeeklySlot(routine.settings, at) : ''
  const weeklyDue = weekly > (routine.weeklyThrough ?? '')
  return [`p:${routine.settings.projectId}`, weeklyDue ? `w:${weekly}@${routine.settings.timeZone}` : '', pending.length ? `t:${hash(pending.join('|'))}` : ''].filter(Boolean).join('/')
}
/** Content-based key so the same proposal is never stored twice, whether the browser or the server job created it. */
export const proposalKey = (s: Suggestion) => s.kind === 'ticket' ? `ticket:${s.projectId}:${hash(s.item.title.toLowerCase().trim())}` : `roadmap:${s.epic.id}:${s.startDate}:${s.dueDate}`
/** Pure planning for one scheduled slot: only proposal state changes; issues and milestones are untouched until approval. */
export function planScheduledRun(ws: Workspace, at: Date): ScheduledRun | null {
  const slotKey = dueSlotKey(ws, at)
  if (!slotKey || !ws.recurring) return null
  const recurring = { ...runRoutine(planningData(ws), ws.recurring, at), lastRunAt: at.toISOString() }
  const known = new Set(ws.recurring.suggestions.map(s => s.id))
  const proposals = recurring.suggestions.filter(s => !known.has(s.id)).map(s => ({
    kind: s.kind === 'ticket' ? 'triage' as const : 'roadmap' as const,
    // Content-based key so the same proposal is never stored twice, even across runs.
    dedupe_key: proposalKey(s),
    title: s.kind === 'ticket' ? s.item.title : `${s.epic.key} ${s.epic.title}`,
    payload: s,
  }))
  return { slotKey, recurring, proposals }
}
