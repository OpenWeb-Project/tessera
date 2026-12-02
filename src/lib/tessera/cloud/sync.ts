import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useT } from "../store";
import { loadProfile } from "./profile";
import { acceptInvites, loadMembers } from "./members";
import type { Workspace } from "../types";
import { makeBlankWorkspace } from "../seed";
import { cloudKey, interpretSave, isCloudKey, toSnapshot } from "./snapshot";
import { publishHook, type CloudPublishKind } from "../planning/actions";
import { proposalKey } from "../planning/recurring-job";
import { mergeRecurring, revertDelta, sameJson, withoutRecurring } from "./reconcile";

// The cloud tables are staged and not in generated types yet; keep the untyped surface in one place.
type Res<T> = Promise<{ data: T | null; error: { message: string } | null }>;
interface Untyped {
  rpc<T>(fn: string, args: Record<string, unknown>): Res<T>;
  from(t: string): {
    select(c: string): {
      order(c: string, o: { ascending: boolean }): Res<CloudRow[]>;
      eq(c: string, v: string): { single(): Res<CloudRow> };
    };
    upsert(v: Record<string, unknown>): Res<null>;
  };
}
const db = () => supabase as unknown as Untyped;

export interface CloudRow {
  id: string;
  native_id: string;
  name: string;
  revision: number;
  snapshot: Workspace;
  updated_at: string;
}
export type CloudStatus = "signed-out" | "idle" | "saving" | "saved" | "conflict" | "offline" | "error";

interface CloudState {
  user: User | null;
  ready: boolean;
  loaded: boolean;
  status: CloudStatus;
  message: string;
  revisions: Record<string, number>;
  remote: CloudRow[];
}
export const useCloud = create<CloudState>()(
  persist(
    (): CloudState => ({
      user: null,
      ready: false,
      loaded: false,
      status: "signed-out",
      message: "",
      revisions: {},
      remote: [],
    }),
    {
      name: "tessera-cloud-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ revisions: s.revisions }),
    },
  ),
);
const set = (p: Partial<CloudState>) => useCloud.setState(p);

