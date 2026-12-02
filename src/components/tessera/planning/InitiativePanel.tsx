import { ArrowRight, Check, Clipboard, FileText, GitBranch, ListTree, Plus, Table2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from './navigation'
import type { ReactNode } from 'react'
import { Btn, Empty, Field, StatusPill, TypeIcon, Avatar, Tag } from './ui'
import { RichEditor } from './Editor'
import { kindLabels, sourceLink, type AutomationDraft } from '@/lib/tessera/planning/automation'
import { initiativeStageTitles, itemPhase, readiness, selectableWork, workPhases, type InitiativeDraft } from '@/lib/tessera/planning/initiative'
import { useStore } from '@/lib/tessera/planning/adapter'
import { useUI } from './ui-store'
import { AttachmentLink } from './AttachmentLink'

const tabs = { requirements: 'Requirements', technical: 'Technical plan', work: 'Work items' } as const
export type InitiativeTab = keyof typeof tabs
const link = 'text-primary hover:underline'

export function InitiativePanel({ draft, tab, onTab, edit, onSelect, onEdit, onAdd, onPublish, busy, destination }: {
  draft: AutomationDraft
  tab: InitiativeTab
  onTab: (tab: InitiativeTab) => void
  edit: (patch: Partial<InitiativeDraft>) => void
  onSelect: (ids: string[], selected: boolean) => void
  onEdit: (id: string) => void
  onAdd: () => void
  onPublish: () => void
  busy: boolean
  destination: ReactNode
}) {
  const issues = useStore(s => s.issues)
  const users = useStore(s => s.users)
  const pages = useStore(s => s.pages)
  const spaces = useStore(s => s.spaces)
  const project = useStore(s => s.projects.find(p => p.id === draft.projectId))
  const [view, setView] = useState<'outline' | 'table'>('outline')
  const initiative = draft.initiative
  if (!initiative) return null
  const currentPages = Object.entries(initiative.artifactIds ?? {}).flatMap(([key, id]) => {
    const page = pages.find(candidate => candidate.id === id && !candidate.archived)
    const space = page && spaces.find(candidate => candidate.id === page.spaceId)
    return page && space ? [{ key, content: page.content, title: key === 'requirements' ? tabs.requirements : tabs.technical, href: `/s/${space.key}/${page.id}` }] : []
  })
  const currentPage = currentPages.find(page => page.key === tab)
  const checks = readiness(draft)
  const work = draft.items.filter(item => item.kind !== 'page')
  const selectable = work.filter(selectableWork)
  const ids = selectable.map(item => item.id)
  const chosen = work.filter(item => item.selected)
  const missingDependencies = chosen.filter(item => item.blockedBy && !chosen.some(candidate => candidate.id === item.blockedBy)).length
  const map = new Map(work.map(item => [item.id, item]))
  const receipts = new Map(draft.published?.map(record => [record.planItemId, record]))
  const phaseRows = workPhases.map((label, index) => ({ label, index, items: work.filter(item => itemPhase(item) === index + 1) }))
  const stages = initiativeStageTitles(initiative.starter)
  const copyLink = async () => {
    const page = currentPages[0]
    if (!page) return
    try {
      await navigator.clipboard.writeText(new URL(page.href, window.location.href).href)
      useUI.getState().showToast('Initiative link copied')
    } catch { useUI.getState().showToast('Could not copy the initiative link') }
  }

  const numbers = new Map<string, string>()
  phaseRows.forEach(phase => phase.items.forEach((item, index) => numbers.set(item.id, `${phase.index + 1}.${index + 1}`)))
  const viewToggle = <span role="group" aria-label="Work items view" className="inline-flex rounded-md border border-border p-0.5">
    <button type="button" aria-label="Outline view" aria-pressed={view === 'outline'} onClick={() => setView('outline')} className={`rounded px-1.5 py-1 ${view === 'outline' ? 'bg-nav-active text-foreground' : 'text-muted-foreground'}`}><ListTree size={14} /></button>
    <button type="button" aria-label="Table view" aria-pressed={view === 'table'} onClick={() => setView('table')} className={`rounded px-1.5 py-1 ${view === 'table' ? 'bg-nav-active text-foreground' : 'text-muted-foreground'}`}><Table2 size={14} /></button>
  </span>
  const outline = <ul className="max-h-[56vh] overflow-auto border-t border-border text-[13px]">
    {phaseRows.map(phase => {
      const rows = draft.published ? phase.items.filter(item => receipts.has(item.id)) : phase.items
      if (!rows.length) return null
      const selectablePhase = rows.filter(selectableWork)
      return <li key={phase.label}>
        <div className="flex items-center gap-2 border-b border-border bg-muted px-4 py-2 text-xs font-medium">
          {!draft.published && <input aria-label={`Select ${phase.label} items`} type="checkbox" className="accent-primary" disabled={busy || !selectablePhase.length}
            checked={selectablePhase.length > 0 && selectablePhase.every(item => item.selected)} onChange={event => onSelect(selectablePhase.map(item => item.id), event.target.checked)} />}
          Phase {phase.index + 1} · {phase.label}
        </div>
        <ul>{rows.map(item => {
          const record = receipts.get(item.id)
          const issue = record && issues.find(candidate => candidate.id === record.id)
          const blocker = item.blockedBy ? numbers.get(item.blockedBy) : undefined
          return <li key={item.id} className={`flex items-center gap-2 border-b border-border py-2 pr-4 ${item.kind === 'milestone' ? 'pl-4' : 'pl-9'}`}>
            {!draft.published && <input aria-label={`Include ${item.title || 'proposal'}`} type="checkbox" checked={item.selected} disabled={busy || (!item.selected && !selectableWork(item))}
              className="accent-primary" onChange={event => onSelect([item.id], event.target.checked)} />}
            <TypeIcon type={item.kind === 'milestone' ? 'epic' : 'story'} size={14} />
            <span className="w-8 shrink-0 tabular-nums text-xs text-muted-foreground">{issue?.key ?? numbers.get(item.id)}</span>
            {record ? <Link className={`min-w-0 flex-1 truncate ${link}`} to={record.href}>{issue?.title ?? record.title}</Link>
              : <button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" disabled={busy} onClick={() => onEdit(item.id)}>{item.title || `Untitled ${kindLabels[item.kind].toLowerCase()}`}</button>}
            {blocker && <span className="shrink-0 rounded border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">Requires {blocker}</span>}
          </li>
        })}</ul>
      </li>
    })}
  </ul>

  return <section className="min-w-0 overflow-hidden rounded-md border border-border bg-background" aria-label="Initiative">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
      <div className="min-w-0">
        <div className="mb-0.5 text-xs text-muted-foreground">{initiative.artifactIds ? 'Published initiative' : 'Initiative draft'}</div>
        <h2 className="text-sm font-medium break-words">{initiative.name || 'Untitled initiative'}</h2>
      </div>
      {currentPages.length > 0 && <Btn size="sm" icon={<Clipboard size={14} />} onClick={() => void copyLink()}>Copy link</Btn>}
    </div>
    <nav aria-label="Initiative views" className="flex flex-wrap gap-1 border-b border-border px-3">
      {Object.entries(tabs).map(([key, label]) => <Btn variant="ghost" key={key} type="button" aria-current={tab === key ? 'page' : undefined}
        className={`border-b-2 px-2 py-2 text-[13px] font-medium ${tab === key ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        onClick={() => onTab(key as InitiativeTab)}>{label}</Btn>)}
    </nav>

    {tab !== 'work' ? <div className="space-y-4 p-4">
      {initiative.artifactIds ? (
        <div className="space-y-2">
          {currentPage ? <RichEditor content={currentPage.content} editable={false} className="[&_.prose-doc]:min-h-0 [&_.prose-doc]:text-[13px]" />
            : <p className="whitespace-pre-wrap break-words text-[13px]">{initiative[tab]}</p>}
          {currentPage && <Link className={`inline-flex items-center gap-1 text-xs font-medium ${link}`} to={currentPage.href}><FileText size={13} /> Open {currentPage.title.toLowerCase()} page</Link>}
        </div>
      ) : <fieldset disabled={busy} className="min-w-0 space-y-3">
        {tab === 'requirements' && <><Field label="Initiative name">
          <input className="field" maxLength={120} value={initiative.name} onChange={event => edit({ name: event.target.value })} />
        </Field>{destination}</>}
        <Field label={tab === 'requirements' ? 'Requirements and acceptance criteria' : 'Technical approach and open decisions'}>
          <textarea className="field min-h-40 resize-y" rows={8} maxLength={12_000} value={initiative[tab]} onChange={event => edit({ [tab]: event.target.value })} />
        </Field>
        {tab === 'technical' && <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Repository"><input className="field" maxLength={250} value={initiative.repository} placeholder="Owner / repository" onChange={event => edit({ repository: event.target.value })} /></Field>
          <Field label="Path"><input className="field" maxLength={250} value={initiative.path} placeholder="Optional folder or file" onChange={event => edit({ path: event.target.value })} /></Field>
        </div>}
      </fieldset>}
      {tab === 'technical' && <div className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-[13px] font-medium"><GitBranch size={14} /> Dependency map</h3>
        <div className="grid items-start gap-2 md:grid-cols-3">
          {phaseRows.filter(phase => phase.items.length || !initiative.workSuggested).map(phase => <section key={phase.label} className="min-w-0 p-2">
            <h4 className="mb-1 text-xs font-medium">{phase.label}</h4>
            {!phase.items.length ? <div className="rounded-md border border-border bg-background p-2 text-xs">
              {stages[phase.index]}
              {phase.index > 0 && <p className="mt-1 flex gap-1 text-muted-foreground"><ArrowRight size={12} className="shrink-0" /> Follows {workPhases[phase.index - 1]?.toLowerCase()}</p>}
            </div> : <ul className="space-y-1.5">{phase.items.map(item => <li className="break-words rounded-md border border-border bg-background p-2 text-xs" key={item.id}>
              <p>{item.title || 'Untitled'}</p>
              {map.has(item.blockedBy ?? '') && <p className="mt-1 flex gap-1 text-muted-foreground"><ArrowRight size={12} className="shrink-0" /> Requires {map.get(item.blockedBy ?? '')?.title}</p>}
            </li>)}</ul>}
          </section>)}
        </div>
      </div>}
      <details className="rounded-md border border-border">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium">Readiness {checks.filter(check => check.met).length}/{checks.length}</summary>
        <ul className="space-y-1 border-t border-border px-3 py-2 text-xs">{checks.map(check => <li key={check.label} className="flex items-center gap-1.5">
          {check.met ? <Check size={13} className="text-success" /> : <span className="w-[13px] text-center text-muted-foreground">○</span>}{check.label}
        </li>)}</ul>
      </details>
      {draft.sources.length > 0 && <details className="rounded-md border border-border">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium">Sources ({draft.sources.length})</summary>
        <div className="space-y-2 border-t border-border px-3 py-2 text-xs">{draft.sources.map(source => <div key={source.id} className="min-w-0">
          {source.text ? <details>
            <summary className="cursor-pointer break-words">{source.name}</summary>
            <p className="my-1 max-h-36 overflow-auto whitespace-pre-wrap break-words text-muted-foreground">{source.text}</p>
            {sourceLink(source.url) && <a className={link} href={sourceLink(source.url)} target="_blank" rel="noreferrer">Open original</a>}
            {source.filePath && <AttachmentLink path={source.filePath} name={source.name} />}
          </details> : <a className={`break-all ${link}`} href={sourceLink(source.url)} target="_blank" rel="noreferrer">{source.name}</a>}
        </div>)}</div>
      </details>}
    </div> : <>
      {!initiative.workSuggested && !draft.published ? <Empty title="Work items haven’t been suggested" hint={initiative.artifactIds ? 'Choose Suggest work items in the conversation.' : 'Publish the initiative first, then review the suggested work.'} /> : <>
        {!draft.published && <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={ids.length > 0 && selectable.every(item => item.selected)} disabled={busy || !ids.length} className="accent-primary"
              onChange={event => onSelect(ids, event.target.checked)} /> Select all ready items
          </label>
          <span className="flex items-center gap-1.5">{viewToggle}<Btn size="sm" icon={<Plus size={14} />} disabled={busy || work.length >= 40} onClick={onAdd}>Add proposal</Btn></span>
        </div>}
        {draft.published && <div className="flex justify-end px-4 py-2.5">{viewToggle}</div>}
        {work.length > 0 && view === 'outline' ? outline : work.length > 0 ? <div className="max-h-[56vh] overflow-auto">
          <table className="w-full min-w-[720px] table-fixed border-collapse text-left text-xs">
            <colgroup><col className="w-[42%]" /><col className="w-[25%]" /><col className="w-[15%]" /><col className="w-[18%]" /></colgroup>
            <thead className="sticky top-0 bg-background text-muted-foreground">
              <tr className="border-y border-border"><th className="px-3 py-2 font-medium">Work item</th><th className="px-2 font-medium">{draft.published ? 'Status' : 'Dependency'}</th><th className="px-2 font-medium">Assignee</th><th className="px-2 font-medium">{draft.published ? 'Pages' : 'Review'}</th></tr>
            </thead>
            {phaseRows.map(phase => {
              const rows = draft.published ? phase.items.filter(item => receipts.has(item.id)) : phase.items
              if (!rows.length) return null
              const selectablePhase = rows.filter(selectableWork)
              return <tbody key={phase.label}>
                <tr className="border-b border-border bg-muted"><th colSpan={4} scope="rowgroup" className="px-3 py-2 font-medium">
                  <span className="flex items-center gap-2">
                    {!draft.published && <input aria-label={`Select ${phase.label} items`} type="checkbox" checked={selectablePhase.length > 0 && selectablePhase.every(item => item.selected)} disabled={busy || !selectablePhase.length} className="accent-primary"
                      onChange={event => onSelect(selectablePhase.map(item => item.id), event.target.checked)} />}
                    Phase {phase.index + 1} · {phase.label}
                  </span>
                </th></tr>
                {rows.map(item => {
                  const record = receipts.get(item.id)
                  const issue = record && issues.find(candidate => candidate.id === record.id)
                  const user = users.find(candidate => candidate.id === (issue?.assigneeId ?? item.assigneeId))
                  const blocker = item.blockedBy ? map.get(item.blockedBy) : undefined
                  return <tr key={item.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">
                      <div className="flex items-start gap-2">
                        {!draft.published && <input aria-label={`Include ${item.title || 'proposal'}`} type="checkbox" checked={item.selected} disabled={busy || (!item.selected && !selectableWork(item))} className="mt-0.5 accent-primary"
                          onChange={event => onSelect([item.id], event.target.checked)} />}
                        <TypeIcon type={item.kind === 'milestone' ? 'epic' : 'task'} size={14} />
                        <div className="min-w-0 break-words">
                          {record ? <Link className={link} to={record.href}>{issue?.key} {issue?.title ?? record.title}</Link> : <span>{item.title || `Untitled ${kindLabels[item.kind].toLowerCase()}`}</span>}
                          {!record && item.kind === 'milestone' && !selectableWork(item) && <p className="mt-1 text-warning">Set milestone dates</p>}
                          {record && issue?.links.filter(link => link.type === 'is blocked by').map(linked => <Link key={linked.issueId} className={`mt-1 block ${link}`} to={`/issue/${issues.find(candidate => candidate.id === linked.issueId)?.key ?? linked.issueId}`}>Requires {issues.find(candidate => candidate.id === linked.issueId)?.key ?? 'unavailable work'}</Link>)}
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-2">{record ? <StatusPill status={project?.statuses.find(status => status.id === issue?.statusId)} />
                      : blocker ? <span className="text-muted-foreground" title={blocker.title}>Requires {blocker.title}</span> : <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-2 py-2">{user ? <span className="inline-flex items-center gap-1"><Avatar user={user} size={18} />{user.name}</span> : <span className="text-muted-foreground">Unassigned</span>}</td>
                    <td className="px-2 py-2">{record ? <span className="space-y-1">{currentPages.map(page => <Link key={page.key} to={page.href} className={`block ${link}`}>{page.title}</Link>)}</span>
                      : <Btn size="sm" disabled={busy} aria-label={`Edit ${item.title || 'proposal'}`} onClick={() => onEdit(item.id)}>Edit</Btn>}</td>
                  </tr>
                })}
              </tbody>
            })}
          </table>
        </div> : <Empty title="No work items" hint="Add a proposal or revise the plan in conversation." />}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
          {draft.published ? <><Tag tone="accent">{draft.published.length} created</Tag>{project && <Link to={`/p/${project.key}/backlog`} className={`text-xs ${link}`}>Open project backlog</Link>}</>
            : <><span className="text-xs text-muted-foreground">{chosen.length} selected{missingDependencies > 0 && ` · ${missingDependencies} excluded ${missingDependencies === 1 ? 'dependency' : 'dependencies'}`}</span>
              <Btn size="sm" variant="primary" disabled={busy || !chosen.length || chosen.some(item => !selectableWork(item)) || !initiative.artifactIds} onClick={onPublish}>Approve and add work items</Btn></>}
        </div>
      </>}
    </>}
  </section>
}
