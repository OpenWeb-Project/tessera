import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { Toaster, toast } from "sonner";
import {
  Archive,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronsUpDown,
  FileText,
  FolderKanban,
  GanttChart,
  Home,
  Kanban,
  ListTodo,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Table2,
  Ticket,
  Workflow,
  CalendarClock,
  Network,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { A, useT, useUserId, useWs, userById } from "@/lib/tessera/store";
import { USERS } from "@/lib/tessera/seed";
import { OPENWEB_URL, REPO_URL } from "@/lib/tessera/demo";
import { Avatar, Confirm, Logo, TypeIcon } from "./primitives";
import { PageTree } from "./PageTree";
import { IssueDetail } from "./IssueDetail";
import { CreateIssueDialog } from "./CreateIssueDialog";
import { CommandPalette } from "./CommandPalette";
import { cn } from "@/lib/utils";
import { startRecurringPlanning } from "@/lib/tessera/planning/recurring-runner";
import { PlanningConfirmation } from "./planning/ui";

const SHOW_AUTOMATION_IN_NAV = false;

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
};
const overlayOpen = () =>
  !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"], [role="menu"]');

export function AppShell({ children }: { children: ReactNode }) {
  useT((s) => s.peopleVersion);
  const hydrated = useT((s) => s.hydrated);
  const theme = useT((s) => s.theme);
  const workspaceId = useT((s) => s.workspaceId);
  useEffect(() => {
    void useT.persist.rehydrate();
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  useEffect(() => {
    if (hydrated) return startRecurringPlanning();
    return undefined;
  }, [hydrated]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        A.setCmd(!useT.getState().cmdOpen);
        return;
      }
      if (e.key === "c" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target) && !overlayOpen()) {
        e.preventDefault();
        const s = useT.getState();
        const ws = s.workspaces[s.workspaceId];
        const key = window.location.pathname.match(/^\/p\/([^/]+)/)?.[1];
        A.openCreate({ projectId: ws?.projects.find((p) => p.key === key)?.id });
        return;
      }
      if (e.key === "Escape" && !overlayOpen()) {
        const s = useT.getState();
        if (s.mobileNav) A.setMobileNav(false);
        else if (s.openIssueId) A.closeIssue();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  useEffect(() => {
    A.setMobileNav(false);
  }, [pathname]);

  // Browser-local build: everyone works in the browser-local workspaces, no sign-in.
  useEffect(() => {
    if (hydrated && !useT.getState().workspaces[workspaceId]) {
      if (useT.getState().workspaces["ws-demo"]) A.switchWorkspace("ws-demo");
      else A.resetDemo();
    }
  }, [hydrated, workspaceId]);

  if (!hydrated)
    return (
      <div className="grid h-screen place-items-center bg-shell">
        <Logo />
      </div>
    );
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-shell">
      <DemoBanner />
      <Topbar />
      <div className="flex min-h-0 flex-1">
        <DesktopSidebar />
        <MobileSidebar />
        <main
          id="main"
          className="m-1.5 mt-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden rounded-md border bg-background md:ml-0"
        >
          <div key={workspaceId}>{children}</div>
        </main>
      </div>
      <IssuePanel />
      <CreateIssueDialog />
      <CommandPalette />
      <PlanningConfirmation />
      <Toaster theme={theme} position="bottom-right" toastOptions={{ className: "text-[13px]" }} />
    </div>
  );
}

function DesktopSidebar() {
  const open = useT((s) => s.sidebarOpen);
  if (!open) return null;
  return (
    <aside aria-label="Navigation" className="hidden w-48 shrink-0 overflow-y-auto px-2 pb-3 md:block">
      <SidebarContent />
    </aside>
  );
}
function MobileSidebar() {
  const open = useT((s) => s.mobileNav);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 md:hidden">
      <button
        type="button"
        aria-label="Close navigation"
        className="absolute inset-0 bg-foreground/30"
        onClick={() => A.setMobileNav(false)}
      />
      <aside
        aria-label="Navigation"
        className="absolute inset-y-0 left-0 w-60 overflow-y-auto border-r bg-shell px-2 py-3 shadow-pop"
      >
        <div className="mb-3 px-2">
          <Logo />
        </div>
        <SidebarContent />
      </aside>
    </div>
  );
}

function NavGroup({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-4">
      <div className="mb-0.5 flex h-6 items-center justify-between px-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {title}
        {action}
      </div>
      {children}
    </div>
  );
}

