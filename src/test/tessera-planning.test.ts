import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { A, useT } from "@/lib/tessera/store";
import { makeDemoWorkspace, makeEmptyWorkspace, USERS } from "@/lib/tessera/seed";
import {
  type AutomationDraft,
  localPlan,
  messageSources,
  matchingIssue,
  newPlanItem,
  planContent,
  readStructuredPlan,
} from "@/lib/tessera/planning/automation";
import { draftInitiative, suggestInitiativeWork } from "@/lib/tessera/planning/initiative";
import { planningMessages, readPlanningSurface } from "@/lib/tessera/planning/a2ui-planning";
import { asPlanSource, normalizeSource, searchLibrary, slackishCopy } from "@/lib/tessera/planning/sources";
import {
  defaultRoutine,
  latestWeeklySlot,
  type RoutineSettings,
  type TicketSuggestion,
} from "@/lib/tessera/planning/recurring";
import { planningData } from "@/lib/tessera/planning/data";

const workspace = () => {
  const ws = useT.getState().workspaces["verification"];
  if (!ws) throw new Error("Missing fixture");
  return ws;
};
const project = () => {
  const p = workspace().projects[0];
  if (!p) throw new Error("Missing project");
  return p;
};
const currentDraft = () => {
  const draft = workspace().automation;
  if (!draft) throw new Error("Missing draft");
  return draft;
};
function draftPlan(): AutomationDraft {
  const sources = messageSources(
    "Milestone: Winter release from 2026-12-03 to 2026-12-19\nTask: Maya will Review launch checklist due 2026-12-12\nTask: Skip this proposal",
  );
  sources.push({
    id: "file-1",
    kind: "file",
    name: "Winter roadmap.md",
    text: "# Winter roadmap\nSummary of launch <script>alert(1)</script>",
  });
  const draft: AutomationDraft = {
    id: "draft-1",
    version: 0,
    projectId: project().id,
    spaceId: workspace().spaces[0]?.id ?? "",
    messages: [],
    sources,
    items: [],
  };
  return { ...draft, items: localPlan(draft, sources, USERS).items };
}
function findItem(draft: AutomationDraft, title: string) {
  const item = draft.items.find((item) => item.title === title);
  if (!item) throw new Error(`Missing ${title}`);
  return item;
}
const settings = (patch: Partial<RoutineSettings> = {}): RoutineSettings => ({
  ...defaultRoutine(project().id),
  timeZone: "Pacific/Auckland",
  ...patch,
});
beforeEach(() => {
  localStorage.clear();
  const ws = makeEmptyWorkspace("verification", "Synthetic verification", "maya");
  const other = makeEmptyWorkspace("other", "Other verification", "maya");
  useT.setState({
    workspaces: { verification: ws, other },
    order: ["verification", "other"],
    workspaceId: "verification",
    userId: "maya",
    hydrated: true,
  });
});
afterEach(() => vi.restoreAllMocks());

describe("reference deterministic planning", () => {
  it("revises proposal identity and retains provenance", () => {
    const draft = draftPlan(),
      task = findItem(draft, "Review launch checklist");
    expect(task.assigneeId).toBe("maya");
    expect(task.dueDate).toBe("2026-12-12");
    const review = messageSources("Rename Review launch checklist to Confirm checklist\nRemove Skip this proposal");
    const revised = localPlan(draft, review, USERS);
    const renamed = revised.items.find((item) => item.id === task.id);
    expect(renamed?.title).toBe("Confirm checklist");
    expect(renamed?.sourceIds).toContain(review[0]?.id);
    expect(revised.items.find((item) => item.title === "Skip this proposal")?.selected).toBe(false);
  });
  it("escapes generated content and rejects unsafe source links", () => {
    const item = newPlanItem("page", "Safety", "<script>alert(1)</script>", ["x"]);
    const content = planContent(item, [
      { id: "x", name: "<img>", text: "<b>unsafe</b>", kind: "library", url: "javascript:alert(1)" },
    ]);
    expect(content).not.toContain("<script>");
    expect(content).not.toContain('href="javascript:');
    expect(content).toContain("&lt;script&gt;");
  });
  it("matches duplicates by project and normalized title", () => {
    A.createIssue({ projectId: project().id, type: "task", title: "Confirm Checklist!" });
    expect(
      matchingIssue(newPlanItem("ticket", "confirm checklist"), planningData(workspace()).issues, project().id)?.title,
    ).toBe("Confirm Checklist!");
    expect(
      matchingIssue(newPlanItem("milestone", "confirm checklist"), planningData(workspace()).issues, project().id),
    ).toBeUndefined();
  });
});

