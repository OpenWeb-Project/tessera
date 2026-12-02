import { createFileRoute } from '@tanstack/react-router'
import { SourcesPage } from '@/components/tessera/planning/Sources'
import { seo } from '@/lib/tessera/seo'
export const Route = createFileRoute('/automation/sources')({
  validateSearch: (search: Record<string, unknown>): { source?: string | undefined } => ({ source: typeof search['source'] === 'string' ? search['source'] : undefined }),
  head: () => seo('Sources', 'Import, search and review workspace source snapshots for Tessera planning.'),
  component: () => <div className="planning"><SourcesPage /></div>,
})