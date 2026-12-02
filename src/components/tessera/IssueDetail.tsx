import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { Eye, EyeOff, FileText, Maximize2, Plus, Star, Trash2, X } from "lucide-react";
import {
  A,
  LINK_TYPES,
  PRIORITIES,
  TYPES,
  isDone,
  statusOf,
  useUserId,
  useWorkspacePeople,
  useWs,
  userById,
} from "@/lib/tessera/store";
import type { Issue, LinkType, Workspace } from "@/lib/tessera/types";
import { Avatar, Confirm, Empty, Points, PriorityIcon, StatusPill, TypeIcon } from "./primitives";
import { RichEditor } from "./RichEditor";
import { cn } from "@/lib/utils";

export function openIssueByKey(ws: Workspace, key: string) {
  const i = ws.issues.find((x) => x.key.toLowerCase() === key.toLowerCase());
  if (i) A.openIssue(i.id);
}

export function IssueDetail({
  issueId,
  variant,
  onClose,
}: {
  issueId: string;
  variant: "panel" | "page";
  onClose?: () => void;
}) {
  const ws = useWs();
  const issue = ws.issues.find((i) => i.id === issueId);
  if (!issue)
    return <Empty title="Issue not found">It may have been deleted, or it belongs to another workspace.</Empty>;
  return <IssueBody key={issue.id} issue={issue} variant={variant} onClose={onClose} />;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] items-center gap-2 py-0.5">
      <span className="text-[12px] text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function IssueBody({
  issue,
  variant,
  onClose,
}: {
  issue: Issue;
  variant: "panel" | "page";
  onClose?: (() => void) | undefined;
}) {
  const ws = useWs();
  const userId = useUserId();
  const project = ws.projects.find((p) => p.id === issue.projectId);
  const people = useWorkspacePeople();
  const [title, setTitle] = useState(issue.title);
  useEffect(() => setTitle(issue.title), [issue.title]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<string | null>(null);
  const flush = () => {
    if (pending.current !== null) {
      A.updateIssue(issue.id, { description: pending.current });
      pending.current = null;
    }
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      flush();
    },
    [],
  ); // eslint-disable-line react-hooks/exhaustive-deps

  const upd = (patch: Partial<Issue>) => A.updateIssue(issue.id, patch);
  const parent = ws.issues.find((i) => i.id === issue.parentId);
  const children = ws.issues.filter((i) => i.parentId === issue.id).sort((a, b) => a.rank - b.rank);
  const sprints = ws.sprints.filter(
    (s) => s.projectId === issue.projectId && (s.state !== "completed" || s.id === issue.sprintId),
  );
  const parentOptions = ws.issues.filter(
    (i) =>
      i.projectId === issue.projectId &&
      i.id !== issue.id &&
      (issue.type === "subtask" ? i.type !== "subtask" && i.type !== "epic" : i.type === "epic"),
  );
  const starred = ws.stars.some((s) => s.id === issue.id);
  const watching = issue.watchers.includes(userId);
  const st = statusOf(ws, issue);
  const sel = "field field-ghost h-7 px-1.5";

  const fields = (
    <div className="space-y-0.5">
      <Field label="Status">
        <select
          aria-label="Status"
          className={sel}
          value={issue.statusId}
          onChange={(e) => upd({ statusId: e.target.value })}
        >
          {project?.statuses.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Assignee">
        <div className="flex items-center gap-1.5">
          <Avatar userId={issue.assigneeId} size={18} />
          <select
            aria-label="Assignee"
            className={sel}
            value={issue.assigneeId ?? ""}
            onChange={(e) => upd({ assigneeId: e.target.value || null })}
          >
            <option value="">Unassigned</option>
            {issue.assigneeId && !people.some((person) => person.id === issue.assigneeId) && (
              <option value={issue.assigneeId} disabled>
                {userById(issue.assigneeId)?.name ?? "Previous assignee"}
              </option>
            )}
            {people.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          {issue.assigneeId !== userId && (
            <button
              type="button"
              className="shrink-0 text-[11px] text-primary hover:underline"
              onClick={() => upd({ assigneeId: userId })}
            >
              Assign to me
            </button>
          )}
        </div>
      </Field>
      <Field label="Reporter">
        <div className="flex items-center gap-1.5">
          <Avatar userId={issue.reporterId} size={18} />
          <select
            aria-label="Reporter"
            className={sel}
            value={issue.reporterId}
            onChange={(e) => upd({ reporterId: e.target.value })}
          >
            {!people.some((person) => person.id === issue.reporterId) && (
              <option value={issue.reporterId} disabled>
                {userById(issue.reporterId)?.name ?? "Previous reporter"}
              </option>
            )}
            {people.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
      </Field>
      <Field label="Priority">
        <div className="flex items-center gap-1">
          <PriorityIcon priority={issue.priority} />
          <select
            aria-label="Priority"
            className={cn(sel, "capitalize")}
            value={issue.priority}
            onChange={(e) => upd({ priority: e.target.value as Issue["priority"] })}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p[0]!.toUpperCase() + p.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </Field>
      <Field label="Type">
        <div className="flex items-center gap-1.5">
          <TypeIcon type={issue.type} />
          <select
            aria-label="Type"
            className={sel}
            value={issue.type}
            onChange={(e) =>
              upd({ type: e.target.value as Issue["type"], ...(e.target.value === "epic" ? { parentId: null } : {}) })
            }
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "subtask" ? "Subtask" : t[0]!.toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </Field>
      <Field label="Story points">
        <input
          aria-label="Story points"
          type="number"
          min={0}
          className={sel}
          defaultValue={issue.points ?? ""}
          key={`pts-${issue.points}`}
          onBlur={(e) => {
            const v = e.target.value === "" ? null : Math.max(0, Number(e.target.value));
            if (v !== issue.points) upd({ points: v });
          }}
        />
      </Field>
      <Field label="Labels">
        <input
          aria-label="Labels"
          className={sel}
          placeholder="comma, separated"
          defaultValue={issue.labels.join(", ")}
          key={`lb-${issue.labels.join()}`}
          onBlur={(e) =>
            upd({
              labels: e.target.value
                .split(",")
                .map((s) => s.trim().toLowerCase())
                .filter(Boolean),
            })
          }
        />
      </Field>
      <Field label="Component">
        <select
          aria-label="Component"
          className={sel}
          value={issue.component ?? ""}
          onChange={(e) => upd({ component: e.target.value || null })}
        >
          <option value="">None</option>
          {project?.components.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      {issue.type !== "epic" && (
        <Field label="Sprint">
          <select
            aria-label="Sprint"
            className={sel}
            value={issue.sprintId ?? ""}
            onChange={(e) => upd({ sprintId: e.target.value || null })}
          >
            <option value="">Backlog</option>
            {sprints.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.state === "active" ? " (active)" : s.state === "completed" ? " (completed)" : ""}
              </option>
            ))}
          </select>
        </Field>
      )}
      {issue.type !== "epic" && (
        <Field label={issue.type === "subtask" ? "Parent" : "Epic"}>
          <select
            aria-label="Parent"
            className={sel}
            value={issue.parentId ?? ""}
            onChange={(e) => upd({ parentId: e.target.value || null })}
          >
            <option value="">None</option>
            {parentOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.key} {p.title}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Start date">
        <input
          aria-label="Start date"
          type="date"
          className={sel}
          value={issue.startDate ?? ""}
          onChange={(e) => upd({ startDate: e.target.value || null })}
        />
      </Field>
      <Field label="Due date">
        <input
          aria-label="Due date"
          type="date"
          className={sel}
          value={issue.dueDate ?? ""}
          onChange={(e) => upd({ dueDate: e.target.value || null })}
        />
      </Field>
      <Field label="Watchers">
        <div className="flex items-center gap-1 px-1.5">
          {issue.watchers.map((w) => (
            <Avatar key={w} userId={w} size={18} />
          ))}
          <span className="ml-1 text-[11px] text-muted-foreground">{issue.watchers.length}</span>
        </div>
      </Field>
      <div className="pt-2 text-[11px] text-muted-foreground">
        Created {formatDistanceToNow(new Date(issue.createdAt))} ago · Updated{" "}
        {formatDistanceToNow(new Date(issue.updatedAt))} ago
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b px-3">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px] text-muted-foreground">
          {project && (
            <Link to="/p/$key/board" params={{ key: project.key }} className="truncate hover:text-foreground">
              {project.name}
            </Link>
          )}
          {parent && (
            <>
              <span>/</span>
              <button type="button" className="truncate hover:text-foreground" onClick={() => A.openIssue(parent.id)}>
                {parent.key}
              </button>
            </>
          )}
          <span>/</span>
          <TypeIcon type={issue.type} size={14} />
          <span className="font-medium text-foreground">{issue.key}</span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          title={watching ? "Stop watching" : "Watch"}
          aria-label={watching ? "Stop watching" : "Watch"}
          onClick={() => A.toggleWatch(issue.id)}
        >
          {watching ? <Eye className="size-4 text-primary" /> : <EyeOff className="size-4" />}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          title="Star"
          aria-label="Star issue"
          onClick={() => A.toggleStar("issue", issue.id)}
        >
          <Star className={cn("size-4", starred && "fill-warning text-warning")} />
        </button>
        {variant === "panel" && (
          <Link
            to="/issue/$key"
            params={{ key: issue.key }}
            className="btn btn-ghost btn-icon"
            title="Open full page"
            aria-label="Open full page"
            onClick={() => A.closeIssue()}
          >
            <Maximize2 className="size-4" />
          </Link>
        )}
        <Confirm
          title={`Delete ${issue.key}?`}
          description={`This permanently deletes "${issue.title}"${children.some((c) => c.type === "subtask") ? " and its subtasks" : ""}.`}
          onConfirm={() => {
            A.deleteIssue(issue.id);
            onClose?.();
          }}
          trigger={
            <button type="button" className="btn btn-ghost btn-icon" title="Delete" aria-label="Delete issue">
              <Trash2 className="size-4" />
            </button>
          }
        />
        {onClose && (
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Close issue" onClick={onClose}>
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn("grid gap-6 p-4 sm:p-5", variant === "page" && "lg:grid-cols-[minmax(0,1fr)_300px]")}>
          <div className="min-w-0 space-y-5">
            <div>
              <textarea
                aria-label="Issue title"
                rows={1}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  const v = title.trim();
                  if (v && v !== issue.title) upd({ title: v });
                  else setTitle(issue.title);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    (e.target as HTMLTextAreaElement).blur();
                  }
                }}
                className="w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-0.5 text-[20px] font-medium leading-snug hover:border-border focus:border-ring focus:outline-none [field-sizing:content]"
              />
              <div className="mt-1 px-1">
                <StatusPill name={st.name} category={st.category} />
              </div>
            </div>
            {variant === "panel" && <div className="rounded-md border p-3">{fields}</div>}
            <div>
              <h3 className="mb-1 text-[12px] font-semibold text-muted-foreground">Description</h3>
              <div className="rounded-md border px-3 pb-3 pt-1">
                <RichEditor
                  variant="compact"
                  docKey={issue.id}
                  html={issue.description}
                  placeholder="Add a description…"
                  onIssueClick={(k) => openIssueByKey(ws, k)}
                  onChange={(h) => {
                    pending.current = h;
                    if (timer.current) clearTimeout(timer.current);
                    timer.current = setTimeout(flush, 600);
                  }}
                />
              </div>
            </div>
            <ChildIssues issue={issue} childrenList={children} />
            <LinkedIssues issue={issue} />
            <LinkedDocs issue={issue} />
            <ActivityTabs issue={issue} />
          </div>
          {variant === "page" && <aside className="h-fit rounded-md border p-3 lg:sticky lg:top-4">{fields}</aside>}
        </div>
      </div>
    </div>
  );
}

function ChildIssues({ issue, childrenList }: { issue: Issue; childrenList: Issue[] }) {
  const ws = useWs();
  const [val, setVal] = useState("");
  if (issue.type === "subtask") return null;
  const isEpic = issue.type === "epic";
  const done = childrenList.filter((c) => isDone(ws, c)).length;
  const add = () => {
    const t = val.trim();
    if (!t) return;
    A.createIssue({
      projectId: issue.projectId,
      type: isEpic ? "story" : "subtask",
      title: t,
      parentId: issue.id,
      sprintId: isEpic ? null : issue.sprintId,
    });
    setVal("");
  };
  return (
    <section>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-[12px] font-semibold text-muted-foreground">
          {isEpic ? "Issues in this epic" : "Subtasks"}
        </h3>
        {childrenList.length > 0 && (
          <span className="text-[11px] text-muted-foreground">
            {done}/{childrenList.length} done
          </span>
        )}
      </div>
      {childrenList.length > 0 && (
        <>
          <div className="mb-1.5 h-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-success" style={{ width: `${(done / childrenList.length) * 100}%` }} />
          </div>
          <div className="overflow-hidden rounded-md border">
            {childrenList.map((c) => {
              const s = statusOf(ws, c);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => A.openIssue(c.id)}
                  className="flex h-8 w-full items-center gap-2 border-b px-2.5 text-left last:border-0 hover:bg-accent"
                >
                  <TypeIcon type={c.type} size={14} />
                  <span className="text-[12px] text-muted-foreground">{c.key}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px]">{c.title}</span>
                  <Points value={c.points} />
                  <StatusPill name={s.name} category={s.category} />
                  <Avatar userId={c.assigneeId} size={18} />
                </button>
              );
            })}
          </div>
        </>
      )}
      <form
        className="mt-1.5 flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          className="field"
          placeholder={isEpic ? "Add a story to this epic" : "Add a subtask"}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          aria-label={isEpic ? "New child issue title" : "New subtask title"}
        />
        <button className="btn btn-outline" type="submit" disabled={!val.trim()}>
          <Plus className="size-3.5" />
          Add
        </button>
      </form>
    </section>
  );
}

