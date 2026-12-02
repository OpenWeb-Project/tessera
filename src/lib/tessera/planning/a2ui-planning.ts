export const planningCatalog = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json'
const surfaceId = 'initiative-next-steps'

export type PlanningAction = 'publishInitiative' | 'suggestWork' | 'openWork' | 'keepReviewing'
type Binding = { '@path': '/message' }
type Component =
  | { id: string; component: 'Column'; children: string[] }
  | { id: string; component: 'Text'; text: string | Binding }
  | { id: string; component: 'Button'; child: string; variant?: 'primary' | undefined; action: { event: { name: PlanningAction } } }
export type PlanningMessage = (
  | { createSurface: { surfaceId: string; catalogId: typeof planningCatalog } }
  | { updateComponents: { surfaceId: string; components: Component[] } }
  | { updateDataModel: { surfaceId: string; path: '/message'; value: string } }
) & { version: '1.0' }
export interface PlanningEvent {
  version: '1.0'
  action: { name: PlanningAction; surfaceId: string; sourceComponentId: string; timestamp: string }
}

export function planningMessages(state: 'draft' | 'published' | 'suggested' | 'complete', score: string): PlanningMessage[] {
  const buttons: { name: PlanningAction; label: string }[] = state === 'draft'
    ? [{ name: 'publishInitiative', label: 'Publish initiative' }, { name: 'keepReviewing', label: 'Keep reviewing' }]
    : state === 'published' ? [{ name: 'suggestWork', label: 'Yes, suggest work items' }, { name: 'keepReviewing', label: 'Not yet' }]
      : state === 'suggested' ? [{ name: 'openWork', label: 'Review work items' }] : []
  const message = state === 'draft' ? `Readiness ${score}. Review the documents before publishing the initiative.`
    : state === 'published' ? `Your plan has a readiness score of ${score}. Want me to suggest work items?`
      : state === 'suggested' ? 'Select the work items you want to add to your project.'
        : 'Approved work items are ready in your project.'
  const components: Component[] = [
    { id: 'root', component: 'Column', children: ['message', ...buttons.map(button => button.name)] },
    { id: 'message', component: 'Text', text: { '@path': '/message' } },
  ]
  for (const [index, button] of buttons.entries()) {
    const label = `${button.name}-label`
    components.push(
      { id: label, component: 'Text', text: button.label },
      { id: button.name, component: 'Button', child: label, variant: index === 0 ? 'primary' : undefined, action: { event: { name: button.name } } },
    )
  }
  return [
    { version: '1.0', createSurface: { surfaceId, catalogId: planningCatalog } },
    { version: '1.0', updateComponents: { surfaceId, components } },
    { version: '1.0', updateDataModel: { surfaceId, path: '/message', value: message } },
  ]
}

// This renderer handles Tessera’s host-generated subset of the A2UI Basic Catalog.
export function readPlanningSurface(messages: PlanningMessage[]) {
  let id: string | undefined
  let message = ''
  const nodes = new Map<string, Component>()
  for (const entry of messages) {
    if (entry.version !== '1.0') continue
    if ('createSurface' in entry && entry.createSurface.catalogId === planningCatalog && !id) id = entry.createSurface.surfaceId
    if ('updateComponents' in entry && id && entry.updateComponents.surfaceId === id) {
      for (const node of entry.updateComponents.components.slice(0, 24)) nodes.set(node.id, node)
    }
    if ('updateDataModel' in entry && id && entry.updateDataModel.surfaceId === id && entry.updateDataModel.path === '/message') {
      message = entry.updateDataModel.value
    }
  }
  const root = nodes.get('root')
  if (!id || root?.component !== 'Column') return null
  const resolve = (node: Component | undefined) => node?.component === 'Text'
    ? typeof node.text === 'string' ? node.text : node.text['@path'] === '/message' ? message : ''
    : ''
  return {
    id,
    entries: root.children.slice(0, 10).flatMap<{ key: string; text: string; button?: Extract<Component, { component: 'Button' }> | undefined }>(key => {
      const node = nodes.get(key)
      if (node?.component === 'Text') return [{ key, text: resolve(node), button: undefined }]
      if (node?.component === 'Button') return [{ key, text: resolve(nodes.get(node.child)), button: node }]
      return []
    }),
  }
}
