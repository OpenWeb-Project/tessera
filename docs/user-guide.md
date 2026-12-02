# A visual guide to Tessera

[← Overview](../README.md) · [Run locally](getting-started.md) · [Architecture](architecture.md)

Tessera connects **the work, its progress, and the knowledge behind it**. The included workspace has Orbit Mobile App (`ORB`), Platform Reliability (`PLT`), and Website Relaunch (`WEB`) projects, plus Product, Engineering, and Team Handbook documentation spaces.

## 1. Start with a project

Open **Projects** and select **Orbit Mobile App**. A project groups issues under a short key. An issue has a type, title, description, status, priority, and other delivery context. Epics group broader work; stories, tasks, bugs, and subtasks describe more specific changes.

Open an issue to inspect its owner, details, comments, relationships, and history. Use a description to make the desired result understandable to the person doing the work.

## 2. Read the board

![Tessera Orbit project board](screenshots/board.jpg)

Open **Board**. Columns show workflow status so you can see what is waiting, underway, or complete. Inspect a card, change its status, and verify where it appears afterward. History and activity record changes through the application's action layer.

**Try it:** open “Forecast home card,” read the context, and make a small local edit. Reload to confirm it remains. Sample names and assignments represent records in this browser, not notifications delivered to remote accounts.

## 3. Refine the backlog

![Tessera backlog and sprint planning](screenshots/backlog.jpg)

Open **Backlog**. Review upcoming issues, priority, and estimates before choosing a sprint. A sprint groups a planned slice of delivery; the backlog holds work that is not yet part of that slice.

**Try it:** choose a small issue, improve its description, inspect its estimate, and assign it to an appropriate sprint using the available issue controls. Keep the scope understandable enough for someone else to act on it.

## 4. Inspect timing and progress

![Tessera project timeline](screenshots/timeline.jpg)

Open **Timeline** to see work across time, then **Reports** to inspect the project's progress views. Dates and estimates are only useful when the underlying issue records are maintained. Use them to ask about sequencing, dependencies, and unfinished work.

**Try it:** compare an issue's dates with the timeline. If it has no relevant schedule information, inspect the issue rather than assuming a missing timeline bar means missing work.

## 5. Find issues precisely

Open **Search**. Start with a title word, then try structured queries:

```text
project = ORB ORDER BY updated DESC
project = ORB AND statuscategory != done ORDER BY priority DESC
assignee = me AND type = bug
label = accessibility
```

Supported filtering uses `=` and `!=`, joined with uppercase `AND`, plus `ORDER BY`. Quote multi-word values, for example `status = "In Progress"`. Supported fields include project, assignee, reporter, status, statuscategory, type, priority, sprint, label, component, and parent. This is a deliberately small query language; unsupported operators such as `OR`, `IN`, and comparisons are not available.

## 6. Keep documentation close

![Tessera documentation page in the Product space](screenshots/documents.jpg)

Open **Spaces → Product** and choose a page. Spaces organize pages into a navigable structure. Use documents for specifications, sprint planning notes, decisions, and onboarding material. The editor provides rich-text controls; pasted content is normalized to plain text.

**Try it:** read the bill forecast specification and relate it to the relevant delivery work. Add a short decision note to a sample page, then return to the board. A useful specification explains the problem, intended behavior, boundaries, and how success will be checked.

## 7. Explore the knowledge vault and planning

![Tessera knowledge vault](screenshots/knowledge.jpg)

Open **Knowledge → Vault** to browse collected context. Planning uses native records through adapters and provides reviewable proposed changes. Inspect the evidence and the changes before committing them. Browser planning is deterministic and uses manual sources; it does not make live model calls or synchronize the other OpenWeb platforms.

Recurring planning runs only while the browser tab is open. The cloud scheduled endpoint is disabled in this build. Native issue changes remain review actions, not unattended delivery automation.

## A complete product loop

1. Discuss the user problem in Slackish.
2. Prioritize the opportunity and plan a release in Baha.
3. Create a Tessera project issue with the agreed context and acceptance criteria.
4. Refine it in the backlog and choose a sprint.
5. Track progress on the board and review timing in the timeline.
6. Document decisions and learning in a space.
7. Share the outcome in Slackish.

Copy context and links manually between platforms. These apps do not share authentication, records, or automatic synchronization.

## Common questions

**Can I create my own projects and issues?** Yes. Use the project and issue creation controls; changes persist locally for this browser and origin.

**Does switching a person sign me in?** No. The person switcher changes the local sample identity. There are no accounts in the default application.

**Does the cloud folder mean cloud hosting is ready?** No. It contains reference code, while cloud synchronization and account routes are disabled. Review [hosting](hosting.md) before implementing a shared service.

**Can I change project workflows?** Explore project settings for statuses and project configuration. Developers should make changes through the existing action layer so history, activity, and planning stay consistent.

**How do I reset the sample workspace?** Use **Restore sample data** in the top banner after saving anything you need elsewhere.