describe("atomic native publication", () => {
  it("selects only approved work, links epics/docs/dependencies and persists an idempotent receipt", async () => {
    const draft = draftPlan();
    findItem(draft, "Skip this proposal").selected = false;
    const epicItem = findItem(draft, "Winter release"),
      taskItem = findItem(draft, "Review launch checklist");
    taskItem.blockedBy = epicItem.id;
    const beforePages = workspace().pages.length;
    A.saveAutomation("verification", draft, null);
    expect(workspace().issues).toHaveLength(0);
    expect(() => A.publishAutomation("verification", draft.id, 0)).toThrow(/plan changed/i);
    const version = currentDraft().version;
    A.publishAutomation("verification", draft.id, version);
    A.publishAutomation("verification", draft.id, version);
    await useT.persist.rehydrate();
    expect(workspace().issues).toHaveLength(2);
    expect(workspace().pages).toHaveLength(beforePages + 1);
    const epic = workspace().issues.find((issue) => issue.type === "epic");
    const task = workspace().issues.find((issue) => issue.type === "task");
    expect(task?.parentId).toBe(epic?.id);
    expect(task?.links).toContainEqual({ type: "is blocked by", issueId: epic?.id });
    expect(epic?.docIds).toHaveLength(1);
    expect(workspace().pages.find((page) => page.title === "Winter roadmap")?.body).toContain(`/issue/${epic?.key}`);
    expect(currentDraft().published).toHaveLength(3);
  });
  it("rolls back all native records and counters when persistence fails", () => {
    const draft = draftPlan();
    A.saveAutomation("verification", draft, null);
    const before = workspace();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage full");
    });
    expect(() => A.publishAutomation("verification", draft.id, currentDraft().version)).toThrow("Storage full");
    expect(workspace()).toBe(before);
    expect(currentDraft().published).toBeUndefined();
  });
  it("rejects dependency cycles atomically", () => {
    const draft = draftPlan(),
      epic = findItem(draft, "Winter release"),
      task = findItem(draft, "Review launch checklist");
    epic.blockedBy = task.id;
    task.blockedBy = epic.id;
    A.saveAutomation("verification", draft, null);
    const before = workspace();
    expect(() => A.publishAutomation("verification", draft.id, currentDraft().version)).toThrow(/dependencies/i);
    expect(workspace()).toBe(before);
  });
  it("does not create excluded optional dependency links", () => {
    const draft = draftPlan(),
      epic = findItem(draft, "Winter release"),
      task = findItem(draft, "Review launch checklist");
    epic.selected = false;
    task.blockedBy = epic.id;
    for (const item of draft.items) item.epicId = undefined;
    A.saveAutomation("verification", draft, null);
    A.publishAutomation("verification", draft.id, currentDraft().version);
    expect(workspace().issues.some((issue) => issue.type === "epic")).toBe(false);
    expect(workspace().issues.find((issue) => issue.title === task.title)?.links).toHaveLength(0);
  });
  it("rejects a stale draft save and publication after a workspace switch", () => {
    const draft = draftPlan();
    A.saveAutomation("verification", draft, null);
    expect(() => A.saveAutomation("verification", draft, null)).toThrow(/draft changed/i);
    A.switchWorkspace("other");
    expect(useT.getState().workspaces["other"]?.automation).toBeUndefined();
    expect(() => A.publishAutomation("verification", draft.id, 1)).toThrow(/original workspace/i);
    A.switchWorkspace("verification");
    expect(currentDraft().id).toBe(draft.id);
  });
});

