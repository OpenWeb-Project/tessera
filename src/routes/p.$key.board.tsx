import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { A, statusOf, useUserId, useWorkspacePeople } from "@/lib/tessera/store";
import { useProject } from "@/components/tessera/useProject";
import { Avatar, Empty, Points, PriorityIcon, TypeIcon } from "@/components/tessera/primitives";
import { seo } from "@/lib/tessera/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/p/$key/board")({
  head: () => seo("Board", "Sprint board: drag issues between workflow columns."),
  component: Board,
});

function Board() {
  const { ws, project } = useProject();
  const userId = useUserId();
  const people = useWorkspacePeople();
  const sprints = ws.sprints.filter((s) => s.projectId === project?.id && s.state !== "completed");
  const activeId = sprints.find((s) => s.state === "active")?.id;
  const [sprint, setSprint] = useState<string>(activeId ?? "all");
  const [assignees, setAssignees] = useState<string[]>([]);
  const [type, setType] = useState("");
  const [text, setText] = useState("");
  const [over, setOver] = useState<string | null>(null);
  const activeAssignees = assignees.filter((id) => people.some((person) => person.id === id));
  if (!project) return null;
  const issues = ws.issues
    .filter((i) => i.projectId === project.id && i.type !== "epic")
    .filter((i) => (sprint === "all" ? true : sprint === "backlog" ? !i.sprintId : i.sprintId === sprint))
    .filter((i) => !activeAssignees.length || activeAssignees.includes(i.assigneeId ?? "none"))
    .filter((i) => !type || i.type === type)
    .filter((i) => !text || `${i.key} ${i.title}`.toLowerCase().includes(text.toLowerCase()))
    .sort((a, b) => a.rank - b.rank);
  const cur = ws.sprints.find((s) => s.id === sprint);
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Sprint" className="field w-auto" value={sprint} onChange={(e) => setSprint(e.target.value)}>
          {sprints.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.state === "active" ? " (active)" : ""}
            </option>
          ))}
          <option value="all">All open sprints + backlog</option>
          <option value="backlog">Backlog only</option>
        </select>
        <input
          aria-label="Filter board"
          className="field w-40"
          placeholder="Filter…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex items-center -space-x-1" role="group" aria-label="Filter by assignee">
          {people.map((u) => (
            <button
              key={u.id}
              type="button"
              aria-pressed={assignees.includes(u.id)}
              title={u.name}
              onClick={() => setAssignees((a) => (a.includes(u.id) ? a.filter((x) => x !== u.id) : [...a, u.id]))}
              className={cn(
                "rounded-full ring-2 ring-background transition",
                assignees.includes(u.id) ? "z-10 ring-primary" : activeAssignees.length ? "opacity-50" : "",
              )}
            >
              <Avatar userId={u.id} size={22} />
            </button>
          ))}
        </div>
        <button
          type="button"
          className={cn(
            "btn btn-ghost h-6 px-2 text-[12px]",
            assignees.includes(userId) && assignees.length === 1 && "nav-row-active",
          )}
          onClick={() => setAssignees(assignees.length === 1 && assignees[0] === userId ? [] : [userId])}
        >
          Only my issues
        </button>
        <select aria-label="Type" className="field w-auto" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {["story", "task", "bug", "subtask"].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {(assignees.length > 0 || type || text) && (
          <button
            className="text-[12px] text-primary hover:underline"
            onClick={() => {
              setAssignees([]);
              setType("");
              setText("");
            }}
          >
            Clear filters
          </button>
        )}
        {cur?.goal && (
          <span className="ml-auto hidden truncate text-[12px] text-muted-foreground lg:inline">Goal: {cur.goal}</span>
        )}
      </div>
      {!sprints.length && sprint !== "all" && sprint !== "backlog" ? (
        <Empty title="No open sprints">Create and start a sprint from the backlog, or view all issues.</Empty>
      ) : null}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {project.statuses.map((st) => {
          const col = issues.filter((i) => i.statusId === st.id);
          return (
            <section
              key={st.id}
              aria-label={st.name}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(st.id);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData("text/plain");
                if (id) A.updateIssue(id, { statusId: st.id });
              }}
              className={cn(
                "flex min-w-[230px] flex-1 flex-col rounded-md border bg-muted/40 transition-colors",
                over === st.id && "border-primary bg-primary-soft",
              )}
            >
              <header className="flex h-9 items-center gap-2 px-2.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                {st.name}
                <span className="rounded bg-background px-1.5 text-[11px] font-medium">{col.length}</span>
                <button
                  className="ml-auto grid size-5 place-items-center rounded hover:bg-background"
                  aria-label={`Create issue in ${st.name}`}
                  onClick={() => A.openCreate({ projectId: project.id, statusId: st.id, sprintId: cur?.id ?? null })}
                >
                  <Plus className="size-3.5" />
                </button>
              </header>
              <div className="flex min-h-24 flex-col gap-1.5 px-1.5 pb-1.5">
                {col.map((i) => {
                  const epic = ws.issues.find((x) => x.id === i.parentId && x.type === "epic");
                  return (
                    <button
                      key={i.id}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", i.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onClick={() => A.openIssue(i.id)}
                      className="rounded-md border bg-card p-2.5 text-left shadow-[0_1px_0_var(--border)] hover:border-ring/40 focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
                    >
                      <p
                        className={cn(
                          "text-[13px] leading-snug",
                          statusOf(ws, i).category === "done" && "text-muted-foreground line-through",
                        )}
                      >
                        {i.title}
                      </p>
                      {epic && (
                        <span className="mt-1.5 inline-block max-w-full truncate rounded bg-type-epic/15 px-1.5 text-[10.5px] font-medium text-type-epic">
                          {epic.title}
                        </span>
                      )}
                      <div className="mt-2 flex items-center gap-1.5">
                        <TypeIcon type={i.type} size={14} />
                        <span className="text-[11.5px] text-muted-foreground">{i.key}</span>
                        <span className="ml-auto flex items-center gap-1">
                          <PriorityIcon priority={i.priority} />
                          <Points value={i.points} />
                          <Avatar userId={i.assigneeId} size={20} />
                        </span>
                      </div>
                    </button>
                  );
                })}
                {col.length === 0 && (
                  <p className="py-6 text-center text-[11.5px] text-muted-foreground">Drop issues here</p>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <p className="text-[11.5px] text-muted-foreground">
        Tip: drag a card to change its status. Change status with the side panel on touch devices.
      </p>
    </div>
  );
}
