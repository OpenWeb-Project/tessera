import type { Issue, Project } from './types'
export const DAY = 86_400_000
export const priorities = ['highest', 'high', 'medium', 'low', 'lowest'] as const
export const priorityOrder = { highest: 5, high: 4, medium: 3, low: 2, lowest: 1 }
export const isDone = (project: Project | undefined, issue: Issue) => project?.statuses.some(status => status.id === issue.statusId && status.category === 'done') ?? false
export const fmtDateTime = (value: string) => new Date(value).toLocaleString()
// Native Tessera dates are calendar days, not local-midnight timestamps.
export const fromInputDate = (value: string) => value || undefined