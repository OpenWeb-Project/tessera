import { type PlanItem, type PlanSource, matchingIssue, newPlanId, normalizedWorkTitle, sourceActions, validDate } from './automation'
import { asPlanSource, type LibrarySource } from './sources'
import { DAY, isDone, priorityOrder } from './utils'
import type { Issue, Priority, Project, User } from './types'

export interface RoutineSettings {
  triage: boolean
  summary: boolean
  roadmap: boolean
  projectId: string
  weekday: number
  time: string
  timeZone: string
}
type ReviewState = 'pending' | 'applied' | 'dismissed'
interface ReviewBase {
  id: string
  projectId: string
  createdAt: string
  review: ReviewState
  reviewedAt?: string | undefined
  resultId?: string | undefined
}
export interface TicketSuggestion extends ReviewBase {
  kind: 'ticket'
  item: PlanItem
  source: PlanSource
}
export interface RoadmapSuggestion extends ReviewBase {
  kind: 'roadmap'
  timeZone: string
  epic: { id: string; key: string; title: string }
  evidence: { id: string; key: string; title: string; dueDate: string }
  previousStart?: string | undefined
  previousDue?: string | undefined
  startDate: string
  dueDate: string
  reason: string
}
export type Suggestion = TicketSuggestion | RoadmapSuggestion
export type SuggestionEdit =
  | { kind: 'ticket'; title: string; body: string; assigneeId?: string | undefined; priority: Priority; dueDate?: string  | undefined}
  | { kind: 'roadmap'; startDate: string; dueDate: string }

interface InboxEntry { sourceId: string; version: string; name: string; actions: number; duplicates: number }
export interface DigestIssue { id: string; key: string; title: string; due?: string  | undefined}
interface DigestGroup { total: number; issues: DigestIssue[] }
export interface WeeklyDigest {
  id: string
  projectName: string
  slot: string
  generatedAt: string
  from: string
  through: string
  nextThrough: string
  completed: DigestGroup
  upcoming: DigestGroup
  overdue: DigestGroup
  blocked: DigestGroup
  focus: DigestGroup
  sources: { total: number; entries: { id: string; name: string }[] }
}
export interface RecurringPlanning {
  settings: RoutineSettings
  weeklyThrough?: string | undefined
  inbox: InboxEntry[]
  digests: WeeklyDigest[]
  suggestions: Suggestion[]
  lastRunAt?: string | undefined
}
interface Inputs {
  issues: Issue[]
  projects: Project[]
  users: User[]
  library?: LibrarySource[] | undefined
}

export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const routineEnabled = ({ triage, summary, roadmap }: RoutineSettings) => triage || summary || roadmap
const dateFormats = new Map<string, Intl.DateTimeFormat>()

export function defaultRoutine(projectId = ''): RoutineSettings {
  return { triage: false, summary: false, roadmap: false, projectId, weekday: 1, time: '09:00', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }
}

export function calendarDay(value: Date | string | undefined, zone: string): string {
  if (!value) return ''
  if (typeof value === 'string' && validDate(value)) return value
  const date = new Date(value)
  if (!Number.isFinite(+date)) return ''
  let format = dateFormats.get(zone)
  if (!format) {
    format = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
    dateFormats.set(zone, format)
  }
  return format.format(date)
}

function shiftDay(day: string, days: number) {
  return new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10)
}

export function latestWeeklySlot(settings: RoutineSettings, now: Date) {
  const today = calendarDay(now, settings.timeZone)
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: settings.timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)
  const day = new Date(today).getUTCDay()
  const elapsed = (day - settings.weekday + 7) % 7
  return shiftDay(today, -(elapsed || (time < settings.time ? 7 : 0)))
}

export function configureRoutine(current: RecurringPlanning | null | undefined, settings: RoutineSettings, at: Date): RecurringPlanning {
  const currentSettings = current?.settings
  const changedProject = currentSettings?.projectId !== settings.projectId
  const newSchedule = changedProject || !(currentSettings?.summary || currentSettings?.roadmap)
    || currentSettings?.weekday !== settings.weekday || currentSettings?.time !== settings.time || currentSettings?.timeZone !== settings.timeZone
  return {
    settings,
    weeklyThrough: newSchedule ? latestWeeklySlot(settings, at) : current?.weeklyThrough,
    inbox: changedProject ? [] : current?.inbox ?? [],
    digests: current?.digests ?? [],
    suggestions: current?.suggestions ?? [],
    lastRunAt: current?.lastRunAt,
  }
}

