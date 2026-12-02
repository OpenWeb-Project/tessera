import { createFileRoute } from "@tanstack/react-router";
import { IssueSearch } from "@/components/tessera/IssueSearch";
import { PageHeader } from "@/components/tessera/primitives";
import { seo } from "@/lib/tessera/seo";

export const Route = createFileRoute("/search")({
  head: () => seo("Issue search", "Search issues with free text and structured filters, then save them."),
  component: () => (<div><PageHeader title="Issue search" sub="Free text plus field = value filters" /><IssueSearch initial="statusCategory != done ORDER BY updated DESC" /></div>),
});
