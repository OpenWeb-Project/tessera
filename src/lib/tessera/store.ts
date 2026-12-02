import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { produce } from "immer";
import type {
  Activity,
  Issue,
  IssueLink,
  IssueType,
  LinkType,
  Page,
  Priority,
  Project,
  Sprint,
  Star,
  Status,
  Workspace,
} from "./types";
import { makeDemoWorkspace, makeBlankWorkspace, USERS, defaultStatuses, workspacePeople } from "./seed";
import { planningActions } from "./planning/actions";

export const uid = (p = "") => `${p}${Math.random().toString(36).slice(2, 10)}`;
const now = () => new Date().toISOString();
const today = (offset = 0) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

export interface CreateCtx {
  projectId?: string | undefined;
  parentId?: string | undefined;
  type?: IssueType | undefined;
  sprintId?: string | null | undefined;
  statusId?: string | undefined;
}

interface Persisted {
  theme: "light" | "dark";
  workspaceId: string;
  userId: string;
  workspaces: Record<string, Workspace>;
  order: string[];
  sidebarOpen: boolean;
}
export interface State extends Persisted {
  peopleVersion: number;
  hydrated: boolean;
  openIssueId: string | null;
  create: CreateCtx | null;
  cmdOpen: boolean;
  mobileNav: boolean;
}

export const useT = create<State>()(
  persist(
    (): State => ({
      peopleVersion: 0,
      hydrated: false,
      theme: "light",
      workspaceId: "",
      userId: "maya",
      workspaces: {},
      order: [],
      sidebarOpen: true,
      openIssueId: null,
      create: null,
      cmdOpen: false,
      mobileNav: false,
    }),
    {
      name: "tessera-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s): Persisted => ({
        theme: s.theme,
        workspaceId: s.workspaceId,
        userId: s.userId,
        workspaces: s.workspaces,
        order: s.order,
        sidebarOpen: s.sidebarOpen,
      }),
      onRehydrateStorage: () => () => {
        const s = useT.getState();
        if (!s.order.length) {
          const demo = makeDemoWorkspace();
          useT.setState({ workspaces: { [demo.id]: demo }, order: [demo.id], workspaceId: demo.id });
        } else if (!s.workspaces[s.workspaceId]) {
          useT.setState({ workspaceId: s.order[0] ?? "" });
        }
        // Add feature defaults only; retain the original storage key, version and every native record.
        useT.setState((state) =>
          produce(state, (draft) => {
            for (const ws of Object.values(draft.workspaces)) {
              if (ws.automation === undefined) ws.automation = null;
              if (ws.library === undefined) ws.library = [];
              if (ws.memory === undefined) ws.memory = [];
              if (ws.recurring === undefined) ws.recurring = null;
              if (ws.automation && !Number.isInteger(ws.automation.version)) ws.automation.version = 0;
            }
            draft.hydrated = true;
          }),
        );
      },
    },
  ),
);

export function useWs(): Workspace {
  return useT((s) => s.workspaces[s.workspaceId] ?? Object.values(s.workspaces)[0]) as Workspace;
}
export function useWorkspacePeople() {
  const workspaceKey = useT((state) => state.workspaceId);
  useT((state) => state.peopleVersion);
  return workspacePeople(workspaceKey);
}

export const useUserId = () => useT((s) => s.userId);

function mut(fn: (ws: Workspace, s: State) => void) {
  useT.setState((s) =>
    produce(s, (d) => {
      const ws = d.workspaces[d.workspaceId];
      if (ws) fn(ws as Workspace, d as State);
    }),
  );
}
const getWs = () => {
  const s = useT.getState();
  return s.workspaces[s.workspaceId]!;
};

// ---------- selectors ----------
export const userById = (id: string | null | undefined) =>
  USERS.find((u) => u.id === id) ??
  (id?.startsWith("u:") ? { id, name: "Teammate", role: "Member", color: "#52525b" } : undefined);
