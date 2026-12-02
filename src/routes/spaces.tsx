import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Star } from "lucide-react";
import { A, useWs } from "@/lib/tessera/store";
import { Empty, PageHeader } from "@/components/tessera/primitives";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { seo } from "@/lib/tessera/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/spaces")({
  head: () => seo("Spaces", "Documentation spaces with nested pages, specs and runbooks."),
  component: SpacesPage,
});
const ICONS = ["📘", "🧭", "🛠️", "📗", "📐", "🧪", "🎨", "📣", "🗂️", "🚀"];

function SpacesPage() {
  const ws = useWs();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(""); const [key, setKey] = useState(""); const [icon, setIcon] = useState("📘"); const [desc, setDesc] = useState("");
  const k = key || name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
  const err = !/^[A-Z][A-Z0-9]{1,5}$/.test(k) ? "Key must be 2–6 letters" : ws.spaces.some((s) => s.key === k) ? "Key in use" : "";
  return (
    <div>
      <PageHeader title="Spaces" sub={`${ws.spaces.length} spaces`}><button className="btn btn-primary" onClick={() => setOpen(true)}><Plus className="size-3.5" />New space</button></PageHeader>
      <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">
        {ws.spaces.length === 0 && <div className="panel sm:col-span-2"><Empty title="No spaces yet" /></div>}
        {ws.spaces.map((s) => {
          const n = ws.pages.filter((p) => p.spaceId === s.id && !p.archived).length;
          const projects = ws.projects.filter((p) => p.spaceId === s.id);
          const starred = ws.stars.some((x) => x.id === s.id);
          return (
            <div key={s.id} className="panel relative p-4 hover:border-ring/40">
              <button aria-label={starred ? "Unstar" : "Star"} className="btn btn-ghost btn-icon absolute right-2 top-2 h-6 w-6" onClick={() => A.toggleStar("space", s.id)}><Star className={cn("size-3.5", starred && "fill-warning text-warning")} /></button>
              <Link to="/s/$key" params={{ key: s.key }} className="block">
                <div className="text-[22px]">{s.icon}</div>
                <p className="mt-1 text-[14px] font-medium">{s.name}</p>
                <p className="text-[12px] text-muted-foreground">{s.description || "No description"}</p>
                <p className="mt-3 text-[11.5px] text-muted-foreground">{n} pages{projects.length ? ` · ${projects.map((p) => p.key).join(", ")}` : ""}</p>
              </Link>
            </div>
          );
        })}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md rounded-xl">
          <DialogHeader><DialogTitle className="text-[15px]">New space</DialogTitle><DialogDescription className="text-[12px]">A space holds a tree of pages.</DialogDescription></DialogHeader>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!name.trim() || err) return; const r = A.createSpace({ name: name.trim(), key: k, icon, description: desc }); setOpen(false); setName(""); setKey(""); void navigate({ to: "/s/$key/$pageId", params: { key: k, pageId: r.homePageId } }); }}>
            <label className="block"><span className="mb-1 block text-[12px] text-muted-foreground">Name</span><input autoFocus className="field h-8" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="block"><span className="mb-1 block text-[12px] text-muted-foreground">Key</span><input className="field" value={k} onChange={(e) => setKey(e.target.value.toUpperCase())} />{name && err && <span className="text-[11px] text-destructive">{err}</span>}</label>
            <div><span className="mb-1 block text-[12px] text-muted-foreground">Icon</span><div className="flex flex-wrap gap-1">{ICONS.map((i) => <button key={i} type="button" onClick={() => setIcon(i)} className={cn("grid size-8 place-items-center rounded-md border text-[16px]", icon === i && "border-primary bg-primary-soft")}>{i}</button>)}</div></div>
            <label className="block"><span className="mb-1 block text-[12px] text-muted-foreground">Description</span><input className="field" value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
            <div className="flex justify-end gap-2"><button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={!name.trim() || !!err}>Create space</button></div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
