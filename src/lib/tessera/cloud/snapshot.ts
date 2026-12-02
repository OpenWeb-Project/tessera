import type { Workspace } from "../types";

/** Local cache key for a cloud workspace; keeps legacy browser workspaces untouched. */
export const cloudKey = (cloudId: string) => `cloud:${cloudId}`;
export const isCloudKey = (key: string) => key.startsWith("cloud:");

export interface SnapshotCounts { projects: number; issues: number; sprints: number; spaces: number; pages: number; sources: number; comments: number; history: number }
export interface SnapshotCheck { ok: boolean; errors: string[]; warnings: string[]; counts: SnapshotCounts }

const ARRAYS = ["projects", "sprints", "issues", "spaces", "pages", "notifications", "activity", "stars", "filters"] as const;

export function countSnapshot(ws: Workspace): SnapshotCounts {
  return {
    projects: ws.projects.length, issues: ws.issues.length, sprints: ws.sprints.length, spaces: ws.spaces.length, pages: ws.pages.length,
    sources: ws.library?.length ?? 0,
    comments: ws.issues.reduce((n, i) => n + i.comments.length, 0) + ws.pages.reduce((n, p) => n + p.comments.length, 0),
    history: ws.issues.reduce((n, i) => n + i.history.length, 0),
  };
}

/** Validates an exported/imported workspace without changing it. IDs are preserved exactly. */
export function checkSnapshot(input: unknown): SnapshotCheck {
  const errors: string[] = [], warnings: string[] = [];
  const empty: SnapshotCounts = { projects: 0, issues: 0, sprints: 0, spaces: 0, pages: 0, sources: 0, comments: 0, history: 0 };
  if (!input || typeof input !== "object") return { ok: false, errors: ["Not a workspace object."], warnings, counts: empty };
  const ws = input as Workspace;
  if (typeof ws.id !== "string" || !ws.id) errors.push("Missing workspace id.");
  if (typeof ws.name !== "string" || !ws.name.trim()) errors.push("Missing workspace name.");
  for (const k of ARRAYS) if (!Array.isArray((ws as unknown as Record<string, unknown>)[k])) errors.push(`Missing ${k} list.`);
  if (errors.length) return { ok: false, errors, warnings, counts: empty };
  const dup = (list: { id: string }[], label: string) => { const seen = new Set<string>(); for (const x of list) { if (seen.has(x.id)) errors.push(`Duplicate ${label} id ${x.id}.`); seen.add(x.id); } };
  dup(ws.projects, "project"); dup(ws.issues, "issue"); dup(ws.sprints, "sprint"); dup(ws.spaces, "space"); dup(ws.pages, "page");
  const keys = new Set<string>();
  for (const i of ws.issues) { if (keys.has(i.key)) errors.push(`Duplicate issue key ${i.key}.`); keys.add(i.key); }
  const projectIds = new Set(ws.projects.map((p) => p.id)), issueIds = new Set(ws.issues.map((i) => i.id)), pageIds = new Set(ws.pages.map((p) => p.id));
  for (const i of ws.issues) {
    if (!projectIds.has(i.projectId)) errors.push(`${i.key} belongs to a missing project.`);
    if (i.parentId && !issueIds.has(i.parentId)) warnings.push(`${i.key} points to a missing parent.`);
    for (const l of i.links) if (!issueIds.has(l.issueId)) warnings.push(`${i.key} links to a missing issue.`);
    for (const d of i.docIds) if (!pageIds.has(d)) warnings.push(`${i.key} links to a missing page.`);
  }
  for (const p of ws.projects) {
    const max = ws.issues.filter((i) => i.projectId === p.id).reduce((m, i) => Math.max(m, Number(i.key.split("-").pop()) || 0), 0);
    if (p.nextNum <= max) errors.push(`${p.key} key counter (${p.nextNum}) is behind existing issue ${p.key}-${max}.`);
  }
  return { ok: errors.length === 0, errors, warnings, counts: countSnapshot(ws) };
}

/** A snapshot is plain JSON; transient UI-only fields never live on Workspace. */
export const toSnapshot = (ws: Workspace): Workspace => JSON.parse(JSON.stringify(ws)) as Workspace;

export type SaveOutcome = { kind: "saved"; revision: number } | { kind: "conflict"; remoteRevision: number };
export function interpretSave(expected: number, row: { ok: boolean; revision: number } | undefined): SaveOutcome {
  if (!row) return { kind: "conflict", remoteRevision: expected };
  return row.ok ? { kind: "saved", revision: row.revision } : { kind: "conflict", remoteRevision: row.revision };
}