export const statusOf = (ws: Workspace, i: Issue): Status => {
  const p = ws.projects.find((x) => x.id === i.projectId);
  return (
    p?.statuses.find((s) => s.id === i.statusId) ?? p?.statuses[0] ?? { id: "todo", name: "To Do", category: "todo" }
  );
};
export const isDone = (ws: Workspace, i: Issue) => statusOf(ws, i).category === "done";
export const projectOf = (ws: Workspace, i: Issue) => ws.projects.find((p) => p.id === i.projectId);
export const PRIORITIES: Priority[] = ["highest", "high", "medium", "low", "lowest"];
export const TYPES: IssueType[] = ["epic", "story", "task", "bug", "subtask"];
export const LINK_TYPES: LinkType[] = ["blocks", "is blocked by", "relates to", "duplicates", "is duplicated by"];
const INVERSE: Record<LinkType, LinkType> = {
  blocks: "is blocked by",
  "is blocked by": "blocks",
  "relates to": "relates to",
  duplicates: "is duplicated by",
  "is duplicated by": "duplicates",
};

function log(ws: Workspace, actorId: string, verb: string, kind: Activity["kind"], ref: string, label: string) {
  ws.activity.unshift({ id: uid("a"), actorId, verb, kind, ref, label, at: now() });
  if (ws.activity.length > 150) ws.activity.length = 150;
}
function notify(ws: Workspace, to: string | null, from: string, text: string, kind: "issue" | "page", ref: string) {
  if (!to || to === from) return;
  ws.notifications.unshift({ id: uid("n"), userId: to, text, kind, ref, read: false, at: now() });
}
const FIELD_LABEL: Record<string, string> = {
  title: "Title",
  statusId: "Status",
  priority: "Priority",
  assigneeId: "Assignee",
  reporterId: "Reporter",
  points: "Story points",
  labels: "Labels",
  component: "Component",
  sprintId: "Sprint",
  parentId: "Parent",
  startDate: "Start date",
  dueDate: "Due date",
  type: "Type",
};
function fmt(ws: Workspace, issue: Issue, field: string, v: unknown): string {
  if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) return "None";
  if (field === "statusId")
    return ws.projects.find((p) => p.id === issue.projectId)?.statuses.find((s) => s.id === v)?.name ?? String(v);
  if (field === "assigneeId" || field === "reporterId") return userById(v as string)?.name ?? String(v);
  if (field === "sprintId") return ws.sprints.find((s) => s.id === v)?.name ?? "None";
  if (field === "parentId") return ws.issues.find((s) => s.id === v)?.key ?? "None";
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
}
export function applyPatch(ws: Workspace, issue: Issue, patch: Partial<Issue>, actor: string) {
  const rec = issue as unknown as Record<string, unknown>;
  let changed = false;
  for (const [k, v] of Object.entries(patch)) {
    if (JSON.stringify(rec[k]) === JSON.stringify(v)) continue;
    changed = true;
    if (k === "description") {
      const last = issue.history[issue.history.length - 1];
      if (!(
        last &&
        last.field === "Description" &&
        last.actorId === actor &&
        Date.now() - Date.parse(last.at) < 300000
      ))
        issue.history.push({ id: uid("h"), actorId: actor, field: "Description", from: "", to: "updated", at: now() });
    } else if (k !== "rank" && k !== "watchers" && k !== "links" && k !== "docIds") {
      issue.history.push({
        id: uid("h"),
        actorId: actor,
        field: FIELD_LABEL[k] ?? k,
        from: fmt(ws, issue, k, rec[k]),
        to: fmt(ws, issue, k, v),
        at: now(),
      });
      if (k === "statusId")
        log(ws, actor, `moved to ${fmt(ws, issue, k, v)}`, "issue", issue.id, `${issue.key} ${issue.title}`);
      if (k === "assigneeId" && v) {
        notify(ws, v as string, actor, `${userById(actor)?.name} assigned ${issue.key} to you`, "issue", issue.id);
        if (!issue.watchers.includes(v as string)) issue.watchers.push(v as string);
      }
    }
    rec[k] = v;
    if (k === "statusId") issue.resolvedAt = statusOf(ws, issue).category === "done" ? now() : undefined;
  }
  if (changed) issue.updatedAt = now();
}

