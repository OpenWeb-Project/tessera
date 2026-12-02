import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useWs } from "@/lib/tessera/store";
import { Empty } from "@/components/tessera/primitives";
import { seo } from '@/lib/tessera/seo';

export const Route = createFileRoute("/s/$key/")({
  head: ({ params }) => seo(`${params.key} space`, `Documentation space ${params.key} in Tessera.`),
  component: SpaceIndex,
});
function SpaceIndex() {
  const { key } = Route.useParams();
  const ws = useWs();
  const sp = ws.spaces.find((s) => s.key === key);
  if (!sp) return <Empty title={`Space ${key} not found`}>It isn't in this workspace.</Empty>;
  return <Navigate to="/s/$key/$pageId" params={{ key, pageId: sp.homePageId }} replace />;
}
