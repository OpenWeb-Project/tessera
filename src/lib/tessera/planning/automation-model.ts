import type { AutomationDraft } from './automation'
import type { Project, Issue, User } from './types'
import { useT } from '../store'
import { isCloudKey } from '../cloud/snapshot'
import { saveNow, useCloud } from '../cloud/sync'
import { aiPlan } from './ai-plan.functions'

// Hosted AI planning runs server-side only for signed-in cloud workspaces. Browser workspaces keep the local planner.
export async function hasModelPlanner(_signal?: AbortSignal) {
  return isCloudKey(useT.getState().workspaceId) && !!useCloud.getState().user
}
export async function modelPlan(draft: AutomationDraft, _project: Project | undefined, _issues: Issue[], _users: User[], _signal?: AbortSignal): Promise<{ items: AutomationDraft['items']; reply: string; initiative?: AutomationDraft['initiative'] }> {
  const key = useT.getState().workspaceId
  if (!isCloudKey(key)) throw new Error('AI planning is available in cloud workspaces only.')
  await saveNow(key)
  const cloud = useCloud.getState()
  if (cloud.status !== 'saved') throw new Error(cloud.message || 'Save the workspace before planning.')
  const revision = cloud.revisions[key] ?? 0
  const result = await aiPlan({ data: { workspaceId: key.slice(6), revision, draftId: draft.id } })
  return { items: [...draft.items, ...result.items], reply: result.reply, initiative: draft.initiative }
}
