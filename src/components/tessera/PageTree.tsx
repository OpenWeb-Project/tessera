import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Plus } from "lucide-react";
import { A, useWs } from "@/lib/tessera/store";
import type { Page, Space } from "@/lib/tessera/types";
import { cn } from "@/lib/utils";

export function PageTree({ space, activeId }: { space: Space; activeId: string | undefined }) {
  const ws = useWs();
  const navigate = useNavigate();
  const pages = ws.pages.filter((p) => p.spaceId === space.id && !p.archived);
  const byParent = useMemo(() => {
    const m = new Map<string | null, Page[]>();
    for (const p of pages) { const k = p.parentId; m.set(k, [...(m.get(k) ?? []), p]); }
    for (const l of m.values()) l.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return m;
  }, [pages]);
  const ancestors = useMemo(() => {
    const s = new Set<string>();
    let cur = pages.find((p) => p.id === activeId);
    while (cur?.parentId) { s.add(cur.parentId); cur = pages.find((p) => p.id === cur!.parentId); }
    return s;
  }, [pages, activeId]);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isOpen = (id: string) => toggled[id] ?? (ancestors.has(id) || id === space.homePageId);

  const addChild = (parentId: string) => {
    const id = A.createPage(space.id, parentId);
    setToggled((t) => ({ ...t, [parentId]: true }));
    void navigate({ to: "/s/$key/$pageId", params: { key: space.key, pageId: id } });
  };

  const render = (p: Page, depth: number) => {
    const kids = byParent.get(p.id) ?? [];
    const open = isOpen(p.id);
    return (
      <li key={p.id}>
        <div className={cn("group nav-row pr-1", p.id === activeId && "nav-row-active")} style={{ paddingLeft: 4 + depth * 12 }}>
          <button type="button" aria-label={open ? `Collapse ${p.title}` : `Expand ${p.title}`} aria-expanded={kids.length ? open : undefined}
            className={cn("grid size-4 shrink-0 place-items-center rounded hover:bg-nav-active", !kids.length && "invisible")}
            onClick={() => setToggled((t) => ({ ...t, [p.id]: !open }))}>
            <ChevronRight className={cn("size-3 transition-transform", open && "rotate-90")} />
          </button>
          <Link to="/s/$key/$pageId" params={{ key: space.key, pageId: p.id }} className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="text-[12px]">{p.emoji}</span><span className="truncate">{p.title || "Untitled"}</span>
          </Link>
          <button type="button" aria-label={`Add child page to ${p.title}`} title="Add child page" onClick={() => addChild(p.id)}
            className="grid size-5 shrink-0 place-items-center rounded opacity-0 hover:bg-nav-active focus:opacity-100 group-hover:opacity-100">
            <Plus className="size-3" />
          </button>
        </div>
        {open && kids.length > 0 && <ul>{kids.map((k) => render(k, depth + 1))}</ul>}
      </li>
    );
  };
  const roots = byParent.get(null) ?? [];
  return <ul className="space-y-px">{roots.map((r) => render(r, 0))}</ul>;
}
