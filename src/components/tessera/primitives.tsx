import { Bookmark, CheckSquare, ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, CircleDot, Equal, Zap, Bug, GitBranch } from "lucide-react";
import type { ReactNode } from "react";
import type { IssueType, Priority, StatusCategory } from "@/lib/tessera/types";
import { userById } from "@/lib/tessera/store";
import { cn } from "@/lib/utils";
import { TesseraLogo } from "./Brand";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function Logo({ wordmark = true }: { wordmark?: boolean }) {
  return <TesseraLogo wordmark={wordmark} />;
}

export const initials = (n: string) => n.split(" ").map((x) => x[0]).join("").slice(0, 2);

export function Avatar({ userId, size = 20 }: { userId: string | null | undefined; size?: number }) {
  const u = userById(userId);
  if (!u) return <span title="Unassigned" className="inline-block shrink-0 rounded-full border border-dashed border-muted-foreground/50" style={{ width: size, height: size }} />;
  return (
    <span title={u.name} className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-on-color" style={{ width: size, height: size, background: u.color, fontSize: Math.round(size * 0.42) }}>
      {initials(u.name)}
    </span>
  );
}

const TYPE_ICON: Record<IssueType, { icon: typeof Zap; cls: string }> = {
  epic: { icon: Zap, cls: "bg-type-epic" },
  story: { icon: Bookmark, cls: "bg-type-story" },
  task: { icon: CheckSquare, cls: "bg-type-task" },
  bug: { icon: Bug, cls: "bg-type-bug" },
  subtask: { icon: GitBranch, cls: "bg-type-subtask" },
};
export function TypeIcon({ type, size = 16 }: { type: IssueType; size?: number }) {
  const { icon: I, cls } = TYPE_ICON[type];
  return (
    <span title={type} className={cn("inline-flex shrink-0 items-center justify-center rounded-[4px] text-on-color", cls)} style={{ width: size, height: size }}>
      <I style={{ width: size * 0.66, height: size * 0.66 }} strokeWidth={2.5} />
    </span>
  );
}

const PRIO: Record<Priority, { icon: typeof Zap; cls: string }> = {
  highest: { icon: ChevronsUp, cls: "text-destructive" },
  high: { icon: ChevronUp, cls: "text-destructive/80" },
  medium: { icon: Equal, cls: "text-warning" },
  low: { icon: ChevronDown, cls: "text-info" },
  lowest: { icon: ChevronsDown, cls: "text-info/70" },
};
export function PriorityIcon({ priority }: { priority: Priority }) {
  const { icon: I, cls } = PRIO[priority];
  return <I aria-label={`${priority} priority`} className={cn("size-4 shrink-0", cls)} strokeWidth={2.5} />;
}

export function StatusPill({ name, category }: { name: string; category: StatusCategory }) {
  return <span className={cn("pill", category === "done" ? "status-done" : category === "inprogress" ? "status-inprogress" : "status-todo")}>{name}</span>;
}

export function Points({ value }: { value: number | null }) {
  if (value == null) return null;
  return <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-muted px-1 text-[11px] font-medium text-muted-foreground">{value}</span>;
}

export function Empty({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="text-muted-foreground">{icon ?? <CircleDot className="size-6" />}</div>
      <p className="text-[14px] font-medium">{title}</p>
      {children && <div className="max-w-sm text-[13px] text-muted-foreground">{children}</div>}
    </div>
  );
}

export function Confirm({ trigger, title, description, action = "Delete", onConfirm }: { trigger: ReactNode; title: string; description: string; action?: string; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="max-w-md rounded-xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-[15px]">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-[13px]">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="btn btn-outline">Cancel</AlertDialogCancel>
          <AlertDialogAction className="btn btn-danger" onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function PageHeader({ title, children, sub }: { title: ReactNode; children?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[20px] font-medium tracking-tight">{title}</h1>
        {sub && <div className="mt-0.5 text-[12px] text-muted-foreground">{sub}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h2 className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">{children}</h2>
      {right}
    </div>
  );
}