export function routineDue(data: Inputs, routine: RecurringPlanning | null | undefined, at: Date) {
  if (!routine || !routineEnabled(routine.settings) || !data.projects.some(project => project.id === routine.settings.projectId)) return false
  const { settings } = routine
  if ((settings.summary || settings.roadmap) && latestWeeklySlot(settings, at) > (routine.weeklyThrough ?? '')) return true
  if (!settings.triage) return false
  const scanned = new Map(routine.inbox.map(entry => [entry.sourceId, entry.version]))
  return (data.library ?? []).some(source => scanned.get(source.id) !== source.importedAt)
}

export function roadmapStale(proposal: RoadmapSuggestion, issues: Issue[], project: Project) {
  const epic = issues.find(issue => issue.id === proposal.epic.id)
  const evidence = issues.find(issue => issue.id === proposal.evidence.id)
  return !epic || !evidence || epic.projectId !== project.id || epic.type !== 'epic'
    || epic.startDate !== proposal.previousStart || epic.dueDate !== proposal.previousDue || isDone(project, epic)
    || evidence.projectId !== project.id || evidence.epicId !== epic.id || evidence.dueDate !== proposal.evidence.dueDate || isDone(project, evidence)
}

export function roadmapSuggestions(project: Project, issues: Issue[], zone: string, at: string): RoadmapSuggestion[] {
  const open = issues.filter(issue => issue.projectId === project.id && !isDone(project, issue))
  const datedChildren = new Map<string, Issue[]>()
  for (const child of open) {
    if (!child.epicId || !calendarDay(child.dueDate, zone)) continue
    const group = datedChildren.get(child.epicId) ?? []
    group.push(child)
    datedChildren.set(child.epicId, group)
  }
  return open.filter(issue => issue.type === 'epic').flatMap(epic => {
    const children = datedChildren.get(epic.id) ?? []
    const evidence = children.sort((a, b) => calendarDay(b.dueDate, zone).localeCompare(calendarDay(a.dueDate, zone)))[0]
    if (!evidence) return []
    const epicDue = calendarDay(epic.dueDate, zone)
    const epicStart = calendarDay(epic.startDate, zone)
    const childDue = calendarDay(evidence.dueDate, zone)
    const dueDate = epicDue && epicDue > childDue ? epicDue : childDue
    const datedStarts = children.map(issue => calendarDay(issue.startDate, zone) || calendarDay(issue.dueDate, zone)).sort()
    const startDate = epicStart || datedStarts[0] || ''
    if (startDate > dueDate || (epicStart === startDate && epicDue === dueDate)) return []
    const reason = !epicStart || !epicDue
      ? `Use dates from open work to schedule ${epic.key}.`
      : `${evidence.key} is due after the current milestone. Extend ${epic.key} to cover that work.`
    return [{
      id: newPlanId(), kind: 'roadmap', projectId: project.id, createdAt: at, review: 'pending', timeZone: zone,
      epic: { id: epic.id, key: epic.key, title: epic.title },
      evidence: { id: evidence.id, key: evidence.key, title: evidence.title, dueDate: evidence.dueDate ?? '' },
      previousStart: epic.startDate, previousDue: epic.dueDate, startDate, dueDate, reason,
    }]
  })
}

