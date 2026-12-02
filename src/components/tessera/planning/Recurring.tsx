import { useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowUpRight, CalendarClock, Check, Play, Settings } from 'lucide-react'
import { Link } from './navigation'
import { Btn, Empty, Field, Modal, PriorityIcon, Tag } from './ui'
import { sourceLink } from '@/lib/tessera/planning/automation'
import {
  calendarDay, defaultRoutine, roadmapStale, routineEnabled, weekdays,
  type DigestIssue, type Suggestion, type SuggestionEdit, type WeeklyDigest,
} from '@/lib/tessera/planning/recurring'
import { withCurrentWorkspace } from '@/lib/tessera/planning/recurring-runner'
import { fmtDateTime, priorities } from '@/lib/tessera/planning/utils'
import { useStore } from '@/lib/tessera/planning/adapter'

function day(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

const issueUrl = (key: string) => `/issue/${key}`
const sourceUrl = (id: string) => `/automation/sources?source=${encodeURIComponent(id)}`
const section = 'min-w-0 rounded-md border border-border bg-background'
const link = 'text-primary hover:underline'
const toggle = 'mt-0.5 size-4 shrink-0 accent-primary'

function RoutineSettingsModal({ workspaceId, close }: { workspaceId: string; close: () => void }) {
  const saved = useStore(state => state.recurring?.settings)
  const projects = useStore(state => state.projects)
  const [settings, setSettings] = useState(() => ({ ...(saved ?? defaultRoutine(projects[0]?.id)), projectId: projects.some(project => project.id === saved?.projectId) ? saved?.projectId ?? '' : projects[0]?.id ?? '' }))
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const switches = [
    { key: 'triage', title: 'Inbox triage', detail: 'Look for action items in sources saved to this workspace.' },
    { key: 'summary', title: 'Weekly planning summaries', detail: 'Summarize completed work, upcoming deadlines, blockers, and priorities.' },
    { key: 'roadmap', title: 'Roadmap suggestions', detail: 'Suggest milestone date changes when linked work affects the timeline.' },
  ] as const

  async function save() {
    setWorking(true)
    setError('')
    try {
      await withCurrentWorkspace(() => useStore.getState().setRoutine(workspaceId, settings))
      close()
    } catch (failure) {
      setError((failure as Error).message)
    } finally { setWorking(false) }
  }

  return <Modal open onClose={close} title="Recurring planning settings" width={520} footer={<>
    <Btn onClick={close}>Cancel</Btn>
    <Btn variant="primary" disabled={working || (routineEnabled(settings) && !settings.projectId)} onClick={() => void save()}>Save settings</Btn>
  </>}>
    <div className="space-y-4">
      <Field label="Project">
        <select className="field" value={settings.projectId} onChange={event => setSettings(current => ({ ...current, projectId: event.target.value }))}>
          {projects.length ? projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>) : <option value="">No projects</option>}
        </select>
      </Field>
      <div className="divide-y divide-border rounded-md border border-border">
        {switches.map(entry => <label key={entry.key} className="flex cursor-pointer items-start gap-2.5 px-3 py-2.5">
          <input className={toggle} type="checkbox" checked={settings[entry.key]} onChange={event => setSettings(current => ({ ...current, [entry.key]: event.target.checked }))} />
          <span><span className="block text-[13px] font-medium">{entry.title}</span><span className="block text-xs text-muted-foreground">{entry.detail}</span></span>
        </label>)}
      </div>
      {(settings.summary || settings.roadmap) && <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Weekly on"><select className="field" value={settings.weekday} onChange={event => setSettings(current => ({ ...current, weekday: Number(event.target.value) }))}>
            {weekdays.map((name, index) => <option key={name} value={index}>{name}</option>)}
          </select></Field>
          <Field label="Time"><input className="field" type="time" value={settings.time} onChange={event => setSettings(current => ({ ...current, time: event.target.value }))} /></Field>
        </div>
        <Field label="Time zone"><input className="field" value={settings.timeZone} placeholder="Pacific/Auckland" onChange={event => setSettings(current => ({ ...current, timeZone: event.target.value }))} /></Field>
        <p className="text-xs text-muted-foreground">Browser catch-up only: the latest due run is reviewed when Tessera is open, not while it is closed.</p>
      </div>}
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
    </div>
  </Modal>
}

