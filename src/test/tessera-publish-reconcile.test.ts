import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null, error: null }) }) }) }),
  },
}))

import { A, useT } from '@/lib/tessera/store'
import { makeEmptyWorkspace } from '@/lib/tessera/seed'
import { publishToCloud, useCloud } from '@/lib/tessera/cloud/sync'
import { mergeRecurring, revertDelta } from '@/lib/tessera/cloud/reconcile'
import { planScheduledRun, proposalKey } from '@/lib/tessera/planning/recurring-job'
import { configureRoutine, defaultRoutine } from '@/lib/tessera/planning/recurring'
import type { User } from '@supabase/supabase-js'

const KEY = 'cloud:11111111-1111-4111-8111-111111111111'
const ws = () => useT.getState().workspaces[KEY]!
const titles = () => ws().issues.map(i => i.title).sort()
function deferred<T>() { let resolve!: (v: T) => void; const promise = new Promise<T>(r => { resolve = r }); return { promise, resolve } }

beforeEach(() => {
  rpc.mockReset()
  const base = makeEmptyWorkspace('qa', 'Synthetic QA', 'maya')
  useT.setState({ workspaces: { [KEY]: base }, order: [KEY], workspaceId: KEY, userId: 'maya', hydrated: true })
  A.createIssue({ projectId: base.projects[0]!.id, type: 'task', title: 'Existing work' })
  useCloud.setState({ user: { id: 'u1' } as User, status: 'saved', revisions: { [KEY]: 4 } })
})

function publishWork() {
  const before = ws()
  A.createIssue({ projectId: before.projects[0]!.id, type: 'task', title: 'Published work' })
  return { before, published: ws() }
}

describe('failed publish keeps edits made while it was in flight', () => {
  it('a conflict removes only the published work', async () => {
    const reply = deferred<{ data: { status: string; revision: number }[]; error: null }>()
    rpc.mockReturnValueOnce(reply.promise)
    const { before, published } = publishWork()
    const pending = publishToCloud(KEY, before, published, 'work', 'draft-1:work')
    const existing = ws().issues.find(i => i.title === 'Existing work')!
    A.updateIssue(existing.id, { title: 'Edited meanwhile' })
    A.createIssue({ projectId: ws().projects[0]!.id, type: 'bug', title: 'Typed meanwhile' })
    reply.resolve({ data: [{ status: 'conflict', revision: 9 }], error: null })
    await pending
    expect(titles()).toEqual(['Edited meanwhile', 'Typed meanwhile'])
    expect(useCloud.getState().status).toBe('conflict')
    expect(ws().issues.some(i => i.key === 'OWI-2')).toBe(false)
  })
  it('a success commits the published state and then saves the in-flight edit', async () => {
    const reply = deferred<{ data: { status: string; revision: number }[]; error: null }>()
    rpc.mockReturnValueOnce(reply.promise).mockResolvedValue({ data: [{ ok: true, revision: 6 }], error: null })
    const { before, published } = publishWork()
    const pending = publishToCloud(KEY, before, published, 'work', 'draft-1:work')
    A.createIssue({ projectId: ws().projects[0]!.id, type: 'bug', title: 'Typed meanwhile' })
    reply.resolve({ data: [{ status: 'published', revision: 5 }], error: null })
    await pending
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledTimes(2))
    const published_snapshot = rpc.mock.calls[0]![1]._snapshot
    expect(published_snapshot.issues.map((i: { title: string }) => i.title)).not.toContain('Typed meanwhile')
    expect(rpc.mock.calls[1]![0]).toBe('tessera_save_workspace')
    expect(rpc.mock.calls[1]![1]._expected_revision).toBe(5)
    expect(titles()).toEqual(['Existing work', 'Published work', 'Typed meanwhile'])
  })
  it('revertDelta restores items the publish removed', () => {
    const before = { list: [{ id: 'a' }, { id: 'b' }] }, published = { list: [{ id: 'a' }] }
    const current = { list: [published.list[0]!, { id: 'c' }] }
    expect(revertDelta(before, published, current).list.map(x => x.id).sort()).toEqual(['a', 'b', 'c'])
  })
})

describe('server-scheduled recurring runs', () => {
  const at = new Date('2026-11-23T20:30:00Z') // Tuesday 09:30 in Pacific/Auckland
  function scheduled() {
    const w = structuredClone(ws())
    w.recurring = configureRoutine(undefined, { ...defaultRoutine(w.projects[0]!.id), triage: true, roadmap: true, weekday: 2, time: '09:00', timeZone: 'Pacific/Auckland' }, new Date('2026-11-10T00:00:00Z'))
    w.library = [{ id: 'src-1', kind: 'paste', name: 'Ops sync', text: 'Task: Dele will Rotate ingest credentials due 2026-12-01', importedAt: '2026-11-22T00:00:00Z' } as never]
    return w
  }
  it('uses the slot in the routine time zone and proposes without touching issues', () => {
    const w = scheduled()
    const run = planScheduledRun(w, at)!
    expect(run.slotKey).toContain('w:2026-11-24@Pacific/Auckland')
    expect(run.proposals.map(p => p.title)).toContain('Rotate ingest credentials')
    expect(run.proposals.every(p => p.payload.review === 'pending')).toBe(true)
    expect(w.issues).toEqual(ws().issues)
  })
  it('is not due again after its slot was applied, and keys are content based', () => {
    const w = scheduled()
    const run = planScheduledRun(w, at)!
    expect(planScheduledRun({ ...w, recurring: run.recurring }, at)).toBeNull()
    const again = planScheduledRun(w, at)!
    expect(again.proposals.map(p => p.dedupe_key)).toEqual(run.proposals.map(p => p.dedupe_key))
    expect(proposalKey(run.proposals[0]!.payload)).toBe(run.proposals[0]!.dedupe_key)
  })
  it('merging a server run keeps local decisions', () => {
    const w = scheduled(), run = planScheduledRun(w, at)!
    const local = { ...run.recurring, suggestions: run.recurring.suggestions.map(s => ({ ...s, review: 'dismissed' as const })) }
    expect(mergeRecurring(local, run.recurring)!.suggestions.every(s => s.review === 'dismissed')).toBe(true)
  })
})