function weeklyDigest(data: Inputs, project: Project, settings: RoutineSettings, slot: string, at: Date): WeeklyDigest {
  const through = calendarDay(at, settings.timeZone)
  const from = shiftDay(through, -6)
  const nextThrough = shiftDay(through, 7)
  const day = (date?: string) => calendarDay(date, settings.timeZone)
  const projectIssues = data.issues.filter(issue => issue.projectId === project.id)
  const issueMap = new Map(data.issues.map(issue => [issue.id, issue]))
  const projectMap = new Map(data.projects.map(project => [project.id, project]))
  const open = projectIssues.filter(issue => !isDone(project, issue))
  const byDue = (a: Issue, b: Issue) => (day(a.dueDate) || '9999').localeCompare(day(b.dueDate) || '9999') || a.key.localeCompare(b.key)
  const group = (issues: Issue[], max = 8): DigestGroup => ({
    total: issues.length,
    issues: issues.slice(0, max).map(issue => ({ id: issue.id, key: issue.key, title: issue.title, due: day(issue.dueDate) || undefined })),
  })
  const inbox = (data.library ?? []).filter(source => day(source.importedAt) >= from && day(source.importedAt) <= through)
  const blockers = open.filter(issue => issue.links.some(link => {
    if (link.type !== 'is blocked by') return false
    const blocker = issueMap.get(link.issueId)
    return blocker && !isDone(projectMap.get(blocker.projectId), blocker)
  }))
  return {
    id: `${project.id}:${slot}`, projectName: project.name, slot, generatedAt: at.toISOString(), from, through, nextThrough,
    completed: group(projectIssues.filter(issue => isDone(project, issue) && day(issue.resolvedAt) >= from && day(issue.resolvedAt) <= through).sort((a, b) => (b.resolvedAt ?? '').localeCompare(a.resolvedAt ?? ''))),
    upcoming: group(open.filter(issue => day(issue.dueDate) >= through && day(issue.dueDate) <= nextThrough).sort(byDue)),
    overdue: group(open.filter(issue => issue.dueDate && day(issue.dueDate) && day(issue.dueDate) < through).sort(byDue)),
    blocked: group(blockers.sort(byDue)),
    focus: group([...open].filter(issue => issue.type !== 'epic').sort((a, b) => priorityOrder[b.priority] - priorityOrder[a.priority] || byDue(a, b)), 5),
    sources: { total: inbox.length, entries: inbox.slice(0, 8).map(({ id, name }) => ({ id, name })) },
  }
}

export function runRoutine(data: Inputs, routine: RecurringPlanning, at: Date, force = false): RecurringPlanning {
  const { settings } = routine
  const project = data.projects.find(project => project.id === settings.projectId)
  if (!project || !routineEnabled(settings) || (!force && !routineDue(data, routine, at))) return routine
  const now = at.toISOString()
  const suggestions = [...routine.suggestions]
  let inbox = routine.inbox
  if (settings.triage) {
    const library = data.library ?? []
    const scanned = new Map(inbox.map(entry => [entry.sourceId, entry]))
    const titles = new Set(suggestions.flatMap(proposal =>
      proposal.kind === 'ticket' && proposal.projectId === project.id ? [normalizedWorkTitle(proposal.item.title)] : []))
    for (const imported of library.filter(source => scanned.get(source.id)?.version !== source.importedAt).slice(0, 12)) {
      const reference = asPlanSource(imported)
      let actions = 0
      let duplicates = 0
      for (const item of sourceActions(reference, data.users)) {
        const title = normalizedWorkTitle(item.title)
        if (!title) continue
        if (titles.has(title) || matchingIssue(item, data.issues, project.id)) { duplicates++; continue }
        titles.add(title)
        actions++
        const start = Math.max(0, reference.text.indexOf(item.body) - 180)
        suggestions.unshift({
          id: item.id, kind: 'ticket', projectId: project.id, createdAt: now, review: 'pending', item: { ...item, body: item.body.slice(0, 4000) },
          source: { ...reference, text: reference.text.slice(start, start + 650) },
        })
      }
      scanned.set(imported.id, { sourceId: imported.id, version: imported.importedAt, name: imported.name, actions, duplicates })
    }
    inbox = library.flatMap(source => {
      const entry = scanned.get(source.id)
      return entry ? [entry] : []
    })
  }

  const slot = latestWeeklySlot(settings, at)
  let digests = routine.digests
  let weeklyThrough = routine.weeklyThrough
  if ((settings.summary || settings.roadmap) && (force || slot > (weeklyThrough ?? ''))) {
    weeklyThrough = slot
    if (settings.summary) {
      const digest = weeklyDigest(data, project, settings, slot, at)
      digests = [digest, ...digests.filter(previous => previous.id !== digest.id)].slice(0, 16)
    }
    if (settings.roadmap) {
      const incoming = roadmapSuggestions(project, data.issues, settings.timeZone, now)
      for (const candidate of incoming) {
        const duplicate = suggestions.some(previous => previous.kind === 'roadmap' && previous.epic.id === candidate.epic.id
          && previous.projectId === candidate.projectId && previous.previousStart === candidate.previousStart
          && previous.previousDue === candidate.previousDue && previous.evidence.id === candidate.evidence.id
          && previous.evidence.dueDate === candidate.evidence.dueDate)
        if (!duplicate) suggestions.unshift(candidate)
      }
    }
  }
  return { settings, weeklyThrough, inbox, digests, suggestions, lastRunAt: now }
}
