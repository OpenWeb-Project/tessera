export type ID = string

export interface User {
  id: ID
  name: string
  role: string
  color: string
}

export type StatusCategory = 'todo' | 'inprogress' | 'done'

export interface Status {
  id: ID
  name: string
  category: StatusCategory
  wipLimit?: number | undefined
}

export interface Project {
  id: ID
  key: string
  name: string
  description: string
  leadId: ID
  color: string
  statuses: Status[]
  counter: number
  spaceId?: ID | undefined
  components: string[]
}

export type SprintState = 'future' | 'active' | 'closed'

export interface Sprint {
  id: ID
  projectId: ID
  name: string
  goal: string
  state: SprintState
  startDate?: string | undefined
  endDate?: string | undefined
  completedAt?: string | undefined
  committedPoints?: number | undefined
  completedPoints?: number | undefined
}

export type IssueType = 'epic' | 'story' | 'task' | 'bug' | 'subtask'
export type Priority = 'highest' | 'high' | 'medium' | 'low' | 'lowest'
export type LinkType = 'blocks' | 'is blocked by' | 'relates to' | 'duplicates' | 'is duplicated by'

export interface IssueLink {
  type: LinkType
  issueId: ID
}

export interface Issue {
  id: ID
  key: string
  projectId: ID
  type: IssueType
  title: string
  description: string
  statusId: ID
  priority: Priority
  assigneeId?: ID | undefined
  reporterId: ID
  labels: string[]
  component?: string | undefined
  points?: number | undefined
  sprintId?: ID | undefined
  epicId?: ID | undefined
  parentId?: ID | undefined
  rank: number
  createdAt: string
  updatedAt: string
  resolvedAt?: string | undefined
  startDate?: string | undefined
  dueDate?: string | undefined
  links: IssueLink[]
  pageIds: ID[]
  watchers: ID[]
  initiativeId?: ID | undefined
  repository?: string | undefined
  repositoryPath?: string | undefined
}

export interface Comment {
  id: ID
  targetType: 'issue' | 'page'
  targetId: ID
  authorId: ID
  body: string
  createdAt: string
  resolved?: boolean | undefined
}

export interface HistoryEntry {
  id: ID
  issueId: ID
  userId: ID
  field: string
  from: string
  to: string
  at: string
}

export interface Space {
  id: ID
  key: string
  name: string
  description: string
  emoji: string
  homePageId?: ID | undefined
}

export interface PageVersion {
  id: ID
  title: string
  content: string
  authorId: ID
  at: string
  note?: string | undefined
}

export interface Page {
  id: ID
  spaceId: ID
  parentId?: ID | undefined
  title: string
  emoji: string
  content: string
  authorId: ID
  lastEditorId: ID
  createdAt: string
  updatedAt: string
  order: number
  labels: string[]
  versions: PageVersion[]
  archived?: boolean | undefined
}

export interface Activity {
  id: ID
  userId: ID
  verb: string
  targetType: 'issue' | 'page' | 'sprint'
  targetId: ID
  detail?: string | undefined
  at: string
}

export interface SavedFilter {
  id: ID
  name: string
  query: string
}

export interface Notification {
  id: ID
  userId: ID
  text: string
  targetType: 'issue' | 'page'
  targetId: ID
  at: string
  read: boolean
}

export interface Star {
  type: 'project' | 'space' | 'page' | 'issue'
  id: ID
}