function SidebarContent() {
  const ws = useWs();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const seg = pathname.split("/").filter(Boolean);
  const project = seg[0] === "p" ? ws.projects.find((p) => p.key === seg[1]) : undefined;
  const space = seg[0] === "s" ? ws.spaces.find((s) => s.key === seg[1]) : undefined;
  const pageId = seg[0] === "s" ? seg[2] : undefined;
  const navigate = useNavigate();
  const row = (active: boolean) => cn("nav-row", active && "nav-row-active");

  const projectNav = [
    { to: "/p/$key/board", label: "Board", icon: Kanban, seg: "board" },
    { to: "/p/$key/backlog", label: "Backlog", icon: ListTodo, seg: "backlog" },
    { to: "/p/$key/timeline", label: "Timeline", icon: GanttChart, seg: "timeline" },
    { to: "/p/$key/reports", label: "Reports", icon: BarChart3, seg: "reports" },
    { to: "/p/$key/issues", label: "All issues", icon: Table2, seg: "issues" },
    { to: "/p/$key/settings", label: "Settings", icon: Settings, seg: "settings" },
  ] as const;

  const starred = ws.stars
    .map((s) => {
      if (s.kind === "project") {
        const p = ws.projects.find((x) => x.id === s.id);
        return (
          p && (
            <Link key={s.id} to="/p/$key/board" params={{ key: p.key }} className={row(project?.id === p.id)}>
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
              <span className="truncate">{p.name}</span>
            </Link>
          )
        );
      }
      if (s.kind === "space") {
        const sp = ws.spaces.find((x) => x.id === s.id);
        return (
          sp && (
            <Link key={s.id} to="/s/$key" params={{ key: sp.key }} className={row(false)}>
              <span className="text-[12px]">{sp.icon}</span>
              <span className="truncate">{sp.name}</span>
            </Link>
          )
        );
      }
      if (s.kind === "page") {
        const pg = ws.pages.find((x) => x.id === s.id);
        const sp = ws.spaces.find((x) => x.id === pg?.spaceId);
        return (
          pg &&
          sp && (
            <Link
              key={s.id}
              to="/s/$key/$pageId"
              params={{ key: sp.key, pageId: pg.id }}
              className={row(pageId === pg.id)}
            >
              <span className="text-[12px]">{pg.emoji}</span>
              <span className="truncate">{pg.title}</span>
            </Link>
          )
        );
      }
      const i = ws.issues.find((x) => x.id === s.id);
      return (
        i && (
          <button key={s.id} type="button" onClick={() => A.openIssue(i.id)} className={cn(row(false), "w-full")}>
            <TypeIcon type={i.type} size={13} />
            <span className="truncate">
              {i.key} {i.title}
            </span>
          </button>
        )
      );
    })
    .filter(Boolean);

  return (
    <nav className="pt-1 text-[13px]">
      <Link to="/" className={row(pathname === "/")}>
        <Home className="size-4" />
        Home
      </Link>
      <Link to="/search" className={row(pathname === "/search")}>
        <Search className="size-4" />
        Issue search
      </Link>
      <Link to="/projects" className={row(pathname === "/projects")}>
        <FolderKanban className="size-4" />
        Projects
      </Link>
      <Link to="/spaces" className={row(pathname === "/spaces")}>
        <BookOpen className="size-4" />
        Spaces
      </Link>
      {SHOW_AUTOMATION_IN_NAV && (
        <Link to="/automation" search={{ source: undefined }} className={row(pathname === "/automation")}>
          <Workflow className="size-4" />
          Automation
        </Link>
      )}
      <Link to="/knowledge" className={row(pathname === "/knowledge")}>
        <Network className="size-4" />
        Knowledge
      </Link>
      {SHOW_AUTOMATION_IN_NAV && pathname.startsWith("/automation") && (
        <>
          <Link
            to="/automation/sources"
            search={{ source: undefined }}
            className={cn(row(pathname === "/automation/sources"), "pl-7")}
          >
            <FileText className="size-4" />
            Sources
          </Link>
          <Link to="/automation/recurring" className={cn(row(pathname === "/automation/recurring"), "pl-7")}>
            <CalendarClock className="size-4" />
            Recurring
          </Link>
        </>
      )}

      {project && (
        <NavGroup title="Project">
          <div className="mb-1 flex items-center gap-2 px-2 py-1">
            <span className="size-3 shrink-0 rounded" style={{ background: project.color }} />
            <span className="truncate text-[13px] font-medium">{project.name}</span>
          </div>
          {projectNav.map((n) => (
            <Link key={n.seg} to={n.to} params={{ key: project.key }} className={row(seg[2] === n.seg)}>
              <n.icon className="size-4" />
              {n.label}
            </Link>
          ))}
          {(() => {
            const sp = ws.spaces.find((s) => s.id === project.spaceId);
            return sp ? (
              <Link to="/s/$key" params={{ key: sp.key }} className={row(false)}>
                <FileText className="size-4" />
                <span className="truncate">{sp.name} docs</span>
              </Link>
            ) : null;
          })()}
        </NavGroup>
      )}

      {space && (
        <NavGroup
          title={space.name}
          action={
            <button
              type="button"
              aria-label="New page"
              title="New page"
              className="grid size-5 place-items-center rounded hover:bg-accent"
              onClick={() => {
                const id = A.createPage(space.id, space.homePageId);
                void navigate({ to: "/s/$key/$pageId", params: { key: space.key, pageId: id } });
              }}
            >
              <Plus className="size-3" />
            </button>
          }
        >
          <PageTree space={space} activeId={pageId} />
          {ws.pages.some((p) => p.spaceId === space.id && p.archived) && (
            <ArchivedList spaceId={space.id} spaceKey={space.key} />
          )}
          {ws.projects.some((p) => p.spaceId === space.id) && (
            <div className="mt-3">
              <div className="px-2 pb-0.5 text-[11px] text-muted-foreground">Linked projects</div>
              {ws.projects
                .filter((p) => p.spaceId === space.id)
                .map((p) => (
                  <Link key={p.id} to="/p/$key/board" params={{ key: p.key }} className={row(false)}>
                    <span className="size-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </Link>
                ))}
            </div>
          )}
        </NavGroup>
      )}

      {!project && !space && (
        <>
          <NavGroup title="Projects">
            {ws.projects.length === 0 && <p className="px-2 text-[12px] text-muted-foreground">No projects</p>}
            {ws.projects.map((p) => (
              <Link key={p.id} to="/p/$key/board" params={{ key: p.key }} className={row(false)}>
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
                <span className="truncate">{p.name}</span>
              </Link>
            ))}
          </NavGroup>
          <NavGroup title="Spaces">
            {ws.spaces.map((s) => (
              <Link key={s.id} to="/s/$key" params={{ key: s.key }} className={row(false)}>
                <span className="text-[12px]">{s.icon}</span>
                <span className="truncate">{s.name}</span>
              </Link>
            ))}
          </NavGroup>
        </>
      )}

      <NavGroup title="Starred">
        {starred.length ? (
          starred
        ) : (
          <p className="px-2 text-[12px] text-muted-foreground">Star projects, pages or issues to pin them here.</p>
        )}
      </NavGroup>
    </nav>
  );
}

