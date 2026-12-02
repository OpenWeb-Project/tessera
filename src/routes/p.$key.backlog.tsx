import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { format } from "date-fns";
import { ChevronRight, GripVertical, Plus } from "lucide-react";
import { toast } from "sonner";
import { A, isDone, statusOf } from "@/lib/tessera/store";
import { useProject } from "@/components/tessera/useProject";
import { Avatar, Points, PriorityIcon, StatusPill, TypeIcon } from "@/components/tessera/primitives";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Issue, Sprint } from "@/lib/tessera/types";
import { seo } from "@/lib/tessera/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/p/$key/backlog")({
  head: () => seo("Backlog", "Plan sprints, rank issues and move work between sprints and the backlog."),
  component: Backlog,
});

function Backlog() {
  const { ws, project } = useProject();
  const [dragId, setDragId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [completing, setCompleting] = useState<Sprint | null>(null);
  if (!project) return null;
  const sprints = ws.sprints.filter((s) => s.projectId === project.id);
  const open = sprints.filter((s) => s.state !== "completed").sort((a, b) => (a.state === "active" ? -1 : b.state === "active" ? 1 : 0));
  const done = sprints.filter((s) => s.state === "completed");
  const items = (sid: string | null) => ws.issues.filter((i) => i.projectId === project.id && i.sprintId === sid && i.type !== "epic" && i.type !== "subtask").sort((a, b) => a.rank - b.rank);
  const drop = (sid: string | null, beforeId: string | null) => { if (dragId && dragId !== beforeId) A.moveInList(dragId, sid, beforeId); setDragId(null); };
  const hasActive = sprints.some((s) => s.state === "active");

  const group = (sid: string | null, sp?: Sprint) => {
    const list = items(sid);
    const pts = list.reduce((a, i) => a + (i.points ?? 0), 0);
    return (
      <section key={sid ?? "backlog"} className="panel overflow-hidden" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); drop(sid, null); }}>
        <header className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-2">
          {sp ? <SprintTitle sprint={sp} /> : <h2 className="text-[13px] font-medium">Backlog</h2>}
          {sp?.state === "active" && <span className="pill status-inprogress">Active</span>}
          {sp?.startDate && <span className="text-[11.5px] text-muted-foreground">{format(new Date(sp.startDate), "MMM d")} – {sp.endDate ? format(new Date(sp.endDate), "MMM d") : "?"}</span>}
          <span className="text-[11.5px] text-muted-foreground">{list.length} issues · {pts} pts</span>
          <span className="ml-auto flex gap-1.5">
            {sp?.state === "planned" && <button className="btn btn-outline h-6" disabled={hasActive || !list.length} title={hasActive ? "Complete the active sprint first" : !list.length ? "Add issues first" : ""}
              onClick={() => { if (A.startSprint(sp.id)) toast.success(`${sp.name} started`); }}>Start sprint</button>}
            {sp?.state === "active" && <button className="btn btn-outline h-6" onClick={() => setCompleting(sp)}>Complete sprint</button>}
          </span>
        </header>
        {sp && <GoalInput sprint={sp} />}
        <ul>
          {list.map((i) => <BacklogRow key={i.id} issue={i} sprints={open} onDragStart={() => setDragId(i.id)} onDrop={() => drop(sid, i.id)} dragging={dragId === i.id} />)}
          {list.length === 0 && <li className="px-3 py-4 text-center text-[12px] text-muted-foreground">{sp ? "Drag issues here to plan this sprint." : "Backlog is empty."}</li>}
        </ul>
        <QuickAdd projectId={project.id} sprintId={sid} />
      </section>
    );
  };

  return (
    <div className="space-y-3 p-4">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-[12px] text-muted-foreground">Drag rows to rank them or move them between sprints.</p>
        <button className="btn btn-outline" onClick={() => A.createSprint(project.id)}><Plus className="size-3.5" />Create sprint</button>
      </div>
      {open.map((s) => group(s.id, s))}
      {group(null)}
      {done.length > 0 && (
        <div>
          <button className="nav-row" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}><ChevronRight className={cn("size-3.5 transition-transform", showDone && "rotate-90")} />Completed sprints ({done.length})</button>
          {showDone && <div className="mt-1 space-y-1">{done.map((s) => {
            const l = ws.issues.filter((i) => i.sprintId === s.id);
            return <div key={s.id} className="panel flex items-center gap-3 px-3 py-2 text-[12.5px]"><span className="font-medium">{s.name}</span><span className="text-muted-foreground">{l.filter((i) => isDone(ws, i)).length}/{l.length} done</span>{s.completedAt && <span className="ml-auto text-muted-foreground">Completed {format(new Date(s.completedAt), "MMM d")}</span>}</div>;
          })}</div>}
        </div>
      )}
      {completing && <CompleteDialog sprint={completing} onClose={() => setCompleting(null)} />}
    </div>
  );
}

