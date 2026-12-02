# Tessera — Work, brought together.

Tessera is an approachable, precise workspace for projects, docs and plans, part of OpenWeb. Brand direction and supplied reference artwork: OpenWeb.

## Palette and type
- Indigo `#4C46E8`: primary actions and modular T.
- Ink `#171925`: primary text and dark surfaces.
- Lilac `#C3BBFF`: accents and accessible dark-mode brand text.
- Chalk `#F7F6F2`: warm shell surfaces.
- Mist `#E8E8EE`: neutral dividers and secondary surfaces.
- Inter: bold lowercase **tessera** logo; **Tessera** in prose. Letter spacing remains zero.

## Usage
The T consists of three rounded tiles on a 100 × 100 grid: `(0,0,28,28)`, `(36,0,64,28)`, `(36,36,28,64)`, radius 4, gaps 8. Do not change its geometry or replace it with four squares. Use the shared inline SVG in the app; static mark and white-on-indigo icon are in `public/brand/`. The favicon uses the same icon.

Use **by OpenWeb** quietly on sign-in/welcome surfaces, not in the compact app header. Preserve the existing compact layout and semantic status colors. Decorative tiles belong only on desktop account surfaces, never behind work tables. Dark-mode actions use lilac with Ink text for contrast.

The supplied dark banner is preserved without cropping in a 1200 × 628 PNG rendition, referenced through `src/assets/brand/tessera-social.png.asset.json`. Its original composition and colors are unchanged. Social metadata identifies it as PNG with explicit dimensions. Binary media uses the project's asset storage; runtime logos are clean SVGs.

## Implementation checks
- Automatic preview build reports `build OK`; all 52 existing tests pass. Manual build/typecheck commands were not run because the editor manages those checks.
- Browser verification: `/auth` at 1440 × 1000, 1001 × 1116, 390 × 844 and 320 × 740; light/dark auth; sign-up mode; forgot-password empty-email validation; demo entry; desktop/mobile navigation and collapsed header; reset-password treatment; SVG favicon HTTP 200 and readable at 32px. No runtime errors in the complete browser run.
- Contrast: white/Indigo 6.27:1, Ink/Lilac 9.88:1, muted text/Chalk 5.29:1. Preserved separate foreground tokens for colored avatars and issue icons so dark-mode action colors do not change their text.
- Not re-tested: real email/Google sign-in, confirmation/reset email delivery, signed-in onboarding/profile save, roles/integrations. Their existing logic is unchanged; no account/workspace/backend changes were made.
- Social metadata points at the provided banner rendition. A direct request to the published domain returned 403, so external crawler retrieval/live sharing remains unverified. Changes reach the live site only on the next publish; this request does not publish.