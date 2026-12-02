# Run Tessera yourself

[← Overview](../README.md) · [User guide](user-guide.md) · [Hosting](hosting.md) · [Architecture](architecture.md)

## Prerequisites

- Git to clone the repository (or download the source ZIP from the README).
- Node.js 22.12+; Node 24 was used for repository validation.
- Bun for installation using the checked-in `bun.lock`.
- A modern browser with JavaScript and localStorage enabled.

Check your tools with `git --version`, `node --version`, and `bun --version`. Install tools from their official distributions: [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/), [Bun](https://bun.sh/docs/installation).

## Install and launch

```sh
git clone https://github.com/OpenWeb-Project/tessera.git
cd tessera
bun install --frozen-lockfile
bun run dev
```

Wait for Vite to print its local address, then open that exact address. Some environments choose another port when the preferred port is already in use. The included workspace appears automatically; there is no sign-up or environment configuration step.

Try one small edit, reload the page, and verify that it remains. Then follow the [visual walkthrough](user-guide.md).

## Using npm

The package scripts also work with npm:

```sh
npm install
npm run dev
npm run test
npm run build
npm run preview
```

Bun is the reproducible installation path because the repository ships a Bun lockfile. npm resolves dependencies independently and can create its own lockfile. Choose one package manager for your fork and keep its lockfile in sync.

## Everyday commands

| Command | Purpose |
| --- | --- |
| `bun run dev` | Local development server with source updates |
| `bun run test` | Run the existing Vitest suite once |
| `bun run test:watch` | Run tests while editing behavior |
| `bun run build` | Compile the production application |
| `bun run preview` | Inspect the built application locally |
| `bun run lint` | Run the configured lint rules |
| `bun run format` | Format the repository; inspect the diff before committing |

`preview` is a local verification tool. Use the runtime described in [hosting](hosting.md) to operate a deployed instance.

## How your data behaves

The first visit creates an example workspace. Changes are stored in your browser for this origin. `localhost`, `127.0.0.1`, a different port, and a public domain each have separate browser storage. This is why the same source code can show different records at different addresses.

Use **Restore sample data** in the app's top banner to start over. This action immediately replaces local edits in the sample workspace with the bundled records. Keep any important information elsewhere before resetting or clearing site data. Older published versions may use different reset-button wording.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `bun` or `node` not found | Install the missing tool, reopen the terminal, and check its version. |
| Install fails or a locked dependency cannot be fetched | Check network access and your package registry settings; retry the frozen installation without deleting the lockfile. |
| Port is busy | Use the URL Vite prints, or run `bun run dev -- --port 8090`. |
| Workspace looks different from a screenshot | Sample content and dates may change; your browser may already hold edits. Restore only if you want to discard them. |
| Edits disappear on reload | Check whether site storage is blocked, full, cleared, or temporary; keep a stable site address. |
| A second browser cannot see my changes | Expected: this build uses local storage. See the shared-backend implementation path in the hosting guide. |
| A deployed deep link returns 404 | Deploy the application server/Worker and its assets, not just a static folder. Test a nested route after deployment. |
| An external service asks for a key | No external service is required for the default app. Check custom changes and the selected code path. |

For a reproducible bug, [open an issue](https://github.com/OpenWeb-Project/tessera/issues) with the browser, runtime versions, exact steps, expected result, and a screenshot with private data removed.
