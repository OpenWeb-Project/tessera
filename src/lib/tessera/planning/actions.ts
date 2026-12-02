import { produce } from "immer";
import { useT, uid, applyPatch, type State } from "../store";
import { USERS } from "../seed";
import type { Issue, Page, Workspace } from "../types";
import {
  type AutomationDraft,
  approvalBlocker,
  matchingIssue,
  newPlanId,
  planContent,
  priorities,
  validDate,
} from "./automation";
import { type ImportedSource, maxLibraryEntries, normalizeSource } from "./sources";
import {
  type RoutineSettings,
  type SuggestionEdit,
  calendarDay,
  configureRoutine,
  roadmapStale,
  routineEnabled,
  runRoutine,
} from "./recurring";
import { planningData } from "./data";

const now = () => new Date().toISOString();
export type CloudPublishKind = "documents" | "work" | "recurring";
/** Set by the cloud sync layer so publishes in cloud workspaces commit through the revision-bound receipt function. */
export const publishHook: {
  current:
    | ((key: string, before: Workspace, published: Workspace, kind: CloudPublishKind, idempotencyKey: string) => void)
    | null;
} = { current: null };
function transaction(
  workspaceId: string | null,
  change: (ws: Workspace, state: State) => void,
  cloud?: { kind: CloudPublishKind; key: string },
) {
  const previous = useT.getState();
  if (workspaceId && workspaceId !== previous.workspaceId)
    throw new Error("Open the original workspace to perform this action.");
  const next = produce(previous, (draft) => {
    const ws = draft.workspaces[draft.workspaceId];
    if (!ws) throw new Error("Workspace unavailable.");
    change(ws, draft);
  });
  if (next === previous) return;
  try {
    useT.setState(next, true);
  } catch (error) {
    // Zustand persistence can fail after updating memory. Roll memory back as well.
    try {
      useT.setState(previous, true);
    } catch {
      /* Memory is restored even when storage is full. */
    }
    throw error;
  }
  const before = previous.workspaces[previous.workspaceId],
    published = next.workspaces[previous.workspaceId];
  if (cloud && before && published && previous.workspaceId.startsWith("cloud:"))
    publishHook.current?.(previous.workspaceId, before, published, cloud.kind, cloud.key);
}
function activity(ws: Workspace, actorId: string, kind: "issue" | "page", ref: string, label: string) {
  ws.activity.unshift({ id: uid("a"), actorId, verb: "created", kind, ref, label, at: now() });
  ws.activity = ws.activity.slice(0, 150);
}
function createWork(
  ws: Workspace,
  state: State,
  input: {
    projectId: string;
    type: "epic" | "task";
    title: string;
    description: string;
    priority: Issue["priority"];
    assigneeId?: string | undefined;
    startDate?: string | undefined;
    dueDate?: string | undefined;
    parentId?: string | undefined;
    docIds?: string[];
    initiativeId?: string | undefined;
    repository?: string | undefined;
    repositoryPath?: string | undefined;
  },
) {
  const project = ws.projects.find((candidate) => candidate.id === input.projectId);
  if (!project?.statuses.length) throw new Error("Select an available project.");
  const key = `${project.key}-${project.nextNum++}`;
  const issue: Issue = {
    id: uid("i-"),
    key,
    projectId: project.id,
    type: input.type,
    title: input.title.trim(),
    description: input.description,
    statusId: project.statuses.find((status) => status.category === "todo")?.id ?? project.statuses[0]?.id ?? "todo",
    priority: input.priority,
    assigneeId: input.assigneeId ?? null,
    reporterId: state.userId,
    points: null,
    labels: [],
    component: null,
    sprintId: null,
    parentId: input.parentId ?? null,
    startDate: input.startDate ?? null,
    dueDate: input.dueDate ?? null,
    watchers: [...new Set([state.userId, ...(input.assigneeId ? [input.assigneeId] : [])])],
    links: [],
    docIds: input.docIds ?? [],
    rank: Math.max(0, ...ws.issues.map((candidate) => candidate.rank)) + 1,
    createdAt: now(),
    updatedAt: now(),
    comments: [],
    history: [{ id: uid("h"), actorId: state.userId, field: "Created", from: "", to: key, at: now() }],
    initiativeId: input.initiativeId,
    repository: input.repository,
    repositoryPath: input.repositoryPath,
  };
  ws.issues.push(issue);
  activity(ws, state.userId, "issue", issue.id, `${key} ${issue.title}`);
  if (input.assigneeId && input.assigneeId !== state.userId)
    ws.notifications.unshift({
      id: uid("n"),
      userId: input.assigneeId,
      text: `${USERS.find((user) => user.id === state.userId)?.name ?? "A member"} assigned ${key} to you`,
      kind: "issue",
      ref: issue.id,
      read: false,
      at: now(),
    });
  return issue;
}
function createDocument(ws: Workspace, state: State, spaceId: string, title: string, body: string) {
  const space = ws.spaces.find((candidate) => candidate.id === spaceId);
  if (!space) throw new Error("Select an available space.");
  const page: Page = {
    id: uid("pg-"),
    spaceId,
    parentId: space.homePageId || null,
    title,
    emoji: "📄",
    body,
    archived: false,
    createdAt: now(),
    updatedAt: now(),
    updatedBy: state.userId,
    createdBy: state.userId,
    comments: [],
    versions: [],
  };
  ws.pages.push(page);
  activity(ws, state.userId, "page", page.id, title);
  return page;
}

