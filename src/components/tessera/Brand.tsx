import { cn } from "@/lib/utils";

export function TesseraMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={cn("shrink-0 text-brand-mark", className)} aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="28" height="28" rx="4" />
      <rect x="36" y="0" width="64" height="28" rx="4" />
      <rect x="36" y="36" width="28" height="64" rx="4" />
    </svg>
  );
}

export function TesseraLogo({ wordmark = true, endorsed = false, className }: { wordmark?: boolean; endorsed?: boolean; className?: string }) {
  return (
    <span className={cn("tessera-logo inline-flex shrink-0 select-none items-center gap-2", endorsed && "tessera-logo-endorsed", className)} role="img" aria-label={endorsed ? "Tessera by OpenWeb" : "Tessera"}>
      <TesseraMark className={endorsed ? "size-10" : "size-5"} />
      {wordmark && <span className="flex flex-col"><span className="tessera-logo-name">tessera</span>{endorsed && <span className="text-[12px] font-normal text-muted-foreground">by OpenWeb</span>}</span>}
    </span>
  );
}