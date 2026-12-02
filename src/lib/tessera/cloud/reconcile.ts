import type { Workspace } from "../types";
import type { RecurringPlanning } from "../planning/recurring";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const idOf = (v: unknown) => (isObj(v) && typeof v["id"] === "string" ? (v["id"] as string) : null);
const idArray = (v: unknown): v is Obj[] => Array.isArray(v) && v.every((x) => idOf(x) !== null);

/**
 * Three-way revert of a failed publish: removes exactly what the publish changed (before -> published)
 * from the current local state, keeping every edit made while the publish was in flight.
 * Parts edited after the publish keep the newer local value.
 */
export function revertDelta<T>(before: T, published: T, current: T): T {
  if (current === published || Object.is(current, published)) return before;
  if (Object.is(before, published)) return current;
  if (idArray(before) && idArray(published) && idArray(current)) {
    const b = new Map(before.map((x) => [idOf(x)!, x])), p = new Map(published.map((x) => [idOf(x)!, x]));
    const out: Obj[] = [];
    for (const item of current) {
      const id = idOf(item)!;
      const was = b.get(id), pub = p.get(id);
      if (!was && pub) { if (item !== pub) out.push(item); continue; } // created by the publish: drop unless edited since
      out.push(was && pub ? revertDelta(was, pub, item) : item);
    }
    const present = new Set(current.map((x) => idOf(x)));
    for (const [id, was] of b) if (!p.has(id) && !present.has(id)) out.splice(Math.min(before.indexOf(was), out.length), 0, was); // removed by the publish
    return out as T;
  }
  if (isObj(before) && isObj(published) && isObj(current)) {
    const out: Obj = { ...current };
    for (const k of new Set([...Object.keys(before), ...Object.keys(published)])) {
      const v = revertDelta(before[k], published[k], current[k]);
      if (v === undefined) delete out[k]; else out[k] = v;
    }
    return out as T;
  }
  return current;
}

/** Stable comparison of JSON values, independent of key order (jsonb reorders keys). */
export function sameJson(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown => Array.isArray(v) ? v.map(norm) : isObj(v)
    ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, norm(v[k])])) : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}
export const withoutRecurring = (ws: Workspace) => { const { recurring: _r, ...rest } = ws; return rest; };

/** Merges a server-scheduled recurring run into local state. Local review decisions and settings win. */
export function mergeRecurring(local: RecurringPlanning | null | undefined, remote: RecurringPlanning | null | undefined): RecurringPlanning | null | undefined {
  if (!remote) return local;
  if (!local) return remote;
  const localById = new Map(local.suggestions.map((s) => [s.id, s]));
  const suggestions = [...remote.suggestions.map((s) => { const l = localById.get(s.id); return l && l.review !== "pending" ? l : s; })];
  for (const s of local.suggestions) if (!suggestions.some((x) => x.id === s.id)) suggestions.push(s);
  suggestions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const digests = [...remote.digests, ...local.digests.filter((d) => !remote.digests.some((r) => r.id === d.id))].slice(0, 16);
  const inbox = [...remote.inbox, ...local.inbox.filter((e) => !remote.inbox.some((r) => r.sourceId === e.sourceId))];
  const max = (a?: string, b?: string) => ((a ?? "") > (b ?? "") ? a : b);
  return { settings: local.settings, suggestions, digests, inbox, weeklyThrough: max(local.weeklyThrough, remote.weeklyThrough), lastRunAt: max(local.lastRunAt, remote.lastRunAt) };
}
