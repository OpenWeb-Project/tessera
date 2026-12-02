import type { Workspace } from '../types'
import { USERS } from '../seed'
import type { Issue, Project } from './types'
// Translate only at the feature boundary; never replace native tracker records.
export function planningData(ws: Workspace) {
  const projects: Project[] = ws.projects.map(project => ({ ...project, counter: project.nextNum - 1, spaceId: project.spaceId ?? undefined }))
  const issues: Issue[] = ws.issues.map(issue => ({
    ...issue, assigneeId: issue.assigneeId ?? undefined, component: issue.component ?? undefined, points: issue.points ?? undefined,
    sprintId: issue.sprintId ?? undefined, parentId: issue.parentId ?? undefined,
    epicId: issue.parentId && ws.issues.some(parent => parent.id === issue.parentId && parent.type === 'epic') ? issue.parentId : undefined,
    startDate: issue.startDate ?? undefined, dueDate: issue.dueDate ?? undefined, pageIds: issue.docIds,
    resolvedAt: issue.resolvedAt ?? (projects.find(project => project.id === issue.projectId)?.statuses.some(status => status.id === issue.statusId && status.category === 'done')
      ? [...issue.history].reverse().find(entry => entry.field === 'Status')?.at ?? issue.updatedAt : undefined),
  }))
  return { projects, issues, users: USERS, library: ws.library ?? [] }
}