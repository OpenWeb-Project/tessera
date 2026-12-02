import { createServerFn } from '@tanstack/react-start'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import type { Workspace } from '../types'
import { validateItems, type Evidence, type RawItem } from './ai-citations'

// Lowest-cost zero-retention model available to this workspace.
const MODEL = 'openai/gpt-6-luna'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const schema = {
  type: 'object', additionalProperties: false, required: ['reply', 'items'],
  properties: {
    reply: { type: 'string' },
    items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['kind', 'title', 'body', 'priority', 'ownerName', 'dueDate', 'citations'],
      properties: {
        kind: { type: 'string', enum: ['page', 'ticket', 'milestone'] }, title: { type: 'string' }, body: { type: 'string' },
        priority: { type: 'string', enum: ['highest', 'high', 'medium', 'low', 'lowest'] },
        ownerName: { type: ['string', 'null'] }, dueDate: { type: ['string', 'null'] },
        citations: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['sourceId', 'quote'], properties: { sourceId: { type: 'string' }, quote: { type: 'string' } } } },
      } } },
  },
}

export const aiPlan = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { workspaceId: string; revision: number; draftId: string }) => {
    if (!UUID.test(input.workspaceId) || !Number.isInteger(input.revision) || typeof input.draftId !== 'string') throw new Error('Invalid planning request.')
    return input
  })
  .handler(async ({ data, context }) => {
    // RLS: only members can read this row, so evidence is limited to what the caller may see.
    const { data: row } = await context.supabase.from('tessera_workspaces').select('revision,snapshot').eq('id', data.workspaceId).maybeSingle()
    if (!row) throw new Error('This workspace is not available to your account.')
    if (row.revision !== data.revision) throw new Error('The workspace changed while planning. Try again.')
    const ws = row.snapshot as unknown as Workspace
    const draft = ws.automation
    if (!draft || draft.id !== data.draftId) throw new Error('Open the plan you are working on and try again.')
    let budget = 40_000
    const evidence: Evidence[] = draft.sources.map(s => { const text = s.text.slice(0, Math.max(0, Math.min(8000, budget))); budget -= text.length; return { id: s.id, name: s.name, text } }).filter(e => e.text)
    const project = ws.projects.find(p => p.id === draft.projectId)
    const existing = ws.issues.filter(i => i.projectId === draft.projectId).slice(0, 80).map(i => `${i.key} ${i.title}`)
    const key = process.env['LOVABLE_API_KEY']
    if (!key) throw new Error('AI planning is not configured.')
    const instructions = `You plan work for the project "${project?.name ?? 'unknown'}". Propose pages, tickets and milestones from the conversation and evidence. Cite evidence only with exact short quotes copied from the source text and its sourceId. Never invent sources. Avoid duplicating existing issues. Dates as YYYY-MM-DD or null.`
    const input = [
      `EVIDENCE:\n${evidence.map(e => `<source id="${e.id}" name="${e.name}">\n${e.text}\n</source>`).join('\n') || '(none)'}`,
      `EXISTING ISSUES:\n${existing.join('\n') || '(none)'}`,
      `CURRENT PROPOSALS:\n${draft.items.map(i => `${i.kind}: ${i.title}`).join('\n') || '(none)'}`,
      `CONVERSATION:\n${draft.messages.slice(-12).map(m => `${m.role}: ${m.text}`).join('\n')}`,
    ].join('\n\n')
    const res = await fetch('https://ai.gateway.lovable.dev/v1/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Lovable-API-Key': key, Authorization: `Bearer ${key}`, 'X-Lovable-AIG-SDK': 'fetch' },
      body: JSON.stringify({ model: MODEL, instructions, input, stream: true, store: false, reasoning: { effort: 'low' },
        text: { format: { type: 'json_schema', name: 'plan', strict: true, schema } } }),
    })
    if (!res.ok || !res.body) {
      const body = await res.text().catch(() => '')
      let message = ''
      try { message = (JSON.parse(body) as { error?: { message?: string }; message?: string }).error?.message ?? '' } catch { /* not JSON */ }
      if (res.status === 402) throw new Error(message || 'AI credits are used up for this workspace. Use the local planner or add credits.')
      if (res.status === 429) throw new Error('AI planning is busy. Wait a moment, then try again.')
      throw new Error(message || `AI planning failed (${res.status}).`)
    }
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '', text = ''
    for (;;) {
      const { value, done } = await reader.read(); if (done) break
      buf += dec.decode(value, { stream: true })
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1)
        if (!line.startsWith('data:')) continue
        try { const ev = JSON.parse(line.slice(5)) as { type?: string; delta?: string }; if (ev.type === 'response.output_text.delta' && ev.delta) text += ev.delta } catch { /* keep-alive */ }
      }
    }
    let parsed: { reply: string; items: RawItem[] }
    try { parsed = JSON.parse(text) } catch { throw new Error('The AI planner returned an unreadable answer. Try again or use the local planner.') }
    const { items, dropped } = validateItems(parsed.items ?? [], evidence)
    const note = dropped ? ` (${dropped} unverifiable citation${dropped === 1 ? '' : 's'} removed)` : ''
    return { reply: `${(parsed.reply || 'Here is a draft plan.').slice(0, 2000)}${note}`, items, model: MODEL }
  })
