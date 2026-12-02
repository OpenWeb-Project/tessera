import type { Issue } from "@/lib/tessera/types";
import { A, statusOf, useWs } from "@/lib/tessera/store";
import { Avatar, Points, PriorityIcon, StatusPill, TypeIcon } from "./primitives";

export function IssueRow({ issue, showAssignee = true }: { issue: Issue; showAssignee?: boolean }) {
  const ws = useWs();
  const st = statusOf(ws, issue);
  return (
    <button
      type="button"
      onClick={() => A.openIssue(issue.id)}
      className="flex h-9 w-full min-w-0 items-center gap-2.5 border-b px-3 text-left last:border-b-0 hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
    >
      <TypeIcon type={issue.type} />
      <span className="w-[62px] shrink-0 text-[12px] text-muted-foreground">{issue.key}</span>
      <span className={`min-w-0 flex-1 truncate text-[13px] ${st.category === "done" ? "text-muted-foreground line-through" : ""}`}>{issue.title}</span>
      <span className="hidden sm:inline"><StatusPill name={st.name} category={st.category} /></span>
      <span className="w-5 text-center"><Points value={issue.points} /></span>
      <PriorityIcon priority={issue.priority} />
      {showAssignee && <Avatar userId={issue.assigneeId} size={20} />}
    </button>
  );
}
