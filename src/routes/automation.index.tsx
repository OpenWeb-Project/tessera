import { createFileRoute } from '@tanstack/react-router'
import { AutomationPage } from '@/components/tessera/planning/Automation'
import { seo } from '@/lib/tessera/seo'
export const Route = createFileRoute('/automation/')({
  validateSearch: (search: Record<string, unknown>): { source?: string | undefined } => ({ source: typeof search['source'] === 'string' ? search['source'] : undefined }),
  head: () => seo('Automation', 'Review local deterministic plans, initiative documents and selected work in your Tessera workspace.'),
  component: () => <div className="planning"><AutomationPage /></div>,
})