// ---------- actions ----------
export const A = {
  ...planningActions,
  openIssue: (id: string) => useT.setState({ openIssueId: id }),
  closeIssue: () => useT.setState({ openIssueId: null }),
  openCreate: (ctx: CreateCtx = {}) => useT.setState({ create: ctx }),
  closeCreate: () => useT.setState({ create: null }),
  setCmd: (b: boolean) => useT.setState({ cmdOpen: b }),
  toggleSidebar: () => useT.setState((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setMobileNav: (b: boolean) => useT.setState({ mobileNav: b }),
  toggleTheme: () => useT.setState((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
  setUser: (id: string) => useT.setState({ userId: id }),

  switchWorkspace: (id: string) => useT.setState({ workspaceId: id, openIssueId: null, create: null }),
  createWorkspace(name: string) {
    const id = uid("ws-");
    const ws = makeBlankWorkspace(id, name);
    useT.setState((s) => ({
      workspaces: { ...s.workspaces, [id]: ws },
      order: [...s.order, id],
      workspaceId: id,
      openIssueId: null,
    }));
    return id;
  },
  renameWorkspace: (id: string, name: string) =>
    useT.setState((s) =>
      produce(s, (d) => {
        const w = d.workspaces[id];
        if (w) w.name = name;
      }),
    ),
  deleteWorkspace(id: string) {
    const s = useT.getState();
    if (s.order.length <= 1) return false;
    const order = s.order.filter((x) => x !== id);
    const workspaces = { ...s.workspaces };
    delete workspaces[id];
    useT.setState({
      order,
      workspaces,
      workspaceId: s.workspaceId === id ? order[0]! : s.workspaceId,
      openIssueId: null,
    });
    return true;
  },
  resetDemo() {
    const demo = makeDemoWorkspace();
    useT.setState((s) => ({
      workspaces: { ...s.workspaces, [demo.id]: demo },
      order: s.order.includes(demo.id) ? s.order : [demo.id, ...s.order],
      workspaceId: demo.id,
      openIssueId: null,
    }));
  },

  createIssue(input: { projectId: string; type: IssueType; title: string } & Partial<Issue>) {
    let out = { id: "", key: "" };
    mut((ws, s) => {
      const p = ws.projects.find((x) => x.id === input.projectId);
      if (!p) return;
      const n = p.nextNum++;
      const key = `${p.key}-${n}`;
      const id = uid("i-");
      const reporterId = input.reporterId ?? s.userId;
      const assigneeId = input.assigneeId ?? null;
      const maxRank = ws.issues.reduce((m, i) => Math.max(m, i.rank), 0);
      const issue: Issue = {
        description: "",
        statusId: p.statuses[0]?.id ?? "todo",
        priority: "medium",
        points: null,
        labels: [],
        component: null,
        sprintId: null,
        parentId: null,
        startDate: null,
        dueDate: null,
        links: [],
        docIds: [],
        comments: [],
        ...input,
        id,
        key,
        assigneeId,
        reporterId,
        rank: maxRank + 1,
        createdAt: now(),
        updatedAt: now(),
        watchers: Array.from(new Set([reporterId, ...(assigneeId ? [assigneeId] : [])])),
        history: [{ id: uid("h"), actorId: s.userId, field: "Created", from: "", to: key, at: now() }],
      };
      ws.issues.push(issue);
      log(ws, s.userId, "created", "issue", id, `${key} ${issue.title}`);
      notify(ws, assigneeId, s.userId, `${userById(s.userId)?.name} assigned ${key} to you`, "issue", id);
      out = { id, key };
    });
    return out;
  },
  updateIssue: (id: string, patch: Partial<Issue>) =>
    mut((ws, s) => {
      const i = ws.issues.find((x) => x.id === id);
      if (i) applyPatch(ws, i, patch, s.userId);
    }),
  deleteIssue: (id: string) =>
    mut((ws, s) => {
      const target = ws.issues.find((x) => x.id === id);
      if (!target) return;
      const remove = new Set([
        id,
        ...ws.issues.filter((x) => x.parentId === id && x.type === "subtask").map((x) => x.id),
      ]);
      ws.issues = ws.issues.filter((x) => !remove.has(x.id));
      for (const i of ws.issues) {
        if (i.parentId && remove.has(i.parentId)) i.parentId = null;
        i.links = i.links.filter((l) => !remove.has(l.issueId));
      }
      log(ws, s.userId, "deleted", "issue", "", `${target.key} ${target.title}`);
      if (s.openIssueId && remove.has(s.openIssueId)) s.openIssueId = null;
    }),
  addComment: (id: string, body: string) =>
    mut((ws, s) => {
      const i = ws.issues.find((x) => x.id === id);
      if (!i) return;
      i.comments.push({ id: uid("c"), authorId: s.userId, body, at: now() });
      i.updatedAt = now();
      if (!i.watchers.includes(s.userId)) i.watchers.push(s.userId);
      log(ws, s.userId, "commented on", "issue", id, `${i.key} ${i.title}`);
      for (const w of i.watchers)
        notify(ws, w, s.userId, `${userById(s.userId)?.name} commented on ${i.key}`, "issue", id);
    }),
  toggleWatch: (id: string) =>
    mut((ws, s) => {
      const i = ws.issues.find((x) => x.id === id);
      if (!i) return;
      i.watchers = i.watchers.includes(s.userId) ? i.watchers.filter((w) => w !== s.userId) : [...i.watchers, s.userId];
    }),
  addLink: (id: string, type: LinkType, otherId: string) =>
    mut((ws) => {
      const a = ws.issues.find((x) => x.id === id),
        b = ws.issues.find((x) => x.id === otherId);
      if (!a || !b || a.id === b.id || a.links.some((l) => l.issueId === otherId)) return;
      a.links.push({ type, issueId: otherId });
      b.links.push({ type: INVERSE[type], issueId: id } as IssueLink);
    }),
  removeLink: (id: string, otherId: string) =>
    mut((ws) => {
      for (const i of ws.issues) {
        if (i.id === id) i.links = i.links.filter((l) => l.issueId !== otherId);
        if (i.id === otherId) i.links = i.links.filter((l) => l.issueId !== id);
      }
    }),
  linkDoc: (id: string, pageId: string) =>
    mut((ws) => {
      const i = ws.issues.find((x) => x.id === id);
      if (i && !i.docIds.includes(pageId)) i.docIds.push(pageId);
    }),
  unlinkDoc: (id: string, pageId: string) =>
    mut((ws) => {
      const i = ws.issues.find((x) => x.id === id);
      if (i) i.docIds = i.docIds.filter((d) => d !== pageId);
    }),
  moveInList: (id: string, sprintId: string | null, beforeId: string | null) =>
    mut((ws, s) => {
      const it = ws.issues.find((x) => x.id === id);
      if (!it) return;
      const group = ws.issues
        .filter(
          (x) =>
            x.projectId === it.projectId &&
            x.sprintId === sprintId &&
            x.id !== id &&
            x.type !== "epic" &&
            x.type !== "subtask",
        )
        .sort((a, b) => a.rank - b.rank);
      const idx = beforeId
        ? Math.max(
            0,
            group.findIndex((x) => x.id === beforeId),
          )
        : group.length;
      const prev = group[idx - 1],
        next = group[idx];
      const rank = prev && next ? (prev.rank + next.rank) / 2 : prev ? prev.rank + 1 : next ? next.rank - 1 : it.rank;
      applyPatch(ws, it, { sprintId, rank }, s.userId);
      for (const sub of ws.issues)
        if (sub.parentId === it.id && sub.type === "subtask" && !isDone(ws, sub)) sub.sprintId = sprintId;
    }),

  createSprint: (projectId: string) =>
    mut((ws, s) => {
      const p = ws.projects.find((x) => x.id === projectId);
      if (!p) return;
      const nums = ws.sprints
        .filter((x) => x.projectId === projectId)
        .map((x) => Number(x.name.match(/(\d+)\s*$/)?.[1] ?? 0));
      const n = (nums.length ? Math.max(...nums) : 0) + 1;
      ws.sprints.push({
        id: uid("s-"),
        projectId,
        name: `${p.key} Sprint ${n}`,
        state: "planned",
        startDate: null,
        endDate: null,
        goal: "",
        completedAt: null,
      });
      log(ws, s.userId, "created", "sprint", p.id, `${p.key} Sprint ${n}`);
    }),
  updateSprint: (id: string, patch: Partial<Sprint>) =>
    mut((ws) => {
      const sp = ws.sprints.find((x) => x.id === id);
      if (sp) Object.assign(sp, patch);
    }),
  startSprint(id: string) {
    const ws = getWs();
    const sp = ws.sprints.find((x) => x.id === id);
    if (!sp || ws.sprints.some((x) => x.projectId === sp.projectId && x.state === "active")) return false;
    mut((w, s) => {
      const x = w.sprints.find((y) => y.id === id)!;
      x.state = "active";
      x.startDate = today();
      if (!x.endDate || x.endDate < today()) x.endDate = today(13);
      log(w, s.userId, "started", "sprint", x.projectId, x.name);
    });
    return true;
  },
  completeSprint: (id: string, targetSprintId: string | null) =>
    mut((ws, s) => {
      const sp = ws.sprints.find((x) => x.id === id);
      if (!sp) return;
      for (const i of ws.issues)
        if (i.sprintId === id && !isDone(ws, i)) applyPatch(ws, i, { sprintId: targetSprintId }, s.userId);
      sp.state = "completed";
      sp.completedAt = now();
      log(ws, s.userId, "completed", "sprint", sp.projectId, sp.name);
    }),

  createProject(input: { name: string; key: string; color: string; leadId: string; spaceId: string | null }) {
    mut((ws, s) => {
      ws.projects.push({
        id: uid("p-"),
        ...input,
        statuses: defaultStatuses(),
        components: [],
        nextNum: 1,
        description: "",
        createdAt: now(),
      });
      log(ws, s.userId, "created project", "project", input.key, input.name);
    });
  },
  updateProject: (id: string, patch: Partial<Project>) =>
    mut((ws) => {
      const p = ws.projects.find((x) => x.id === id);
      if (!p) return;
      if (patch.key && patch.key !== p.key) {
        for (const i of ws.issues) if (i.projectId === id) i.key = i.key.replace(`${p.key}-`, `${patch.key}-`);
      }
      Object.assign(p, patch);
    }),
  deleteProject: (id: string) =>
    mut((ws, s) => {
      ws.issues = ws.issues.filter((i) => i.projectId !== id);
      ws.sprints = ws.sprints.filter((i) => i.projectId !== id);
      ws.projects = ws.projects.filter((p) => p.id !== id);
      ws.stars = ws.stars.filter((x) => x.id !== id);
      s.openIssueId = null;
    }),

  createSpace(input: { name: string; key: string; icon: string; description: string }) {
    const id = uid("sp-"),
      homePageId = uid("pg-");
    mut((ws, s) => {
      ws.spaces.push({ id, homePageId, ...input });
      ws.pages.push({
        id: homePageId,
        spaceId: id,
        parentId: null,
        title: `${input.name} home`,
        emoji: input.icon,
        body: "",
        archived: false,
        createdAt: now(),
        updatedAt: now(),
        updatedBy: s.userId,
        createdBy: s.userId,
        comments: [],
        versions: [],
      });
      log(ws, s.userId, "created space", "space", input.key, input.name);
    });
    return { id, homePageId };
  },
  createPage(
    spaceId: string,
    parentId: string | null,
    tpl?: { title: string; emoji: string; body: string } | undefined,
  ) {
    const id = uid("pg-");
    mut((ws, s) => {
      ws.pages.push({
        id,
        spaceId,
        parentId,
        title: tpl?.title ?? "Untitled",
        emoji: tpl?.emoji ?? "📄",
        body: tpl?.body ?? "",
        archived: false,
        createdAt: now(),
        updatedAt: now(),
        updatedBy: s.userId,
        createdBy: s.userId,
        comments: [],
        versions: [],
      });
      log(ws, s.userId, "created", "page", id, tpl?.title ?? "Untitled");
    });
    return id;
  },
  updatePage: (id: string, patch: Partial<Pick<Page, "title" | "emoji" | "body">>) =>
    mut((ws, s) => {
      const p = ws.pages.find((x) => x.id === id);
      if (!p) return;
      if (
        (patch.body !== undefined && patch.body !== p.body) ||
        (patch.title !== undefined && patch.title !== p.title)
      ) {
        const last = p.versions[0];
        if (!last || Date.now() - Date.parse(last.at) > 120000) {
          p.versions.unshift({ id: uid("v"), at: p.updatedAt, by: p.updatedBy, title: p.title, body: p.body });
          if (p.versions.length > 30) p.versions.length = 30;
        }
      }
      Object.assign(p, patch);
      p.updatedAt = now();
      p.updatedBy = s.userId;
      const la = ws.activity[0];
      if (!(la && la.ref === id && la.actorId === s.userId && Date.now() - Date.parse(la.at) < 600000))
        log(ws, s.userId, "updated", "page", id, p.title);
      else la.label = p.title;
    }),
  restoreVersion: (pageId: string, versionId: string) =>
    mut((ws, s) => {
      const p = ws.pages.find((x) => x.id === pageId);
      const v = p?.versions.find((x) => x.id === versionId);
      if (!p || !v) return;
      p.versions.unshift({ id: uid("v"), at: now(), by: s.userId, title: p.title, body: p.body });
      p.title = v.title;
      p.body = v.body;
      p.updatedAt = now();
      p.updatedBy = s.userId;
      log(ws, s.userId, "restored a version of", "page", pageId, p.title);
    }),
  archivePage: (id: string, archived: boolean) =>
    mut((ws, s) => {
      const ids = new Set([id]);
      let grew = true;
      while (grew) {
        grew = false;
        for (const p of ws.pages)
          if (p.parentId && ids.has(p.parentId) && !ids.has(p.id)) {
            ids.add(p.id);
            grew = true;
          }
      }
      for (const p of ws.pages) if (ids.has(p.id)) p.archived = archived;
      const page = ws.pages.find((x) => x.id === id);
      if (page) log(ws, s.userId, archived ? "archived" : "restored", "page", id, page.title);
    }),
  addPageComment: (id: string, body: string) =>
    mut((ws, s) => {
      const p = ws.pages.find((x) => x.id === id);
      if (!p) return;
      p.comments.push({ id: uid("c"), authorId: s.userId, body, at: now() });
      log(ws, s.userId, "commented on", "page", id, p.title);
      notify(ws, p.createdBy, s.userId, `${userById(s.userId)?.name} commented on ${p.title}`, "page", id);
    }),

  toggleStar: (kind: Star["kind"], id: string) =>
    mut((ws) => {
      ws.stars = ws.stars.some((x) => x.id === id) ? ws.stars.filter((x) => x.id !== id) : [...ws.stars, { kind, id }];
    }),
  markRead: (id: string) =>
    mut((ws) => {
      const n = ws.notifications.find((x) => x.id === id);
      if (n) n.read = true;
    }),
  markAllRead: () =>
    mut((ws, s) => {
      for (const n of ws.notifications) if (n.userId === s.userId) n.read = true;
    }),
  saveFilter: (name: string, query: string) =>
    mut((ws) => {
      ws.filters.push({ id: uid("f"), name, query });
    }),
  addMemory: (text: string, tags: string[] = []) =>
    mut((ws, s) => {
      const t = text.trim().slice(0, 600);
      if (!t) return;
      (ws.memory ??= []).unshift({
        id: uid("m"),
        text: t,
        tags: tags
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 6),
        createdAt: now(),
        createdBy: s.userId,
      });
    }),
  deleteMemory: (id: string) =>
    mut((ws) => {
      ws.memory = (ws.memory ?? []).filter((m) => m.id !== id);
    }),
  deleteFilter: (id: string) =>
    mut((ws) => {
      ws.filters = ws.filters.filter((f) => f.id !== id);
    }),
};
