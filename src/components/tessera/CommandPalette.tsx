import { useNavigate } from "@tanstack/react-router";
import { FolderKanban, Moon, Plus, Search } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { A, useT, useWs } from "@/lib/tessera/store";
import { TypeIcon } from "./primitives";

export function CommandPalette() {
  const open = useT((s) => s.cmdOpen);
  const ws = useWs();
  const navigate = useNavigate();
  const go = (fn: () => void) => { A.setCmd(false); fn(); };
  return (
    <CommandDialog open={open} onOpenChange={A.setCmd}>
      <CommandInput placeholder="Search issues, pages, projects…" />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => go(() => A.openCreate({}))}><Plus />Create issue</CommandItem>
          <CommandItem onSelect={() => go(() => void navigate({ to: "/search" }))}><Search />Search issues</CommandItem>
          <CommandItem onSelect={() => go(A.toggleTheme)}><Moon />Toggle theme</CommandItem>
        </CommandGroup>
        <CommandGroup heading="Projects">
          {ws.projects.map((p) => (
            <CommandItem key={p.id} value={`project ${p.key} ${p.name}`} onSelect={() => go(() => void navigate({ to: "/p/$key/board", params: { key: p.key } }))}>
              <FolderKanban />{p.name}<span className="ml-auto text-muted-foreground">{p.key}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Issues">
          {ws.issues.map((i) => (
            <CommandItem key={i.id} value={`${i.key} ${i.title}`} onSelect={() => go(() => A.openIssue(i.id))}>
              <TypeIcon type={i.type} size={14} /><span className="text-muted-foreground">{i.key}</span><span className="truncate">{i.title}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Pages">
          {ws.pages.filter((p) => !p.archived).map((p) => {
            const sp = ws.spaces.find((s) => s.id === p.spaceId);
            return sp ? (
              <CommandItem key={p.id} value={`page ${p.title} ${sp.name}`} onSelect={() => go(() => void navigate({ to: "/s/$key/$pageId", params: { key: sp.key, pageId: p.id } }))}>
                <span>{p.emoji}</span>{p.title}<span className="ml-auto text-muted-foreground">{sp.name}</span>
              </CommandItem>
            ) : null;
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
