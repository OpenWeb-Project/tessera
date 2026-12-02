import { createFileRoute } from "@tanstack/react-router";
import { IssueSearch } from "@/components/tessera/IssueSearch";
import { seo } from "@/lib/tessera/seo";

export const Route = createFileRoute("/p/$key/issues")({
  head: () => seo("All issues", "Every issue in this project, sortable and filterable."),
  component: () => { const { key } = Route.useParams(); return <IssueSearch key={key} initial="" lockedProject={key} />; },
});
