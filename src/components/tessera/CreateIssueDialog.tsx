import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { A, PRIORITIES, TYPES, useT, useUserId, useWorkspacePeople, useWs } from "@/lib/tessera/store";
import type { IssueType, Priority } from "@/lib/tessera/types";

export function CreateIssueDialog() {
  const ctx = useT((s) => s.create);
  const ws = useWs();
  const userId = useUserId();
  const people = useWorkspacePeople();
  const navigate = useNavigate();
  const [projectId, setProjectId] = useState("");
  const [type, setType] = useState<IssueType>("task");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [statusId, setStatusId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [points, setPoints] = useState("");
  const [sprintId, setSprintId] = useState("");
  const [parentId, setParentId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!ctx) return;
    const pid = ctx.projectId ?? ws.issues.find((i) => i.id === ctx.parentId)?.projectId ?? ws.projects[0]?.id ?? "";
    setProjectId(pid);
    setType(ctx.type ?? (ctx.parentId ? "subtask" : "task"));
    setTitle("");
    setDesc("");
    setStatusId(ctx.statusId ?? "");
    setAssigneeId("");
    setPriority("medium");
    setPoints("");
    setSprintId(ctx.sprintId ?? "");
    setParentId(ctx.parentId ?? "");
    setDueDate("");
    setMore(false);
  }, [ctx]); // eslint-disable-line react-hooks/exhaustive-deps

  const project = ws.projects.find((p) => p.id === projectId);
  const parents = ws.issues.filter(
    (i) =>
      i.projectId === projectId && (type === "subtask" ? i.type !== "subtask" && i.type !== "epic" : i.type === "epic"),
  );
  const sprints = ws.sprints.filter((s) => s.projectId === projectId && s.state !== "completed");

  const submit = (again: boolean) => {
    if (!project || !title.trim()) return;
    if (type === "subtask" && !parentId) {
      toast.error("Subtasks need a parent issue");
      return;
    }
    const res = A.createIssue({
      projectId,
      type,
      title: title.trim(),
      description: desc.trim()
        ? desc
            .trim()
            .split(/\n+/)
            .map((l) => `<p>${l.replace(/</g, "&lt;")}</p>`)
            .join("")
        : "",
      statusId: statusId || project.statuses[0]!.id,
      assigneeId: assigneeId || null,
      priority,
      points: points === "" ? null : Number(points),
      sprintId: type === "epic" ? null : sprintId || null,
      parentId: type === "epic" ? null : parentId || null,
      dueDate: dueDate || null,
    });
    toast.success(`Created ${res.key}`, { action: { label: "Open", onClick: () => A.openIssue(res.id) } });
    if (again) {
      setTitle("");
      setDesc("");
    } else A.closeCreate();
  };

  if (!ctx) return null;
  if (!ws.projects.length) {
    return (
      <Dialog open onOpenChange={(o) => !o && A.closeCreate()}>
        <DialogContent className="max-w-sm rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Create a project first</DialogTitle>
            <DialogDescription>Issues belong to a project.</DialogDescription>
          </DialogHeader>
          <button
            className="btn btn-primary"
            onClick={() => {
              A.closeCreate();
              void navigate({ to: "/projects" });
            }}
          >
            Go to projects
          </button>
        </DialogContent>
      </Dialog>
    );
  }
  const L = ({ children }: { children: string }) => (
    <span className="mb-1 block text-[12px] font-medium text-muted-foreground">{children}</span>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && A.closeCreate()}>
      <DialogContent className="max-h-[90vh] max-w-lg gap-3 overflow-y-auto rounded-xl p-5">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-semibold">Create issue</DialogTitle>
          <DialogDescription className="sr-only">New issue details</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <label>
              <L>Project</L>
              <select
                className="field"
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setSprintId("");
                  setParentId("");
                  setStatusId("");
                }}
              >
                {ws.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.key})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <L>Type</L>
              <select className="field" value={type} onChange={(e) => setType(e.target.value as IssueType)}>
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t === "subtask" ? "Subtask" : t[0]!.toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <L>Summary</L>
            <input
              autoFocus
              required
              className="field h-8"
              placeholder="What needs to be done?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="block">
            <L>Description</L>
            <textarea
              className="field h-auto min-h-[72px] py-1.5"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </label>
          {type !== "epic" && (
            <label className="block">
              <L>{type === "subtask" ? "Parent issue" : "Epic"}</L>
              <select
                className="field"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                required={type === "subtask"}
              >
                <option value="">{type === "subtask" ? "Choose parent…" : "None"}</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.key} {p.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label>
              <L>Assignee</L>
              <select className="field" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                <option value="">Unassigned</option>
                {people.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                    {u.id === userId ? " (me)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <L>Priority</L>
              <select className="field" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p[0]!.toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {more ? (
            <div className="grid grid-cols-2 gap-3">
              <label>
                <L>Status</L>
                <select className="field" value={statusId} onChange={(e) => setStatusId(e.target.value)}>
                  {project?.statuses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <L>Story points</L>
                <input
                  type="number"
                  min={0}
                  className="field"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                />
              </label>
              {type !== "epic" && (
                <label>
                  <L>Sprint</L>
                  <select className="field" value={sprintId} onChange={(e) => setSprintId(e.target.value)}>
                    <option value="">Backlog</option>
                    {sprints.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                <L>Due date</L>
                <input type="date" className="field" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </label>
            </div>
          ) : (
            <button type="button" className="text-[12px] text-primary hover:underline" onClick={() => setMore(true)}>
              More fields
            </button>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn btn-outline" onClick={() => submit(true)} disabled={!title.trim()}>
              Create another
            </button>
            <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
              Create
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