function SprintTitle({ sprint }: { sprint: Sprint }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(sprint.name);
  if (edit) return <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) A.updateSprint(sprint.id, { name: v.trim() }); setEdit(false); }}><input autoFocus aria-label="Sprint name" className="field h-6 w-44" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v.trim()) A.updateSprint(sprint.id, { name: v.trim() }); setEdit(false); }} /></form>;
  return <button className="text-[13px] font-medium hover:underline" title="Rename sprint" onClick={() => { setV(sprint.name); setEdit(true); }}>{sprint.name}</button>;
}
function GoalInput({ sprint }: { sprint: Sprint }) {
  return <input aria-label="Sprint goal" className="field field-ghost h-7 rounded-none border-0 border-b px-3 text-[12px]" placeholder="Add a sprint goal" defaultValue={sprint.goal} key={sprint.goal} onBlur={(e) => e.target.value !== sprint.goal && A.updateSprint(sprint.id, { goal: e.target.value })} />;
}

function BacklogRow({ issue, sprints, onDragStart, onDrop, dragging }: { issue: Issue; sprints: Sprint[]; onDragStart: () => void; onDrop: () => void; dragging: boolean }) {
  const { ws } = useProject();
  const st = statusOf(ws, issue);
  const epic = ws.issues.find((x) => x.id === issue.parentId);
  return (
    <li draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", issue.id); onDragStart(); }}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDrop(); }}
      className={cn("group flex h-9 items-center gap-2 border-b px-2 last:border-0 hover:bg-accent", dragging && "opacity-40")}>
      <GripVertical className="size-3.5 shrink-0 cursor-grab text-muted-foreground/60" />
      <TypeIcon type={issue.type} />
      <span className="w-14 shrink-0 text-[12px] text-muted-foreground">{issue.key}</span>
      <button className="min-w-0 flex-1 truncate text-left text-[13px] hover:underline" onClick={() => A.openIssue(issue.id)}>{issue.title}</button>
      {epic && <span className="hidden max-w-32 truncate rounded bg-type-epic/15 px-1.5 text-[10.5px] font-medium text-type-epic md:inline">{epic.title}</span>}
      <span className="hidden sm:inline"><StatusPill name={st.name} category={st.category} /></span>
      <Points value={issue.points} /><PriorityIcon priority={issue.priority} /><Avatar userId={issue.assigneeId} size={20} />
      <select aria-label={`Move ${issue.key} to sprint`} className="field h-6 w-24 px-1 text-[11.5px]" value={issue.sprintId ?? ""} onChange={(e) => A.moveInList(issue.id, e.target.value || null, null)}>
        <option value="">Backlog</option>{sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </li>
  );
}

function QuickAdd({ projectId, sprintId }: { projectId: string; sprintId: string | null }) {
  const [v, setV] = useState("");
  return (
    <form className="flex items-center gap-2 border-t px-2 py-1" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { A.createIssue({ projectId, type: "task", title: v.trim(), sprintId }); setV(""); } }}>
      <Plus className="size-3.5 text-muted-foreground" />
      <input aria-label="Quick add issue" className="field field-ghost h-7 flex-1" placeholder="Create issue — type a summary and press Enter" value={v} onChange={(e) => setV(e.target.value)} />
    </form>
  );
}

function CompleteDialog({ sprint, onClose }: { sprint: Sprint; onClose: () => void }) {
  const { ws } = useProject();
  const its = ws.issues.filter((i) => i.sprintId === sprint.id);
  const openN = its.filter((i) => !isDone(ws, i)).length;
  const targets = ws.sprints.filter((s) => s.projectId === sprint.projectId && s.state === "planned");
  const [target, setTarget] = useState(targets[0]?.id ?? "");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md rounded-xl">
        <DialogHeader><DialogTitle className="text-[15px]">Complete {sprint.name}</DialogTitle>
          <DialogDescription className="text-[13px]">{its.length - openN} issues done, {openN} still open.</DialogDescription></DialogHeader>
        {openN > 0 && <label className="block"><span className="mb-1 block text-[12px] text-muted-foreground">Move open issues to</span>
          <select className="field" value={target} onChange={(e) => setTarget(e.target.value)}>{targets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="">Backlog</option></select></label>}
        <div className="flex justify-end gap-2"><button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={() => { A.completeSprint(sprint.id, target || null); toast.success(`${sprint.name} completed`); onClose(); }}>Complete sprint</button></div>
      </DialogContent>
    </Dialog>
  );
}
