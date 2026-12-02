import { useParams } from "@tanstack/react-router";
import { useWs } from "@/lib/tessera/store";

export function useProject() {
  const { key } = useParams({ strict: false }) as { key?: string };
  const ws = useWs();
  return { ws, project: ws.projects.find((p) => p.key === key) };
}
