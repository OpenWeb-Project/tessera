import { useEffect, useState } from 'react'
import { CornerDownLeft, X } from 'lucide-react'
import { Btn } from './ui'
import { readPlanningSurface, type PlanningAction, type PlanningEvent, type PlanningMessage } from '@/lib/tessera/planning/a2ui-planning'

const hints: Record<PlanningAction, string> = {
  publishInitiative: 'Publish the requirements and technical plan as pages in your space.',
  suggestWork: 'Edit and review them before adding them to your project.',
  openWork: 'Pick the items to add to your project.',
  keepReviewing: 'Continue working on the documents.',
}

export function PlanningSurface({ messages, busy, onAction }: {
  messages: PlanningMessage[]; busy: boolean; onAction: (message: PlanningEvent) => void
}) {
  const surface = readPlanningSurface(messages)
  const [hidden, setHidden] = useState(false)
  const message = surface?.entries[0]?.text
  useEffect(() => setHidden(false), [message])
  const choices = surface?.entries.filter(entry => entry.button) ?? []
  const choose = (button: NonNullable<(typeof choices)[number]['button']>) => {
    if (!surface || busy) return
    if (button.action.event.name === 'keepReviewing') setHidden(true)
    onAction({ version: '1.0', action: { name: button.action.event.name, surfaceId: surface.id, sourceComponentId: button.id, timestamp: new Date().toISOString() } })
  }
  useEffect(() => {
    if (hidden || !choices.length) return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.metaKey || event.ctrlKey || event.altKey || target?.closest('input, textarea, select, [contenteditable="true"]')) return
      const button = choices[Number(event.key) - 1]?.button
      if (button) { event.preventDefault(); choose(button) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!surface) return null
  if (hidden) return <Btn size="sm" variant="ghost" onClick={() => setHidden(false)}>Show next steps</Btn>
  return <div role="group" aria-label="Initiative next steps" className="rounded-md border border-border bg-background">
    <div className="flex items-start justify-between gap-2 px-3 pt-3">
      <p className="text-[13px] font-medium">{message}</p>
      {!!choices.length && <button type="button" aria-label="Hide next steps" className="rounded p-0.5 text-muted-foreground hover:bg-accent" onClick={() => setHidden(true)}><X size={14} /></button>}
    </div>
    {choices.length > 0 && <ol className="space-y-1 p-2">
      {choices.map(({ key, text, button }, index) => button && <li key={key}>
        <button type="button" disabled={busy} onClick={() => choose(button)}
          className="group flex w-full items-start gap-2.5 rounded-md px-2 py-2 text-left hover:bg-accent focus-visible:bg-accent disabled:opacity-50">
          <kbd className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded border border-border text-[11px] text-muted-foreground">{index + 1}</kbd>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium">{text}</span>
            <span className="block text-xs text-muted-foreground">{hints[button.action.event.name]}</span>
          </span>
          {index === 0 && <CornerDownLeft size={13} className="mt-1 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />}
        </button>
      </li>)}
    </ol>}
    {!choices.length && <div className="h-3" />}
  </div>
}