describe("workspace source library and compatibility", () => {
  it("deduplicates copied Slackish JSON and preserves snapshots across removal/reload/isolation", async () => {
    const source = slackishCopy(
      JSON.stringify({
        format: "slackish-source-v1",
        url: "http://127.0.0.1:8787/#/room/selected",
        title: "Maya in Project",
        text: "Task: Confirm a release date",
      }),
    );
    if (!source) throw new Error("Copied-source fixture invalid");
    A.importSource("verification", source);
    const id = workspace().library?.[0]?.id;
    A.importSource("verification", { ...source, text: "Task: Confirm a launch date" });
    await useT.persist.rehydrate();
    expect(workspace().library).toHaveLength(1);
    expect(workspace().library?.[0]?.id).toBe(id);
    expect(searchLibrary(workspace().library ?? [], "maya launch", "slackish")).toHaveLength(1);
    expect(searchLibrary(workspace().library ?? [], "maya launch", "document")).toHaveLength(0);
    const imported = workspace().library?.[0];
    if (!imported) throw new Error("Import missing");
    const snapshot = asPlanSource(imported);
    A.switchWorkspace("other");
    expect(useT.getState().workspaces["other"]?.library ?? []).toHaveLength(0);
    expect(() => A.importSource("verification", source)).toThrow(/original workspace/i);
    A.switchWorkspace("verification");
    A.removeSource("verification", imported.id);
    expect(snapshot.text).toBe("Task: Confirm a launch date");
    expect(workspace().issues).toHaveLength(0);
  });
  it("normalizes imported text to 24000 characters and rejects unsafe URLs", () => {
    expect(normalizeSource({ provider: "document", key: "x", name: "x", text: "a".repeat(24001) }).text).toHaveLength(
      24000,
    );
    expect(() =>
      normalizeSource({ provider: "document", key: "x", name: "x", text: "x", url: "javascript:alert(1)" }),
    ).toThrow(/HTTP/i);
  });
  it("hydrates old native workspaces without resetting data, theme, key or counters", async () => {
    const old = makeDemoWorkspace(Date.UTC(2026, 10, 21));
    old.name = "Edited original";
    const first = old.issues[0];
    if (!first) throw new Error("Missing demo fixture");
    first.title = "Retain my edited issue";
    localStorage.setItem(
      "tessera-v1",
      JSON.stringify({
        state: {
          theme: "dark",
          workspaceId: old.id,
          workspaces: { [old.id]: old },
          order: [old.id],
          userId: "maya",
          sidebarOpen: true,
        },
        version: 0,
      }),
    );
    await useT.persist.rehydrate();
    const restored = useT.getState().workspaces[old.id];
    expect(restored?.issues).toEqual(old.issues);
    expect(restored?.pages).toEqual(old.pages);
    expect(restored?.sprints).toEqual(old.sprints);
    expect(restored?.projects).toEqual(old.projects);
    expect(restored?.automation).toBeNull();
    expect(restored?.library).toEqual([]);
    expect(restored?.recurring).toBeNull();
    expect(useT.getState().theme).toBe("dark");
  });
});

describe("initiative review", () => {
  it("creates exactly two reviewed native documents before any selected work and retains repository metadata", async () => {
    const draft = draftPlan();
    draft.items = [];
    draft.initiative = {
      ...draftInitiative("feature", "I want a “Pilot dashboard” feature.", draft.sources),
      repository: "team/dashboard",
      path: "src/features/pilot",
    };
    const items = suggestInitiativeWork(draft, []);
    expect(items).toHaveLength(3);
    expect(items.every((item) => !item.selected)).toBe(true);
    expect(items[1]?.blockedBy).toBe(items[0]?.id);
    draft.items = items.map((item, index) => ({ ...item, selected: index < 2 }));
    A.saveAutomation("verification", draft, null);
    expect(() => A.publishAutomation("verification", draft.id, 1)).toThrow(/Publish the initiative/i);
    const before = workspace().pages.length;
    A.publishInitiative("verification", draft.id, 1);
    A.publishInitiative("verification", draft.id, 1);
    expect(workspace().pages).toHaveLength(before + 2);
    expect(workspace().issues).toHaveLength(0);
    A.publishAutomation("verification", draft.id, currentDraft().version);
    await useT.persist.rehydrate();
    expect(workspace().issues).toHaveLength(2);
    expect(
      workspace().issues.every(
        (issue) =>
          issue.docIds.length === 2 &&
          issue.repository === "team/dashboard" &&
          issue.repositoryPath === "src/features/pilot",
      ),
    ).toBe(true);
    expect(currentDraft().published?.map((record) => record.planItemId)).toEqual(
      items.slice(0, 2).map((item) => item.id),
    );
    expect(readPlanningSurface(planningMessages("published", "4/5"))?.entries[1]?.button?.action.event.name).toBe(
      "suggestWork",
    );
  });
});

