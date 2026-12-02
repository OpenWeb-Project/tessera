import { createFileRoute } from '@tanstack/react-router'
import { RecurringPage } from '@/components/tessera/planning/Recurring'
import { seo } from '@/lib/tessera/seo'
export const Route = createFileRoute('/automation/recurring')({
  head: () => seo('Recurring planning', 'Opt-in browser catch-up, weekly summaries and reviewed ticket or milestone suggestions.'),
  component: () => <div className="planning"><RecurringPage /></div>,
})