import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { Plus, Star } from "lucide-react";
import { A, useWs } from "@/lib/tessera/store";
import { Empty } from "@/components/tessera/primitives";
import { cn } from "@/lib/utils";
import { seo } from "@/lib/tessera/seo";

export const Route = createFileRoute("/p/$key")({
  head: ({ params }) => seo(`${params.key} project`, `Project ${params.key}: board, backlog, timeline and reports in Tessera.`),
  component: ProjectLayout,
});

const TABS = [
  { to: "/p/$key/board", label: "Board", seg: "board" }, { to: "/p/$key/backlog", label: "Backlog", seg: "backlog" },
  { to: "/p/$key/timeline", label: "Timeline", seg: "timeline" }, { to: "/p/$key/reports", label: "Reports", seg: "reports" },
  { to: "/p/$key/issues", label: "All issues", seg: "issues" }, { to: "/p/$key/settings", label: "Settings", seg: "settings" },
] as const;

function ProjectLayout() {
  const { key } = Route.useParams();
  const ws = useWs();
  const p = ws.projects.find((x) => x.key === key);
  const seg = useRouterState({ select: (r) => r.location.pathname.split("/")[3] });
  if (!p) return <Empty title={`Project ${key} not found`}>It isn't in this workspace. <Link to="/projects" className="text-primary hover:underline">See all projects</Link></Empty>;
  const starred = ws.stars.some((s) => s.id === p.id);
  return (
    <div className="flex min-h-full flex-col">
      <div className="border-b px-5 pt-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-6 shrink-0 place-items-center rounded-md text-[10px] font-bold text-on-color" style={{ background: p.color }}>{p.key.slice(0, 2)}</span>
          <h1 className="min-w-0 flex-1 truncate text-[20px] font-medium tracking-tight">{p.name}</h1>
          <button className="btn btn-ghost btn-icon" aria-label={starred ? "Unstar project" : "Star project"} onClick={() => A.toggleStar("project", p.id)}><Star className={cn("size-4", starred && "fill-warning text-warning")} /></button>
          <button className="btn btn-primary" onClick={() => A.openCreate({ projectId: p.id })}><Plus className="size-3.5" /><span className="hidden sm:inline">Issue</span></button>
        </div>
        <nav className="-mb-px mt-2 flex gap-1 overflow-x-auto" aria-label="Project views">
          {TABS.map((t) => (
            <Link key={t.seg} to={t.to} params={{ key }} className={cn("shrink-0 border-b-2 px-2 pb-2 text-[13px]", seg === t.seg ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{t.label}</Link>
          ))}
        </nav>
      </div>
      <div className="min-w-0 flex-1"><Outlet /></div>
    </div>
  );
}
