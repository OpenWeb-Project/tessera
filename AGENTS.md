<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Tessera architecture
- All app data lives in a client-side zustand store (`src/lib/tessera/store.ts`) persisted to localStorage and keyed per workspace; there is no backend, so never claim multi-user sync.
- The store hydrates only on the client (`skipHydration`) and `AppShell` renders nothing app-specific until hydrated, avoiding SSR mismatches.
- Mutations go through the `A` action object, which records issue history, activity and notifications in one place.
- Issue search syntax is implemented in `src/lib/tessera/query.ts` (field =/!= value joined by AND, ORDER BY); unsupported syntax must produce an explanatory error, not silently fail.
- Rich text is stored as HTML from a contentEditable editor; paste is forced to plain text so stored HTML only comes from the toolbar.
- Planning modules translate native records at a read-only adapter boundary; all planning mutations use A and commit one immutable batch with a receipt and storage-failure rollback, so native tracker data remains compatible.
- Keep the tessera-v1 storage key/version and add missing workspace planning defaults during client hydration; never seed or reset existing records when adding features.
- Hosted planning is deterministic and manual sources only; never probe loopback bridges or expose model/OAuth secrets in browser code.
- Recurring planning for browser workspaces runs only in an open tab; the cloud `/api/public/jobs/recurring` worker (lease, per-slot run rows with 3 attempts, content-based proposal keys) only changes `snapshot.recurring`, and its managed schedule stays paused because managed HTTP schedules cannot be re-armed at runtime (only via agent tools) and periodic polling was rejected for cost; native issue or milestone changes always require explicit approval.
- Cloud workspaces are opt-in: whole-workspace JSON snapshots in a membership-gated table, saved only through a revision compare-and-swap DB function and cached locally under `cloud:<uuid>` keys so legacy browser workspaces are never overwritten; import is keyed per user and browser workspace so repeats return the same cloud copy instead of duplicating or overwriting.

- Cloud publishes (initiative docs, selected work, approved recurring suggestions) go through the `tessera_publish` DB function: snapshot, revision bump and idempotency receipt commit atomically; publishes wait for in-flight saves, and a failure reverts only the publish's own changes (three-way `revertDelta`) so edits made meanwhile survive.
- Hosted AI planning is a requireSupabaseAuth server function that reads evidence only from the RLS-visible cloud snapshot at the caller's revision, uses the cheapest current gateway model, and drops citations whose quote is not in a readable source.
- Recurring suggestions in cloud workspaces are mirrored to a deduplicated proposals table; plan attachments go to the private `tessera-files` bucket under `<workspace uuid>/`, member-only, and open only through the `openAttachment` server function (membership + snapshot reference check, 60-second link).
- Accounts have a private profile (display name, title, avatar link) auto-created on sign-up; it is edited on /cloud and only readable by its owner.

- Signed-in "New workspace" defaults to creating a cloud workspace via `tessera_create_workspace` (browser-only stays an option); the switcher lists unopened account workspaces from `useCloud.remote`, and removing a cloud workspace only drops the local cache since there is no server delete.
- Workspace invites are email-keyed rows that owners manage through security-definer functions; invitees join via `tessera_accept_invites` (confirmed email only) on sign-in, and co-member profiles are read only through member-gated `tessera_workspace_people`, never by widening profile RLS.
- Signed-in accounts act as a person with id `u:<auth uuid>` added to the shared people list at runtime (seed `setAccountUser`), so tracker records attribute to the real profile; sample people remain for signed-out use.
- Tracker pages are gated client-side in AppShell via the pure `gate()` in src/lib/tessera/gate.ts (signed-out → /auth unless the session sample-workspace flag is set; signed-in without a profile name → /onboarding), because all tracker state is client-only and hydrates in the shell.
- Runtime logos share the browser-safe Brand module and account surfaces share AuthBrandFrame; static SVGs mirror its geometry so all placements remain consistent without raster scaling.
- Leaf social metadata uses the shared seo helper and the uploaded banner pointer; root metadata never supplies a social image so leaf previews remain explicit.

## Browser-local open source build
- The app runs locally with no sign-in: AppShell never gates, /auth, /cloud, /onboarding and /reset-password redirect to /, the cloud sync is not started and the recurring cron endpoint returns 410, because the project is being released as an open source platform that must run without any backend. Cloud modules remain in src/lib/tessera/cloud as unused reference code; the repo link lives in src/lib/tessera/demo.ts.
