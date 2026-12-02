import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from "date-fns";
import { A, statusOf } from "@/lib/tessera/store";
import { useProject } from "@/components/tessera/useProject";
import { Empty, TypeIcon } from "@/components/tessera/primitives";
import type { Issue } from "@/lib/tessera/types";
import { seo } from "@/lib/tessera/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/p/$key/timeline")({
  head: () => seo("Timeline", "Epics and issues plotted by start and due date."),
  component: Timeline,
});
const DW = 22;

function Timeline() {
  const { ws, project } = useProject();
  const scroller = useRef<HTMLDivElement>(null);
  const todayRef = useRef(0);
  useEffect(() => { if (scroller.current) scroller.current.scrollLeft = Math.max(0, todayRef.current - 360); }, [project?.id]);
  if (!project) return null;
  const all = ws.issues.filter((i) => i.projectId === project.id);
  const dated = all.filter((i) => i.startDate || i.dueDate);
  const span = (i: Issue) => {
    const s = i.startDate ? parseISO(i.startDate) : addDays(parseISO(i.dueDate!), -2);
    const e = i.dueDate ? parseISO(i.dueDate) : addDays(s, 2);
    return { s, e: e < s ? s : e };
  };
  if (!dated.length) return <Empty title="Nothing scheduled">Give issues a start or due date in the issue panel to plot them here.</Empty>;
  const today = startOfDay(new Date());
  const min = addDays(dated.reduce((m, i) => (span(i).s < m ? span(i).s : m), today), -4);
  const max = addDays(dated.reduce((m, i) => (span(i).e > m ? span(i).e : m), today), 5);
  const days = differenceInCalendarDays(max, min) + 1;
  const weeks = Array.from({ length: Math.ceil(days / 7) }, (_, k) => addDays(min, k * 7));
  const epics = dated.filter((i) => i.type === "epic");
  const rows: { issue: Issue; depth: number }[] = [];
  for (const e of epics) { rows.push({ issue: e, depth: 0 }); for (const c of dated.filter((i) => i.parentId === e.id)) rows.push({ issue: c, depth: 1 }); }
  for (const i of dated) if (!rows.some((r) => r.issue.id === i.id)) rows.push({ issue: i, depth: 0 });
  const undated = all.length - dated.length;
  const todayX = differenceInCalendarDays(today, min) * DW;
  todayRef.current = todayX;

  return (
    <div className="p-4">
      <div ref={scroller} className="overflow-x-auto rounded-md border">
        <div style={{ width: 240 + days * DW }} className="relative">
          <div className="sticky top-0 z-10 flex h-8 border-b bg-muted/60 text-[11px] text-muted-foreground">
            <div className="sticky left-0 z-10 flex w-[240px] shrink-0 items-center border-r bg-muted px-3 font-medium">Issue</div>
            {weeks.map((w) => <div key={w.toISOString()} className="flex shrink-0 items-center border-r px-1.5" style={{ width: 7 * DW }}>{format(w, "MMM d")}</div>)}
          </div>
          <div className="pointer-events-none absolute bottom-0 top-8 z-0 w-px bg-destructive/70" style={{ left: 240 + todayX + DW / 2 }} aria-hidden />
          {rows.map(({ issue, depth }) => {
            const { s, e } = span(issue);
            const x = differenceInCalendarDays(s, min) * DW;
            const w = (differenceInCalendarDays(e, s) + 1) * DW;
            const cat = statusOf(ws, issue).category;
            return (
              <div key={issue.id} className="flex h-8 items-center border-b last:border-0 hover:bg-accent/40">
                <button onClick={() => A.openIssue(issue.id)} className="sticky left-0 z-10 flex h-full w-[240px] shrink-0 items-center gap-1.5 border-r bg-background px-3 text-left text-[12.5px] hover:text-primary" style={{ paddingLeft: 12 + depth * 16 }}>
                  <TypeIcon type={issue.type} size={14} /><span className={cn("truncate", issue.type === "epic" && "font-medium")}>{issue.title}</span>
                </button>
                <div className="relative h-full flex-1">
                  <button onClick={() => A.openIssue(issue.id)} title={`${issue.key}: ${format(s, "MMM d")} – ${format(e, "MMM d")}`}
                    className={cn("absolute top-1.5 flex h-5 items-center truncate rounded px-1.5 text-[10.5px] font-medium",
                      issue.type !== "epic" && cat === "inprogress" ? "text-primary-foreground" : "text-on-color",
                      issue.type === "epic" ? "bg-type-epic" : cat === "done" ? "bg-success" : cat === "inprogress" ? "bg-primary" : "bg-muted-foreground/60")}
                    style={{ left: x + 2, width: Math.max(w - 4, 16) }}>{issue.key}</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-[11.5px] text-muted-foreground">Red line marks today. {undated > 0 && `${undated} issues have no dates and are hidden.`}</p>
    </div>
  );
}
