# Hosting Tessera

[← Overview](../README.md) · [Local setup](getting-started.md) · [Architecture](architecture.md)

## Choose the outcome you need

| Outcome | What you deploy | Where workspace data lives |
| --- | --- | --- |
| A personal instance or public product walkthrough | The current application build | Each visitor's browser |
| A shared team service | The application plus a new or re-enabled authenticated backend | Your database and object storage |

Hosting the current application makes the interface available at your URL. It does **not** give visitors a shared database, synchronize browser edits, or create accounts.

## Deploy the current application

The shared Vite configuration currently emits a Nitro **Cloudflare module** build. The generated `.output/nitro.json` records the preset, output paths, and preview/deploy commands. The Worker entry and its asset directory must be deployed together.

```sh
bun install --frozen-lockfile
bun run build
bun run preview
```

For Cloudflare, inspect the generated `.output/server/wrangler.json`, especially the Worker name and asset paths. Once your own Cloudflare account and target are configured, the generated deployment configuration can be used from the server output directory:

```sh
cd .output/server
npx wrangler deploy
```

This command publishes to the Cloudflare account you authenticate with and can involve hosting costs. The open-source application itself needs no backend credentials. Do not commit hosting tokens.

For a Node server instead, the Vite wrapper accepts a `nitro` option. Add `nitro: { preset: "node-server" }` alongside the existing `tanstackStart` option in `vite.config.ts`, keep the existing server entry, rebuild, and inspect `.output/nitro.json` to confirm the selected preset. For Node output, start `node .output/server/index.mjs`. The checked-in build is the Cloudflare target; validate your changed preset before deployment. Do not duplicate the plugins already installed by the wrapper.

These are server/Worker builds, not a static-only SPA export. Uploading only `.output/public` loses the application entry and can break deep links.

After publishing, open the home page and a nested route, reload the nested route, make a sample edit, and reload again. Check that the repository and OpenWeb links point where you intend. Repeat in a second browser to confirm the expected independent-workspace behavior.

## Implement a shared backend

This is an engineering implementation path, not a one-command feature switch:

1. Treat `src/lib/tessera/cloud/` as reference implementation material, not an enabled service. The current `AppShell` does not start cloud synchronization; account routes redirect to the home page and the recurring job endpoint returns 410.
2. Design the hosted identity and membership model, provision your own database and private object storage, and configure secrets only on the server. In the connected Lovable project, database migrations are managed through Lovable as described in `AGENTS.md`.
3. Reintroduce authentication and workspace access deliberately. Every read, write, invite, attachment, and planning request must authorize the caller's workspace membership.
4. Preserve revision compare-and-swap semantics for workspace snapshots. Test stale writes and simultaneous changes instead of accepting last-write-wins data loss.
5. Keep cloud caches separate from browser workspaces and make imports explicit and idempotent. Never overwrite existing local work during first sign-in.
6. Keep issue and planning changes in the `A` action boundary. Publishing a batch needs an atomic receipt and a rollback that does not erase unrelated concurrent edits.
7. Add authorized file access, backup/restore, account recovery, monitoring, and scheduled jobs only after their server paths are verified. Browser recurring work is not a reliable unattended scheduler.
8. Test the full flow with separate accounts, unauthorized users, expired sessions, failed saves, retries, and storage failures before inviting a team.

## Operating your own service

Once you add shared storage, you are responsible for authentication, authorization, data retention, backups and restoration, deployment updates, monitoring, and account lifecycle. Keep database admin credentials and private model keys out of browser bundles; a `VITE_` variable is browser-visible. Test that an unauthorized user cannot access another workspace through direct requests.

Keep the no-account browser path usable for contributors unless your fork deliberately changes that product choice. Document your own environment variables, migrations, and deployment procedures alongside the code you add.

## OpenWeb connections

The standard app links to its GitHub repository and [OpenWeb](https://openweb.co.nz/). For a fork, update the source URL in the location described by the [architecture guide](architecture.md). The ecosystem workflow is currently manual; implementing real cross-app synchronization requires authenticated APIs, permission mapping, stable record identifiers, and retry/conflict behavior in addition to changing links.