export async function listCloudWorkspaces() {
  const { data, error } = await db()
    .from("tessera_workspaces")
    .select("id,native_id,name,revision,snapshot,updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  set({ remote: data ?? [] });
  return data ?? [];
}

/** Loads a cloud workspace into the local cache under cloud:<id> without touching legacy browser workspaces. */
export function openCloudWorkspace(row: CloudRow) {
  const key = cloudKey(row.id);
  useT.setState((s) => ({
    workspaces: { ...s.workspaces, [key]: { ...row.snapshot, name: row.name } },
    order: s.order.includes(key) ? s.order : [...s.order, key],
    workspaceId: key,
    openIssueId: null,
  }));
  set({ revisions: { ...useCloud.getState().revisions, [key]: row.revision }, status: "saved", message: "" });
  lastSaved.set(key, useT.getState().workspaces[key]);
}

export async function importToCloud(ws: Workspace): Promise<CloudRow> {
  const { data, error } = await db().rpc<CloudRow>("tessera_import_workspace", {
    _import_key: `browser:${ws.id}`,
    _native_id: ws.id,
    _name: ws.name,
    _snapshot: toSnapshot(ws),
  });
  if (error || !data) throw new Error(error?.message ?? "Import failed");
  await listCloudWorkspaces();
  return data;
}

/** Creates a fresh, empty workspace saved to the signed-in account and opens it. */
export async function createCloudWorkspace(name: string): Promise<CloudRow> {
  const user = useCloud.getState().user;
  if (!user) throw new Error("Sign in to create a cloud workspace");
  const nativeId = `ws-${crypto.randomUUID().slice(0, 8)}`;
  const ws = makeBlankWorkspace(nativeId, name);
  const { data, error } = await db().rpc<CloudRow>("tessera_create_workspace", {
    _native_id: nativeId,
    _name: name,
    _snapshot: toSnapshot(ws),
  });
  if (error || !data) throw new Error(error?.message ?? "Could not create workspace");
  openCloudWorkspace(data);
  void listCloudWorkspaces().catch(() => undefined);
  return data;
}

const lastSaved = new Map<string, Workspace | undefined>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** Workspaces with a publish in flight; ordinary saves wait so they cannot race the publish revision. */
const publishing = new Set<string>();
const fetchRow = (id: string) =>
  db().from("tessera_workspaces").select("id,native_id,name,revision,snapshot,updated_at").eq("id", id).single();

/** If the newer remote revision only differs by a server-scheduled recurring run, merge it instead of reporting a conflict. */
async function absorbRecurringRun(key: string): Promise<number | null> {
  const base = lastSaved.get(key),
    local = useT.getState().workspaces[key];
  if (!base || !local) return null;
  const { data } = await fetchRow(key.slice(6));
  if (!data || !sameJson(withoutRecurring(toSnapshot(base)), withoutRecurring(data.snapshot))) return null;
  const merged = { ...local, recurring: mergeRecurring(local.recurring, data.snapshot.recurring) } as Workspace;
  const baseMerged = { ...base, recurring: data.snapshot.recurring } as Workspace;
  useT.setState((s) => ({ workspaces: { ...s.workspaces, [key]: merged } }));
  lastSaved.set(key, local === base ? merged : baseMerged);
  set({ revisions: { ...useCloud.getState().revisions, [key]: data.revision } });
  return data.revision;
}
export async function refreshRecurringFromCloud(key = useT.getState().workspaceId) {
  if (!isCloudKey(key) || !useCloud.getState().user || publishing.has(key) || useCloud.getState().status === "saving")
    return;
  const { data } = await fetchRow(key.slice(6));
  if (data && data.revision > (useCloud.getState().revisions[key] ?? 0)) await absorbRecurringRun(key);
}

/** In-flight ordinary saves; a publish waits for them so it uses the revision they produce. */
const inflightSave = new Map<string, Promise<void>>();
export function saveNow(key = useT.getState().workspaceId, force = false): Promise<void> {
  const prior = inflightSave.get(key) ?? Promise.resolve();
  const run = prior.catch(() => undefined).then(() => doSave(key, force));
  const tracked = run.finally(() => {
    if (inflightSave.get(key) === tracked) inflightSave.delete(key);
  });
  inflightSave.set(key, tracked);
  return tracked;
}
async function doSave(key: string, force: boolean): Promise<void> {
  if (!isCloudKey(key) || !useCloud.getState().user) return;
  const ws = useT.getState().workspaces[key];
  if (!ws) return;
  clearTimeout(timer);
  if (publishing.has(key)) return; // re-scheduled when the publish settles
  if (!force && ws === lastSaved.get(key) && useCloud.getState().status === "saved") return;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    set({ status: "offline", message: "Offline. Changes are kept in this browser and will save when you reconnect." });
    return;
  }
  let expected = useCloud.getState().revisions[key] ?? 0;
  if (force) {
    const { data } = await fetchRow(key.slice(6));
    expected = data?.revision ?? expected;
  }
  set({ status: "saving", message: "" });
  const { data, error } = await db().rpc<{ ok: boolean; revision: number }[]>("tessera_save_workspace", {
    _workspace_id: key.slice(6),
    _expected_revision: expected,
    _snapshot: toSnapshot(ws),
    _name: ws.name,
  });
  if (error) {
    set({ status: "error", message: error.message });
    return;
  }
  const out = interpretSave(expected, data?.[0]);
  if (out.kind === "conflict" && !force && (await absorbRecurringRun(key)) !== null) {
    set({ status: "idle" });
    return doSave(key, false);
  }
  if (out.kind === "conflict") {
    set({
      status: "conflict",
      message: `Someone saved a newer version (revision ${out.remoteRevision}). Reload it, or overwrite it with your copy.`,
    });
    return;
  }
  lastSaved.set(key, ws);
  set({ status: "saved", revisions: { ...useCloud.getState().revisions, [key]: out.revision } });
}

export async function reloadFromCloud(key = useT.getState().workspaceId) {
  const { data, error } = await db()
    .from("tessera_workspaces")
    .select("id,native_id,name,revision,snapshot,updated_at")
    .eq("id", key.slice(6))
    .single();
  if (error || !data) {
    set({ status: "error", message: error?.message ?? "Workspace not available" });
    return;
  }
  openCloudWorkspace(data);
}

