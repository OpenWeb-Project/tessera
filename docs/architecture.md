# Inside Tessera

[← Overview](../README.md) · [User guide](user-guide.md) · [Hosting](hosting.md)

## How an action becomes saved data

```mermaid
flowchart LR
    UI[Tracker and documents] --> Actions[A actions]
    Actions --> Store[Zustand workspace store]
    Store --> Local[Browser localStorage]
    Store --> Adapter[Planning read adapters]
    Adapter --> Proposal[Reviewable proposals]
    Proposal --> Actions
```

The default application uses browser persistence. The diagram shows the active path; a hosting provider serving the app is not a workspace database.

## Code map

```text
src/lib/tessera/store.ts       Zustand state, persistence, A mutation actions
src/lib/tessera/types.ts       Workspace and tracker data types
src/lib/tessera/seed.ts        Sample people, projects, issues and pages
src/lib/tessera/query.ts       Issue query parser, matching and sorting
src/lib/tessera/planning/      Adapters, proposal logic, actions and recurrence
src/lib/tessera/cloud/         Inactive hosted-backend reference modules
src/components/tessera/       Application shell, issue editor, docs and knowledge UI
src/routes/                   Projects, board, backlog, timeline, spaces, search
src/lib/tessera/demo.ts        Public source and OpenWeb URL constants
vite.config.ts                TanStack Start wrapper and runtime configuration
```

React 19 renders the interface. TanStack Start/Router supplies the application entry and routing, Vite builds it, and Nitro produces the deployment runtime. Read the actual package scripts and `vite.config.ts` before changing build assumptions.

## Invariants worth preserving

- Hydrate the persisted store only in the browser. `skipHydration` and the shell's hydration boundary prevent server/client mismatch.
- Route mutations through `A`; it keeps issue history, activity, notifications, and planning changes consistent.
- Preserve the existing storage key/version and populate missing defaults without resetting saved workspaces.
- Planning reads native records through adapters and commits an immutable batch with a receipt. Keep rollback behavior intact when storage fails.
- Query parsing must report unsupported syntax rather than silently returning misleading results.
- Rich-text paste is normalized to plain text; keep the controlled editor boundary when extending formatting.
- Cloud modules are inactive in this release. Older cloud-oriented notes in `AGENTS.md` describe reference architecture, not capabilities exposed by the default app.
- Existing internal identifiers remain unchanged so saved records continue to work after presentation changes.

## Customize your fork

| Change | Start here |
| --- | --- |
| Update repository and OpenWeb links | `src/lib/tessera/demo.ts` |
| Adjust shell and navigation | `src/components/tessera/AppShell.tsx` |
| Change sample records | `src/lib/tessera/seed.ts` |
| Add a field or issue operation | `types.ts`, `store.ts`, and the relevant editor |
| Extend search | `query.ts` and its tests |
| Extend planning | `planning/adapter.ts`, `planning/actions.ts`, and related modules |
| Add shared hosting | Review the inactive `cloud/` modules and the hosting guide |

Change a small area at a time. If you change persisted data shapes, plan a migration and exercise both a fresh browser and an existing workspace. Updating sample source records alone does not overwrite data already saved in a visitor's browser.

## Contributor workflow

1. Read this guide and any repository `AGENTS.md` instructions.
2. Run the app with the included sample workspace.
3. Find the state/action boundary for the behavior you want to change.
4. Make the change without bypassing that boundary.
5. Add meaningful behavioral tests for new logic; run `bun run test` and `bun run build`.
6. Inspect the affected screen and capture an updated screenshot when the visual guide changes.
7. Open a focused pull request with the problem, resulting behavior, and validation.

See [CONTRIBUTING.md](../CONTRIBUTING.md) for contribution expectations and [screenshots/README.md](screenshots/README.md) for image provenance and refresh guidance.
