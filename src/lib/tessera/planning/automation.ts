import { z } from "zod";
import type { InitiativeDraft } from "./initiative";
import type { Issue, Priority, User } from "./types";

export const kinds = ["page", "ticket", "milestone"] as const;
export const priorities: Priority[] = ["highest", "high", "medium", "low", "lowest"];
export const kindLabels = { page: "Page", ticket: "Ticket", milestone: "Milestone" };
export type PlanKind = (typeof kinds)[number];
export interface PlanSource {
  id: string;
  name: string;
  text: string;
  url?: string | undefined;
  filePath?: string | undefined;
  kind: "message" | "file" | "link" | "library";
}
export interface PlanItem {
  id: string;
  kind: PlanKind;
  title: string;
  body: string;
  sourceIds: string[];
  selected: boolean;
  priority: Priority;
  ownerName?: string | undefined;
  assigneeId?: string | undefined;
  startDate?: string | undefined;
  dueDate?: string | undefined;
  epicId?: string | undefined;
  blockedBy?: string | undefined;
  phase?: 1 | 2 | 3 | undefined;
}
export interface AutomationDraft {
  id: string;
  version: number;
  projectId: string;
  spaceId: string;
  sources: PlanSource[];
  messages: { role: "user" | "assistant"; text: string; sourceIds?: string[] | undefined }[];
  items: PlanItem[];
  initiative?: InitiativeDraft | undefined;
  published?:
    { id: string; kind: PlanKind; title: string; href: string; planItemId?: string | undefined }[] | undefined;
}

export const newPlanId = () => crypto.randomUUID();
export const newPlanItem = (kind: PlanKind, title = "", body = "", sourceIds: string[] = []): PlanItem => ({
  id: newPlanId(),
  kind,
  title,
  body,
  sourceIds,
  selected: true,
  priority: "medium",
});

const structuredRow = z
  .object({
    id: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_-]{1,40}$/),
    kind: z.enum(["milestone", "ticket"]),
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(8_000),
    acceptance: z.string().trim().min(1).max(8_000),
    evidenceIds: z
      .array(
        z
          .string()
          .trim()
          .regex(/^[a-zA-Z0-9_-]{1,40}$/),
      )
      .max(40)
      .default([]),
    ownerRole: z.string().trim().min(1).max(160).optional(),
    milestoneId: z.string().trim().optional(),
  })
  .strict();
const structuredBatch = z
  .object({
    version: z.literal(1),
    items: z.array(structuredRow).min(1).max(40),
  })
  .strict();

