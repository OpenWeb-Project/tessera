import type { Issue, Workspace } from "./types";
import { PRIORITIES, statusOf, userById } from "./store";

export const SUPPORTED_FIELDS = ["project", "assignee", "reporter", "status", "statuscategory", "type", "priority", "sprint", "label", "component", "parent"];
export const SORT_FIELDS = ["created", "updated", "priority", "key", "due", "points", "status", "assignee", "title"];
export interface Clause { field: string; op: "=" | "!="; value: string }
export interface ParsedQuery { text: string; clauses: Clause[]; order: { field: string; dir: "asc" | "desc" } | null; errors: string[] }

export function parseQuery(input: string): ParsedQuery {
  const errors: string[] = [];
  let q = input.trim();
  let order: ParsedQuery["order"] = null;
  const om = q.match(/(?:^|\s)ORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?\s*$/i);
  if (om) {
    q = q.slice(0, om.index).trim();
    const f = om[1]!.toLowerCase();
    if (SORT_FIELDS.includes(f)) order = { field: f, dir: om[2]?.toLowerCase() === "asc" ? "asc" : "desc" };
    else errors.push(`Can't sort by "${om[1]}". Sortable fields: ${SORT_FIELDS.join(", ")}.`);
  }
  const clauses: Clause[] = [];
  const text: string[] = [];
  for (const raw of q.split(/\s+AND\s+/)) {
    let part = raw.trim();
    if (!part) continue;
    if (/\s(OR|IN|NOT|IS)\s|[~<>()]|^(OR|NOT)\s/.test(` ${part} `)) {
      errors.push(`Unsupported syntax in "${part}". Use field = value or field != value, joined with AND, plus optional ORDER BY.`);
      continue;
    }
    while (part) {
      const idx = part.search(/\w+\s*!?=/);
      if (idx < 0) { text.push(part); break; }
      if (idx > 0) { text.push(part.slice(0, idx).trim()); part = part.slice(idx); }
      const m = part.match(/^(\w+)\s*(!=|=)\s*(?:"([^"]*)"|'([^']*)'|(\S+))\s*/);
      if (!m) { text.push(part); break; }
      const field = m[1]!.toLowerCase();
      const value = (m[3] ?? m[4] ?? m[5] ?? "").trim();
      if (!SUPPORTED_FIELDS.includes(field)) errors.push(`Unknown field "${m[1]}". Supported: ${SUPPORTED_FIELDS.join(", ")}.`);
      else clauses.push({ field, op: m[2] as "=" | "!=", value });
      part = part.slice(m[0].length);
    }
  }
  return { text: text.filter(Boolean).join(" "), clauses, order, errors };
}

function candidates(ws: Workspace, i: Issue, field: string): string[] {
  const userVals = (id: string | null) => {
    const u = userById(id);
    return u ? [u.id, u.name, u.name.split(" ")[0]!] : ["empty", "unassigned", "none", "null"];
  };
  switch (field) {
    case "project": { const p = ws.projects.find((x) => x.id === i.projectId); return p ? [p.key, p.name] : []; }
    case "assignee": return userVals(i.assigneeId);
    case "reporter": return userVals(i.reporterId);
    case "status": return [statusOf(ws, i).name];
    case "statuscategory": {
      const c = statusOf(ws, i).category;
      return c === "todo" ? ["todo", "to do", "new"] : c === "inprogress" ? ["inprogress", "in progress", "indeterminate"] : ["done", "complete"];
    }
    case "type": return [i.type, i.type === "subtask" ? "sub-task" : i.type];
    case "priority": return [i.priority];
    case "sprint": {
      const s = ws.sprints.find((x) => x.id === i.sprintId);
      return s ? [s.name, s.state, ...(s.state !== "completed" ? ["open"] : [])] : ["empty", "backlog", "none"];
    }
    case "label": return i.labels.length ? i.labels : ["empty"];
    case "component": return [i.component ?? "empty"];
    case "parent": return [ws.issues.find((x) => x.id === i.parentId)?.key ?? "empty"];
    default: return [];
  }
}

export function matchIssue(ws: Workspace, i: Issue, p: ParsedQuery, userId: string): boolean {
  for (const c of p.clauses) {
    let v = c.value.toLowerCase();
    if (v === "me" || v === "currentuser()") v = userId;
    const hit = candidates(ws, i, c.field).some((x) => x.toLowerCase() === v);
    if (c.op === "=" ? !hit : hit) return false;
  }
  if (p.text) {
    const hay = `${i.key} ${i.title} ${i.description.replace(/<[^>]+>/g, " ")} ${i.labels.join(" ")}`.toLowerCase();
    for (const w of p.text.toLowerCase().split(/\s+/)) if (w && !hay.includes(w)) return false;
  }
  return true;
}

export function sortIssues(ws: Workspace, list: Issue[], order: ParsedQuery["order"]): Issue[] {
  const o = order ?? { field: "updated", dir: "desc" as const };
  const val = (i: Issue): string | number => {
    switch (o.field) {
      case "created": return i.createdAt;
      case "priority": return PRIORITIES.length - PRIORITIES.indexOf(i.priority);
      case "key": return `${i.key.split("-")[0]}-${(i.key.split("-")[1] ?? "").padStart(6, "0")}`;
      case "due": return i.dueDate ?? (o.dir === "asc" ? "9999" : "");
      case "points": return i.points ?? -1;
      case "status": return statusOf(ws, i).name;
      case "assignee": return userById(i.assigneeId)?.name ?? "~";
      case "title": return i.title.toLowerCase();
      default: return i.updatedAt;
    }
  };
  return [...list].sort((a, b) => { const x = val(a), y = val(b); const r = x < y ? -1 : x > y ? 1 : 0; return o.dir === "asc" ? r : -r; });
}

export function searchIssues(ws: Workspace, query: string, userId: string) {
  const parsed = parseQuery(query);
  return { parsed, results: sortIssues(ws, ws.issues.filter((i) => matchIssue(ws, i, parsed, userId)), parsed.order) };
}
