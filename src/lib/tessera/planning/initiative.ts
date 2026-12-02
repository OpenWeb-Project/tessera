import { matchingIssue, newPlanItem, normalizedWorkTitle, validDate, type AutomationDraft, type PlanItem, type PlanSource } from './automation'
import type { Issue } from './types'

export const initiativeStarters = {
  feature: { label: 'Plan a feature', hint: 'Define the experience, implementation, and release checks.' },
  technical: { label: 'Plan a technical project', hint: 'Map the affected systems, dependencies, and rollout.' },
  reliability: { label: 'Plan reliability work', hint: 'Set a target, propose safeguards, and verify recovery.' },
} as const
export type InitiativeStarter = keyof typeof initiativeStarters
export interface InitiativeDraft {
  starter: InitiativeStarter
  name: string
  requirements: string
  technical: string
  repository: string
  path: string
  workSuggested: boolean
  artifactIds?: { requirements: string; technical: string } | undefined
}

export const workPhases = ['Define', 'Deliver', 'Validate'] as const

const outlines = {
  feature: {
    acceptance: 'Confirm the primary user flow and its expected states.\nVerify accessibility and project-specific acceptance criteria before release.',
    technical: 'Identify the existing product surfaces and data contracts affected by the feature.\nPrototype the highest-risk step, then integrate the reviewed flow.\nVerify empty, loading, error, and successful states before rollout.',
    stages: ['Confirm requirements and acceptance criteria', 'Implement the approved feature', 'Verify the user flow and release readiness'],
  },
  technical: {
    acceptance: 'Confirm affected consumers and compatibility requirements.\nValidate migration, rollback, and ownership before rollout.',
    technical: 'Map current owners, dependencies, and integration boundaries.\nAgree on contracts and a migration or rollout sequence before implementation.\nVerify compatibility, operational signals, and rollback.',
    stages: ['Map interfaces and dependencies', 'Implement the agreed technical changes', 'Verify migration and rollback'],
  },
  reliability: {
    acceptance: 'Agree on the reliability signal, baseline, and target.\nVerify alerting and the recovery path against the agreed scenarios.',
    technical: 'Identify failure modes and inspect the affected service boundaries.\nPropose instrumentation and safeguards based on observed signals.\nRun controlled verification and document the recovery steps.',
    stages: ['Establish baseline and failure scenarios', 'Implement safeguards and observability', 'Verify reliability targets and recovery'],
  },
} satisfies Record<InitiativeStarter, { acceptance: string; technical: string; stages: string[] }>

export function draftInitiative(starter: InitiativeStarter, brief: string, sources: PlanSource[]): InitiativeDraft {
  const context = brief.trim() || sources.find(source => source.text)?.text.trim() || ''
  const first = context.split(/\r?\n/).find(line => line.trim()) ?? ''
  const quoted = first.match(/['“‘"]([^'’”"]{3,100})['’”"]/)
  const objective = first.replace(/^\s*#+\s*/, '').replace(/^(?:please\s+)?(?:make |draft |create )?(?:a )?plan (?:for |to )?/i, '').replace(/[.!?]$/, '')
  const name = (quoted?.[1] || objective.slice(0, 120) || initiativeStarters[starter].label).trim()
  const details = outlines[starter]
  return {
    starter, name,
    requirements: [context.slice(0, 8000), 'Acceptance criteria', details.acceptance].filter(Boolean).join('\n\n'),
    technical: ['Technical approach', details.technical, 'Open decisions', 'Confirm repository scope, owners, dependencies, and rollout constraints with the project team.'].join('\n\n'),
    repository: '', path: '', workSuggested: false,
  }
}

export function readiness(draft: AutomationDraft) {
  const initiative = draft.initiative
  if (!initiative) return []
  return [
    { label: 'Initiative named', met: !!initiative.name.trim() },
    { label: 'Requirements drafted', met: !!initiative.requirements.trim() },
    { label: 'Technical approach drafted', met: !!initiative.technical.trim() },
    { label: 'Supporting evidence attached', met: draft.sources.some(source => source.kind !== 'message') },
    { label: 'Repository identified', met: !!initiative.repository.trim() },
  ]
}

export function itemPhase(item: PlanItem) {
  return item.phase ?? (item.kind === 'milestone' ? 1 : 2)
}

export const initiativeStageTitles = (starter: InitiativeStarter) => outlines[starter].stages

export function suggestInitiativeWork(draft: AutomationDraft, issues: Issue[]) {
  const initiative = draft.initiative
  if (!initiative) return []
  const items = draft.items.filter(item => item.kind !== 'page')
  const stages = initiativeStageTitles(initiative.starter)
  const sourceIds = draft.sources.slice(0, 8).map(source => source.id)
  const essentials = stages.map((stage, index) => {
    const phase = (index + 1) as 1 | 2 | 3
    const title = `${stage} · ${initiative.name}`.slice(0, 160)
    return {
      ...newPlanItem('ticket', title, index === 0
        ? `Confirm the goal, scope, and acceptance criteria for ${initiative.name}. Record unresolved decisions before delivery.`
        : index === 1
          ? `Deliver the reviewed requirements for ${initiative.name}. Follow the technical plan and record any changes to the agreed approach.`
          : `Run the agreed checks for ${initiative.name}. Record the outcome and any remaining risks before handoff.`, sourceIds),
      selected: false, phase,
    }
  })
  const titles = new Set(items.map(item => normalizedWorkTitle(item.title)))
  const additions = essentials.filter(item => !items.some(candidate => itemPhase(candidate) === item.phase)
    && !titles.has(normalizedWorkTitle(item.title)) && !matchingIssue(item, issues, draft.projectId)).slice(0, 40 - items.length)
  return [...items, ...additions.map(item => ({
    ...item, blockedBy: [...items, ...additions].find(candidate => itemPhase(candidate) === item.phase - 1)?.id,
  }))]
}

export function selectableWork(item: PlanItem) {
  return item.kind !== 'page' && !!item.title.trim() && (item.kind !== 'milestone'
    || !!(item.startDate && item.dueDate && validDate(item.startDate) && validDate(item.dueDate) && item.startDate <= item.dueDate))
}
