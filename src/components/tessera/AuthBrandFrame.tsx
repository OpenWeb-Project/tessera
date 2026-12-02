import type { ReactNode } from "react";
import { TesseraLogo, TesseraMark } from "./Brand";

export function AuthBrandFrame({ children }: { children: ReactNode }) {
  return (
    <main className="auth-brand-frame min-h-dvh overflow-y-auto bg-shell">
      <div className="auth-brand-layout mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-10 md:grid-cols-2 md:gap-16 md:px-12 md:py-16">
        <section className="auth-brand-intro relative" aria-label="Tessera by OpenWeb">
          <TesseraLogo endorsed />
          <h1 className="mt-8 max-w-md text-[36px] leading-[1.12] font-bold md:mt-12 md:text-[48px]">Work,<br className="hidden md:block" /> brought together.</h1>
          <p className="mt-4 max-w-xs text-[16px] leading-relaxed text-muted-foreground">Projects, docs and plans. In one place.</p>
          <div className="auth-tile-motif mt-16 hidden md:block" aria-hidden="true"><TesseraMark className="size-28" /><TesseraMark className="size-20" /></div>
        </section>
        <section className="auth-brand-form w-full max-w-sm md:justify-self-end" aria-label="Your Tessera account">{children}</section>
      </div>
    </main>
  );
}