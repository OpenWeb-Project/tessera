import type { AutomationDraft } from './planning/automation';
import type { LibrarySource } from './planning/sources';
import type { RecurringPlanning } from './planning/recurring';
export type IssueType = "epic" | "story" | "task" | "bug" | "subtask";
export type Priority = "highest" | "high" | "medium" | "low" | "lowest";
export type StatusCategory = "todo" | "inprogress" | "done";
export type LinkType = "blocks" | "is blocked by" | "relates to" | "duplicates" | "is duplicated by";

export interface Status { id: string; name: string; category: StatusCategory }
export interface User { id: string; name: string; role: string; color: string }
export interface Project {
  id: string; key: string; name: string; color: string; leadId: string; spaceId: string | null;
  statuses: Status[]; components: string[]; nextNum: number; description: string; createdAt: string;
}
export interface Sprint {
  id: string; projectId: string; name: string; state: "planned" | "active" | "completed";
  startDate: string | null; endDate: string | null; goal: string; completedAt: string | null;
}
export interface Comment { id: string; authorId: string; body: string; at: string }
export interface HistoryEntry { id: string; actorId: string; field: string; from: string; to: string; at: string }
export interface IssueLink { type: LinkType; issueId: string }
export interface Issue {
  initiativeId?: string | undefined; repository?: string | undefined; repositoryPath?: string | undefined; resolvedAt?: string | undefined;
  id: string; key: string; projectId: string; type: IssueType; title: string; description: string;
  statusId: string; priority: Priority; assigneeId: string | null; reporterId: string; points: number | null;
  labels: string[]; component: string | null; sprintId: string | null; parentId: string | null;
  startDate: string | null; dueDate: string | null; watchers: string[]; links: IssueLink[]; docIds: string[];
  rank: number; createdAt: string; updatedAt: string; comments: Comment[]; history: HistoryEntry[];
}
export interface PageVersion { id: string; at: string; by: string; title: string; body: string }
export interface Page {
  id: string; spaceId: string; parentId: string | null; title: string; emoji: string; body: string;
  archived: boolean; createdAt: string; updatedAt: string; updatedBy: string; createdBy: string;
  comments: Comment[]; versions: PageVersion[];
}
export interface Space { id: string; key: string; name: string; icon: string; description: string; homePageId: string }
export interface Notification { id: string; userId: string; text: string; kind: "issue" | "page"; ref: string; read: boolean; at: string }
export interface Activity { id: string; actorId: string; verb: string; kind: "issue" | "page" | "project" | "sprint" | "space"; ref: string; label: string; at: string }
export interface Star { kind: "project" | "space" | "page" | "issue"; id: string }
export interface SavedFilter { id: string; name: string; query: string }
export interface MemoryFact { id: string; text: string; tags: string[]; createdAt: string; createdBy: string }
export interface Workspace {
  memory?: MemoryFact[];
  automation?: AutomationDraft | null; library?: LibrarySource[]; recurring?: RecurringPlanning | null;
  id: string; name: string; projects: Project[]; sprints: Sprint[]; issues: Issue[]; spaces: Space[]; pages: Page[];
  notifications: Notification[]; activity: Activity[]; stars: Star[]; filters: SavedFilter[];
}