describe("opt-in recurring review", () => {
  it("uses Auckland weekly boundaries and catches up only the latest overdue slot, including inactive workspaces", () => {
    const config = settings({ summary: true });
    const before = new Date("2026-11-23T08:59:00+13:00"),
      due = new Date("2026-11-23T09:00:00+13:00");
    expect(latestWeeklySlot(config, before)).toBe("2026-11-16");
    expect(latestWeeklySlot(config, due)).toBe("2026-11-23");
    A.setRoutine("verification", config, before);
    A.processRoutines(before);
    expect(workspace().recurring?.digests).toHaveLength(0);
    A.switchWorkspace("other");
    A.processRoutines(due);
    A.switchWorkspace("verification");
    expect(workspace().recurring?.digests.map((digest) => digest.slot)).toEqual(["2026-11-23"]);
    A.processRoutines(new Date("2026-11-25T08:00:00+13:00"));
    A.processRoutines(new Date("2026-12-14T13:00:00+13:00"));
    expect(workspace().recurring?.digests.map((digest) => digest.slot)).toEqual(["2026-12-14", "2026-11-23"]);
  });
  it("is opt-in, deduplicates Run now, and only creates approved edits", () => {
    A.importSource("verification", {
      provider: "slackish",
      key: "meeting",
      name: "Launch thread",
      text: "Task: Maya will Review final numbers due 2026-11-28\n[ ] Prepare a sample",
    });
    A.processRoutines(new Date());
    expect(workspace().recurring).toBeUndefined();
    A.setRoutine("verification", settings({ triage: true }));
    A.runRoutineNow("verification");
    A.runRoutineNow("verification");
    expect(workspace().issues).toHaveLength(0);
    expect(workspace().recurring?.suggestions).toHaveLength(2);
    const proposal = workspace().recurring?.suggestions.find(
      (s): s is TicketSuggestion => s.kind === "ticket" && s.item.title === "Review final numbers",
    );
    if (!proposal) throw new Error("Missing suggestion");
    const edit = {
      kind: "ticket" as const,
      title: "Review final sales numbers",
      body: proposal.item.body,
      priority: proposal.item.priority,
    };
    A.reviewSuggestion("verification", proposal.id, edit);
    A.reviewSuggestion("verification", proposal.id, edit);
    expect(workspace().issues).toHaveLength(1);
    expect(workspace().issues[0]?.description).toContain("Launch thread");
    const other = workspace().recurring?.suggestions.find((s) => s.id !== proposal.id);
    if (!other) throw new Error("Missing second suggestion");
    A.reviewSuggestion("verification", other.id);
    A.runRoutineNow("verification");
    expect(workspace().recurring?.suggestions).toHaveLength(2);
    expect(workspace().recurring?.suggestions.find((s) => s.id === other.id)?.review).toBe("dismissed");
    A.setRoutine("verification", settings());
    A.importSource("verification", {
      provider: "document",
      key: "ignored",
      name: "Ignored",
      text: "Task: Ignored after opt out",
    });
    A.processRoutines(new Date());
    expect(workspace().recurring?.suggestions).toHaveLength(2);
  });
  it("retains roadmap evidence, rejects stale approvals and changes only the reviewed milestone", () => {
    const epic = A.createIssue({
      projectId: project().id,
      type: "epic",
      title: "Regression epic",
      startDate: "2026-11-24",
      dueDate: "2026-11-26",
    });
    const child = A.createIssue({
      projectId: project().id,
      type: "task",
      title: "Regression blocker",
      parentId: epic.id,
      dueDate: "2026-11-30",
    });
    A.setRoutine("verification", settings({ roadmap: true }));
    A.runRoutineNow("verification");
    const first = workspace().recurring?.suggestions.find((s) => s.kind === "roadmap");
    if (!first || first.kind !== "roadmap") throw new Error("Missing roadmap");
    expect(first.evidence.id).toBe(child.id);
    expect(first.dueDate).toBe("2026-11-30");
    A.updateIssue(child.id, { dueDate: "2026-12-02" });
    expect(() =>
      A.reviewSuggestion("verification", first.id, {
        kind: "roadmap",
        startDate: first.startDate,
        dueDate: first.dueDate,
      }),
    ).toThrow(/supporting ticket changed/i);
    A.reviewSuggestion("verification", first.id);
    A.runRoutineNow("verification");
    const latest = workspace().recurring?.suggestions.find((s) => s.kind === "roadmap" && s.review === "pending");
    if (!latest || latest.kind !== "roadmap") throw new Error("Missing latest roadmap");
    A.reviewSuggestion("verification", latest.id, {
      kind: "roadmap",
      startDate: latest.startDate,
      dueDate: "2026-12-04",
    });
    expect(workspace().issues.find((issue) => issue.id === epic.id)?.dueDate).toBe("2026-12-04");
    expect(workspace().issues.find((issue) => issue.id === child.id)?.dueDate).toBe("2026-12-02");
    expect(
      workspace()
        .issues.find((issue) => issue.id === epic.id)
        ?.history.some((entry) => entry.field === "Due date"),
    ).toBe(true);
  });
  it("validates the time zone without committing invalid settings", () => {
    expect(() => A.setRoutine("verification", settings({ timeZone: "not-a-zone" }))).toThrow(/time zone/i);
    expect(workspace().recurring).toBeUndefined();
  });
});
describe("structured planning import", () => {
  const raw = JSON.stringify({
    version: 1,
    items: [
      {
        id: "M3",
        kind: "milestone",
        title: "Community event",
        description: "Run the event.",
        acceptance: "Review closeout.",
      },
      {
        id: "T1",
        kind: "ticket",
        title: "Rehearse admission",
        milestoneId: "M3",
        description: "Run without Wi-Fi.",
        acceptance: "Reconcile admission.",
        evidenceIds: ["S39"],
      },
    ],
  });
  it("rejects missing parent rows and never preselects imported work", () => {
    const items = readStructuredPlan(raw);
    expect(items.every((item) => !item.selected)).toBe(true);
    expect(items[1]?.epicId).toBe(items[0]?.id);
    expect(items[1]?.body).toContain("S39");
    expect(() => readStructuredPlan(raw.replace('"milestoneId":"M3"', '"milestoneId":"missing"'))).toThrow(
      /needs the ID/,
    );
  });
  it("publishes an older draft to the displayed destination without reselecting it", () => {
    const draft = draftPlan();
    draft.projectId = "";
    draft.spaceId = "";
    draft.items = [
      ...readStructuredPlan(raw).map((item) => ({ ...item, selected: true })),
      newPlanItem("page", "Pilot runbook", "Checklist"),
    ];
    A.saveAutomation("verification", draft, null);
    const prior = currentDraft();
    const destination = { projectId: project().id, spaceId: workspace().spaces[0]!.id };
    expect(() => A.publishAutomation("verification", draft.id, prior.version - 1, destination)).toThrow(
      /plan changed/i,
    );
    expect(() =>
      A.publishAutomation("verification", draft.id, prior.version, { ...destination, projectId: "removed" }),
    ).toThrow(/choose a project/i);
    expect(currentDraft()).toBe(prior);
    expect(workspace().issues).toHaveLength(0);

    A.publishAutomation("verification", draft.id, prior.version, destination);

    expect(currentDraft()).toMatchObject(destination);
    expect(currentDraft().published).toHaveLength(3);
    expect(workspace().issues.every((issue) => issue.projectId === destination.projectId)).toBe(true);
    expect(workspace().issues[1]?.parentId).toBe(workspace().issues[0]?.id);
    expect(workspace().pages.find((page) => page.title === "Pilot runbook")?.spaceId).toBe(destination.spaceId);
  });
  it("blocks approval if a selected ticket’s milestone is excluded, then links the undated milestone when both are approved", () => {
    const draft = draftPlan();
    draft.items = readStructuredPlan(raw);
    draft.items[1]!.selected = true;
    A.saveAutomation("verification", draft, null);
    expect(() => A.publishAutomation("verification", draft.id, currentDraft().version)).toThrow(/parent milestone/);
    expect(workspace().issues).toHaveLength(0);
    const prior = currentDraft();
    A.saveAutomation(
      "verification",
      { ...prior, items: prior.items.map((item) => ({ ...item, selected: true })) },
      prior,
    );
    A.publishAutomation("verification", draft.id, currentDraft().version);
    expect(workspace().issues[1]?.parentId).toBe(workspace().issues[0]?.id);
    expect(workspace().issues[0]?.dueDate).toBeNull();
  });
});