export function readStructuredPlan(text: string): PlanItem[] {
  if (new TextEncoder().encode(text).length > 64_000) throw new Error("Use a JSON batch up to 64 KB.");
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new Error("Enter valid JSON. Use the example for the required fields.");
  }
  const parsed = structuredBatch.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new Error(`Check ${first?.path.join(".") || "the batch"}: ${first?.message ?? "invalid value"}`);
  }
  const rows = parsed.data.items;
  const byId = new Map(rows.map((row) => [row.id, row]));
  if (byId.size !== rows.length) throw new Error("Give every imported row a unique ID.");
  const titles = new Set(rows.map((row) => `${row.kind}:${normalizedWorkTitle(row.title)}`));
  if (titles.size !== rows.length) throw new Error("Rename repeated items of the same type before importing.");
  const ids = new Map(rows.map((row) => [row.id, newPlanId()]));
  return rows.map((row) => {
    if (row.kind === "milestone" && row.milestoneId)
      throw new Error(`Only tickets can have a parent milestone: ${row.id}.`);
    if (row.kind === "ticket" && (!row.milestoneId || byId.get(row.milestoneId)?.kind !== "milestone")) {
      throw new Error(`Ticket ${row.id} needs the ID of a milestone in this batch.`);
    }
    const body = [
      row.description,
      `Acceptance criteria: ${row.acceptance}`,
      row.ownerRole && `Proposed owner: ${row.ownerRole}`,
      row.evidenceIds.length && `Evidence references: ${[...new Set(row.evidenceIds)].join(", ")}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    return {
      ...newPlanItem(row.kind, row.title, body),
      id: ids.get(row.id)!,
      epicId: row.milestoneId ? ids.get(row.milestoneId) : undefined,
      selected: false,
    };
  });
}

export const structuredPlanExample = JSON.stringify(
  {
    version: 1,
    items: [
      {
        id: "M1",
        kind: "milestone",
        title: "Run the pilot",
        description: "Operate one small event.",
        acceptance: "Review the event closeout.",
      },
      {
        id: "T1",
        kind: "ticket",
        title: "Rehearse check-in",
        milestoneId: "M1",
        description: "Use synthetic attendees.",
        acceptance: "Reconcile fallback admissions.",
        evidenceIds: ["S39"],
      },
    ],
  },
  null,
  2,
);

export function approvalBlocker(items: PlanItem[], hasProject: boolean, hasSpace: boolean) {
  const selected = items.filter((item) => item.selected);
  if (!selected.length) return "Select the proposals you want to create.";
  if (selected.some((item) => item.kind !== "page") && !hasProject) return "Choose a project for the selected work.";
  if (selected.some((item) => item.kind === "page") && !hasSpace) return "Choose a space for the selected pages.";
  if (selected.some((item) => !item.title.trim())) return "Give every selected proposal a title.";
  const invalidParent = selected.find(
    (item) =>
      item.kind === "ticket" &&
      item.epicId &&
      !selected.some((parent) => parent.id === item.epicId && parent.kind === "milestone"),
  );
  if (invalidParent) return `Select the parent milestone for “${invalidParent.title}”.`;
  return undefined;
}

export function resolveOwner(name: string | undefined, users: User[]) {
  if (!name) return undefined;
  const normalized = name.trim().toLowerCase();
  const matches = users.filter((user) => {
    const full = user.name.toLowerCase();
    return full === normalized || full.split(/\s+/)[0] === normalized;
  });
  return matches.length === 1 ? matches[0]?.id : undefined;
}

export function matchingIssue(item: PlanItem, issues: Issue[], projectId: string) {
  const title = normalizedWorkTitle(item.title);
  return item.kind !== "page" && title
    ? issues.find(
        (issue) =>
          issue.projectId === projectId &&
          (issue.type === "epic") === (item.kind === "milestone") &&
          normalizedWorkTitle(issue.title) === title,
      )
    : undefined;
}

export const normalizedWorkTitle = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function sourceLink(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function messageSources(text: string): PlanSource[] {
  if (!text) return [];
  const links = [...new Set(text.match(/https?:\/\/[^\s<>"']+/gi) ?? [])]
    .map((value) => sourceLink(value.replace(/[),.;!?]+$/, "")))
    .filter((url): url is string => !!url);
  return [
    { id: newPlanId(), name: "Chat message", text, kind: "message" },
    ...links.slice(0, 6).map((url) => ({ id: newPlanId(), name: url, text: "", kind: "link" as const, url })),
  ];
}

const recordPattern = /^(page|document|notes?|ticket|task|action(?: item)?|todo|milestone|epic)\s*:\s*(.+)$/i;
const workVerb =
  /^(?:please\s+)?(?:fix|build|design|review|write|draft|update|add|create|send|ship|test|confirm|prepare|schedule|launch|investigate|publish|implement|follow up|finish|set up)\b/i;

function classify(line: string) {
  const value = line.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)?(?:\[ \]\s*)?/, "").trim();
  const match = value.match(recordPattern);
  if (match) {
    const label = match[1]?.toLowerCase() ?? "";
    const kind: PlanKind = /page|document|note/.test(label)
      ? "page"
      : /milestone|epic/.test(label)
        ? "milestone"
        : "ticket";
    return { kind, value: match[2] ?? "" };
  }
  if (
    workVerb.test(value) ||
    /^\p{Lu}[\p{L}'-]*(?:\s+\p{Lu}[\p{L}'-]*)?\s*(?::|\b(?:will|to|owns?)\b)\s+/u.test(value)
  ) {
    return { kind: "ticket" as const, value };
  }
  return undefined;
}

function extractItem(kind: PlanKind, value: string, sources: string[], users: User[]) {
  const dates = [...value.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map((match) => match[0]).filter(validDate);
  const owner =
    value.match(/(?:^|[\s,;])(?:owner|assignee)\s*:\s*([\p{L} .'’-]+?)(?=\s+(?:due|from|by|priority)\b|[,;|]|$)/iu) ??
    value.match(/^(\p{Lu}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}.'’-]*)?)\s*(?::\s+|\s+(?:will|to|owns?)\s+)/u);
  const cleanup = value
    .replace(/\b(?:due|by|from|to|start(?:s|ing)?|end(?:s|ing)?)\s*:?\s*\d{4}-\d{2}-\d{2}\b/gi, "")
    .replace(/\b(?:owner|assignee|priority)\s*:.*$/i, "")
    .replace(/\s*[,;|.]+\s*$/, "");
  const title = (owner?.index === 0 && !/^(owner|assignee)\b/i.test(value) ? cleanup.slice(owner[0].length) : cleanup)
    .trim()
    .slice(0, 160);
  const item = newPlanItem(kind, title || value.trim().slice(0, 160), value, sources);
  const priority = value.match(/\bpriority\s*:\s*(highest|high|medium|low|lowest)\b/i)?.[1]?.toLowerCase() as
    Priority | undefined;
  item.priority = priority ?? (/\b(urgent|blocker|critical)\b/i.test(value) ? "high" : "medium");
  item.ownerName = owner?.[1]?.trim();
  item.assigneeId = resolveOwner(item.ownerName, users);
  item.dueDate = dates.at(-1);
  if (kind === "milestone") item.startDate = dates[0];
  return item;
}

export function sourceActions(source: PlanSource, users: User[]) {
  const actions: PlanItem[] = [];
  for (const line of source.text.split(/\r?\n/)) {
    const text = line.trim();
    const candidate = text.replace(/^(?:[-*•]\s+|\d+[.)]\s+)*(?:\[ \]\s*)?/, "");
    const explicit = /^(?:ticket|task|action(?: item)?|todo)\s*:/i.test(candidate);
    const requested =
      /^please\s+/i.test(candidate) || /^\p{Lu}[\p{L}'-]*(?:\s+\p{Lu}[\p{L}'-]*)?\s+(?:will|owns?)\s+/u.test(candidate);
    const listed = text !== candidate && workVerb.test(candidate);
    if (!(explicit || requested || listed)) continue;
    const match = classify(candidate);
    if (match?.kind === "ticket") actions.push(extractItem("ticket", match.value, [source.id], users));
    if (actions.length >= 40) break;
  }
  return actions;
}

function reviseItem(line: string, items: PlanItem[], users: User[], sourceId?: string) {
  const instruction = line.match(
    /^(?:please\s+)?(rename|remove|exclude|include|assign|set priority(?: of)?|move|reschedule)\s+(.+?)(?:\s+(?:to|as)\s+(.+))?\s*$/i,
  );
  if (!instruction) return false;
  const [, operation, target, value] = instruction;
  if (!operation || !target) return false;
  const title = target.replace(/^["“]|["”]$/g, "").toLowerCase();
  const matches = items.filter(
    (item) => item.title.toLowerCase() === title || item.title.toLowerCase().includes(title),
  );
  if (matches.length !== 1) return false;
  const item = matches[0];
  if (!item) return false;
  switch (operation.toLowerCase()) {
    case "rename":
      if (!value) return false;
      item.title = value.replace(/^["“]|["”]$/g, "").slice(0, 160);
      break;
    case "remove":
    case "exclude":
      item.selected = false;
      break;
    case "include":
      item.selected = true;
      break;
    case "assign":
      if (!value) return false;
      item.ownerName = value;
      item.assigneeId = resolveOwner(value, users);
      break;
    case "move":
    case "reschedule": {
      const dates = value?.match(/\d{4}-\d{2}-\d{2}/g)?.filter(validDate);
      if (!dates?.length) return false;
      item.dueDate = dates.at(-1);
      if (item.kind === "milestone") item.startDate = dates[0];
      break;
    }
    default: {
      const priority = value?.toLowerCase() as Priority;
      if (!priorities.includes(priority)) return false;
      item.priority = priority;
    }
  }
  if (sourceId && !item.sourceIds.includes(sourceId)) item.sourceIds.push(sourceId);
  return true;
}

export function localPlan(draft: AutomationDraft, added: PlanSource[], users: User[]) {
  const items = structuredClone(draft.items);
  const links = added.filter((source) => source.kind === "link").map((source) => source.id);
  let proposed = 0;
  let revised = 0;
  const add = (item: PlanItem) => {
    const existing = items.find(
      (candidate) => candidate.kind === item.kind && candidate.title.toLowerCase() === item.title.toLowerCase(),
    );
    if (existing) {
      existing.sourceIds = [...new Set([...existing.sourceIds, ...item.sourceIds])];
      return existing;
    }
    if (items.length >= 40) return undefined;
    items.push(item);
    proposed++;
    return item;
  };

  for (const source of added.filter((source) => source.kind !== "link")) {
    const lines = source.text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const sourceIds = source.kind === "message" ? [source.id, ...links] : [source.id];
    let epicId: string | undefined;
    const goal =
      source.kind === "message" &&
      lines[0]?.match(
        /^(?:please\s+)?(?:make |create |draft |build )?(?:a )?(?:plan|roadmap)\s+(?:for\s+)?(.+?)[.!?]?$/i,
      );
    if (goal && !draft.items.length) {
      const milestone = extractItem("milestone", goal[1] ?? "", sourceIds, users);
      epicId = add(milestone)?.id;
      add(newPlanItem("page", (goal[1] ?? "").slice(0, 150) + " roadmap", source.text, sourceIds));
    }
    const heading = lines.find((line) => /^#{1,6}\s/.test(line));
    if (source.kind === "file" || source.kind === "library") {
      const name = source.kind === "file" ? source.name.replace(/\.[^.]+$/, "") : source.name;
      add(newPlanItem("page", (heading?.replace(/^#+\s+/, "") || name).slice(0, 160), source.text, sourceIds));
    }
    for (const line of lines.slice(goal ? 1 : 0)) {
      if (source.kind === "message" && reviseItem(line, items, users, source.id)) {
        revised++;
        continue;
      }
      const match = classify(
        line.replace(/^(?:please\s+)?add\s+(?:a\s+)?(?=(?:ticket|task|action|page|milestone|epic)\s*:)/i, ""),
      );
      if (!match) continue;
      const item = extractItem(match.kind, match.value, sourceIds, users);
      if (item.kind === "ticket") item.epicId = epicId;
      const proposal = add(item);
      if (item.kind === "milestone") epicId = proposal?.id;
    }
    if (
      !draft.items.length &&
      !proposed &&
      source.kind === "message" &&
      lines.some((line) => !/^https?:\/\//i.test(line))
    ) {
      const first = (lines[0] ?? "").replace(/^#+\s*/, "");
      add(newPlanItem("page", first.slice(0, 100), source.text, sourceIds));
    }
  }
  const reply = [
    proposed ? `Added ${proposed} ${proposed === 1 ? "proposal" : "proposals"}.` : "",
    revised ? `Revised ${revised} ${revised === 1 ? "proposal" : "proposals"}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    items,
    reply:
      reply ||
      "I saved this as context. To change the plan, try “Rename [title] to [new title]”, “Assign [title] to [name]”, or edit the proposal directly.",
  };
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );

export function planContent(
  item: Pick<PlanItem, "body" | "sourceIds">,
  sources: PlanSource[],
  links: { href: string; title: string }[] = [],
) {
  const body = item.body
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
  const citations = sources
    .filter((source) => item.sourceIds.includes(source.id))
    .map((source) => {
      const url = sourceLink(source.url);
      const name = escapeHtml(source.name);
      const excerpt = source.text === item.body ? "" : escapeHtml(source.text.slice(0, 360).trim());
      return `<li><p>${url ? `<a href="${escapeHtml(url)}">${name}</a>` : name}${excerpt ? ` — ${excerpt}${source.text.length > 360 ? "…" : ""}` : ""}</p></li>`;
    })
    .join("");
  const work = links
    .map((link) => `<li><p><a href="${escapeHtml(link.href)}">${escapeHtml(link.title)}</a></p></li>`)
    .join("");
  return `${body}${work ? `<h2>Milestones</h2><ul>${work}</ul>` : ""}${citations ? `<h2>Sources</h2><ul>${citations}</ul>` : ""}`;
}
