import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { FilePlus, Plus } from "lucide-react";
import { A, isDone, useUserId, useWs, userById } from "@/lib/tessera/store";
import { Avatar, Empty, SectionTitle } from "@/components/tessera/primitives";
import { IssueRow } from "@/components/tessera/IssueRow";
import { seo } from "@/lib/tessera/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => seo("Home", "Your assigned issues, active sprints, recent pages and team activity."),
  component: HomePage,
});

function HomePage() {
  const ws = useWs();
  const userId = useUserId();
  const me = userById(userId);
  const navigate = useNavigate();
  const [tab, setTab] = useState<"assigned" | "watching" | "reported">("assigned");
  const work = ws.issues.filter((i) => i.type !== "epic");
  const assigned = work.filter((i) => i.assigneeId === userId && !isDone(ws, i));
  const points = assigned.reduce((s, i) => s + (i.points ?? 0), 0);
  const finished = work.filter((i) => i.assigneeId === userId && isDone(ws, i)).length;
  const list = useMemo(() => {
    const l = tab === "assigned" ? assigned : tab === "watching" ? ws.issues.filter((i) => i.watchers.includes(userId)) : ws.issues.filter((i) => i.reporterId === userId);
    return [...l].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 25);
  }, [tab, ws, userId]); // eslint-disable-line react-hooks/exhaustive-deps
  const active = ws.sprints.filter((s) => s.state === "active");
  const pages = ws.pages.filter((p) => !p.archived).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstSpace = ws.spaces[0];

  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <div className="min-w-0 flex-1 space-y-6 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-muted-foreground">{format(new Date(), "EEEE, MMMM d")}</p>
            <h1 className="text-[20px] font-medium tracking-tight">{greet}, {me?.name.split(" ")[0]}</h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">{assigned.length} open issues assigned · {points} points · {finished} finished</p>
          </div>
          {firstSpace && <button type="button" className="btn btn-outline" onClick={() => { const id = A.createPage(firstSpace.id, firstSpace.homePageId); void navigate({ to: "/s/$key/$pageId", params: { key: firstSpace.key, pageId: id } }); }}><FilePlus className="size-3.5" />New page</button>}
          <button type="button" className="btn btn-primary" onClick={() => A.openCreate({})}><Plus className="size-3.5" />New issue</button>
        </div>

        <section>
          <div role="tablist" className="mb-2 flex gap-1 border-b">
            {([["assigned", "Assigned to me"], ["watching", "Watching"], ["reported", "Reported by me"]] as const).map(([id, l]) => (
              <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)}
                className={cn("-mb-px border-b-2 px-2 pb-1.5 text-[13px]", tab === id ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>{l}</button>
            ))}
          </div>
          <div className="panel overflow-hidden">
            {list.length ? list.map((i) => <IssueRow key={i.id} issue={i} showAssignee={tab !== "assigned"} />) : <Empty title="Nothing here yet">Issues will show up as you're assigned, watch or report them.</Empty>}
          </div>
        </section>

        <section>
          <SectionTitle>Active sprints</SectionTitle>
          {active.length === 0 ? <div className="panel"><Empty title="No active sprints">Start one from a project backlog.</Empty></div> : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {active.map((s) => {
                const p = ws.projects.find((x) => x.id === s.projectId);
                const its = ws.issues.filter((i) => i.sprintId === s.id);
                const tot = its.reduce((a, i) => a + (i.points ?? 0), 0);
                const done = its.filter((i) => isDone(ws, i)).reduce((a, i) => a + (i.points ?? 0), 0);
                const pct = tot ? Math.round((done / tot) * 100) : 0;
                return p ? (
                  <Link key={s.id} to="/p/$key/board" params={{ key: p.key }} className="panel block p-3 hover:border-ring/40">
                    <div className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: p.color }} /><span className="truncate text-[13px] font-medium">{s.name}</span></div>
                    <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{s.goal || p.name}</p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground"><span>{done}/{tot} pts · {its.length} issues</span>{s.endDate && <span>Ends {format(new Date(s.endDate), "MMM d")}</span>}</div>
                  </Link>
                ) : null;
              })}
            </div>
          )}
        </section>

        <section>
          <SectionTitle>Recently updated pages</SectionTitle>
          <div className="panel overflow-hidden">
            {pages.length === 0 && <Empty title="No pages yet" />}
            {pages.map((pg) => {
              const sp = ws.spaces.find((s) => s.id === pg.spaceId);
              return sp ? (
                <Link key={pg.id} to="/s/$key/$pageId" params={{ key: sp.key, pageId: pg.id }} className="flex h-9 items-center gap-2.5 border-b px-3 last:border-0 hover:bg-accent">
                  <span>{pg.emoji}</span><span className="min-w-0 flex-1 truncate text-[13px]">{pg.title}</span>
                  <span className="hidden text-[12px] text-muted-foreground sm:inline">{sp.name}</span>
                  <span className="text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(pg.updatedAt))} ago</span>
                </Link>
              ) : null;
            })}
          </div>
        </section>
      </div>

      <aside className="w-full shrink-0 border-t p-4 lg:w-[300px] lg:border-l lg:border-t-0">
        <SectionTitle>Activity</SectionTitle>
        {ws.activity.length === 0 && <p className="text-[12px] text-muted-foreground">No activity yet.</p>}
        <ul className="space-y-3">
          {ws.activity.slice(0, 25).map((a) => (
            <li key={a.id} className="flex gap-2 text-[12px]">
              <Avatar userId={a.actorId} size={20} />
              <div className="min-w-0">
                <span className="font-medium">{userById(a.actorId)?.name.split(" ")[0]}</span> <span className="text-muted-foreground">{a.verb}</span>{" "}
                {a.kind === "issue" && ws.issues.some((i) => i.id === a.ref) ? <button type="button" className="text-left hover:text-primary" onClick={() => A.openIssue(a.ref)}>{a.label}</button> : <span>{a.label}</span>}
                <div className="text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(a.at))} ago</div>
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