function ReviewModal({ proposal, workspaceId, close }: { proposal: Suggestion; workspaceId: string; close: () => void }) {
  const project = useStore(state => state.projects.find(candidate => candidate.id === proposal.projectId))
  const users = useStore(state => state.users)
  const stale = useStore(state => proposal.kind === 'roadmap' && (!project || roadmapStale(proposal, state.issues, project)))
  const zone = proposal.kind === 'roadmap' ? proposal.timeZone : ''
  const [edit, setEdit] = useState<SuggestionEdit>(() => proposal.kind === 'ticket'
    ? { kind: 'ticket', title: proposal.item.title, body: proposal.item.body, dueDate: proposal.item.dueDate, priority: proposal.item.priority, assigneeId: proposal.item.assigneeId }
    : { kind: 'roadmap', startDate: proposal.startDate, dueDate: proposal.dueDate })
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  async function decide(approve: boolean) {
    setWorking(true)
    setError('')
    try {
      await withCurrentWorkspace(() => useStore.getState().reviewSuggestion(workspaceId, proposal.id, approve ? edit : undefined))
      close()
    } catch (failure) {
      setError((failure as Error).message)
    } finally { setWorking(false) }
  }

  return <Modal open onClose={close} title={proposal.kind === 'ticket' ? 'Review suggested ticket' : 'Review roadmap update'} width={580} footer={<>
    <Btn className="mr-auto" disabled={working} onClick={() => void decide(false)}>Dismiss suggestion</Btn>
    <Btn onClick={close}>Cancel</Btn>
    <Btn variant="primary" disabled={working || stale || (edit.kind === 'ticket' ? !edit.title.trim() : !edit.startDate || !edit.dueDate)} onClick={() => void decide(true)}>
      {proposal.kind === 'ticket' ? 'Approve and create ticket' : 'Approve roadmap update'}
    </Btn>
  </>}>
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{project?.name ?? 'Project unavailable'}</p>
      {edit.kind === 'ticket' && proposal.kind === 'ticket' && <>
        <Field label="Title"><input className="field" maxLength={160} value={edit.title} onChange={event => setEdit({ ...edit, title: event.target.value })} /></Field>
        <Field label="Description"><textarea className="field min-h-20 resize-y" rows={3} maxLength={4000} value={edit.body} onChange={event => setEdit({ ...edit, body: event.target.value })} /></Field>
        <div className="grid gap-2 sm:grid-cols-3">
          <Field label="Assignee" hint={proposal.item.ownerName && !edit.assigneeId ? `Suggested name “${proposal.item.ownerName}”` : undefined}>
            <select className="field" value={edit.assigneeId ?? ''} onChange={event => setEdit({ ...edit, assigneeId: event.target.value || undefined })}>
              <option value="">Unassigned</option>{users.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
            </select>
          </Field>
          <Field label="Priority"><select className="field capitalize" value={edit.priority} onChange={event => setEdit({ ...edit, priority: event.target.value as typeof edit.priority })}>
            {priorities.map(priority => <option key={priority} value={priority}>{priority}</option>)}
          </select></Field>
          <Field label="Due date"><input type="date" className="field" value={edit.dueDate ?? ''} onChange={event => setEdit({ ...edit, dueDate: event.target.value || undefined })} /></Field>
        </div>
        <div className="rounded-md border border-border bg-muted p-3">
          <Link to={sourceUrl(proposal.source.id)} className="break-words text-[13px] font-medium hover:underline">{proposal.source.name}</Link>
          <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">{proposal.source.text}</p>
          {sourceLink(proposal.source.url) && <a href={sourceLink(proposal.source.url)} target="_blank" rel="noreferrer" className={`mt-2 inline-flex items-center gap-1 text-xs ${link}`}>Open original <ArrowUpRight size={12} /></a>}
        </div>
      </>}
      {edit.kind === 'roadmap' && proposal.kind === 'roadmap' && <>
        {stale && <p className="rounded-md bg-warning/10 p-2 text-xs text-warning">The milestone or its supporting ticket changed. Dismiss this suggestion and run planning again.</p>}
        <div className="rounded-md border border-border bg-muted p-3">
          <Link className={`text-[13px] font-medium ${link}`} to={issueUrl(proposal.epic.key)}>{proposal.epic.key} {proposal.epic.title}</Link>
          <p className="mt-1 text-[13px] text-muted-foreground">{proposal.reason}</p>
          <Link className={`mt-2 inline-block text-xs ${link}`} to={issueUrl(proposal.evidence.key)}>{proposal.evidence.key} {proposal.evidence.title} · Due {day(calendarDay(proposal.evidence.dueDate, zone))}</Link>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Proposed start date" hint={`Current ${calendarDay(proposal.previousStart, zone) || 'unscheduled'}`}>
            <input type="date" className="field" value={edit.startDate} onChange={event => setEdit({ ...edit, startDate: event.target.value })} />
          </Field>
          <Field label="Proposed due date" hint={`Current ${calendarDay(proposal.previousDue, zone) || 'unscheduled'}`}>
            <input type="date" className="field" value={edit.dueDate} onChange={event => setEdit({ ...edit, dueDate: event.target.value })} />
          </Field>
        </div>
      </>}
      {error && <p role="alert" className="rounded-md border border-border bg-destructive/10 p-2 text-[13px] text-destructive">{error}</p>}
    </div>
  </Modal>
}

function DigestSection({ title, count, shown, children }: { title: string; count: number; shown: number; children: ReactNode }) {
  return <div className="min-w-0 rounded-md border border-border bg-background p-3">
    <h3 className="mb-2 flex justify-between gap-2 text-[13px] font-medium">{title}<span className="font-normal tabular-nums text-muted-foreground">{shown < count ? `${shown} of ${count}` : count}</span></h3>
    {count ? children : <p className="text-xs text-muted-foreground">None</p>}
  </div>
}

function DigestIssues({ rows }: { rows: DigestIssue[] }) {
  return <ul className="space-y-1.5">
    {rows.map(row => <li key={row.id} className="flex min-w-0 justify-between gap-2 text-xs">
      <Link className={`min-w-0 break-words ${link}`} to={issueUrl(row.key)}><span className="mr-1 text-muted-foreground">{row.key}</span>{row.title}</Link>
      {row.due && <span className="shrink-0 text-muted-foreground">{day(row.due)}</span>}
    </li>)}
  </ul>
}

function Summary({ digest }: { digest: WeeklyDigest }) {
  const groups = [
    ['Completed', digest.completed], ['Upcoming', digest.upcoming], ['Overdue', digest.overdue],
    ['Blocked', digest.blocked], ['Suggested focus', digest.focus],
  ] as const
  return <div className="space-y-3">
    <p className="text-xs text-muted-foreground">{digest.projectName} · {day(digest.from)}–{day(digest.through)} · Upcoming through {day(digest.nextThrough)}</p>
    <div className="grid items-start gap-2 sm:grid-cols-2">
      {groups.map(([title, group]) => <DigestSection key={title} title={title} count={group.total} shown={group.issues.length}><DigestIssues rows={group.issues} /></DigestSection>)}
      <DigestSection title="Recent imports" count={digest.sources.total} shown={digest.sources.entries.length}>
        <ul className="space-y-1.5">{digest.sources.entries.map(source => <li key={source.id} className="break-words text-xs"><Link className={link} to={sourceUrl(source.id)}>{source.name}</Link></li>)}</ul>
      </DigestSection>
    </div>
  </div>
}

function SuggestionTitle({ suggestion }: { suggestion: Suggestion }) {
  if (suggestion.kind === 'roadmap') return <>{suggestion.epic.key} {suggestion.epic.title}</>
  return <>{suggestion.item.title}</>
}

export function RecurringPage() {
  const workspaceId = useStore(state => state.activeWorkspaceId)
  const recurring = useStore(state => state.recurring)
  const projects = useStore(state => state.projects)
  const issues = useStore(state => state.issues)
  const [configuring, setConfiguring] = useState(false)
  const [reviewId, setReviewId] = useState('')
  const [digestId, setDigestId] = useState('')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const enabled = recurring && routineEnabled(recurring.settings)
  const project = projects.find(candidate => candidate.id === recurring?.settings.projectId)
  const digest = recurring?.digests.find(candidate => candidate.id === digestId) ?? recurring?.digests[0]
  const pending = recurring?.suggestions.filter(suggestion => suggestion.review === 'pending') ?? []
  const reviewed = recurring?.suggestions.filter(suggestion => suggestion.review !== 'pending') ?? []
  const activeReview = pending.find(candidate => candidate.id === reviewId)
  const activeLabels = [
    recurring?.settings.triage && 'Inbox triage', recurring?.settings.summary && 'Weekly summary', recurring?.settings.roadmap && 'Roadmap',
  ].filter(Boolean).join(' · ')

  async function runNow() {
    setRunning(true)
    setError('')
    try {
      await withCurrentWorkspace(() => useStore.getState().runRoutineNow(workspaceId))
      setDigestId('')
    } catch (failure) { setError((failure as Error).message) }
    finally { setRunning(false) }
  }

  return <div className="mx-auto max-w-[1380px] p-4 md:p-6">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <Link to="/automation" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft size={12} /> Automation</Link>
        <h1 className="text-xl font-medium">Recurring planning</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn size="sm" icon={<Settings size={14} />} onClick={() => setConfiguring(true)}>Settings</Btn>
        <Btn size="sm" variant="primary" icon={<Play size={14} />} disabled={!enabled || !project || running} onClick={() => void runNow()}>{running ? 'Running…' : 'Run now'}</Btn>
      </div>
    </div>

    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-y px-4 py-3">
      <div className="flex min-w-0 items-center gap-2">
        <CalendarClock size={15} className="shrink-0 text-muted-foreground" />
        <div>
          <p className="text-[13px] font-medium">{enabled ? project?.name ?? 'Project unavailable' : 'Recurring routines are off'}</p>
          <p className="text-xs text-muted-foreground">{enabled ? activeLabels : 'Enable the routines you want for this workspace in Settings.'}</p>
        </div>
      </div>
      {enabled && recurring && <div className="text-xs text-muted-foreground">
        {(recurring.settings.summary || recurring.settings.roadmap) && <p>{weekdays[recurring.settings.weekday]} at {recurring.settings.time} · {recurring.settings.timeZone}</p>}
        {recurring.lastRunAt && <p>Last run {fmtDateTime(recurring.lastRunAt)}</p>}
      </div>}
    </div>

    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="min-w-0 space-y-4">
        <section aria-labelledby="recurring-review" className={section}>
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="text-sm font-medium" id="recurring-review">Needs review</h2><span className="text-xs text-muted-foreground">{pending.length} pending</span>
          </div>
          {pending.length ? <ul className="divide-y divide-border">
            {pending.map(suggestion => <li key={suggestion.id} className="flex flex-wrap items-start justify-between gap-2 p-3">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <Tag>{suggestion.kind === 'ticket' ? 'Suggested ticket' : 'Roadmap update'}</Tag>
                  {suggestion.kind === 'ticket' && <PriorityIcon priority={suggestion.item.priority} />}
                </div>
                <p className="break-words text-[13px] font-medium"><SuggestionTitle suggestion={suggestion} /></p>
                <p className="mt-0.5 break-words text-xs text-muted-foreground">{suggestion.kind === 'ticket' ? suggestion.source.name : suggestion.reason}</p>
              </div>
              <Btn size="sm" aria-label={`Review ${suggestion.kind === 'ticket' ? suggestion.item.title : suggestion.epic.key}`} onClick={() => setReviewId(suggestion.id)}>Review</Btn>
            </li>)}
          </ul> : <Empty title="No suggestions to review" hint={enabled ? 'New tickets and roadmap changes appear here for approval.' : 'Enable a routine to start collecting suggestions.'} />}
        </section>

        {!!recurring?.inbox.length && <details className={section}>
          <summary className="cursor-pointer px-4 py-3 text-[13px] font-medium">Inbox triage <span className="ml-1 font-normal text-muted-foreground">{recurring.inbox.length} {recurring.inbox.length === 1 ? 'source' : 'sources'} checked</span></summary>
          <ul className="max-h-72 divide-y divide-border overflow-auto border-t border-border">
            {recurring.inbox.map(entry => <li key={entry.sourceId} className="flex flex-wrap justify-between gap-2 px-4 py-2 text-xs">
              <Link className={`min-w-0 break-words ${link}`} to={sourceUrl(entry.sourceId)}>{entry.name}</Link>
              <span className="text-muted-foreground">{[
                entry.actions ? `${entry.actions} suggested` : '', entry.duplicates ? `${entry.duplicates} already tracked` : '',
              ].filter(Boolean).join(' · ') || 'Reference'}</span>
            </li>)}
          </ul>
        </details>}

        {!!reviewed.length && <details className={section}>
          <summary className="cursor-pointer px-4 py-3 text-[13px] font-medium">Reviewed <span className="ml-1 font-normal text-muted-foreground">{reviewed.length}</span></summary>
          <ul className="max-h-72 divide-y divide-border overflow-auto border-t border-border">
            {reviewed.map(suggestion => {
              const issue = issues.find(candidate => candidate.id === suggestion.resultId)
              return <li key={suggestion.id} className="flex flex-wrap justify-between gap-2 px-4 py-2 text-xs">
                {issue ? <Link className={link} to={issueUrl(issue.key)}>{issue.key} {issue.title}</Link> : <span><SuggestionTitle suggestion={suggestion} /></span>}
                <span className="inline-flex items-center gap-1 text-muted-foreground">{suggestion.review === 'applied' ? <><Check size={12} className="text-success" /> Applied</> : 'Dismissed'}</span>
              </li>
            })}
          </ul>
        </details>}
      </div>

      <section aria-labelledby="recurring-summary" className={section}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium" id="recurring-summary">Weekly summary</h2>
          {!!digest && !!recurring && <select aria-label="Summary date" className="field w-auto max-w-full" value={digest.id} onChange={event => setDigestId(event.target.value)}>
            {recurring.digests.map(entry => <option key={entry.id} value={entry.id}>{day(entry.through)} · {entry.projectName}</option>)}
          </select>}
        </div>
        {digest ? <div className="p-4"><Summary digest={digest} /></div> : <Empty title="No weekly summary yet" hint={recurring?.settings.summary ? 'A summary appears after the next scheduled run. Run now to create one early.' : 'Enable weekly planning summaries in Settings.'} />}
      </section>
    </div>

    {error && <p role="alert" className="mt-3 rounded-md border border-border bg-destructive/10 p-2 text-[13px] text-destructive">{error}</p>}
    {configuring && <RoutineSettingsModal workspaceId={workspaceId} close={() => setConfiguring(false)} />}
    {activeReview && <ReviewModal key={activeReview.id} proposal={activeReview} workspaceId={workspaceId} close={() => setReviewId('')} />}
  </div>
}
