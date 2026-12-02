import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { formatDistanceToNow, format } from "date-fns";
import { Archive, ArchiveRestore, Check, FilePlus, History, Loader2, Star, X } from "lucide-react";
import { A, statusOf, useUserId, useWs, userById } from "@/lib/tessera/store";
import { RichEditor } from "@/components/tessera/RichEditor";
import { openIssueByKey } from "@/components/tessera/IssueDetail";
import { Avatar, Confirm, Empty, StatusPill, TypeIcon } from "@/components/tessera/primitives";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TEMPLATES } from "@/lib/tessera/templates";
import type { Page, Space } from "@/lib/tessera/types";
import { cn } from "@/lib/utils";
import { seo } from '@/lib/tessera/seo';

export const Route = createFileRoute("/s/$key/$pageId")({
  head: ({ params }) => seo(`${params.key} document`, `A document in the ${params.key} space in Tessera.`),
  component: PageRoute,
});

function PageRoute() {
  const { key, pageId } = Route.useParams();
  const ws = useWs();
  const space = ws.spaces.find((s) => s.key === key);
  const page = ws.pages.find((p) => p.id === pageId && p.spaceId === space?.id);
  useEffect(() => { if (page) document.title = `${page.title || "Untitled"} · Tessera`; }, [page?.title]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!space || !page) return <Empty title="Page not found">It may be in another workspace or space. <Link to="/spaces" className="text-primary hover:underline">Browse spaces</Link></Empty>;
  return <PageEditor key={page.id} page={page} space={space} />;
}

const EMOJIS = ["📄", "💡", "🧭", "🛠️", "📗", "🔔", "🔎", "🎙️", "🗺️", "🗓️", "🏗️", "📕", "⏱️", "🧯", "✅", "🔁", "🚀", "🧪", "🎨", "📣", "⚠️", "📌", "🧩", "📊", "🔒", "💬", "⭐", "🌱"];