function LinkedIssues({ issue }: { issue: Issue }) {
  const ws = useWs();
  const [type, setType] = useState<LinkType>("relates to");
  const [other, setOther] = useState("");
  const options = ws.issues.filter((i) => i.id !== issue.id && !issue.links.some((l) => l.issueId === i.id));
  return (
    <section>
      <h3 className="mb-1 text-[12px] font-semibold text-muted-foreground">Linked issues</h3>
      {issue.links.length > 0 && (
        <div className="mb-1.5 overflow-hidden rounded-md border">
          {issue.links.map((l) => {
            const o = ws.issues.find((i) => i.id === l.issueId);
            if (!o) return null;
            const s = statusOf(ws, o);
            return (
              <div key={l.issueId} className="flex h-8 items-center gap-2 border-b px-2.5 last:border-0">
                <span className="w-24 shrink-0 text-[11px] text-muted-foreground">{l.type}</span>
                <button
                  type="button"
                  onClick={() => A.openIssue(o.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-primary"
                >
                  <TypeIcon type={o.type} size={14} />
                  <span className="text-[12px] text-muted-foreground">{o.key}</span>
                  <span className="truncate text-[13px]">{o.title}</span>
                </button>
                <StatusPill name={s.name} category={s.category} />
                <button
                  type="button"
                  className="btn btn-ghost btn-icon h-6 w-6"
                  aria-label={`Remove link to ${o.key}`}
                  onClick={() => A.removeLink(issue.id, o.id)}
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <form
        className="flex flex-wrap gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (other) {
            A.addLink(issue.id, type, other);
            setOther("");
          }
        }}
      >
        <select
          aria-label="Link type"
          className="field w-36"
          value={type}
          onChange={(e) => setType(e.target.value as LinkType)}
        >
          {LINK_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Issue to link"
          className="field min-w-0 flex-1"
          value={other}
          onChange={(e) => setOther(e.target.value)}
        >
          <option value="">Choose an issue…</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.key} {o.title}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-outline" disabled={!other}>
          Link
        </button>
      </form>
    </section>
  );
}

function LinkedDocs({ issue }: { issue: Issue }) {
  const ws = useWs();
  const [pick, setPick] = useState("");
  const docs = issue.docIds.map((id) => ws.pages.find((p) => p.id === id)).filter((p) => !!p);
  const options = ws.pages.filter((p) => !p.archived && !issue.docIds.includes(p.id));
  return (
    <section>
      <h3 className="mb-1 text-[12px] font-semibold text-muted-foreground">Linked documents</h3>
      {docs.length > 0 && (
        <div className="mb-1.5 overflow-hidden rounded-md border">
          {docs.map((p) => {
            const sp = ws.spaces.find((s) => s.id === p.spaceId);
            return (
              <div key={p.id} className="flex h-8 items-center gap-2 border-b px-2.5 last:border-0">
                <span>{p.emoji}</span>
                {sp ? (
                  <Link
                    to="/s/$key/$pageId"
                    params={{ key: sp.key, pageId: p.id }}
                    onClick={() => A.closeIssue()}
                    className="min-w-0 flex-1 truncate text-[13px] hover:text-primary"
                  >
                    {p.title}
                  </Link>
                ) : (
                  <span className="flex-1">{p.title}</span>
                )}
                <span className="text-[11px] text-muted-foreground">{sp?.name}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon h-6 w-6"
                  aria-label={`Unlink ${p.title}`}
                  onClick={() => A.unlinkDoc(issue.id, p.id)}
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (pick) {
            A.linkDoc(issue.id, pick);
            setPick("");
          }
        }}
      >
        <select
          aria-label="Document to link"
          className="field min-w-0 flex-1"
          value={pick}
          onChange={(e) => setPick(e.target.value)}
        >
          <option value="">Link a document…</option>
          {ws.spaces.map((s) => (
            <optgroup key={s.id} label={s.name}>
              {options
                .filter((p) => p.spaceId === s.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <button type="submit" className="btn btn-outline" disabled={!pick}>
          <FileText className="size-3.5" />
          Link
        </button>
      </form>
    </section>
  );
}

function ActivityTabs({ issue }: { issue: Issue }) {
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const [body, setBody] = useState("");
  const userId = useUserId();
  const history = useMemo(() => [...issue.history].reverse(), [issue.history]);
  return (
    <section>
      <div role="tablist" className="mb-2 flex gap-1 border-b">
        {(["comments", "history"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "-mb-px border-b-2 px-2 pb-1.5 text-[13px] capitalize",
              tab === t
                ? "border-primary font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t} {t === "comments" ? `(${issue.comments.length})` : ""}
          </button>
        ))}
      </div>
      {tab === "comments" ? (
        <div className="space-y-3">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (body.trim()) {
                A.addComment(issue.id, body.trim());
                setBody("");
              }
            }}
          >
            <Avatar userId={userId} size={24} />
            <div className="flex-1 space-y-1.5">
              <textarea
                aria-label="Add a comment"
                className="field h-auto min-h-[60px] py-1.5"
                placeholder="Add a comment…"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    (e.currentTarget.form as HTMLFormElement).requestSubmit();
                  }
                }}
              />
              <button type="submit" className="btn btn-primary" disabled={!body.trim()}>
                Comment
              </button>
            </div>
          </form>
          {issue.comments.length === 0 && <p className="text-[12px] text-muted-foreground">No comments yet.</p>}
          {[...issue.comments].reverse().map((c) => (
            <div key={c.id} className="flex gap-2">
              <Avatar userId={c.authorId} size={24} />
              <div className="min-w-0 flex-1">
                <div className="text-[12px]">
                  <span className="font-medium">{userById(c.authorId)?.name}</span>{" "}
                  <span className="text-muted-foreground">{formatDistanceToNow(new Date(c.at))} ago</span>
                </div>
                <p className="whitespace-pre-wrap text-[13px]">{c.body}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ul className="space-y-2">
          {history.map((h) => (
            <li key={h.id} className="flex gap-2 text-[12px]">
              <Avatar userId={h.actorId} size={18} />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{userById(h.actorId)?.name}</span>{" "}
                {h.field === "Created" ? (
                  <>created the issue</>
                ) : h.field === "Description" ? (
                  <>updated the description</>
                ) : (
                  <>
                    changed <b className="font-medium">{h.field}</b> from{" "}
                    <span className="text-muted-foreground">{h.from}</span> to <span>{h.to}</span>
                  </>
                )}
                <span className="text-muted-foreground"> · {formatDistanceToNow(new Date(h.at))} ago</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
