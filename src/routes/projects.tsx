import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Star } from "lucide-react";
import { A, isDone, useUserId, useWorkspacePeople, useWs, userById } from "@/lib/tessera/store";
import { Avatar, Empty, PageHeader } from "@/components/tessera/primitives";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { seo } from "@/lib/tessera/seo";
import { cn } from "@/lib/utils";

export const PROJECT_COLORS = ["#0d9488", "#2563eb", "#db2777", "#ea580c", "#16a34a", "#ca8a04", "#0891b2", "#52525b"];

export const Route = createFileRoute("/projects")({
  head: () => seo("Projects", "All projects in this workspace with leads, linked docs and progress."),
  component: ProjectsPage,
});

function ProjectsPage() {
  const ws = useWs();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <PageHeader title="Projects" sub={`${ws.projects.length} projects`}>
        <button className="btn btn-primary" onClick={() => setOpen(true)}>
          <Plus className="size-3.5" />
          New project
        </button>
      </PageHeader>
      <div className="p-5">
        {ws.projects.length === 0 ? (
          <div className="panel">
            <Empty title="No projects yet">
              <button className="btn btn-primary mt-2" onClick={() => setOpen(true)}>
                Create a project
              </button>
            </Empty>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-[13px]">
              <thead className="border-b bg-muted/50 text-left text-[11.5px] text-muted-foreground">
                <tr>
                  <th className="w-8" />
                  <th className="h-8 px-2 font-medium">Name</th>
                  <th className="px-2 font-medium">Key</th>
                  <th className="hidden px-2 font-medium sm:table-cell">Lead</th>
                  <th className="hidden px-2 font-medium md:table-cell">Docs</th>
                  <th className="px-2 font-medium">Open</th>
                </tr>
              </thead>
              <tbody>
                {ws.projects.map((p) => {
                  const sp = ws.spaces.find((s) => s.id === p.spaceId);
                  const open = ws.issues.filter((i) => i.projectId === p.id && !isDone(ws, i)).length;
                  const starred = ws.stars.some((s) => s.id === p.id);
                  return (
                    <tr key={p.id} className="h-10 border-b last:border-0 hover:bg-accent/50">
                      <td className="pl-2">
                        <button
                          aria-label={starred ? "Unstar" : "Star"}
                          className="btn btn-ghost btn-icon h-6 w-6"
                          onClick={() => A.toggleStar("project", p.id)}
                        >
                          <Star className={cn("size-3.5", starred && "fill-warning text-warning")} />
                        </button>
                      </td>
                      <td className="px-2">
                        <Link
                          to="/p/$key/board"
                          params={{ key: p.key }}
                          className="flex items-center gap-2 font-medium hover:text-primary"
                        >
                          <span className="size-3 rounded" style={{ background: p.color }} />
                          {p.name}
                        </Link>
                      </td>
                      <td className="px-2 text-muted-foreground">{p.key}</td>
                      <td className="hidden px-2 sm:table-cell">
                        <span className="flex items-center gap-1.5">
                          <Avatar userId={p.leadId} size={18} />
                          {userById(p.leadId)?.name}
                        </span>
                      </td>
                      <td className="hidden px-2 md:table-cell">
                        {sp ? (
                          <Link to="/s/$key" params={{ key: sp.key }} className="hover:text-primary">
                            {sp.icon} {sp.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-2 text-muted-foreground">{open}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <CreateProjectDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

function CreateProjectDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const ws = useWs();
  const userId = useUserId();
  const people = useWorkspacePeople();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [color, setColor] = useState(PROJECT_COLORS[3]!);
  const [lead, setLead] = useState(userId);
  const [spaceId, setSpaceId] = useState("");
  const leadId = people.some((person) => person.id === lead) ? lead : (people[0]?.id ?? "");
  const autoKey =
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 4) ||
    name
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 3);
  const k = keyTouched ? key : autoKey;
  const err = !/^[A-Z][A-Z0-9]{1,4}$/.test(k)
    ? "Key must be 2–5 letters or digits, starting with a letter."
    : ws.projects.some((p) => p.key === k)
      ? "That key is already used."
      : "";
  const submit = () => {
    if (!name.trim() || err || !leadId) return;
    A.createProject({ name: name.trim(), key: k, color, leadId, spaceId: spaceId || null });
    onOpenChange(false);
    setName("");
    setKey("");
    setKeyTouched(false);
    void navigate({ to: "/p/$key/board", params: { key: k } });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-[15px]">New project</DialogTitle>
          <DialogDescription className="text-[12px]">
            Starts with a To Do / In Progress / In Review / Done workflow.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label className="block">
            <span className="mb-1 block text-[12px] text-muted-foreground">Name</span>
            <input autoFocus className="field h-8" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-muted-foreground">Key</span>
            <input
              className="field"
              value={k}
              onChange={(e) => {
                setKeyTouched(true);
                setKey(e.target.value.toUpperCase());
              }}
            />
            {name && err && <span className="mt-1 block text-[11px] text-destructive">{err}</span>}
          </label>
          <div>
            <span className="mb-1 block text-[12px] text-muted-foreground">Color</span>
            <div className="flex gap-1.5">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => setColor(c)}
                  className={cn(
                    "size-6 rounded-md ring-offset-2 ring-offset-background",
                    color === c && "ring-2 ring-ring",
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="mb-1 block text-[12px] text-muted-foreground">Lead</span>
              <select className="field" value={leadId} onChange={(e) => setLead(e.target.value)}>
                {people.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-[12px] text-muted-foreground">Docs space</span>
              <select className="field" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
                <option value="">None</option>
                {ws.spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={() => onOpenChange(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" disabled={!name.trim() || !!err || !leadId}>
              Create project
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
