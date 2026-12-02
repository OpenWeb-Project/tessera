import { createFileRoute } from "@tanstack/react-router";
import { isDone, userById } from "@/lib/tessera/store";
import { USERS } from "@/lib/tessera/seed";
import { useProject } from "@/components/tessera/useProject";
import { Avatar, Empty, SectionTitle } from "@/components/tessera/primitives";
import { seo } from "@/lib/tessera/seo";

export const Route = createFileRoute("/p/$key/reports")({
  head: () => seo("Reports", "Status and assignee distribution plus sprint completion, computed from live issues."),
  component: Reports,
});

function Bar({ label, value, max, sub, cls = "bg-primary" }: { label: React.ReactNode; value: number; max: number; sub?: string; cls?: string }) {
  return (
    <div className="grid grid-cols-[130px_1fr_64px] items-center gap-2 py-1 text-[12.5px]">
      <div className="flex min-w-0 items-center gap-1.5 truncate">{label}</div>
      <div className="h-2.5 overflow-hidden rounded-sm bg-muted"><div className={`h-full ${cls}`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div>
      <div className="text-right text-muted-foreground">{value}{sub}</div>
    </div>
  );
}

function Reports() {
  const { ws, project } = useProject();
  if (!project) return null;
  const issues = ws.issues.filter((i) => i.projectId === project.id && i.type !== "epic");
  if (!issues.length) return <Empty title="No data yet">Reports fill in as issues are created.</Empty>;
  const byStatus = project.statuses.map((s) => ({ s, n: issues.filter((i) => i.statusId === s.id).length }));
  const maxS = Math.max(...byStatus.map((x) => x.n));
  const open = issues.filter((i) => !isDone(ws, i));
  const byUser = [...USERS.map((u) => u.id), null].map((id) => ({ id, n: open.filter((i) => i.assigneeId === id).length, pts: open.filter((i) => i.assigneeId === id).reduce((a, i) => a + (i.points ?? 0), 0) })).filter((x) => x.n);
  const maxU = Math.max(1, ...byUser.map((x) => x.pts));
  const sprints = ws.sprints.filter((s) => s.projectId === project.id && s.state !== "planned");
  const sprintData = sprints.map((s) => {
    const its = ws.issues.filter((i) => i.sprintId === s.id);
    return { s, total: its.reduce((a, i) => a + (i.points ?? 0), 0), done: its.filter((i) => isDone(ws, i)).reduce((a, i) => a + (i.points ?? 0), 0) };
  });
  const maxSp = Math.max(1, ...sprintData.map((x) => x.total));
  const doneN = issues.length - open.length;
  return (
    <div className="grid gap-4 p-4 lg:grid-cols-2">
      <div className="grid grid-cols-3 gap-3 lg:col-span-2">
        {[["Issues", issues.length], ["Open", open.length], ["Done", `${Math.round((doneN / issues.length) * 100)}%`]].map(([l, v]) => (
          <div key={String(l)} className="panel p-3"><p className="text-[11.5px] text-muted-foreground">{l}</p><p className="text-[20px] font-medium">{v}</p></div>
        ))}
      </div>
      <section className="panel p-4"><SectionTitle>Status distribution</SectionTitle>
        {byStatus.map(({ s, n }) => <Bar key={s.id} label={s.name} value={n} max={maxS} cls={s.category === "done" ? "bg-success" : s.category === "inprogress" ? "bg-primary" : "bg-muted-foreground/50"} />)}
      </section>
      <section className="panel p-4"><SectionTitle>Open work by assignee (points)</SectionTitle>
        {byUser.map((u) => <Bar key={u.id ?? "none"} label={<><Avatar userId={u.id} size={16} /><span className="truncate">{u.id ? userById(u.id)?.name.split(" ")[0] : "Unassigned"}</span></>} value={u.pts} max={maxU} sub={` · ${u.n}`} cls="bg-chart-2" />)}
      </section>
      <section className="panel p-4 lg:col-span-2"><SectionTitle>Sprint completion (points done / committed)</SectionTitle>
        {sprintData.length === 0 ? <p className="text-[12px] text-muted-foreground">No started sprints yet.</p> : sprintData.map(({ s, total, done }) => (
          <div key={s.id} className="grid grid-cols-[130px_1fr_80px] items-center gap-2 py-1 text-[12.5px]">
            <span className="truncate">{s.name}{s.state === "active" ? " ·  active" : ""}</span>
            <div className="relative h-3 overflow-hidden rounded-sm bg-muted" style={{ width: `${(total / maxSp) * 100}%` }}><div className="h-full bg-success" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
            <span className="text-right text-muted-foreground">{done}/{total}</span>
          </div>
        ))}
        <p className="mt-2 text-[11.5px] text-muted-foreground">Calculated from current issue status; moving issues updates this immediately.</p>
      </section>
    </div>
  );
}
