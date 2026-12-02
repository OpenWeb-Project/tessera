import { useT } from "@/lib/tessera/store";
import type { MemoryFact } from "@/lib/tessera/types";
import { memorySource } from "@/lib/tessera/knowledge";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, CalendarClock, Check, Code2, FileText, Gauge, Paperclip, Plus, X, Zap } from "lucide-react";
import { Link, useLocation, useNavigate } from "./navigation";
import { InitiativePanel, type InitiativeTab } from "./InitiativePanel";
import { PlanningSurface } from "./PlanningSurface";
import { planningMessages, type PlanningEvent } from "@/lib/tessera/planning/a2ui-planning";
import {
  draftInitiative,
  initiativeStarters,
  itemPhase,
  readiness,
  selectableWork,
  suggestInitiativeWork,
  workPhases,
  type InitiativeStarter,
} from "@/lib/tessera/planning/initiative";
import { Btn, Empty, Field, IconBtn, Modal } from "./ui";
import { useStore } from "@/lib/tessera/planning/adapter";
import { useUI } from "./ui-store";
import { AttachmentLink } from "./AttachmentLink";
import {
  type AutomationDraft,
  type PlanItem,
  type PlanSource,
  kindLabels,
  kinds,
  localPlan,
  matchingIssue,
  approvalBlocker,
  messageSources,
  newPlanId,
  newPlanItem,
  normalizedWorkTitle,
  priorities,
  readStructuredPlan,
  structuredPlanExample,
} from "@/lib/tessera/planning/automation";
import { isCloudKey } from "@/lib/tessera/cloud/snapshot";
import {
  applyAutomationRecovery,
  downloadAutomationRecovery,
  exportWorkspaceJson,
  hasAutomationRecovery,
  inspectAutomationRecovery,
  type AutomationRecovery,
  uploadWorkspaceFile,
  useCloud,
} from "@/lib/tessera/cloud/sync";
import { hasModelPlanner, modelPlan } from "@/lib/tessera/planning/automation-model";
import { withCurrentWorkspace } from "@/lib/tessera/planning/recurring-runner";
import { asPlanSource, searchLibrary, sourceLabels } from "@/lib/tessera/planning/sources";
import type { User } from "@/lib/tessera/planning/types";

const uploadTypes = ".txt,.md,.markdown,.csv,.tsv,.json,.log";
const maxFileSize = 24_000;
const maxSourceSize = 150_000;