export interface AutomationRecovery {
  key: string;
  local: Workspace;
  cloud: CloudRow;
}

export async function inspectAutomationRecovery(key: string): Promise<AutomationRecovery> {
  if (!isCloudKey(key) || useT.getState().workspaceId !== key || !useCloud.getState().user) {
    throw new Error("Open the account workspace to inspect draft recovery.");
  }
  const local = useT.getState().workspaces[key];
  const { data, error } = await fetchRow(key.slice(6));
  if (!local || !data || error) throw new Error(error?.message ?? "The latest cloud workspace is unavailable.");
  return { key, local, cloud: data };
}

export async function applyAutomationRecovery(review: AutomationRecovery, choice: "cloud" | "draft") {
  const { key, local, cloud } = review;
  const localIsCurrent = () => useT.getState().workspaceId === key && useT.getState().workspaces[key] === local;
  if (!localIsCurrent() || !useCloud.getState().user)
    throw new Error("The local workspace changed. Compare the copies again.");
  if (publishing.has(key) || inflightSave.has(key))
    throw new Error("A save is running. Compare the copies again after it finishes.");
  const { data: latest, error: readError } = await fetchRow(key.slice(6));
  if (readError || !latest) throw new Error(readError?.message ?? "The latest cloud workspace is unavailable.");
  if (
    !localIsCurrent() ||
    !useCloud.getState().user ||
    latest.revision !== cloud.revision ||
    publishing.has(key) ||
    inflightSave.has(key)
  ) {
    throw new Error("A workspace copy changed. Compare the copies again.");
  }

  // Keep both snapshots in this browser before changing either active copy.
  sessionStorage.setItem(
    automationRecoveryKey(key),
    JSON.stringify({ local: toSnapshot(local), cloud: latest.snapshot }),
  );
  if (choice === "cloud") {
    openCloudWorkspace(latest);
    return;
  }
  const draft = local.automation;
  if (!draft || draft.published || latest.snapshot.automation?.published)
    throw new Error("Use the latest copy for a published plan.");
  if (
    (draft.projectId && !latest.snapshot.projects.some((project) => project.id === draft.projectId)) ||
    (draft.spaceId && !latest.snapshot.spaces.some((space) => space.id === draft.spaceId))
  ) {
    throw new Error(
      "The draft's project or space is missing from the cloud copy. Download the local backup before continuing.",
    );
  }

  // Change only the Automation draft, using the exact cloud revision the user compared.
  const snapshot = {
    ...latest.snapshot,
    automation: { ...draft, version: Math.max(draft.version, latest.snapshot.automation?.version ?? 0) + 1 },
  };
  publishing.add(key);
  clearTimeout(timer);
  try {
    const { data, error } = await db().rpc<{ ok: boolean; revision: number }[]>("tessera_save_workspace", {
      _workspace_id: latest.id,
      _expected_revision: latest.revision,
      _snapshot: snapshot,
      _name: latest.name,
    });
    if (error || !data?.[0]?.ok)
      throw new Error(error?.message ?? "The cloud copy changed again. Compare the copies before retrying.");
    if (!localIsCurrent() || !useCloud.getState().user)
      throw new Error("The cloud draft was recovered. Your newer local changes were kept. Compare the copies again.");
    openCloudWorkspace({ ...latest, revision: data[0].revision, snapshot });
  } finally {
    publishing.delete(key);
  }
}

function automationRecoveryKey(key: string) {
  const userId = useCloud.getState().user?.id;
  if (!userId || useT.getState().workspaceId !== key) throw new Error("Open the original account workspace.");
  return `tessera-automation-recovery:${userId}:${key}`;
}

export function hasAutomationRecovery(key: string) {
  try {
    return !!sessionStorage.getItem(automationRecoveryKey(key));
  } catch {
    return false;
  }
}

export function downloadAutomationRecovery(key: string, side: "local" | "cloud") {
  const saved = sessionStorage.getItem(automationRecoveryKey(key));
  if (!saved) throw new Error("This browser has no recovery copy for this workspace.");
  const workspace = (JSON.parse(saved) as Record<"local" | "cloud", Workspace>)[side];
  exportWorkspaceJson({ ...workspace, name: `${workspace.name} recovery ${side}` });
}

