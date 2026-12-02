import { useEffect, useRef, useState } from "react";
import { Bold, Code, Heading1, Heading2, Heading3, Italic, Link2, List, ListChecks, ListOrdered, MessageSquareQuote, Pilcrow, Strikethrough, Table, Ticket } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useWs } from "@/lib/tessera/store";
import { TypeIcon } from "./primitives";
import { cn } from "@/lib/utils";

interface Props {
  html: string; docKey: string; onChange: (html: string) => void; placeholder?: string | undefined;
  onIssueClick?: ((key: string) => void) | undefined; variant?: "doc" | "compact"; readOnly?: boolean | undefined;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function RichEditor({ html, docKey, onChange, placeholder, onIssueClick, variant = "doc", readOnly }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const saved = useRef<Range | null>(null);
  const [chipOpen, setChipOpen] = useState(false);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = html || "";
    // re-initialise only when switching documents to keep the caret stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docKey]);

  const emit = () => { if (ref.current) onChange(ref.current.innerHTML === "<br>" ? "" : ref.current.innerHTML); };
  const saveSel = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && ref.current?.contains(sel.anchorNode)) saved.current = sel.getRangeAt(0).cloneRange();
  };
  const restore = () => {
    const sel = window.getSelection();
    if (!ref.current) return;
    ref.current.focus();
    if (sel && !(sel.rangeCount && ref.current.contains(sel.anchorNode))) {
      sel.removeAllRanges();
      if (saved.current) sel.addRange(saved.current);
      else { const r = document.createRange(); r.selectNodeContents(ref.current); r.collapse(false); sel.addRange(r); }
    }
  };
  const exec = (cmd: string, val?: string) => { restore(); document.execCommand(cmd, false, val); emit(); saveSel(); };
  const block = (tag: string) => exec("formatBlock", tag);
  const insert = (h: string) => exec("insertHTML", h);

  const tools: { label: string; icon: typeof Bold; run: () => void }[] = [
    { label: "Paragraph", icon: Pilcrow, run: () => block("p") },
    { label: "Heading 1", icon: Heading1, run: () => block("h1") },
    { label: "Heading 2", icon: Heading2, run: () => block("h2") },
    { label: "Heading 3", icon: Heading3, run: () => block("h3") },
    { label: "Bold", icon: Bold, run: () => exec("bold") },
    { label: "Italic", icon: Italic, run: () => exec("italic") },
    { label: "Strikethrough", icon: Strikethrough, run: () => exec("strikeThrough") },
    { label: "Bulleted list", icon: List, run: () => exec("insertUnorderedList") },
    { label: "Numbered list", icon: ListOrdered, run: () => exec("insertOrderedList") },
    { label: "Checklist", icon: ListChecks, run: () => insert(`<ul class="checklist"><li>${esc(window.getSelection()?.toString() || "To do")}</li></ul><p><br></p>`) },
    {
      label: "Link", icon: Link2, run: () => {
        saveSel();
        const url = window.prompt("Link URL", "https://");
        if (url && /^(https?:|mailto:)/i.test(url)) {
          const text = window.getSelection()?.toString();
          if (text) exec("createLink", url); else insert(`<a href="${esc(url)}">${esc(url)}</a>&nbsp;`);
        }
      },
    },
    { label: "Table", icon: Table, run: () => insert(`<table><tbody><tr><th>Header</th><th>Header</th><th>Header</th></tr><tr><td><br></td><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table><p><br></p>`) },
    { label: "Code block", icon: Code, run: () => block("pre") },
    { label: "Callout", icon: MessageSquareQuote, run: () => insert(`<div class="callout">💡 ${esc(window.getSelection()?.toString() || "Note")}</div><p><br></p>`) },
  ];

  return (
    <div className="min-w-0">
      {!readOnly && (
        <div role="toolbar" aria-label="Formatting" className="sticky top-0 z-10 -mx-1 mb-2 flex flex-wrap items-center gap-0.5 border-b bg-background/95 px-1 py-1 backdrop-blur">
          {tools.map((t) => (
            <button key={t.label} type="button" title={t.label} aria-label={t.label} className="btn btn-ghost btn-icon h-7 text-muted-foreground"
              onMouseDown={(e) => e.preventDefault()} onClick={t.run}>
              <t.icon className="size-3.5" />
            </button>
          ))}
          <IssueChipPicker open={chipOpen} setOpen={(o) => { if (o) saveSel(); setChipOpen(o); }}
            onPick={(key, title) => { setChipOpen(false); setTimeout(() => insert(`<span class="issue-chip" data-issue="${esc(key)}" contenteditable="false">${esc(key)} · ${esc(title)}</span>&nbsp;`), 0); }} />
        </div>
      )}
      <div
        ref={ref}
        className={cn("rte min-h-[120px]", variant === "doc" ? "rte-doc" : "rte-compact min-h-[80px]")}
        contentEditable={!readOnly}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline
        aria-label={placeholder ?? "Document body"}
        data-placeholder={placeholder ?? "Write something…"}
        onInput={emit}
        onKeyUp={saveSel}
        onMouseUp={saveSel}
        onBlur={saveSel}
        onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); emit(); }}
        onClick={(e) => {
          const el = e.target as HTMLElement;
          const chip = el.closest<HTMLElement>("[data-issue]");
          if (chip?.dataset["issue"]) { e.preventDefault(); onIssueClick?.(chip.dataset["issue"]); return; }
          const a = el.closest("a");
          if (a && (e.metaKey || e.ctrlKey || readOnly)) { window.open(a.href, "_blank", "noopener"); return; }
          if (el.tagName === "LI" && el.parentElement?.classList.contains("checklist") && !readOnly) {
            const r = el.getBoundingClientRect();
            if (e.clientX - r.left < 22) { el.dataset["checked"] = el.dataset["checked"] === "true" ? "false" : "true"; emit(); }
          }
        }}
      />
    </div>
  );
}

function IssueChipPicker({ open, setOpen, onPick }: { open: boolean; setOpen: (o: boolean) => void; onPick: (key: string, title: string) => void }) {
  const ws = useWs();
  const [q, setQ] = useState("");
  const list = ws.issues.filter((i) => `${i.key} ${i.title}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" onMouseDown={(e) => e.preventDefault()} className="btn btn-ghost h-7 px-2 text-[12px] text-muted-foreground" title="Insert issue">
          <Ticket className="size-3.5" /> Issue
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-1.5">
        <input autoFocus className="field mb-1" placeholder="Search issues" value={q} onChange={(e) => setQ(e.target.value)} />
        {list.length === 0 && <p className="px-2 py-3 text-[12px] text-muted-foreground">No matching issues.</p>}
        {list.map((i) => (
          <button key={i.id} type="button" onClick={() => onPick(i.key, i.title)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] hover:bg-accent">
            <TypeIcon type={i.type} size={14} /><span className="text-muted-foreground">{i.key}</span><span className="truncate">{i.title}</span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
