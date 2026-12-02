<div align="center">

<a href="https://tessera.openweb.co.nz/">
  <img src="public/brand/tessera-app-icon.svg" alt="Tessera logo" width="104" height="104">
</a>

# Tessera

**Delivery, issues, and knowledge in one workspace.**

[Open Tessera](https://tessera.openweb.co.nz/) · [Visual guide](docs/user-guide.md) · [Run it yourself](docs/getting-started.md) · [OpenWeb](https://openweb.co.nz/)

[![License: MIT](https://img.shields.io/badge/License-MIT-0f766e.svg)](LICENSE)
[![OpenWeb project](https://img.shields.io/badge/OpenWeb-Community-4f46e5.svg)](https://openweb.co.nz/projects/tessera)

</div>

Tessera is an open-source issue tracking, project planning, and documentation platform. Turn an agreed priority into concrete work, manage the backlog and board, follow the timeline, and keep the supporting knowledge connected to delivery.

![Tessera Orbit project board showing issues arranged by workflow status](docs/screenshots/board.jpg)

*The actual application, running from this repository with its included sample workspace. Select any screenshot to inspect it at full size.*

## Start here

| I want to… | Go to… |
| --- | --- |
| Understand the platform visually | [Feature tour and guided workflow](docs/user-guide.md) |
| Run my own copy | [Installation, commands, and troubleshooting](docs/getting-started.md) |
| Publish an instance or build shared team hosting | [Hosting and backend guide](docs/hosting.md) |
| Understand the code and customize it | [Architecture and extension guide](docs/architecture.md) |
| Contribute an improvement | [Contribution guide](CONTRIBUTING.md) |

## Who is it for?

Product and engineering teams, project leads, documentation owners, and builders who want a readable foundation for a tracker and knowledge workspace.

The repository contains a working application, editable source, an MIT license, and an example workspace to learn from. **The default storage model is browser-local:** you can create and edit records immediately without signing in or provisioning a backend. A shared, authenticated team service requires the backend work described in the [hosting guide](docs/hosting.md).

## What you can do

| Area | What it helps you do | Where to start |
| --- | --- | --- |
| Projects and issues | Track epics, stories, tasks, bugs, and subtasks with owners, priorities, and relationships. | Projects / Issues |
| Backlog and sprints | Refine work, estimate effort, and organize it into sprints. | Project → Backlog |
| Board and timeline | Read the current state at a glance and review work across time. | Project → Board / Timeline |
| Search and reports | Find issues with text or structured filters and inspect project progress. | Search / Project → Reports |
| Spaces and documents | Organize pages, write specifications, and keep team documentation together. | Spaces |
| Knowledge and planning | Explore the knowledge vault and review local planning proposals before applying changes. | Knowledge vault / Planning |

## See the platform

### Prepare the next slice of work

![Prepare the next slice of work in Tessera](docs/screenshots/backlog.jpg)

The backlog puts upcoming issues and sprint planning in one view.

### See work across time

![See work across time in Tessera](docs/screenshots/timeline.jpg)

The timeline exposes dates and work relationships for the selected project.

### Keep the reasoning with the work

![Keep the reasoning with the work in Tessera](docs/screenshots/documents.jpg)

Spaces organize specifications, plans, and team documentation.

### Find and reuse context

![Find and reuse context in Tessera](docs/screenshots/knowledge.jpg)

The knowledge vault gives collected context a dedicated, searchable home.

[See the full walkthrough →](docs/user-guide.md)

## Your first workflow

```text
Project → Backlog → Sprint → Board → Review + documentation
```

Open Orbit Mobile App. Inspect an issue on the board, move to the backlog, review the timeline, and open the Product space. Change an issue and reload to see that the local workspace retains it.

The [step-by-step guide](docs/user-guide.md) explains where to click, what each area does, and how the pieces connect.

## Run it locally

Install Git, Node.js 22.12+ (Node 24 was used for repository validation), and Bun. Then:

```sh
git clone https://github.com/OpenWeb-Project/tessera.git
cd tessera
bun install --frozen-lockfile
bun run dev
```

Open the local URL printed in your terminal. No `.env`, account, database, or API key is required for this default build. Prefer npm? See the [alternative setup instructions](docs/getting-started.md#using-npm).

```sh
bun run test
bun run build
bun run preview
```

Build output and deployment differ between the three platforms; follow this repository's [hosting guide](docs/hosting.md).

## Data and capabilities

- Edits are saved in localStorage for this browser and site address. A different browser, device, port, or domain has a separate workspace.
- The included people and records are sample content. Selecting a person is a local workspace action, not authentication.
- Reloading normally preserves edits. Clearing site data, using temporary browsing storage, or restoring sample data can remove them.
- The application does not currently synchronize work between visitors or devices. Publishing the site does not change that storage model.
- Hosted account and cloud modules remain as reference code. Sign-in and cloud synchronization are disabled in this build. Browser recurring planning runs only while a tab is open; proposals require explicit review.

## Part of the OpenWeb ecosystem

| Platform | Role in the workflow | Explore |
| --- | --- | --- |
| **Slackish** | Discuss feedback, collect context, and share decisions | [App](https://slackish.app/) · [Source](https://github.com/OpenWeb-Project/slackish) |
| **Baha** | Set direction, prioritize opportunities, and plan releases | [App](https://gobaha.com/) · [Source](https://github.com/OpenWeb-Project/baha) |
| **Tessera** | Track delivery and maintain the supporting documentation | [App](https://tessera.openweb.co.nz/) · [Source](https://github.com/OpenWeb-Project/tessera) |

A practical loop: discuss a problem in Slackish → capture and prioritize it in Baha → create delivery issues and documentation in Tessera → share the outcome in Slackish. These are independent applications; today the handoffs are manual. There is no shared account, automatic record sync, or live cross-platform integration in the default builds.

[Explore OpenWeb](https://openweb.co.nz/) · [Platform guide](https://openweb.co.nz/projects/tessera) · [Community repositories](https://github.com/OpenWeb-Project)

## Contribute and make it yours

Fork the project, adapt it to your workflow, and share improvements through a pull request. Good starting points include accessibility, clearer empty states, documentation, persistence reliability, and backend adapters. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and validation commands.

[Report an issue](https://github.com/OpenWeb-Project/tessera/issues) · [Download source ZIP](https://github.com/OpenWeb-Project/tessera/archive/refs/heads/main.zip)

Released under the [MIT License](LICENSE). You may use, modify, and redistribute the software, including commercially, subject to the license terms.