const lastKey = (uid: string) => `tessera-last-ws:${uid}`;
/** Returning accounts land in the account workspace they used last. */
function openLastWorkspace(uid: string, rows: CloudRow[]) {
  const cur = useT.getState().workspaceId;
  if (isCloudKey(cur) || !rows.length) return;
  const last = localStorage.getItem(lastKey(uid));
  openCloudWorkspace(rows.find((r) => cloudKey(r.id) === last) ?? rows[0]!);
}
export function rememberWorkspace(key: string) {
  const u = useCloud.getState().user;
  if (u && isCloudKey(key)) localStorage.setItem(lastKey(u.id), key);
}

/** Flushes pending saves, ends the session and drops this browser's copies of account workspaces. */
export async function signOutEverywhere() {
  clearTimeout(timer);
  await saveNow().catch(() => undefined);
  await supabase.auth.signOut();
  forgetCloudCache();
  sessionStorage.removeItem("tessera-demo-mode");
}

function forgetCloudCache() {
  useT.setState((s) => {
    const workspaces = Object.fromEntries(Object.entries(s.workspaces).filter(([k]) => !isCloudKey(k)));
    const order = s.order.filter((k) => !isCloudKey(k));
    return { workspaces, order, workspaceId: isCloudKey(s.workspaceId) ? (order[0] ?? "") : s.workspaceId };
  });
  set({ revisions: {}, remote: [] });
}

/** Publishes commit the snapshot, revision bump and receipt together; a conflict or failure rolls the local change back. */
export async function publishToCloud(
  key: string,
  before: Workspace,
  published: Workspace,
  kind: CloudPublishKind,
  idem: string,
) {
  if (!useCloud.getState().user) return;
  publishing.add(key);
  clearTimeout(timer);
  await (inflightSave.get(key) ?? Promise.resolve()).catch(() => undefined);
  const expected = useCloud.getState().revisions[key] ?? 0;
  set({ status: "saving", message: "" });
  // Commit the published state exactly as the action produced it; edits made meanwhile stay local until it settles.
  const { data, error } = await supabase.rpc("tessera_publish", {
    _workspace_id: key.slice(6),
    _expected_revision: expected,
    _idempotency_key: idem,
    _kind: kind,
    _snapshot: toSnapshot(published) as never,
    _result: { kind },
  });
  publishing.delete(key);
  const row = data?.[0];
  if (row?.status === "published") {
    lastSaved.set(key, published);
    set({ status: "saved", revisions: { ...useCloud.getState().revisions, [key]: row.revision } });
    if (useT.getState().workspaces[key] !== published) void saveNow(key); // save edits made during the publish
    return;
  }
  if (row?.status === "duplicate") {
    await reloadFromCloud(key);
    set({ message: "This was already published; showing the saved version." });
    return;
  }
  // Undo only what the publish changed, keeping any edits made while it was in flight.
  const current = useT.getState().workspaces[key];
  const restored = current ? revertDelta(before, published, current) : before;
  useT.setState((s) => ({ workspaces: { ...s.workspaces, [key]: restored } }));
  lastSaved.set(key, before);
  set(
    row?.status === "conflict"
      ? {
          status: "conflict",
          message: `Not published: someone saved a newer version (revision ${row.revision}). Reload, then publish again.`,
        }
      : {
          status: "error",
          message: `Not published: ${error?.message ?? "the backend did not confirm it"}. Your other edits were kept.`,
        },
  );
}

