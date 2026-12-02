import { createFileRoute } from '@tanstack/react-router'
import { KnowledgePage } from '@/components/tessera/Knowledge'
import { seo } from '@/lib/tessera/seo'
export const Route = createFileRoute('/knowledge')({
  head: () => seo('Knowledge', 'Search the team knowledge vault, manage planner memory and explore how issues, docs and sources connect.'),
  component: KnowledgePage,
})
