import { createFileRoute } from "@tanstack/react-router";
import { useWs } from "@/lib/tessera/store";
import { IssueDetail } from "@/components/tessera/IssueDetail";
import { Empty } from "@/components/tessera/primitives";
import { seo } from '@/lib/tessera/seo';

export const Route = createFileRoute("/issue/$key")({
  head: ({ params }) => seo(params.key, `Issue ${params.key} details, comments and history in Tessera.`),
  component: IssuePage,
});
function IssuePage() {
  const { key } = Route.useParams();
  const ws = useWs();
  const issue = ws.issues.find((i) => i.key.toLowerCase() === key.toLowerCase());
  if (!issue) return <Empty title={`${key} not found`}>It doesn't exist in this workspace.</Empty>;
  return <div className="h-full"><IssueDetail issueId={issue.id} variant="page" /></div>;
}