function ReviewItem({
  item,
  draft,
  users,
  duplicate,
  update,
  remove,
}: {
  item: PlanItem;
  draft: AutomationDraft;
  users: User[];
  duplicate?: { key: string; title: string } | undefined;
  update: (patch: Partial<PlanItem>) => void;
  remove: () => void;
}) {
  const work = item.kind !== "page";
  const options = draft.items.filter((option) => option.id !== item.id && option.kind !== "page");
  const sources = draft.sources.filter((source) => item.sourceIds.includes(source.id));
  return (
    <article
      aria-label={item.title || "Untitled proposal"}
      className="rounded-md border border-border bg-background p-3"
    >
      <div className="mb-3 flex items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-[13px] font-medium">
          <input
            type="checkbox"
            aria-label={`Include ${item.title || "proposal"}`}
            checked={item.selected}
            onChange={(event) => update({ selected: event.target.checked })}
            className="accent-primary"
          />
          <span className="truncate">{item.title || "Untitled proposal"}</span>
        </label>
        <IconBtn label={`Remove ${item.title || "proposal"}`} onClick={remove}>
          <X size={14} />
        </IconBtn>
      </div>
      {duplicate && (
        <p className="mb-3 rounded-md bg-warning/10 px-2 py-1.5 text-xs text-warning">
          Possible duplicate{" "}
          <Link to={`/issue/${duplicate.key}`} className="font-medium underline">
            {duplicate.key} {duplicate.title}
          </Link>
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-[1fr_125px]">
        <Field label="Title">
          <input
            className="field"
            maxLength={160}
            value={item.title}
            onChange={(event) => update({ title: event.target.value })}
          />
        </Field>
        <Field label="Type">
          <select
            className="field"
            value={item.kind}
            onChange={(event) =>
              update({ kind: event.target.value as PlanItem["kind"], epicId: undefined, blockedBy: undefined })
            }
          >
            {kinds
              .filter((kind) => !draft.initiative || kind !== "page")
              .map((kind) => (
                <option key={kind} value={kind}>
                  {kindLabels[kind]}
                </option>
              ))}
          </select>
        </Field>
      </div>
      <div className="mt-2">
        <Field label={work ? "Description" : "Content"}>
          <textarea
            className="field min-h-16 resize-y"
            rows={2}
            maxLength={maxFileSize}
            value={item.body}
            onChange={(event) => update({ body: event.target.value })}
          />
        </Field>
      </div>
      {work && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {draft.initiative && (
            <Field label="Phase">
              <select
                className="field"
                value={itemPhase(item)}
                onChange={(event) => update({ phase: Number(event.target.value) as PlanItem["phase"] })}
              >
                {workPhases.map((phase, index) => (
                  <option key={phase} value={index + 1}>
                    {phase}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field
            label="Assignee"
            hint={item.ownerName && !item.assigneeId ? `Confirm “${item.ownerName}” or leave unassigned.` : undefined}
          >
            <select
              className="field"
              value={item.assigneeId ?? ""}
              onChange={(event) => update({ assigneeId: event.target.value || undefined, ownerName: undefined })}
            >
              <option value="">Unassigned</option>
              {users.map((user) => (
                <option value={user.id} key={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select
              className="field capitalize"
              value={item.priority}
              onChange={(event) => update({ priority: event.target.value as PlanItem["priority"] })}
            >
              {priorities.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </Field>
          {item.kind === "milestone" && (
            <Field label="Start date">
              <input
                className="field"
                type="date"
                value={item.startDate ?? ""}
                onChange={(event) => update({ startDate: event.target.value || undefined })}
              />
            </Field>
          )}
          <Field label="Due date">
            <input
              className="field"
              type="date"
              value={item.dueDate ?? ""}
              onChange={(event) => update({ dueDate: event.target.value || undefined })}
            />
          </Field>
          {item.kind === "ticket" && (
            <Field label="Milestone">
              <select
                className="field"
                value={item.epicId ?? ""}
                onChange={(event) => update({ epicId: event.target.value || undefined })}
              >
                <option value="">None</option>
                {options
                  .filter((option) => option.kind === "milestone")
                  .map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.title || "Untitled milestone"}
                      {option.selected ? "" : " (excluded)"}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          {options.length > 0 && (
            <Field label="Blocked by">
              <select
                className="field"
                value={item.blockedBy ?? ""}
                onChange={(event) => update({ blockedBy: event.target.value || undefined })}
              >
                <option value="">None</option>
                {options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.title || "Untitled proposal"}
                    {option.selected ? "" : " (excluded)"}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
      )}
      {sources.length > 0 && (
        <div className="mt-2 space-y-1 text-xs text-muted-foreground">
          {sources.map((source) =>
            source.text ? (
              <details key={source.id}>
                <summary className="cursor-pointer break-all text-muted-foreground">{source.name}</summary>
                <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2 font-sans">
                  {source.text}
                </pre>
                {source.url && (
                  <a
                    className="mt-1 inline-block break-all text-primary hover:underline"
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open original
                  </a>
                )}
                {source.filePath && <AttachmentLink path={source.filePath} name={source.name} />}
              </details>
            ) : (
              <a
                key={source.id}
                className="block break-all text-primary hover:underline"
                href={source.url}
                target="_blank"
                rel="noreferrer"
              >
                {source.name}
              </a>
            ),
          )}
        </div>
      )}
    </article>
  );
}

function DraftSummary({
  label,
  draft,
  revision,
}: {
  label: string;
  draft: AutomationDraft | null | undefined;
  revision?: number | undefined;
}) {
  return (
    <section className="min-w-0 rounded-md border p-3">
      <h3 className="font-medium">{label}</h3>
      {revision !== undefined && <p className="text-xs text-muted-foreground">Workspace revision {revision}</p>}
      <p className="mt-1 text-xs text-muted-foreground">
        {draft
          ? `Draft version ${draft.version} · ${draft.items.length} proposals · ${draft.messages.length} messages${draft.published ? " · published" : ""}`
          : "No draft"}
      </p>
      {!!draft?.items.length && (
        <ul className="mt-2 max-h-36 list-inside list-disc space-y-1 overflow-y-auto break-words text-xs">
          {draft.items.map((item) => (
            <li key={item.id}>{item.title || "Untitled proposal"}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

const EMPTY_MEMORY: MemoryFact[] = [];
export function AutomationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const library = useStore((s) => s.library);
  const memoryFacts = useT((s) => s.workspaces[s.workspaceId]?.memory ?? EMPTY_MEMORY);
  const draft = useStore((s) => s.automation);
  const pending = useStore((s) => s.recurring?.suggestions.filter((item) => item.review === "pending").length ?? 0);
  const workspaceId = useStore((s) => s.activeWorkspaceId);
  const workspaceName = useStore((s) => s.workspaces.find((workspace) => workspace.id === s.activeWorkspaceId)?.name);
  const projects = useStore((s) => s.projects);
  const spaces = useStore((s) => s.spaces);
  const users = useStore((s) => s.users);
  const issues = useStore((s) => s.issues);
  const [destination, setDestination] = useState({ projectId: "", spaceId: "" });
  const [message, setMessage] = useState("");
  const [starter, setStarter] = useState<InitiativeStarter>();
  const [initiativeTab, setInitiativeTab] = useState<InitiativeTab>("requirements");
  const [editingWork, setEditingWork] = useState("");
  const [selectingSource, setSelectingSource] = useState(false);
  const [sourceQuery, setSourceQuery] = useState("");
  const [files, setFiles] = useState<PlanSource[]>([]);
  const [working, setWorking] = useState<"files" | "plan" | "publish" | null>(null);
  const [error, setError] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [importedIds, setImportedIds] = useState<string[]>([]);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [recovery, setRecovery] = useState<AutomationRecovery>();
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [recoverySaved, setRecoverySaved] = useState(false);
  const cloudStatus = useCloud((state) => state.status);
  const cloudRevision = useCloud((state) => state.revisions[workspaceId]);
  const conflicted = isCloudKey(workspaceId) && cloudStatus === "conflict";
  const cloudUser = useCloud((state) => state.user);
  const modelAvailable = isCloudKey(workspaceId) && !!cloudUser;
  const [useModel, setUseModel] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const loadingFiles = useRef(false);
  const conversationEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = location.state?.sourceId;
    if (typeof id !== "string") return;
    const state = useStore.getState();
    const item = state.library.find((source) => source.id === id);
    if (item && !state.automation?.published && !state.automation?.sources.some((source) => source.id === id)) {
      setFiles((current) => (current.some((source) => source.id === id) ? current : [...current, asPlanSource(item)]));
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    const status = new AbortController();
    void hasModelPlanner(status.signal)
      .then((configured) => {
        void configured;
      })
      .catch(() => {});
    return () => {
      status.abort();
      request.current?.abort();
    };
  }, []);

  useEffect(() => {
    const log = conversationEnd.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [draft?.messages.length]);

  useEffect(() => {
    setRecovery(undefined);
    setRecoveryError("");
    setRecoverySaved(hasAutomationRecovery(workspaceId));
    setImportOpen(false);
    setImportText("");
    setImportError("");
    setImportedIds([]);
    setApprovalOpen(false);
  }, [workspaceId, cloudUser?.id]);

  const preferredProjectId = (draft?.projectId ?? destination.projectId) || projects[0]?.id;
  const project = projects.find((candidate) => candidate.id === preferredProjectId);
  const projectId = project?.id ?? "";
  const preferredSpaceId = (draft?.spaceId ?? destination.spaceId) || project?.spaceId || spaces[0]?.id;
  const space = spaces.find((candidate) => candidate.id === preferredSpaceId);
  const spaceId = space?.id ?? "";
  const newDraft = (): AutomationDraft => ({
    id: newPlanId(),
    version: 0,
    projectId,
    spaceId,
    messages: [],
    sources: [],
    items: [],
  });
  const save = (next: AutomationDraft | null, expected = draft) =>
    useStore.getState().saveAutomation(workspaceId, next, expected ?? null);
  const edit = (change: (current: AutomationDraft) => AutomationDraft) => {
    try {
      setError("");
      save(change(draft ?? newDraft()));
    } catch (failure) {
      setError((failure as Error).message);
    }
  };
  const changeDestination = (patch: { projectId?: string; spaceId?: string }) => {
    if (draft) edit((current) => ({ ...current, ...patch }));
    else setDestination({ projectId, spaceId, ...patch });
  };

  async function attachUploads(incoming: File[]) {
    if (!incoming.length || loadingFiles.current || working || draft?.published) return;
    setError("");
    setWorking("files");
    loadingFiles.current = true;
    const accepted: PlanSource[] = [];
    const problems: string[] = [];
    try {
      for (const file of incoming) {
        if (files.length + accepted.length >= 8) {
          problems.push("Attach up to eight files per message.");
          break;
        }
        if (files.some((source) => source.name === file.name) || accepted.some((source) => source.name === file.name)) {
          problems.push(`${file.name} is already attached.`);
          continue;
        }
        try {
          if (
            !uploadTypes.split(",").includes(file.name.slice(file.name.lastIndexOf(".")).toLowerCase()) ||
            file.size > maxFileSize
          ) {
            throw new Error("Choose a supported text file up to 24 KB.");
          }
          const content = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()).trim();
          if (!content || content.includes("\0")) throw new Error("This file is empty or contains binary data.");
          const filePath = isCloudKey(workspaceId) ? await uploadWorkspaceFile(workspaceId, file) : undefined;
          accepted.push({
            id: newPlanId(),
            name: file.name,
            text: content,
            kind: "file",
            ...(filePath ? { filePath } : {}),
          });
        } catch (failure) {
          problems.push(`${file.name}: ${failure instanceof Error ? failure.message : "Could not read this file."}`);
        }
      }
      setFiles((current) => [...current, ...accepted]);
      setError(problems.join(" "));
    } finally {
      loadingFiles.current = false;
      setWorking(null);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (
      conflicted ||
      working ||
      loadingFiles.current ||
      request.current ||
      draft?.published ||
      (!message.trim() && !files.length)
    )
      return;
    setError("");
    const existing = draft ?? newDraft();
    const added = [
      ...messageSources(message.trim()),
      ...files.filter((file) => !existing.sources.some((source) => source.id === file.id)),
    ];
    const automaticStarter: InitiativeStarter | undefined =
      !draft && /^(?:i want|i’d like|i'd like|we need)\b.*\bfeature\b/i.test(message.trim()) ? "feature" : undefined;
    const chosenStarter = starter ?? automaticStarter;
    const initialInitiative =
      !existing.initiative && chosenStarter ? draftInitiative(chosenStarter, message, added) : undefined;
    const next: AutomationDraft = {
      ...existing,
      initiative: existing.initiative ?? initialInitiative,
      projectId,
      spaceId,
      sources: [...existing.sources, ...added],
      messages: [
        ...existing.messages,
        { role: "user", text: message.trim(), sourceIds: added.map((source) => source.id) },
      ],
    };
    if (
      next.sources.reduce((size, source) => size + source.text.length, 0) > maxSourceSize ||
      next.messages.length > 69
    ) {
      setError("This plan has reached its context limit. Review the existing proposals or start a new plan.");
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setWorking("plan");
    try {
      let base: AutomationDraft | null = existing === draft ? (draft ?? null) : null;
      if (useModel) {
        save(next, base);
        base = useStore.getState().automation;
      }
      const result =
        useModel && base
          ? await modelPlan(base, project, issues, users, controller.signal)
          : { ...localPlan(next, added, users), initiative: next.initiative };
      if (controller.signal.aborted) return;
      const originalIds = new Set(existing.items.map((item) => item.id));
      const items = result.items
        .filter((item) => !result.initiative || item.kind !== "page")
        .map((item) =>
          !originalIds.has(item.id) && (result.initiative || matchingIssue(item, issues, projectId))
            ? { ...item, selected: false }
            : item,
        );
      const reply = initialInitiative
        ? "I drafted the requirements and technical plan. Review both before publishing the initiative."
        : result.reply;
      save(
        {
          ...(base ?? next),
          ...next,
          version: base?.version ?? next.version,
          initiative: result.initiative,
          items,
          messages: [...next.messages, { role: "assistant", text: reply }],
        },
        base ?? draft,
      );
      if (initialInitiative) setInitiativeTab("requirements");
      setMessage("");
      setFiles([]);
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(failure instanceof Error ? failure.message : "Could not draft the plan.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setWorking(null);
    }
  }

  async function reset() {
    if (
      draft &&
      !draft.published &&
      (draft.messages.length || draft.items.length) &&
      !(await useUI.getState().confirm({
        title: "Start a new plan?",
        message: "This discards the current draft and its conversation.",
        confirmLabel: "Discard draft",
      }))
    )
      return;
    try {
      save(null);
      setImportedIds([]);
      setMessage("");
      setFiles([]);
      setError("");
      setStarter(undefined);
      setInitiativeTab("requirements");
      setEditingWork("");
    } catch (failure) {
      setError((failure as Error).message);
    }
  }

  async function publish() {
    if (!draft || working || conflicted) return;
    const blocker = approvalBlocker(draft.items, !!project?.statuses.length, !!space);
    if (blocker) {
      setError(blocker);
      return;
    }
    setApprovalOpen(false);
    setError("");
    setWorking("publish");
    try {
      await withCurrentWorkspace(() =>
        useStore.getState().publishAutomation(workspaceId, draft.id, draft.version, { projectId, spaceId }),
      );
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setWorking(null);
    }
  }

  async function initiativeAction(event: PlanningEvent) {
    if (!draft?.initiative || working || event.action.surfaceId !== "initiative-next-steps") return;
    switch (event.action.name) {
      case "publishInitiative":
        setWorking("publish");
        setError("");
        try {
          await withCurrentWorkspace(() => useStore.getState().publishInitiative(workspaceId, draft.id, draft.version));
        } catch (failure) {
          setError((failure as Error).message);
        } finally {
          setWorking(null);
        }
        break;
      case "suggestWork":
        if (!draft.initiative.artifactIds) return;
        edit((current) => ({
          ...current,
          items: suggestInitiativeWork(current, issues),
          initiative: { ...(current.initiative ?? draftInitiative("feature", "", [])), workSuggested: true },
        }));
        setInitiativeTab("work");
        break;
      case "openWork":
        setInitiativeTab("work");
        break;
      case "keepReviewing":
        break;
    }
  }
  const updateItem = (id: string, patch: Partial<PlanItem>) =>
    edit((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  const removeItem = (id: string) =>
    edit((current) => ({
      ...current,
      items: current.items
        .filter((item) => item.id !== id)
        .map((item) => ({
          ...item,
          epicId: item.epicId === id ? undefined : item.epicId,
          blockedBy: item.blockedBy === id ? undefined : item.blockedBy,
        })),
    }));
  function importWork() {
    setImportError("");
    if (conflicted || draft?.published || draft?.initiative || working) return;
    try {
      const imported = readStructuredPlan(importText);
      const current = draft ?? newDraft();
      if (current.items.length + imported.length > 40) throw new Error("The draft can contain up to 40 proposals.");
      const duplicate = imported.find(
        (item) =>
          matchingIssue(item, issues, projectId) ||
          current.items.some(
            (prior) => prior.kind === item.kind && normalizedWorkTitle(prior.title) === normalizedWorkTitle(item.title),
          ),
      );
      if (duplicate) throw new Error(`“${duplicate.title}” already exists in this project or draft.`);
      save({ ...current, projectId, spaceId, items: [...current.items, ...imported] });
      setImportedIds(imported.map((item) => item.id));
      setImportText("");
      setImportOpen(false);
      setUseModel(false);
    } catch (failure) {
      setImportError(failure instanceof Error ? failure.message : "The import could not be read.");
    }
  }

  async function compareCopies() {
    setRecoveryBusy(true);
    setRecoveryError("");
    setRecovery(undefined);
    try {
      setRecovery(await inspectAutomationRecovery(workspaceId));
    } catch (failure) {
      setRecoveryError(failure instanceof Error ? failure.message : "The cloud copy is unavailable.");
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function recover(choice: "cloud" | "draft") {
    if (!recovery || recovery.key !== workspaceId) return;
    setRecoveryBusy(true);
    setRecoveryError("");
    try {
      await applyAutomationRecovery(recovery, choice);
      setRecovery(undefined);
      setRecoverySaved(true);
    } catch (failure) {
      setRecoveryError(failure instanceof Error ? failure.message : "Recovery failed. Your local copy was kept.");
    } finally {
      setRecoveryBusy(false);
    }
  }

  function downloadBackup(side: "local" | "cloud") {
    try {
      downloadAutomationRecovery(workspaceId, side);
    } catch (failure) {
      setRecoveryError(failure instanceof Error ? failure.message : "The recovery copy could not be downloaded.");
    }
  }

  const recoveryBanner = (conflicted || recoverySaved || recoveryError) && (
    <div className="mb-4 w-full rounded-md border bg-background p-3 text-sm">
      {conflicted && (
        <>
          <p role="alert" className="font-medium">
            This plan needs draft recovery
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            A newer cloud revision is available. Compare both copies before creating any work.
          </p>
          <Btn className="mt-2" disabled={recoveryBusy} onClick={() => void compareCopies()}>
            {recoveryBusy ? "Checking…" : "Compare draft copies"}
          </Btn>
        </>
      )}
      {recoverySaved && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span role="status">Recovery copies are available in this tab.</span>
          <Btn onClick={() => downloadBackup("local")}>Download local backup</Btn>
          <Btn onClick={() => downloadBackup("cloud")}>Download cloud backup</Btn>
        </div>
      )}
      {recoveryError && !recovery && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {recoveryError}
        </p>
      )}
    </div>
  );
  const recoveryDialog = recovery?.key === workspaceId && (
    <Modal
      open
      title="Compare draft copies"
      onClose={() => {
        if (!recoveryBusy) setRecovery(undefined);
      }}
      footer={
        <>
          <Btn disabled={recoveryBusy} onClick={() => exportWorkspaceJson(recovery.local)}>
            Download local copy
          </Btn>
          <Btn disabled={recoveryBusy} onClick={() => void recover("cloud")}>
            Use latest workspace
          </Btn>
          <Btn
            variant="primary"
            disabled={
              recoveryBusy ||
              !recovery.local.automation ||
              !!recovery.local.automation.published ||
              !!recovery.cloud.snapshot.automation?.published
            }
            onClick={() => void recover("draft")}
          >
            Keep local Automation draft
          </Btn>
        </>
      }
    >
      <p className="mb-3 text-sm">
        Both choices load the latest workspace data and back up both copies in this tab. Keeping your draft replaces
        only the cloud Automation draft at the revision shown.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <DraftSummary label="This browser" draft={recovery.local.automation} revision={cloudRevision} />
        <DraftSummary
          label="Latest in cloud"
          draft={recovery.cloud.snapshot.automation}
          revision={recovery.cloud.revision}
        />
      </div>
      {recoveryError && (
        <div className="mt-2">
          <p role="alert" className="text-xs text-destructive">
            {recoveryError}
          </p>
          <Btn className="mt-2" disabled={recoveryBusy} onClick={() => void compareCopies()}>
            Refresh comparison
          </Btn>
        </div>
      )}
    </Modal>
  );

  const importDialog = (
    <Modal
      open={importOpen}
      title="Import a structured plan"
      onClose={() => setImportOpen(false)}
      footer={
        <>
          <Btn onClick={() => setImportOpen(false)}>Cancel</Btn>
          <Btn variant="primary" disabled={!importText.trim()} onClick={importWork}>
            Add to review
          </Btn>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm">
          Paste a version 1 JSON batch with up to 40 milestones and tickets. Each ticket must point to a milestone in
          the batch. Evidence IDs are retained as references.
        </p>
        <Field label="Structured plan JSON">
          <textarea
            className="field min-h-48 resize-y font-mono"
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
          />
        </Field>
        <Btn
          onClick={() => {
            setImportText(structuredPlanExample);
            setImportError("");
          }}
        >
          Load example JSON
        </Btn>
        <p className="text-xs text-muted-foreground">
          Imported proposals start unselected. This import runs in your browser and uses no AI.
        </p>
        {importError && (
          <p role="alert" className="text-xs text-destructive">
            {importError}
          </p>
        )}
      </div>
    </Modal>
  );

  const editing = draft?.items.find((item) => item.id === editingWork);
  const checks = draft?.initiative ? readiness(draft) : [];
  const stage = draft?.published
    ? "complete"
    : draft?.initiative?.workSuggested
      ? "suggested"
      : draft?.initiative?.artifactIds
        ? "published"
        : "draft";
  const destinationFields = (
    <div className="grid gap-2 sm:grid-cols-2">
      <Field label="Project">
        <select
          className="field"
          value={projectId}
          onChange={(event) => {
            const target = projects.find((candidate) => candidate.id === event.target.value);
            changeDestination({ projectId: event.target.value, spaceId: target?.spaceId || spaces[0]?.id || "" });
          }}
        >
          <option value="" disabled>
            Select a project
          </option>
          {projects.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Space for pages">
        <select
          className="field"
          value={spaceId}
          onChange={(event) => changeDestination({ spaceId: event.target.value })}
        >
          <option value="" disabled>
            Select a space
          </option>
          {spaces.map((space) => (
            <option key={space.id} value={space.id}>
              {space.name}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
  const selectedItems = draft?.items.filter((item) => item.selected) ?? [];
  const selected = selectedItems.length;
  const blocked = conflicted
    ? "Resolve the draft conflict before creating work."
    : approvalBlocker(draft?.items ?? [], !!project?.statuses.length, !!space);
  const hasImportedItems = importedIds.some((id) => draft?.items.some((item) => item.id === id && !item.selected));
  const approvalDialog = (
    <Modal
      open={approvalOpen}
      title="Confirm creation"
      onClose={() => setApprovalOpen(false)}
      footer={
        <>
          <Btn onClick={() => setApprovalOpen(false)}>Back to review</Btn>
          <Btn variant="primary" disabled={!!blocked || !!working} onClick={() => void publish()}>
            Create {selected} selected
          </Btn>
        </>
      }
    >
      <p className="mb-3 text-sm">
        {selectedItems.some((item) => item.kind !== "page") && (
          <>
            Project <strong>{project?.name}</strong>.{" "}
          </>
        )}
        {selectedItems.some((item) => item.kind === "page") && (
          <>
            Space <strong>{space?.name}</strong>.
          </>
        )}
      </p>
      <ul className="space-y-2 text-sm">
        {selectedItems.map((item) => (
          <li key={item.id}>
            <span className="font-medium">{item.title}</span>
            <span className="block text-xs text-muted-foreground">
              {kindLabels[item.kind]}
              {item.epicId &&
                ` · ${draft?.items.find((parent) => parent.id === item.epicId)?.title ?? "Missing milestone"}`}
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
  const sourceMatches = selectingSource ? searchLibrary(library, sourceQuery) : [];
  if (!draft)
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-44px)] max-w-[880px] flex-col items-center justify-center px-4 py-10">
        {recoveryBanner}
        {recoveryDialog}
        {importDialog}
        <div aria-hidden className="mb-5 grid grid-cols-2 gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`size-5 rounded-[4px] bg-primary ${i === 3 ? "opacity-40" : i === 0 ? "" : "opacity-70"}`}
            />
          ))}
        </div>
        <h1 className="text-center text-2xl font-medium tracking-tight md:text-[28px]">What do you want to create?</h1>
        <p className="mt-2 text-center text-[13px] text-muted-foreground">
          Bring your initiative to life. Tessera helps you plan it.
        </p>
        <form
          onSubmit={submit}
          className="mt-8 w-full rounded-lg border border-border bg-background p-3 shadow-sm focus-within:border-primary"
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes("Files")) event.preventDefault();
          }}
          onDrop={(event) => {
            if (event.dataTransfer.files.length) {
              event.preventDefault();
              void attachUploads(Array.from(event.dataTransfer.files));
            }
          }}
        >
          <label htmlFor="hero-prompt" className="sr-only">
            Describe what you want to create
          </label>
          <textarea
            id="hero-prompt"
            className="min-h-20 w-full resize-none bg-transparent px-1 text-[14px] outline-none placeholder:text-muted-foreground"
            rows={3}
            maxLength={8000}
            value={message}
            disabled={!!working}
            placeholder="Describe or select what you want to create…"
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          {!!files.length && (
            <ul className="mb-2 flex flex-wrap gap-1.5">
              {files.map((file) => (
                <li
                  key={file.id}
                  className="flex items-center gap-1 rounded-md border border-border bg-muted pl-2 text-xs"
                >
                  <FileText size={13} />
                  {file.name}
                  <IconBtn
                    label={`Remove file ${file.name}`}
                    onClick={() => setFiles((current) => current.filter((candidate) => candidate.id !== file.id))}
                  >
                    <X size={12} />
                  </IconBtn>
                </li>
              ))}
            </ul>
          )}
          <input
            type="file"
            ref={fileInput}
            hidden
            multiple
            accept={uploadTypes}
            onChange={(event) => {
              void attachUploads(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <IconBtn label="Attach files" onClick={() => fileInput.current?.click()}>
                <Plus size={16} />
              </IconBtn>
              {!!library.length && (
                <Btn
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSourceQuery("");
                    setSelectingSource(true);
                  }}
                >
                  Saved sources
                </Btn>
              )}
              {!!memoryFacts.length && !files.some((f) => f.id === "planner-memory") && (
                <Btn
                  size="sm"
                  variant="ghost"
                  onClick={() => setFiles((current) => [...current, memorySource(memoryFacts)])}
                >
                  Use memory ({memoryFacts.length})
                </Btn>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="hero-project">
                Project
              </label>
              <select
                id="hero-project"
                className="field h-7 w-auto max-w-[180px] py-0 text-xs"
                value={projectId}
                onChange={(event) => {
                  const target = projects.find((candidate) => candidate.id === event.target.value);
                  changeDestination({ projectId: event.target.value, spaceId: target?.spaceId || spaces[0]?.id || "" });
                }}
              >
                {projects.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                aria-label={starter ? "Draft initiative" : "Make a plan"}
                disabled={conflicted || !!working || (!message.trim() && !files.length)}
                className="inline-flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground disabled:opacity-40"
              >
                <ArrowUp size={16} />
              </button>
            </div>
          </div>
        </form>
        <div className="mt-4 grid w-full gap-3 sm:grid-cols-3" aria-label="Initiative starters">
          {Object.entries(initiativeStarters).map(([key, value]) => {
            const Icon = key === "feature" ? Zap : key === "technical" ? Code2 : Gauge;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={starter === key}
                onClick={() => setStarter((current) => (current === key ? undefined : (key as InitiativeStarter)))}
                className={`rounded-md border p-4 text-left transition-colors hover:bg-accent ${starter === key ? "border-primary bg-nav-active" : "border-border bg-background"}`}
              >
                <span className="mb-3 inline-flex size-7 items-center justify-center rounded-md bg-muted text-primary">
                  <Icon size={15} />
                </span>
                <span className="block text-[13px] font-medium">{value.label}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{value.hint}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Btn disabled={conflicted || !!working} onClick={() => setImportOpen(true)}>
            Import structured plan
          </Btn>
          <Link
            to="/automation/sources"
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2 text-xs font-medium hover:bg-accent"
          >
            <FileText size={14} /> Sources
          </Link>
          <Link
            to="/automation/recurring"
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2 text-xs font-medium hover:bg-accent"
          >
            <CalendarClock size={14} /> Recurring
            {!!pending && <span className="rounded bg-nav-active px-1 tabular-nums">{pending}</span>}
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          {modelAvailable
            ? "Cloud workspace · Lovable AI available after the first message"
            : "Local deterministic planner · runs in your browser"}
        </p>
        {selectingSource && (
          <Modal open onClose={() => setSelectingSource(false)} title="Add saved source">
            <div className="space-y-3">
              <Field label="Search saved sources">
                <input className="field" value={sourceQuery} onChange={(event) => setSourceQuery(event.target.value)} />
              </Field>
              {sourceMatches.length === 0 ? (
                <Empty title="No matching sources" />
              ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
                  {sourceMatches.map((item) => (
                    <li key={item.id}>
                      <Btn
                        variant="ghost"
                        type="button"
                        disabled={files.some((file) => file.id === item.id)}
                        className="flex w-full justify-between px-3 py-2 text-left text-[13px]"
                        onClick={() => {
                          setFiles((current) => [...current, asPlanSource(item)]);
                          setSelectingSource(false);
                        }}
                      >
                        {item.name}
                        <span className="text-xs text-muted-foreground">{sourceLabels[item.provider]}</span>
                      </Btn>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Modal>
        )}
        {error && (
          <p role="alert" className="mt-4 w-full rounded-md bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  return (
    <div className="mx-auto max-w-[1380px] p-4 md:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground">{workspaceName}</div>
          <h1 className="text-xl font-medium">Automation</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/automation/sources"
            className="bt-button inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2 text-xs font-medium hover:bg-accent"
          >
            <FileText size={14} /> Sources
          </Link>
          <Link
            to="/automation/recurring"
            className="bt-button inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2 text-xs font-medium hover:bg-accent"
          >
            <CalendarClock size={14} /> Recurring
            {!!pending && <span className="rounded bg-nav-active px-1 tabular-nums">{pending}</span>}
          </Link>
          {draft && (
            <Btn size="sm" icon={<Plus size={14} />} disabled={conflicted || !!working} onClick={() => void reset()}>
              New plan
            </Btn>
          )}
        </div>
      </div>

      {recoveryBanner}
      {recoveryDialog}
      {importDialog}
      {approvalDialog}
      <div
        className={`grid items-start gap-4 ${draft.initiative ? "lg:grid-cols-[minmax(0,1fr)_360px]" : "xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"}`}
      >
        <section
          aria-labelledby="conversation-heading"
          className={`min-w-0 overflow-hidden rounded-md border border-border bg-background ${draft.initiative ? "lg:sticky lg:top-4 lg:order-2" : ""}`}
        >
          <div className="flex min-h-13 items-center justify-between gap-2 border-b border-border px-4 py-2">
            <h2 id="conversation-heading" className="text-sm font-medium">
              {draft.initiative ? "Planner" : "Conversation"}
            </h2>
            {modelAvailable ? (
              <label
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
                title="Sends this plan’s conversation and its sources to a low-cost AI model on the server; citations are checked against your sources"
              >
                <input
                  type="checkbox"
                  checked={useModel}
                  disabled={!!working || !!draft?.published}
                  onChange={(event) => setUseModel(event.target.checked)}
                  className="accent-primary"
                />{" "}
                Use Lovable AI (low-cost)
              </label>
            ) : (
              <span className="text-xs text-muted-foreground">Local deterministic planner</span>
            )}
          </div>
          <div
            ref={conversationEnd}
            role="log"
            aria-label="Planning conversation"
            className="max-h-[420px] space-y-3 overflow-y-auto px-4 py-3"
          >
            {!draft?.messages.length && (
              <p className="text-[13px] text-muted-foreground">
                Describe the outcome you want, or attach notes and ask Tessera to draft a plan.
              </p>
            )}
            {draft?.messages.map((entry, index) => (
              <div
                key={index}
                className={entry.role === "user" ? "ml-6 rounded-md bg-nav-active p-3" : "mr-6 rounded-md bg-muted p-3"}
              >
                <div className="mb-1 text-xs font-medium text-muted-foreground">
                  {entry.role === "user" ? "You" : "Tessera"}
                </div>
                {entry.text && <p className="whitespace-pre-wrap break-words text-[13px]">{entry.text}</p>}
                {draft.sources
                  .filter(
                    (source) =>
                      entry.sourceIds?.includes(source.id) && (source.kind === "file" || source.kind === "library"),
                  )
                  .map((source) => (
                    <div
                      key={source.id}
                      className="mt-1 flex items-center gap-1.5 break-all text-xs text-muted-foreground"
                    >
                      <FileText size={13} />
                      {source.name}
                    </div>
                  ))}
              </div>
            ))}
            {working === "plan" && <p className="text-xs text-muted-foreground">Drafting the plan…</p>}
          </div>
          {!draft?.published && (
            <form
              onSubmit={submit}
              className="space-y-3 border-t border-border p-4"
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes("Files")) event.preventDefault();
              }}
              onDrop={(event) => {
                if (event.dataTransfer.files.length) {
                  event.preventDefault();
                  void attachUploads(Array.from(event.dataTransfer.files));
                }
              }}
            >
              <Field label="Message">
                <textarea
                  className="field min-h-24 resize-y"
                  rows={4}
                  maxLength={8000}
                  value={message}
                  disabled={!!working}
                  placeholder={
                    draft?.messages.length ? "Ask for a revision or add more context…" : "Make a plan for the launch…"
                  }
                  onChange={(event) => setMessage(event.target.value)}
                  onKeyDown={(event) => {
                    if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  onPaste={(event) => {
                    if (event.clipboardData.files.length) {
                      event.preventDefault();
                      void attachUploads(Array.from(event.clipboardData.files));
                    }
                  }}
                />
              </Field>
              {!draft && (
                <div className="flex flex-wrap gap-1.5" aria-label="Initiative starters">
                  {Object.entries(initiativeStarters).map(([key, value]) => (
                    <Btn
                      key={key}
                      size="sm"
                      title={value.hint}
                      aria-pressed={starter === key}
                      variant={starter === key ? "primary" : "outline"}
                      onClick={() =>
                        setStarter((current) => (current === key ? undefined : (key as InitiativeStarter)))
                      }
                    >
                      {value.label}
                    </Btn>
                  ))}
                </div>
              )}
              {!!files.length && (
                <ul className="flex flex-wrap gap-1.5">
                  {files.map((file) => (
                    <li
                      key={file.id}
                      className="flex min-w-0 items-center gap-1 rounded-md border border-border bg-muted pl-2 text-xs"
                    >
                      <FileText size={13} className="shrink-0" />
                      <span className="truncate">{file.name}</span>
                      <IconBtn
                        disabled={!!working}
                        label={`Remove file ${file.name}`}
                        onClick={() => setFiles((current) => current.filter((candidate) => candidate.id !== file.id))}
                      >
                        <X size={12} />
                      </IconBtn>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="file"
                  ref={fileInput}
                  hidden
                  multiple
                  accept={uploadTypes}
                  onChange={(event) => {
                    void attachUploads(Array.from(event.target.files ?? []));
                    event.target.value = "";
                  }}
                />
                <div className="flex flex-wrap gap-1.5">
                  <Btn
                    size="sm"
                    icon={<Paperclip size={14} />}
                    disabled={!!working}
                    onClick={() => fileInput.current?.click()}
                  >
                    {working === "files" ? "Reading files…" : "Attach files"}
                  </Btn>
                  {!!library.length && (
                    <Btn
                      size="sm"
                      disabled={!!working || files.length >= 8}
                      onClick={() => {
                        setSourceQuery("");
                        setSelectingSource(true);
                      }}
                    >
                      Add saved source
                    </Btn>
                  )}
                </div>
                <Btn
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={conflicted || !!working || (!message.trim() && !files.length)}
                >
                  {draft?.messages.length ? "Revise plan" : starter ? "Draft initiative" : "Make a plan"}
                  <ArrowUp size={14} />
                </Btn>
              </div>
              <p className="text-xs text-muted-foreground">
                Text, Markdown, CSV, TSV, JSON, and logs up to 24 KB per file. Pasted links are kept as references.
              </p>
            </form>
          )}
          {draft?.initiative && (
            <div className="border-t border-border bg-muted p-3">
              <PlanningSurface
                messages={planningMessages(stage, `${checks.filter((check) => check.met).length}/${checks.length}`)}
                busy={!!working}
                onAction={(event) => void initiativeAction(event)}
              />
            </div>
          )}
        </section>

        {draft?.initiative ? (
          <InitiativePanel
            draft={draft}
            tab={initiativeTab}
            onTab={setInitiativeTab}
            edit={(patch) =>
              edit((current) => ({
                ...current,
                initiative: { ...(current.initiative ?? draftInitiative("feature", "", [])), ...patch },
              }))
            }
            onSelect={(ids, selected) =>
              edit((current) => ({
                ...current,
                items: current.items.map((item) =>
                  ids.includes(item.id) && (!selected || selectableWork(item)) ? { ...item, selected } : item,
                ),
              }))
            }
            onEdit={setEditingWork}
            onAdd={() => {
              const item = { ...newPlanItem("ticket"), selected: false };
              edit((current) => ({ ...current, items: [...current.items, item] }));
              setEditingWork(item.id);
            }}
            onPublish={() => void publish()}
            busy={!!working || conflicted}
            destination={destinationFields}
          />
        ) : (
          <section
            aria-labelledby="plan-heading"
            className="min-w-0 overflow-hidden rounded-md border border-border bg-background"
          >
            <div className="flex min-h-13 items-center justify-between gap-2 border-b border-border px-4 py-2">
              <h2 id="plan-heading" className="text-sm font-medium">
                {draft?.published ? "Published plan" : "Review plan"}
              </h2>
              {draft?.published && project && draft.published.some((record) => record.kind === "milestone") && (
                <Link className="text-xs font-medium text-primary hover:underline" to={`/p/${project.key}/timeline`}>
                  Open timeline
                </Link>
              )}
              {!draft?.published && (
                <div className="flex flex-wrap justify-end gap-1.5">
                  <Btn disabled={conflicted || !!working} onClick={() => setImportOpen(true)}>
                    Import structured plan
                  </Btn>
                  <Btn
                    size="sm"
                    icon={<Plus size={14} />}
                    disabled={conflicted || !!working || (draft?.items.length ?? 0) >= 40}
                    onClick={() =>
                      edit((current) => ({ ...current, items: [...current.items, newPlanItem("ticket")] }))
                    }
                  >
                    Add proposal
                  </Btn>
                </div>
              )}
            </div>

            {draft?.published ? (
              <ul className="divide-y divide-border">
                {draft.published.map((record) => (
                  <li key={record.id}>
                    <Link to={record.href} className="flex items-center gap-2 px-4 py-3 hover:bg-accent">
                      <Check size={15} className="shrink-0 text-success" />
                      <span className="min-w-0 flex-1 break-words text-[13px]">{record.title}</span>
                      <span className="text-xs text-muted-foreground">{kindLabels[record.kind]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <fieldset
                  disabled={!!working || conflicted}
                  className="min-w-0 space-y-3 p-4 xl:max-h-[calc(100dvh-245px)] xl:overflow-y-auto"
                >
                  {destinationFields}
                  {hasImportedItems && (
                    <Btn
                      onClick={() =>
                        edit((current) => ({
                          ...current,
                          items: current.items.map((item) =>
                            importedIds.includes(item.id) ? { ...item, selected: true } : item,
                          ),
                        }))
                      }
                    >
                      Select imported proposals
                    </Btn>
                  )}
                  {draft?.items.length ? (
                    draft.items.map((item) => (
                      <ReviewItem
                        key={item.id}
                        item={item}
                        draft={draft}
                        users={users}
                        duplicate={matchingIssue(item, issues, projectId)}
                        update={(patch) => updateItem(item.id, patch)}
                        remove={() => removeItem(item.id)}
                      />
                    ))
                  ) : (
                    <Empty
                      title="No proposals yet"
                      hint="This draft has no current proposals. Import structured work, revise the conversation, or add a proposal."
                    />
                  )}
                </fieldset>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
                  <div role="status" className="text-xs text-muted-foreground">
                    <p>{selected} selected</p>
                    {blocked && <p>{blocked}</p>}
                  </div>
                  <Btn
                    size="sm"
                    variant="primary"
                    disabled={!!blocked || !!working}
                    onClick={() => setApprovalOpen(true)}
                  >
                    {working === "publish" ? "Creating…" : "Approve and create"}
                  </Btn>
                </div>
              </>
            )}
          </section>
        )}
      </div>
      {editing && draft && (
        <Modal
          open
          title="Edit work item"
          onClose={() => setEditingWork("")}
          footer={
            <Btn size="sm" onClick={() => setEditingWork("")}>
              Done
            </Btn>
          }
        >
          <ReviewItem
            item={editing}
            draft={draft}
            users={users}
            duplicate={matchingIssue(editing, issues, projectId)}
            update={(patch) => updateItem(editing.id, patch)}
            remove={() => {
              removeItem(editing.id);
              setEditingWork("");
            }}
          />
        </Modal>
      )}
      <Modal open={selectingSource} onClose={() => setSelectingSource(false)} title="Add saved source">
        <div className="space-y-3">
          <Field label="Search saved sources">
            <input className="field" value={sourceQuery} onChange={(event) => setSourceQuery(event.target.value)} />
          </Field>
          {sourceMatches.length === 0 ? (
            <Empty title="No matching sources" />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
              {sourceMatches.map((item) => {
                const added =
                  files.some((file) => file.id === item.id) || draft?.sources.some((source) => source.id === item.id);
                return (
                  <li key={item.id}>
                    <Btn
                      variant="ghost"
                      type="button"
                      disabled={added}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] hover:bg-accent"
                      onClick={() => {
                        setFiles((current) => [...current, asPlanSource(item)]);
                        setSelectingSource(false);
                      }}
                    >
                      <span className="break-words">{item.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {added ? "Added" : sourceLabels[item.provider]}
                      </span>
                    </Btn>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>
      {error && (
        <p
          role="alert"
          className="sticky bottom-3 mt-3 rounded-md border border-border bg-destructive/10 px-3 py-2 text-[13px] text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