function ArchivedList({ spaceId, spaceKey }: { spaceId: string; spaceKey: string }) {
  const ws = useWs();
  const [open, setOpen] = useState(false);
  const list = ws.pages.filter((p) => p.spaceId === spaceId && p.archived);
  return (
    <div className="mt-2">
      <button type="button" className="nav-row w-full" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Archive className="size-3.5" />
        Archived ({list.length})
      </button>
      {open &&
        list.map((p) => (
          <Link key={p.id} to="/s/$key/$pageId" params={{ key: spaceKey, pageId: p.id }} className="nav-row pl-7">
            <span className="truncate">{p.title}</span>
          </Link>
        ))}
    </div>
  );
}

function Topbar() {
  const theme = useT((s) => s.theme);
  const toggleNav = () => {
    if (window.matchMedia("(min-width: 768px)").matches) A.toggleSidebar();
    else A.setMobileNav(!useT.getState().mobileNav);
  };
  return (
    <header className="flex h-11 shrink-0 items-center gap-1.5 px-2">
      <button type="button" className="btn btn-ghost btn-icon" aria-label="Toggle navigation" onClick={toggleNav}>
        <PanelLeft className="size-4" />
      </button>
      <Link to="/" className="shrink-0 px-1" aria-label="Tessera home">
        <span className="hidden sm:inline-flex"><Logo /></span>
        <span className="inline-flex sm:hidden"><Logo wordmark={false} /></span>
      </Link>
      <WorkspaceSwitcher />
      <div className="flex flex-1 justify-center px-2">
        <button
          type="button"
          onClick={() => A.setCmd(true)}
          className="flex h-7 w-full max-w-sm items-center gap-2 rounded-md border bg-background px-2 text-[12px] text-muted-foreground hover:border-ring/50"
        >
          <Search className="size-3.5" />
          <span className="flex-1 truncate text-left">Search</span>
          <span className="kbd hidden sm:inline-flex">⌘K</span>
        </button>
      </div>
      <CreateMenu />
      <Notifications />
      <button
        type="button"
        className="btn btn-ghost btn-icon"
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
        onClick={A.toggleTheme}
      >
        {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </button>
      <AccountMenu />
    </header>
  );
}

function WorkspaceSwitcher() {
  const s = useT();
  const ws = s.workspaces[s.workspaceId]!;
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<null | "create" | "rename">(null);
  const [name, setName] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const busy = false;
  const isCloud = false;
  const submit = async () => {
    const n = name.trim();
    if (!n) return;
    if (dialog === "create") A.createWorkspace(n);
    else A.renameWorkspace(s.workspaceId, n);
    setDialog(null);
    void navigate({ to: "/" });
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="btn btn-ghost max-w-[160px] px-1.5" aria-label="Switch workspace">
          <span className="grid size-5 shrink-0 place-items-center rounded bg-foreground text-[10px] font-semibold text-background">
            {ws.name[0]}
          </span>
          <span className="hidden truncate sm:inline">{ws.name}</span>
          <ChevronsUpDown className="size-3 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuLabel className="text-[11px] text-muted-foreground">Workspaces</DropdownMenuLabel>
          {s.order.map((id) => (
            <DropdownMenuItem
              key={id}
              onSelect={() => {
                A.switchWorkspace(id);
                void navigate({ to: "/" });
              }}
            >
              <span className="flex-1 truncate">{s.workspaces[id]?.name}</span>
              {id === s.workspaceId && <Check className="size-3.5" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              setName("");
              setDialog("create");
            }}
          >
            <Plus className="size-3.5" />
            New workspace
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              setName(ws.name);
              setDialog("rename");
            }}
          >
            Rename “{ws.name}”
          </DropdownMenuItem>
          {ws.id === "ws-demo" && (
            <DropdownMenuItem
              onSelect={() => {
                A.resetDemo();
                void navigate({ to: "/" });
              }}
            >
              Restore sample data
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            disabled={s.order.length <= 1}
            className="text-destructive"
            onSelect={() => setConfirmDel(true)}
          >
            {isCloud ? "Remove from this browser…" : "Delete workspace…"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="max-w-sm rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-[15px]">
              {dialog === "create" ? "New workspace" : "Rename workspace"}
            </DialogTitle>
            <DialogDescription className="text-[12px]">
              {dialog === "create"
                ? "Starts blank. Add your own projects and docs spaces."
                : "Only the name changes."}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="space-y-3"
          >
            <input
              autoFocus
              aria-label="Workspace name"
              className="field h-8"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Workspace name"
            />
            {dialog === "create" && <p className="text-[12px] text-muted-foreground">Saved in this browser only.</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={!name.trim() || busy}>
                {busy ? "Creating…" : "Save"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {confirmDel && (
        <Dialog open onOpenChange={(o) => !o && setConfirmDel(false)}>
          <DialogContent className="max-w-sm rounded-xl">
            <DialogHeader>
              <DialogTitle className="text-[15px]">Delete “{ws.name}”?</DialogTitle>
              <DialogDescription className="text-[13px]">
                {isCloud
                  ? "Removes the copy in this browser. It stays in your account and you can reopen it from the workspace menu."
                  : "All of its projects, issues and pages are removed from this browser. This can’t be undone."}
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2">
              <button className="btn btn-outline" onClick={() => setConfirmDel(false)}>
                Cancel
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  A.deleteWorkspace(ws.id);
                  setConfirmDel(false);
                  void navigate({ to: "/" });
                }}
              >
                {isCloud ? "Remove" : "Delete workspace"}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function CreateMenu() {
  const ws = useWs();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const seg = pathname.split("/").filter(Boolean);
  const curSpace = seg[0] === "s" ? ws.spaces.find((s) => s.key === seg[1]) : undefined;
  const curProject = seg[0] === "p" ? ws.projects.find((p) => p.key === seg[1]) : undefined;
  const newPage = (spaceId: string) => {
    const sp = ws.spaces.find((s) => s.id === spaceId)!;
    const parent = seg[0] === "s" && sp.id === curSpace?.id && seg[2] ? seg[2] : sp.homePageId;
    const id = A.createPage(sp.id, parent);
    void navigate({ to: "/s/$key/$pageId", params: { key: sp.key, pageId: id } });
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="btn btn-primary px-2 sm:px-2.5" aria-label="Create">
        <Plus className="size-3.5" />
        <span className="hidden sm:inline">Create</span>
        <ChevronDown className="size-3 opacity-80" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={() => A.openCreate({ projectId: curProject?.id })}>
          <Ticket className="size-3.5" />
          Issue<span className="kbd ml-auto">C</span>
        </DropdownMenuItem>
        {curSpace ? (
          <DropdownMenuItem onSelect={() => newPage(curSpace.id)}>
            <FileText className="size-3.5" />
            Page in {curSpace.name}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FileText className="size-3.5" />
              Page
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {ws.spaces.length === 0 && (
                <DropdownMenuItem onSelect={() => void navigate({ to: "/spaces" })}>
                  Create a space first
                </DropdownMenuItem>
              )}
              {ws.spaces.map((s) => (
                <DropdownMenuItem key={s.id} onSelect={() => newPage(s.id)}>
                  <span>{s.icon}</span>
                  {s.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Notifications() {
  const ws = useWs();
  const userId = useUserId();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const list = ws.notifications.filter((n) => n.userId === userId).slice(0, 30);
  const unread = list.filter((n) => !n.read).length;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="btn btn-ghost btn-icon relative"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-primary px-0.5 text-[9px] font-semibold text-primary-foreground">
            {unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-[13px] font-medium">Notifications</span>
          <button
            type="button"
            className="text-[12px] text-primary hover:underline disabled:opacity-50"
            disabled={!unread}
            onClick={A.markAllRead}
          >
            Mark all read
          </button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {list.length === 0 && (
            <p className="px-3 py-6 text-center text-[12px] text-muted-foreground">You’re all caught up.</p>
          )}
          {list.map((n) => (
            <button
              key={n.id}
              type="button"
              className="flex w-full gap-2 border-b px-3 py-2 text-left last:border-0 hover:bg-accent"
              onClick={() => {
                A.markRead(n.id);
                setOpen(false);
                if (n.kind === "issue") A.openIssue(n.ref);
                else {
                  const pg = ws.pages.find((p) => p.id === n.ref);
                  const sp = ws.spaces.find((s) => s.id === pg?.spaceId);
                  if (pg && sp) void navigate({ to: "/s/$key/$pageId", params: { key: sp.key, pageId: pg.id } });
                }
              }}
            >
              <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} />
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px]">{n.text}</span>
                <span className="text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(n.at))} ago</span>
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function DemoBanner() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b bg-accent px-3 py-1 text-[12px]">
      <span className="text-center">
        <b>Open source workspace</b> — everything is saved in this browser only.
      </span>
      <a
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Get the code on GitHub (opens in a new tab)"
        className="font-medium text-primary hover:underline"
      >
        Get the code
      </a>
      <a
        href={OPENWEB_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Back to OpenWeb (opens in a new tab)"
        className="text-muted-foreground hover:text-foreground hover:underline"
      >
        Back to OpenWeb
      </a>
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground hover:underline"
        onClick={() => {
          A.resetDemo();
          void navigate({ to: "/" });
        }}
      >
        Restore sample data
      </button>
    </div>
  );
}

function AccountMenu() {
  const userId = useUserId();
  const me = userById(userId);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="btn btn-ghost btn-icon" aria-label={`Account: ${me?.name}`}>
        <Avatar userId={userId} size={22} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>
          <div className="text-[13px]">{me?.name}</div>
          <div className="text-[11px] font-normal text-muted-foreground">{me?.role}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-[11px] font-normal text-muted-foreground">Switch sample person</DropdownMenuLabel>
        {USERS.filter((u) => !u.id.startsWith("u:")).map((u) => (
          <DropdownMenuItem key={u.id} onSelect={() => A.setUser(u.id)}>
            <Avatar userId={u.id} size={18} />
            <span className="flex-1">{u.name}</span>
            {u.id === userId && <Check className="size-3.5" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-[11px] text-muted-foreground">
          These are sample people. This workspace has no accounts.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function IssuePanel() {
  const id = useT((s) => s.openIssueId);
  const ref = useRef<HTMLElement>(null);
  const prev = useRef<Element | null>(null);
  useEffect(() => {
    if (id) {
      if (!prev.current) prev.current = document.activeElement;
      ref.current?.focus();
    } else if (prev.current) {
      (prev.current as HTMLElement).focus?.();
      prev.current = null;
    }
  }, [id]);
  if (!id) return null;
  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label="Issue details"
      className="fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l bg-background shadow-panel outline-none sm:w-[600px] animate-in slide-in-from-right-8 duration-150"
    >
      <IssueDetail issueId={id} variant="panel" onClose={A.closeIssue} />
    </aside>
  );
}