function PageEditor({ page, space }: { page: Page; space: Space }) {
  const ws = useWs();
  const userId = useUserId();
  const navigate = useNavigate();
  const [title, setTitle] = useState(page.title);
  const [state, setState] = useState<"saved" | "saving">("saved");
  const [editorKey, setEditorKey] = useState(0);
  const [isEmpty, setIsEmpty] = useState(!page.body.replace(/<[^>]+>/g, "").trim());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [comment, setComment] = useState("");
  const pending = useRef<{ title?: string; body?: string }>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    if (Object.keys(pending.current).length) { A.updatePage(page.id, pending.current); pending.current = {}; }
    setState("saved");
  };
  const queue = (patch: { title?: string; body?: string }) => {
    pending.current = { ...pending.current, ...patch };
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (Object.keys(pending.current).length) A.updatePage(page.id, pending.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const crumbs: Page[] = [];
  let cur = ws.pages.find((p) => p.id === page.parentId);
  while (cur) { crumbs.unshift(cur); const pid = cur.parentId; cur = ws.pages.find((p) => p.id === pid); }
  const children = ws.pages.filter((p) => p.parentId === page.id && !p.archived);
  const linkedIssues = ws.issues.filter((i) => i.docIds.includes(page.id));
  const starred = ws.stars.some((s) => s.id === page.id);
  const isHome = page.id === space.homePageId;
  const go = (id: string) => void navigate({ to: "/s/$key/$pageId", params: { key: space.key, pageId: id } });

  return (
    <div className="min-h-full">
      <div className="sticky top-0 z-20 flex h-11 items-center gap-1 border-b bg-background/95 px-4 backdrop-blur">
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1 text-[12px] text-muted-foreground">
          <Link to="/spaces" className="hover:text-foreground">Spaces</Link><span>/</span>
          <Link to="/s/$key" params={{ key: space.key }} className="truncate hover:text-foreground">{space.icon} {space.name}</Link>
          {crumbs.filter((c) => c.id !== space.homePageId).map((c) => <span key={c.id} className="flex min-w-0 items-center gap-1"><span>/</span><Link to="/s/$key/$pageId" params={{ key: space.key, pageId: c.id }} className="truncate hover:text-foreground">{c.title}</Link></span>)}
          {!isHome && <><span>/</span><span className="truncate text-foreground">{page.title || "Untitled"}</span></>}
        </nav>
        <span className="flex items-center gap-1 text-[11.5px] text-muted-foreground" aria-live="polite">
          {state === "saving" ? <><Loader2 className="size-3 animate-spin" />Saving…</> : <><Check className="size-3" />Saved</>}
        </span>
        <button className="btn btn-ghost btn-icon" aria-label={starred ? "Unstar page" : "Star page"} onClick={() => A.toggleStar("page", page.id)}><Star className={cn("size-4", starred && "fill-warning text-warning")} /></button>
        <button className="btn btn-ghost btn-icon" aria-label="Version history" title="Version history" onClick={() => { flush(); setHistoryOpen(true); }}><History className="size-4" /></button>
        <button className="btn btn-ghost btn-icon" aria-label="New child page" title="New child page" onClick={() => go(A.createPage(space.id, page.id))}><FilePlus className="size-4" /></button>
        {!isHome && (page.archived
          ? <button className="btn btn-ghost btn-icon" aria-label="Restore page" title="Restore" onClick={() => A.archivePage(page.id, false)}><ArchiveRestore className="size-4" /></button>
          : <Confirm title="Archive this page?" description={`“${page.title}” and its child pages will be hidden from the tree. You can restore them from Archived.`} action="Archive"
              onConfirm={() => { flush(); A.archivePage(page.id, true); go(page.parentId ?? space.homePageId); }}
              trigger={<button className="btn btn-ghost btn-icon" aria-label="Archive page" title="Archive"><Archive className="size-4" /></button>} />)}
      </div>

      {page.archived && <div className="border-b bg-warning/10 px-6 py-2 text-[12.5px]">This page is archived. <button className="text-primary hover:underline" onClick={() => A.archivePage(page.id, false)}>Restore it</button></div>}

      <article className="mx-auto max-w-3xl px-6 pb-24 pt-8">
        <Popover>
          <PopoverTrigger className="mb-2 grid size-11 place-items-center rounded-md text-[30px] hover:bg-accent" aria-label="Change emoji">{page.emoji || "📄"}</PopoverTrigger>
          <PopoverContent align="start" className="grid w-64 grid-cols-7 gap-1 p-2">
            {EMOJIS.map((e) => <button key={e} className="grid size-8 place-items-center rounded text-[18px] hover:bg-accent" onClick={() => A.updatePage(page.id, { emoji: e })}>{e}</button>)}
          </PopoverContent>
        </Popover>
        <input aria-label="Page title" value={title} placeholder="Untitled" onChange={(e) => { setTitle(e.target.value); queue({ title: e.target.value }); }}
          className="mb-1 w-full bg-transparent text-[30px] font-semibold tracking-tight placeholder:text-muted-foreground/50 focus:outline-none" />
        <p className="mb-5 flex items-center gap-1.5 text-[12px] text-muted-foreground"><Avatar userId={page.updatedBy} size={16} />Updated by {userById(page.updatedBy)?.name} {formatDistanceToNow(new Date(page.updatedAt))} ago</p>

        {isEmpty && (
          <div className="mb-4 rounded-md border border-dashed p-3">
            <p className="mb-2 text-[12px] text-muted-foreground">Start from a template</p>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((t) => (
                <button key={t.id} className="btn btn-outline" onClick={() => {
                  const newTitle = !title.trim() || title === "Untitled" ? t.title : title;
                  A.updatePage(page.id, { body: t.body, title: newTitle, emoji: t.emoji }); setTitle(newTitle); setIsEmpty(false); setEditorKey((k) => k + 1);
                }}>{t.emoji} {t.name}</button>
              ))}
            </div>
          </div>
        )}

        <RichEditor key={editorKey} docKey={`${page.id}-${editorKey}`} html={page.body} placeholder="Start writing, or pick a template above…"
          onIssueClick={(k) => openIssueByKey(ws, k)}
          onChange={(h) => { setIsEmpty(!h.replace(/<[^>]+>/g, "").trim()); queue({ body: h }); }} />

        {children.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Child pages</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {children.map((c) => <Link key={c.id} to="/s/$key/$pageId" params={{ key: space.key, pageId: c.id }} className="panel flex items-center gap-2 px-3 py-2 text-[13px] hover:border-ring/40"><span>{c.emoji}</span><span className="truncate">{c.title}</span></Link>)}
            </div>
          </section>
        )}

        <section className="mt-10">
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Linked issues</h2>
          {linkedIssues.length === 0 && <p className="mb-2 text-[12.5px] text-muted-foreground">No issues link to this page yet.</p>}
          <div className="flex flex-col gap-1">
            {linkedIssues.map((i) => { const s = statusOf(ws, i); return (
              <div key={i.id} className="panel flex h-9 items-center gap-2 px-3">
                <TypeIcon type={i.type} /><button className="min-w-0 flex-1 truncate text-left text-[13px] hover:text-primary" onClick={() => A.openIssue(i.id)}><span className="text-muted-foreground">{i.key}</span> {i.title}</button>
                <StatusPill name={s.name} category={s.category} /><Avatar userId={i.assigneeId} size={18} />
                <button className="btn btn-ghost btn-icon h-6 w-6" aria-label={`Unlink ${i.key}`} onClick={() => A.unlinkDoc(i.id, page.id)}><X className="size-3" /></button>
              </div>); })}
          </div>
          <select aria-label="Link an issue" className="field mt-2 max-w-sm" value="" onChange={(e) => e.target.value && A.linkDoc(e.target.value, page.id)}>
            <option value="">Link an issue to this page…</option>
            {ws.issues.filter((i) => !i.docIds.includes(page.id)).map((i) => <option key={i.id} value={i.id}>{i.key} {i.title}</option>)}
          </select>
        </section>

        <section className="mt-10">
          <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Comments ({page.comments.length})</h2>
          <div className="space-y-3">
            {page.comments.map((c) => (
              <div key={c.id} className="flex gap-2"><Avatar userId={c.authorId} size={24} />
                <div><div className="text-[12px]"><span className="font-medium">{userById(c.authorId)?.name}</span> <span className="text-muted-foreground">{formatDistanceToNow(new Date(c.at))} ago</span></div><p className="whitespace-pre-wrap text-[13.5px]">{c.body}</p></div>
              </div>
            ))}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (comment.trim()) { A.addPageComment(page.id, comment.trim()); setComment(""); } }}>
              <Avatar userId={userId} size={24} />
              <div className="flex-1 space-y-1.5"><textarea aria-label="Add a page comment" className="field h-auto min-h-[56px] py-1.5" placeholder="Add a comment…" value={comment} onChange={(e) => setComment(e.target.value)} />
                <button className="btn btn-primary" disabled={!comment.trim()}>Comment</button></div>
            </form>
          </div>
        </section>
      </article>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-2xl rounded-xl">
          <DialogHeader><DialogTitle className="text-[15px]">Version history</DialogTitle><DialogDescription className="text-[12px]">A snapshot is kept when edits resume after a 2-minute pause.</DialogDescription></DialogHeader>
          {page.versions.length === 0 ? <p className="py-6 text-center text-[12.5px] text-muted-foreground">No earlier versions yet.</p> : (
            <ul className="max-h-[60vh] divide-y overflow-y-auto rounded-md border">
              {page.versions.map((v) => (
                <li key={v.id} className="flex items-center gap-3 px-3 py-2">
                  <Avatar userId={v.by} size={20} />
                  <div className="min-w-0 flex-1"><p className="truncate text-[13px]">{v.title}</p><p className="text-[11.5px] text-muted-foreground">{format(new Date(v.at), "MMM d, HH:mm")} · {userById(v.by)?.name} · {v.body.replace(/<[^>]+>/g, " ").trim().slice(0, 60)}…</p></div>
                  <button className="btn btn-outline" onClick={() => { A.restoreVersion(page.id, v.id); setTitle(v.title); setEditorKey((k) => k + 1); setHistoryOpen(false); }}>Restore</button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
