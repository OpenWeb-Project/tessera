import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { A, uid, useWorkspacePeople, userById } from "@/lib/tessera/store";
import { useProject } from "@/components/tessera/useProject";
import { Confirm, SectionTitle } from "@/components/tessera/primitives";
import { PROJECT_COLORS } from "./projects";
import type { StatusCategory } from "@/lib/tessera/types";
import { seo } from "@/lib/tessera/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/p/$key/settings")({
  head: () => seo("Project settings", "Edit project details, workflow statuses and components."),
  component: Settings,
});

function Settings() {
  const { ws, project } = useProject();
  const people = useWorkspacePeople();
  const navigate = useNavigate();
  const [newStatus, setNewStatus] = useState("");
  const [newComp, setNewComp] = useState("");
  const [keyDraft, setKeyDraft] = useState(project?.key ?? "");
  if (!project) return null;
  const upd = (patch: Parameters<typeof A.updateProject>[1]) => A.updateProject(project.id, patch);
  const L = ({ children }: { children: string }) => (
    <span className="mb-1 block text-[12px] text-muted-foreground">{children}</span>
  );
  const keyErr = !/^[A-Z][A-Z0-9]{1,4}$/.test(keyDraft)
    ? "2–5 letters/digits"
    : ws.projects.some((p) => p.key === keyDraft && p.id !== project.id)
      ? "Key in use"
      : "";
  return (
    <div className="max-w-2xl space-y-6 p-5">
      <section className="space-y-3">
        <SectionTitle>Details</SectionTitle>
        <label className="block">
          <L>Name</L>
          <input
            className="field"
            defaultValue={project.name}
            onBlur={(e) => e.target.value.trim() && upd({ name: e.target.value.trim() })}
          />
        </label>
        <label className="block">
          <L>Description</L>
          <textarea
            className="field h-auto min-h-[60px] py-1.5"
            defaultValue={project.description}
            onBlur={(e) => upd({ description: e.target.value })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <L>Lead</L>
            <select className="field" value={project.leadId} onChange={(e) => upd({ leadId: e.target.value })}>
              {!people.some((person) => person.id === project.leadId) && (
                <option value={project.leadId} disabled>
                  {userById(project.leadId)?.name ?? "Previous lead"}
                </option>
              )}
              {people.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <L>Linked docs space</L>
            <select
              className="field"
              value={project.spaceId ?? ""}
              onChange={(e) => upd({ spaceId: e.target.value || null })}
            >
              <option value="">None</option>
              {ws.spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (keyErr || keyDraft === project.key) return;
            upd({ key: keyDraft });
            toast.success(`Issues re-keyed to ${keyDraft}-n`);
            void navigate({ to: "/p/$key/settings", params: { key: keyDraft } });
          }}
        >
          <label className="w-32">
            <L>Key</L>
            <input className="field" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value.toUpperCase())} />
          </label>
          <button className="btn btn-outline" disabled={!!keyErr || keyDraft === project.key}>
            Change key
          </button>
          {keyErr && <span className="pb-1.5 text-[11px] text-destructive">{keyErr}</span>}
        </form>
        <p className="text-[11.5px] text-muted-foreground">
          Changing the key renames every issue key. Issue chips already written in pages keep the old key.
        </p>
        <div>
          <L>Color</L>
          <div className="flex gap-1.5">
            {PROJECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => upd({ color: c })}
                className={cn(
                  "size-6 rounded-md ring-offset-2 ring-offset-background",
                  project.color === c && "ring-2 ring-ring",
                )}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>Workflow</SectionTitle>
        <div className="panel divide-y">
          {project.statuses.map((s, idx) => {
            const used = ws.issues.filter((i) => i.projectId === project.id && i.statusId === s.id).length;
            return (
              <div key={s.id} className="flex items-center gap-2 px-3 py-1.5">
                <span className="w-5 text-[11px] text-muted-foreground">{idx + 1}</span>
                <input
                  aria-label="Status name"
                  className="field field-ghost flex-1"
                  defaultValue={s.name}
                  onBlur={(e) =>
                    e.target.value.trim() &&
                    upd({
                      statuses: project.statuses.map((x) =>
                        x.id === s.id ? { ...x, name: e.target.value.trim() } : x,
                      ),
                    })
                  }
                />
                <select
                  aria-label="Category"
                  className="field w-32"
                  value={s.category}
                  onChange={(e) =>
                    upd({
                      statuses: project.statuses.map((x) =>
                        x.id === s.id ? { ...x, category: e.target.value as StatusCategory } : x,
                      ),
                    })
                  }
                >
                  <option value="todo">To do</option>
                  <option value="inprogress">In progress</option>
                  <option value="done">Done</option>
                </select>
                <span className="w-14 text-right text-[11px] text-muted-foreground">{used} issues</span>
                <button
                  className="btn btn-ghost btn-icon h-6 w-6"
                  aria-label={`Remove ${s.name}`}
                  disabled={used > 0 || project.statuses.length <= 2}
                  title={used ? "Move issues out first" : ""}
                  onClick={() => upd({ statuses: project.statuses.filter((x) => x.id !== s.id) })}
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (newStatus.trim()) {
              const done = project.statuses.findIndex((s) => s.category === "done");
              const list = [...project.statuses];
              list.splice(done < 0 ? list.length : done, 0, {
                id: uid("st-"),
                name: newStatus.trim(),
                category: "inprogress",
              });
              upd({ statuses: list });
              setNewStatus("");
            }
          }}
        >
          <input
            className="field"
            placeholder="New status, e.g. Blocked"
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value)}
            aria-label="New status"
          />
          <button className="btn btn-outline" disabled={!newStatus.trim()}>
            <Plus className="size-3.5" />
            Add
          </button>
        </form>
      </section>

      <section>
        <SectionTitle>Components</SectionTitle>
        <div className="flex flex-wrap gap-1.5">
          {project.components.length === 0 && <p className="text-[12px] text-muted-foreground">No components yet.</p>}
          {project.components.map((c) => (
            <span key={c} className="inline-flex h-6 items-center gap-1 rounded-md border pl-2 text-[12px]">
              {c}
              <button
                aria-label={`Remove ${c}`}
                className="grid h-full w-5 place-items-center text-muted-foreground hover:text-destructive"
                onClick={() => upd({ components: project.components.filter((x) => x !== c) })}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = newComp.trim();
            if (v && !project.components.includes(v)) {
              upd({ components: [...project.components, v] });
              setNewComp("");
            }
          }}
        >
          <input
            className="field"
            placeholder="New component"
            value={newComp}
            onChange={(e) => setNewComp(e.target.value)}
            aria-label="New component"
          />
          <button className="btn btn-outline" disabled={!newComp.trim()}>
            <Plus className="size-3.5" />
            Add
          </button>
        </form>
      </section>

      <section className="rounded-md border border-destructive/40 p-4">
        <SectionTitle>Danger zone</SectionTitle>
        <Confirm
          title={`Delete ${project.name}?`}
          description="All issues and sprints in this project are permanently removed. Linked pages stay."
          action="Delete project"
          onConfirm={() => {
            A.deleteProject(project.id);
            void navigate({ to: "/projects" });
          }}
          trigger={<button className="btn btn-danger">Delete project</button>}
        />
      </section>
    </div>
  );
}
