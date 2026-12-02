import { useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { ArrowDown, ArrowUp, Bookmark, HelpCircle, X } from "lucide-react";
import { A, statusOf, useUserId, useWs, userById } from "@/lib/tessera/store";
import { searchIssues, sortIssues, SUPPORTED_FIELDS } from "@/lib/tessera/query";
import { Avatar, Empty, Points, PriorityIcon, StatusPill, TypeIcon } from "./primitives";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const COLS = [
  { id: "key", label: "Key", cls: "w-20" }, { id: "title", label: "Summary", cls: "" }, { id: "status", label: "Status", cls: "w-28 hidden sm:table-cell" },
  { id: "assignee", label: "Assignee", cls: "w-32 hidden md:table-cell" }, { id: "priority", label: "P", cls: "w-10" }, { id: "points", label: "Pts", cls: "w-12 hidden sm:table-cell" },
  { id: "updated", label: "Updated", cls: "w-28 hidden lg:table-cell" },
];

export function IssueSearch({ initial, lockedProject }: { initial: string; lockedProject?: string | undefined }) {
  const ws = useWs();
  const userId = useUserId();
  const [q, setQ] = useState(initial);
  const [sort, setSort] = useState<{ field: string; dir: "asc" | "desc" } | null>(null);
  const [saveName, setSaveName] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);
  const full = lockedProject ? `project = ${lockedProject}${q.trim() ? ` AND ${q}` : ""}` : q;
  const { parsed, results } = useMemo(() => searchIssues(ws, full, userId), [ws, full, userId]);
  const rows = useMemo(() => (sort ? sortIssues(ws, results, sort) : results), [ws, results, sort]);
  const examples = ["assignee = me AND statusCategory != done", "project = ORB AND type = bug", "sprint = active ORDER BY priority DESC", "label = forecast"];

  return (
    <div className="space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input aria-label="Search query" className="field h-8 pr-8 font-mono text-[12.5px]" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={lockedProject ? "Filter this project, e.g. assignee = me" : "Free text or project = ORB AND assignee = me ORDER BY updated DESC"} />
          {q && <button type="button" aria-label="Clear search" className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded text-muted-foreground hover:bg-accent" onClick={() => setQ("")}><X className="size-3.5" /></button>}
        </div>
        <Popover open={saveOpen} onOpenChange={setSaveOpen}>
          <PopoverTrigger className="btn btn-outline" disabled={!full.trim()}><Bookmark className="size-3.5" />Save filter</PopoverTrigger>
          <PopoverContent align="end" className="w-64 p-2">
            <form onSubmit={(e) => { e.preventDefault(); if (saveName.trim()) { A.saveFilter(saveName.trim(), full); setSaveName(""); setSaveOpen(false); } }} className="space-y-2">
              <input autoFocus className="field" aria-label="Filter name" placeholder="Filter name" value={saveName} onChange={(e) => setSaveName(e.target.value)} />
              <button className="btn btn-primary w-full" disabled={!saveName.trim()}>Save</button>
            </form>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger className="btn btn-ghost btn-icon" aria-label="Search syntax help"><HelpCircle className="size-4" /></PopoverTrigger>
          <PopoverContent align="end" className="w-80 text-[12px]">
            <p className="mb-1 font-medium">Supported syntax</p>
            <p className="text-muted-foreground">Clauses <code>field = value</code> or <code>field != value</code>, joined with <code>AND</code>. Quote values with spaces: <code>status = "In Review"</code>. Add <code>ORDER BY field ASC|DESC</code>. Other words are free text.</p>
            <p className="mt-2 font-medium">Fields</p><p className="text-muted-foreground">{SUPPORTED_FIELDS.join(", ")}. Use <code>me</code> for yourself and <code>empty</code> for unset.</p>
            <p className="mt-2 font-medium">Not supported</p><p className="text-muted-foreground">OR, IN, NOT, parentheses, ~, &lt; and &gt;.</p>
          </PopoverContent>
        </Popover>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {!lockedProject && ws.filters.map((f) => (
          <span key={f.id} className="inline-flex h-6 items-center rounded-md border text-[12px]">
            <button type="button" className="px-2 hover:text-primary" onClick={() => { setQ(f.query); setSort(null); }}>{f.name}</button>
            <button type="button" aria-label={`Delete filter ${f.name}`} className="grid h-full w-5 place-items-center border-l text-muted-foreground hover:text-destructive" onClick={() => A.deleteFilter(f.id)}><X className="size-3" /></button>
          </span>
        ))}
        {!q && examples.map((e) => <button key={e} type="button" className="h-6 rounded-md bg-muted px-2 font-mono text-[11px] text-muted-foreground hover:text-foreground" onClick={() => setQ(e)}>{e}</button>)}
      </div>
      {parsed.errors.length > 0 && (
        <div role="alert" className="rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-[12px]">
          {parsed.errors.map((e) => <p key={e}>{e}</p>)}
          <p className="text-muted-foreground">The rest of the query still applies.</p>
        </div>
      )}
      <p className="text-[12px] text-muted-foreground">{rows.length} issue{rows.length === 1 ? "" : "s"}</p>
      {rows.length === 0 ? <div className="panel"><Empty title="No issues match">Try removing a clause, or create an issue with C.</Empty></div> : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full table-fixed text-[13px]">
            <thead className="border-b bg-muted/50 text-left text-[11.5px] text-muted-foreground">
              <tr>
                <th className="w-8" />
                {COLS.map((c) => {
                  const active = (sort ?? parsed.order)?.field === c.id;
                  const dir = (sort ?? parsed.order)?.dir;
                  return (
                    <th key={c.id} className={cn("h-8 px-2 font-medium", c.cls)}>
                      <button type="button" className="inline-flex items-center gap-0.5 hover:text-foreground" onClick={() => setSort({ field: c.id, dir: active && dir === "desc" ? "asc" : "desc" })}>
                        {c.label}{active && (dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => {
                const st = statusOf(ws, i);
                return (
                  <tr key={i.id} className="h-9 cursor-pointer border-b last:border-0 hover:bg-accent" onClick={() => A.openIssue(i.id)}>
                    <td className="pl-3"><TypeIcon type={i.type} /></td>
                    <td className="px-2 text-[12px] text-muted-foreground">{i.key}</td>
                    <td className="truncate px-2"><button type="button" className="max-w-full truncate text-left hover:underline" onClick={(e) => { e.stopPropagation(); A.openIssue(i.id); }}>{i.title}</button></td>
                    <td className="hidden px-2 sm:table-cell"><StatusPill name={st.name} category={st.category} /></td>
                    <td className="hidden px-2 md:table-cell"><span className="flex items-center gap-1.5 truncate"><Avatar userId={i.assigneeId} size={18} /><span className="truncate text-[12px]">{userById(i.assigneeId)?.name ?? "Unassigned"}</span></span></td>
                    <td className="px-2"><PriorityIcon priority={i.priority} /></td>
                    <td className="hidden px-2 sm:table-cell"><Points value={i.points} /></td>
                    <td className="hidden px-2 text-[12px] text-muted-foreground lg:table-cell">{formatDistanceToNow(new Date(i.updatedAt))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