/** Mirrors recurring suggestions into durable, deduplicated approval records for the cloud workspace. */
const mirrored = new Map<string, string>();
async function mirrorRecurring(key: string, ws: Workspace) {
  const uid = useCloud.getState().user?.id;
  if (!uid || !ws.recurring) return;
  const workspace_id = key.slice(6);
  for (const s of ws.recurring.suggestions) {
    const state = s.review === "pending" ? "pending" : s.review === "applied" ? "approved" : "dismissed";
    const tag = `${key}:${s.id}`;
    if (mirrored.get(tag) === state) continue;
    mirrored.set(tag, state);
    const title = "item" in s && s.item ? s.item.title : "epic" in s && s.epic ? s.epic.title : s.kind;
    await supabase
      .from("tessera_recurring_proposals")
      .upsert(
        {
          workspace_id,
          kind: s.kind === "ticket" ? "triage" : "roadmap",
          dedupe_key: proposalKey(s),
          title: String(title).slice(0, 200),
          payload: s as never,
          created_by: uid,
        },
        { onConflict: "workspace_id,dedupe_key", ignoreDuplicates: true },
      );
  }
  // Decisions are derived server-side from the committed snapshot, not sent by the client.
  if (ws.recurring.suggestions.some((s) => s.review !== "pending"))
    await supabase.rpc("tessera_sync_proposal_decisions", { _workspace_id: workspace_id });
}

/** Private attachments: stored under the workspace folder, readable only by members via short-lived links. */
export async function uploadWorkspaceFile(key: string, file: File) {
  if (!isCloudKey(key)) throw new Error("File storage is available in cloud workspaces only.");
  const path = `${key.slice(6)}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_").slice(0, 100)}`;
  const { error } = await supabase.storage.from("tessera-files").upload(path, file, { upsert: false });
  if (error) throw new Error(error.message);
  return path;
}
export async function signedFileUrl(path: string) {
  const { data, error } = await supabase.storage.from("tessera-files").createSignedUrl(path, 300);
  if (error || !data) throw new Error(error?.message ?? "File unavailable");
  return data.signedUrl;
}

let membersFor = "";
function syncMembers() {
  const key = useT.getState().workspaceId;
  const target = useCloud.getState().user && isCloudKey(key) ? key.slice(6) : "";
  if (target === membersFor) return;
  membersFor = target;
  void loadMembers(target || null).catch(() => undefined);
}

export function startCloudSync(): () => void {
  publishHook.current = (key, before, published, kind, idem) => void publishToCloud(key, before, published, kind, idem);
  void useCloud.persist.rehydrate();
  const apply = (user: User | null) => {
    const prev = useCloud.getState().user;
    if (prev && (!user || user.id !== prev.id)) forgetCloudCache();
    set({ user, ready: true, loaded: false, status: user ? "idle" : "signed-out" });
    const prof = loadProfile(user?.id ?? null, user?.email ?? "");
    if (user)
      void acceptInvites()
        .then(() => listCloudWorkspaces())
        .then(async (rows) => {
          await prof;
          openLastWorkspace(user.id, rows);
          set({ loaded: true });
          syncMembers();
        })
        .then(() => refreshRecurringFromCloud())
        .catch((e: Error) => set({ status: "error", message: e.message }));
  };
  void supabase.auth.getUser().then(({ data }) => apply(data.user));
  const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") apply(session?.user ?? null);
  });
  const unsub = useT.subscribe((s) => {
    syncMembers();
    rememberWorkspace(s.workspaceId);
    const key = s.workspaceId;
    const cur = s.workspaces[key];
    if (isCloudKey(key) && cur) void mirrorRecurring(key, cur);
    if (!isCloudKey(key) || cur === lastSaved.get(key) || useCloud.getState().status === "conflict") return;
    clearTimeout(timer);
    timer = setTimeout(() => void saveNow(key), 900);
  });
  const focus = () => void refreshRecurringFromCloud().catch(() => undefined);
  window.addEventListener("focus", focus);
  const online = () => {
    if (useCloud.getState().status === "offline") void saveNow();
  };
  const offline = () =>
    set({ status: "offline", message: "Offline. Changes are kept in this browser and will save when you reconnect." });
  window.addEventListener("online", online);
  window.addEventListener("offline", offline);
  return () => {
    window.removeEventListener("focus", focus);
    publishHook.current = null;
    sub.subscription.unsubscribe();
    unsub();
    clearTimeout(timer);
    window.removeEventListener("online", online);
    window.removeEventListener("offline", offline);
  };
}

export function exportWorkspaceJson(ws: Workspace) {
  const blob = new Blob(
    [
      JSON.stringify(
        { format: "tessera-workspace", version: 1, exportedAt: new Date().toISOString(), workspace: toSnapshot(ws) },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${ws.name.replace(/\W+/g, "-").toLowerCase()}.tessera.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