export const planningActions = {
  importSource: (workspaceId: string, input: ImportedSource) =>
    transaction(workspaceId, (ws) => {
      const source = normalizeSource(input);
      const library = ws.library ?? [];
      const existing = library.find((item) => item.provider === source.provider && item.key === source.key);
      if (!existing && library.length >= maxLibraryEntries)
        throw new Error("Remove an existing source before adding another.");
      // Monotonic revision even for rapid updates in one millisecond.
      const importedAt = new Date(
        Math.max(Date.now(), existing ? Date.parse(existing.importedAt) + 1 : 0),
      ).toISOString();
      ws.library = [
        { ...source, id: existing?.id ?? newPlanId(), importedAt },
        ...library.filter((item) => item.id !== existing?.id),
      ];
    }),
  removeSource: (workspaceId: string, sourceId: string) =>
    transaction(workspaceId, (ws) => {
      ws.library = (ws.library ?? []).filter((item) => item.id !== sourceId);
    }),
  saveAutomation: (workspaceId: string, draft: AutomationDraft | null, expected: AutomationDraft | null) => {
    const state = useT.getState();
    if (state.workspaceId !== workspaceId || (state.workspaces[workspaceId]?.automation ?? null) !== expected)
      throw new Error("This draft changed. Review the latest version and try again.");
    transaction(workspaceId, (ws) => {
      ws.automation = draft && { ...draft, version: (expected?.version ?? 0) + 1 };
    });
  },
  publishInitiative: (workspaceId: string, draftId: string, version: number) =>
    transaction(
      workspaceId,
      (ws, state) => {
        const draft = ws.automation;
        if (draft?.id !== draftId || !draft.initiative) throw new Error("Open the initiative you reviewed.");
        if (draft.initiative.artifactIds) return;
        if (draft.version !== version)
          throw new Error("The initiative changed. Review the latest version before publishing.");
        const initiative = draft.initiative;
        if (
          !ws.projects.some((project) => project.id === draft.projectId) ||
          !ws.spaces.some((space) => space.id === draft.spaceId)
        )
          throw new Error("Select a project and a space before publishing.");
        if (![initiative.name, initiative.requirements, initiative.technical].every((value) => value.trim()))
          throw new Error("Add a name, requirements, and a technical plan before publishing.");
        const sourceIds = draft.sources.map((source) => source.id);
        const requirements = createDocument(
          ws,
          state,
          draft.spaceId,
          `${initiative.name} · Requirements`,
          planContent({ body: initiative.requirements, sourceIds }, draft.sources),
        );
        const repository = [
          initiative.repository && `Repository: ${initiative.repository}`,
          initiative.path && `Path: ${initiative.path}`,
        ]
          .filter(Boolean)
          .join("\n");
        const technical = createDocument(
          ws,
          state,
          draft.spaceId,
          `${initiative.name} · Technical plan`,
          planContent(
            { body: [initiative.technical, repository].filter(Boolean).join("\n\n"), sourceIds },
            draft.sources,
          ),
        );
        initiative.artifactIds = { requirements: requirements.id, technical: technical.id };
        draft.version++;
      },
      { kind: "documents", key: `${draftId}:documents` },
    ),
  publishAutomation: (
    workspaceId: string,
    draftId: string,
    version: number,
    destination?: Pick<AutomationDraft, "projectId" | "spaceId">,
  ) =>
    transaction(
      workspaceId,
      (ws, state) => {
        const draft = ws.automation;
        if (draft?.id !== draftId) throw new Error("Open the original workspace and draft to publish it.");
        if (draft.published) return;
        if (draft.version !== version)
          throw new Error("The plan changed. Review the latest version before publishing.");
        const initiative = draft.initiative;
        const docIds = initiative?.artifactIds ? Object.values(initiative.artifactIds) : [];
        if (
          initiative &&
          (docIds.length !== 2 || docIds.some((id) => !ws.pages.some((page) => page.id === id && !page.archived)))
        )
          throw new Error("Publish the initiative’s requirements and technical plan before adding work items.");
        const items = draft.items.filter((item) => item.selected && (!initiative || item.kind !== "page"));
        const reviewed = destination ?? draft;
        const project = ws.projects.find((candidate) => candidate.id === reviewed.projectId);
        const space = ws.spaces.find((candidate) => candidate.id === reviewed.spaceId);
        const blocker = approvalBlocker(items, !!project?.statuses.length, !!space);
        if (blocker) throw new Error(blocker);
        // Persist the destination the user confirmed in the same transaction as the work.
        if (destination) {
          draft.projectId = project?.id ?? "";
          draft.spaceId = space?.id ?? "";
        }
        if (new Set(items.map((item) => item.id)).size !== items.length)
          throw new Error("Review repeated proposal identifiers.");
        for (const item of items) {
          if (!item.title.trim() || item.title.length > 160)
            throw new Error("Give every selected proposal a title up to 160 characters.");
          if (!["page", "ticket", "milestone"].includes(item.kind) || !priorities.includes(item.priority))
            throw new Error("Review proposal type and priority.");
          if (
            [item.startDate, item.dueDate].some((date) => date && !validDate(date)) ||
            (item.startDate && item.dueDate && item.startDate > item.dueDate)
          )
            throw new Error(`Check the date range on “${item.title}”.`);
          if (item.assigneeId && !USERS.some((user) => user.id === item.assigneeId))
            throw new Error(`Review the assignee for “${item.title}”.`);
        }
        const records = new Map<string, NonNullable<AutomationDraft["published"]>[number]>();
        const issueItems = [
          ...items.filter((item) => item.kind === "milestone"),
          ...items.filter((item) => item.kind === "ticket"),
        ];
        for (const item of issueItems) {
          if (!project) throw new Error("Select an available project.");
          const epic = item.epicId ? records.get(item.epicId) : undefined;
          const issue = createWork(ws, state, {
            projectId: project.id,
            type: item.kind === "milestone" ? "epic" : "task",
            title: item.title,
            description: planContent(item, draft.sources),
            priority: item.priority,
            assigneeId: item.assigneeId,
            startDate: item.startDate,
            dueDate: item.dueDate,
            parentId: epic?.id,
            docIds: [...docIds],
            initiativeId: initiative ? draft.id : undefined,
            repository: initiative?.repository.trim() || undefined,
            repositoryPath: initiative?.path.trim() || undefined,
          });
          records.set(item.id, {
            id: issue.id,
            kind: item.kind,
            title: issue.title,
            href: `/issue/${issue.key}`,
            planItemId: item.id,
          });
        }
        const milestones = [...records.values()].filter((record) => record.kind === "milestone");
        for (const item of items.filter((item) => item.kind === "page")) {
          if (!space) throw new Error("Select an available space.");
          const roadmap = /\broadmap\b/i.test(item.title);
          const page = createDocument(
            ws,
            state,
            space.id,
            item.title.trim(),
            planContent(item, draft.sources, roadmap ? milestones : []),
          );
          records.set(item.id, {
            id: page.id,
            kind: item.kind,
            title: page.title,
            href: `/s/${space.key}/${page.id}`,
            planItemId: item.id,
          });
          const linkedIds = new Set(
            issueItems
              .filter(
                (issue) =>
                  (roadmap && issue.kind === "milestone") || issue.sourceIds.some((id) => item.sourceIds.includes(id)),
              )
              .flatMap((issue) => {
                const record = records.get(issue.id);
                return record ? [record.id] : [];
              }),
          );
          for (const issue of ws.issues) if (linkedIds.has(issue.id)) issue.docIds.push(page.id);
        }
        const blockers = new Map<string, string>();
        for (const item of issueItems) {
          const record = records.get(item.id),
            blocker = item.blockedBy ? records.get(item.blockedBy) : undefined;
          if (record && blocker && blocker.kind !== "page") blockers.set(record.id, blocker.id);
        }
        for (const issueId of blockers.keys()) {
          const seen = new Set<string>();
          let cursor: string | undefined = issueId;
          while (cursor) {
            if (seen.has(cursor))
              throw new Error("Review the dependencies. A proposal cannot block itself through another item.");
            seen.add(cursor);
            cursor = blockers.get(cursor);
          }
        }
        for (const issue of ws.issues) {
          const blocker = blockers.get(issue.id);
          if (blocker) issue.links.push({ type: "is blocked by", issueId: blocker });
          for (const [otherId, blockerId] of blockers)
            if (blockerId === issue.id) issue.links.push({ type: "blocks", issueId: otherId });
        }
        draft.published = items.flatMap((item) => {
          const record = records.get(item.id);
          return record ? [record] : [];
        });
      },
      { kind: "work", key: `${draftId}:work` },
    ),
  setRoutine: (workspaceId: string, settings: RoutineSettings, at = new Date()) =>
    transaction(workspaceId, (ws) => {
      if (routineEnabled(settings) && !ws.projects.some((project) => project.id === settings.projectId))
        throw new Error("Choose a project for recurring planning.");
      if (
        !Number.isInteger(settings.weekday) ||
        settings.weekday < 0 ||
        settings.weekday > 6 ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(settings.time)
      )
        throw new Error("Choose a valid weekday and time.");
      try {
        new Intl.DateTimeFormat("en", { timeZone: settings.timeZone }).format(at);
      } catch {
        throw new Error("Choose a valid IANA time zone, such as Pacific/Auckland.");
      }
      ws.recurring = configureRoutine(ws.recurring, settings, at);
    }),
  runRoutineNow: (workspaceId: string, at = new Date()) =>
    transaction(workspaceId, (ws) => {
      if (!ws.recurring || !routineEnabled(ws.recurring.settings))
        throw new Error("Save at least one enabled routine first.");
      if (!ws.projects.some((project) => project.id === ws.recurring?.settings.projectId))
        throw new Error("Choose a project for recurring planning.");
      ws.recurring = runRoutine(planningData(ws), ws.recurring, at, true);
    }),
  processRoutines: (at: Date) =>
    transaction(null, (_ws, state) => {
      // Cloud workspaces are scheduled by the server job; the browser only catches up local workspaces.
      for (const [key, ws] of Object.entries(state.workspaces))
        if (ws.recurring && !key.startsWith("cloud:")) ws.recurring = runRoutine(planningData(ws), ws.recurring, at);
    }),
  reviewSuggestion: (workspaceId: string, suggestionId: string, edit?: SuggestionEdit | undefined) =>
    transaction(
      workspaceId,
      (ws, state) => {
        const recurring = ws.recurring;
        const suggestion = recurring?.suggestions.find((candidate) => candidate.id === suggestionId);
        if (!recurring || !suggestion) throw new Error("This suggestion is no longer available.");
        if (suggestion.review !== "pending") return;
        if (!edit) {
          suggestion.review = "dismissed";
          suggestion.reviewedAt = now();
          return;
        }
        const data = planningData(ws);
        const project = data.projects.find((candidate) => candidate.id === suggestion.projectId);
        if (!project?.statuses.length || suggestion.kind !== edit.kind)
          throw new Error("This suggestion no longer matches its project.");
        let resultId: string | undefined;
        if (suggestion.kind === "ticket" && edit.kind === "ticket") {
          const title = edit.title.trim();
          if (!title || title.length > 160) throw new Error("Enter a ticket title up to 160 characters.");
          if (edit.dueDate && !validDate(edit.dueDate)) throw new Error("Enter a valid due date.");
          if (edit.assigneeId && !USERS.some((user) => user.id === edit.assigneeId))
            throw new Error("Select a workspace member or leave the ticket unassigned.");
          if (!priorities.includes(edit.priority)) throw new Error("Choose a priority.");
          const item = { ...suggestion.item, ...edit, title };
          const duplicate = matchingIssue(item, data.issues, project.id);
          if (duplicate)
            throw new Error(`A matching ticket already exists (${duplicate.key}). Revise the proposal or dismiss it.`);
          resultId = createWork(ws, state, {
            projectId: project.id,
            type: "task",
            title,
            description: planContent(item, [suggestion.source]),
            assigneeId: edit.assigneeId,
            priority: edit.priority,
            dueDate: edit.dueDate,
          }).id;
        }
        if (suggestion.kind === "roadmap" && edit.kind === "roadmap") {
          if (roadmapStale(suggestion, data.issues, project))
            throw new Error(
              "The milestone or its supporting ticket changed. Dismiss this suggestion and run planning again.",
            );
          if (!validDate(edit.startDate) || !validDate(edit.dueDate) || edit.startDate > edit.dueDate)
            throw new Error("Choose a valid milestone date range.");
          const startDate =
            edit.startDate === calendarDay(suggestion.previousStart, suggestion.timeZone)
              ? suggestion.previousStart
              : edit.startDate;
          const dueDate =
            edit.dueDate === calendarDay(suggestion.previousDue, suggestion.timeZone)
              ? suggestion.previousDue
              : edit.dueDate;
          if (startDate === suggestion.previousStart && dueDate === suggestion.previousDue)
            throw new Error("Change the start or due date before applying.");
          const issue = ws.issues.find((candidate) => candidate.id === suggestion.epic.id);
          if (!issue) throw new Error("Milestone unavailable.");
          applyPatch(ws, issue, { startDate: startDate ?? null, dueDate: dueDate ?? null }, state.userId);
          resultId = issue.id;
        }
        if (resultId) {
          suggestion.review = "applied";
          suggestion.reviewedAt = now();
          suggestion.resultId = resultId;
        }
      },
      edit ? { kind: "recurring", key: `recurring:${suggestionId}` } : undefined,
    ),
};
