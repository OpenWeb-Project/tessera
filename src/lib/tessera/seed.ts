import type { Issue, IssueType, Page, Project, Sprint, Status, User, Workspace, Comment, Space } from "./types";

const DEMO_PEOPLE: User[] = [
  { id: "maya", name: "Maya Okafor", role: "Product manager", color: "#0f766e" },
  { id: "tomas", name: "Tomas Lindqvist", role: "Engineering lead", color: "#4338ca" },
  { id: "priya", name: "Priya Raman", role: "iOS engineer", color: "#c2410c" },
  { id: "dele", name: "Dele Adeyemi", role: "Backend engineer", color: "#15803d" },
  { id: "hana", name: "Hana Sato", role: "Product designer", color: "#be185d" },
  { id: "lucas", name: "Lucas Ferreira", role: "QA engineer", color: "#a16207" },
];

// Retain the demo identities for historical issue and comment attribution.
export const USERS: User[] = [...DEMO_PEOPLE];

export const defaultStatuses = (): Status[] => [
  { id: "todo", name: "To Do", category: "todo" },
  { id: "inprogress", name: "In Progress", category: "inprogress" },
  { id: "review", name: "In Review", category: "inprogress" },
  { id: "done", name: "Done", category: "done" },
];

const DAY = 86400000;

export const chip = (key: string, title: string) =>
  `<span class="issue-chip" data-issue="${key}" contenteditable="false">${key} · ${title}</span>`;

export function makeDemoWorkspace(now: number = Date.now()): Workspace {
  const d = (n: number) => new Date(now + n * DAY).toISOString().slice(0, 10);
  const t = (n: number) => new Date(now + n * DAY).toISOString();
  const created = t(-60);

  const projects: Project[] = [
    {
      id: "orb",
      key: "ORB",
      name: "Orbit Mobile App",
      color: "#0d9488",
      leadId: "maya",
      spaceId: "sp-prod",
      statuses: defaultStatuses(),
      components: ["Dashboard", "Forecast", "Alerts", "Onboarding"],
      nextNum: 1,
      description: "Consumer iOS app that helps households understand and reduce home energy use.",
      createdAt: created,
    },
    {
      id: "plt",
      key: "PLT",
      name: "Platform Reliability",
      color: "#2563eb",
      leadId: "tomas",
      spaceId: "sp-eng",
      statuses: defaultStatuses(),
      components: ["Usage API", "Ingest", "Observability"],
      nextNum: 1,
      description: "Latency, ingest correctness and observability for the usage platform.",
      createdAt: created,
    },
    {
      id: "web",
      key: "WEB",
      name: "Website Relaunch",
      color: "#db2777",
      leadId: "hana",
      spaceId: "sp-prod",
      statuses: defaultStatuses(),
      components: ["Pricing", "Blog", "SEO"],
      nextNum: 1,
      description: "New marketing site: pricing, FAQ and blog migration.",
      createdAt: created,
    },
  ];

  const sprints: Sprint[] = [
    {
      id: "orb-s11",
      projectId: "orb",
      name: "ORB Sprint 11",
      state: "completed",
      startDate: d(-21),
      endDate: d(-8),
      goal: "Usage dashboard GA",
      completedAt: t(-8),
    },
    {
      id: "orb-s12",
      projectId: "orb",
      name: "ORB Sprint 12",
      state: "active",
      startDate: d(-7),
      endDate: d(6),
      goal: "Forecast card beta and solar export fix",
      completedAt: null,
    },
    {
      id: "orb-s13",
      projectId: "orb",
      name: "ORB Sprint 13",
      state: "planned",
      startDate: d(7),
      endDate: d(20),
      goal: "High usage alerts",
      completedAt: null,
    },
    {
      id: "plt-s6",
      projectId: "plt",
      name: "PLT Sprint 6",
      state: "completed",
      startDate: d(-24),
      endDate: d(-11),
      goal: "Stop month-end ingest failures",
      completedAt: t(-11),
    },
    {
      id: "plt-s7",
      projectId: "plt",
      name: "PLT Sprint 7",
      state: "active",
      startDate: d(-10),
      endDate: d(3),
      goal: "Usage API p95 under 300ms",
      completedAt: null,
    },
    {
      id: "web-s3",
      projectId: "web",
      name: "WEB Sprint 3",
      state: "active",
      startDate: d(-3),
      endDate: d(10),
      goal: "Pricing page ready for review",
      completedAt: null,
    },
    {
      id: "web-s4",
      projectId: "web",
      name: "WEB Sprint 4",
      state: "planned",
      startDate: null,
      endDate: null,
      goal: "Blog cutover",
      completedAt: null,
    },
  ];

  const issues: Issue[] = [];
  let rank = 0;
  type Opts = Partial<Omit<Issue, "id" | "key" | "projectId" | "type" | "title">> & { ago?: number };
  const c = (authorId: string, body: string, ago: number): Comment => ({
    id: `c${rank}-${authorId}-${ago}`,
    authorId,
    body,
    at: t(-ago),
  });
  function mk(pk: string, type: IssueType, title: string, o: Opts = {}): Issue {
    const project = projects.find((p) => p.key === pk)!;
    const n = project.nextNum++;
    const { ago = 12, ...rest } = o;
    const reporterId = rest.reporterId ?? project.leadId;
    const assigneeId = rest.assigneeId ?? null;
    const issue: Issue = {
      id: `${pk.toLowerCase()}-${n}`,
      key: `${pk}-${n}`,
      projectId: project.id,
      type,
      title,
      description: "",
      statusId: "todo",
      priority: "medium",
      assigneeId,
      reporterId,
      points: null,
      labels: [],
      component: null,
      sprintId: null,
      parentId: null,
      startDate: null,
      dueDate: null,
      watchers: Array.from(new Set([reporterId, ...(assigneeId ? [assigneeId] : [])])),
      links: [],
      docIds: [],
      rank: rank++,
      createdAt: t(-ago - 6),
      updatedAt: t(-((rank * 7) % 11) * 0.35 - 0.05),
      comments: [],
      history: [],
      ...rest,
    };
    issue.history.push({
      id: `h-${issue.id}`,
      actorId: reporterId,
      field: "Created",
      from: "",
      to: issue.key,
      at: issue.createdAt,
    });
    issues.push(issue);
    return issue;
  }
  const p = (...xs: string[]) => xs.map((x) => `<p>${x}</p>`).join("");

  // ORB
  const eUsage = mk("ORB", "epic", "Home energy usage dashboard", {
    statusId: "inprogress",
    assigneeId: "priya",
    priority: "high",
    startDate: d(-30),
    dueDate: d(10),
    component: "Dashboard",
    description: p("Give households a clear daily, weekly and monthly picture of their energy use."),
  });
  const eForecast = mk("ORB", "epic", "Bill forecast", {
    statusId: "inprogress",
    assigneeId: "maya",
    priority: "highest",
    startDate: d(-18),
    dueDate: d(24),
    component: "Forecast",
    docIds: ["pg-forecast"],
    description: p("Predict this month's bill from usage-to-date and tariff, and surface it on the home screen."),
  });
  const eAlerts = mk("ORB", "epic", "High usage alerts", {
    assigneeId: "maya",
    priority: "medium",
    startDate: d(5),
    dueDate: d(40),
    component: "Alerts",
    docIds: ["pg-alerts"],
  });
  mk("ORB", "story", "Usage chart by hour, day and month", {
    parentId: eUsage.id,
    statusId: "done",
    assigneeId: "priya",
    points: 5,
    sprintId: "orb-s11",
    component: "Dashboard",
    startDate: d(-21),
    dueDate: d(-10),
    labels: ["ios"],
  });
  mk("ORB", "story", "Energy breakdown by appliance category", {
    parentId: eUsage.id,
    statusId: "review",
    assigneeId: "priya",
    points: 8,
    sprintId: "orb-s12",
    component: "Dashboard",
    priority: "high",
    startDate: d(-6),
    dueDate: d(3),
    labels: ["ios"],
    comments: [
      c("hana", "Category icons are in the Figma file — reuse the 16px set.", 3),
      c("priya", "PR is up, waiting on Lucas for a pass.", 1),
    ],
  });
  mk("ORB", "task", "Empty state for accounts without meter data", {
    parentId: eUsage.id,
    assigneeId: "hana",
    points: 2,
    sprintId: "orb-s12",
    component: "Onboarding",
    priority: "low",
    dueDate: d(5),
  });
  const api = mk("ORB", "story", "Bill forecast API endpoint /v1/forecast", {
    parentId: eForecast.id,
    statusId: "inprogress",
    assigneeId: "dele",
    reporterId: "maya",
    points: 8,
    sprintId: "orb-s12",
    component: "Forecast",
    priority: "highest",
    startDate: d(-6),
    dueDate: d(2),
    docIds: ["pg-forecast"],
    labels: ["api", "forecast"],
    description: p(
      "Return projected month-end cost with a low/high confidence band.",
      "<b>Response:</b> <code>{ projected, low, high, currency, asOf }</code>",
    ),
    comments: [
      c("tomas", "Please reuse the cached daily aggregates from PLT rather than querying raw readings.", 4),
      c("dele", "Agreed — wiring it to the aggregates table now.", 2),
    ],
  });
  const card = mk("ORB", "story", "Forecast home card", {
    parentId: eForecast.id,
    statusId: "inprogress",
    assigneeId: "priya",
    reporterId: "maya",
    points: 5,
    sprintId: "orb-s12",
    component: "Forecast",
    priority: "high",
    startDate: d(-3),
    dueDate: d(5),
    docIds: ["pg-forecast"],
    labels: ["ios", "forecast"],
    description: p("Show the projected bill on the home screen with a short explanation and a link to details."),
  });
  mk("ORB", "subtask", "Card skeleton and loading state", {
    parentId: card.id,
    statusId: "done",
    assigneeId: "priya",
    points: 1,
    sprintId: "orb-s12",
    component: "Forecast",
  });
  mk("ORB", "subtask", "Confidence range copy", {
    parentId: card.id,
    assigneeId: "hana",
    points: 1,
    sprintId: "orb-s12",
    component: "Forecast",
    priority: "low",
  });
  mk("ORB", "subtask", "Wire card to /v1/forecast", {
    parentId: card.id,
    assigneeId: "priya",
    points: 2,
    sprintId: "orb-s12",
    component: "Forecast",
  });
  mk("ORB", "task", "Backtest forecast accuracy against last 6 bills", {
    parentId: eForecast.id,
    assigneeId: "dele",
    points: 3,
    sprintId: "orb-s13",
    component: "Forecast",
    docIds: ["pg-forecast"],
    startDate: d(8),
    dueDate: d(14),
  });
  mk("ORB", "task", "Design forecast card variants", {
    parentId: eForecast.id,
    statusId: "done",
    assigneeId: "hana",
    points: 3,
    sprintId: "orb-s11",
    component: "Forecast",
    startDate: d(-18),
    dueDate: d(-11),
  });
  const solar = mk("ORB", "bug", "Solar export credited as consumption", {
    statusId: "inprogress",
    assigneeId: "dele",
    reporterId: "lucas",
    points: 5,
    sprintId: "orb-s12",
    priority: "highest",
    component: "Dashboard",
    dueDate: d(1),
    labels: ["solar", "data"],
    description: p(
      "Households with rooftop solar see exported kWh added to their usage total, inflating the forecast.",
      "<b>Steps:</b> sign in as the solar test account, open Usage &gt; Today.",
    ),
    comments: [
      c("lucas", "Reproduced on 3 of 4 solar test accounts.", 5),
      c("maya", "This blocks the forecast beta — bumping to highest.", 4),
    ],
  });
  mk("ORB", "bug", "Negative export bars clipped on usage chart", {
    assigneeId: "priya",
    reporterId: "lucas",
    points: 2,
    sprintId: "orb-s12",
    priority: "medium",
    component: "Dashboard",
    labels: ["solar"],
  });
  mk("ORB", "story", "Configurable high usage thresholds", {
    parentId: eAlerts.id,
    assigneeId: "priya",
    points: 5,
    sprintId: "orb-s13",
    component: "Alerts",
    docIds: ["pg-alerts"],
    startDate: d(8),
    dueDate: d(18),
  });
  mk("ORB", "story", "Push notification when usage spikes", {
    parentId: eAlerts.id,
    assigneeId: "dele",
    points: 5,
    sprintId: "orb-s13",
    component: "Alerts",
    docIds: ["pg-alerts"],
    startDate: d(10),
    dueDate: d(20),
  });
  mk("ORB", "task", "Review alert wording with legal", {
    parentId: eAlerts.id,
    statusId: "done",
    assigneeId: "maya",
    points: 1,
    sprintId: "orb-s11",
    component: "Alerts",
  });
  mk("ORB", "task", "QA regression pass for usage dashboard", {
    statusId: "review",
    assigneeId: "lucas",
    points: 3,
    sprintId: "orb-s12",
    component: "Dashboard",
    dueDate: d(4),
  });
  mk("ORB", "bug", "Crash when rotating usage chart on iOS 17", {
    statusId: "done",
    assigneeId: "priya",
    reporterId: "lucas",
    points: 3,
    sprintId: "orb-s11",
    priority: "high",
    component: "Dashboard",
  });
  mk("ORB", "task", "Accessibility pass for charts (VoiceOver)", {
    assigneeId: "hana",
    points: 3,
    priority: "medium",
    component: "Dashboard",
    labels: ["a11y"],
  });
  mk("ORB", "task", "Rewrite meter pairing onboarding copy", {
    assigneeId: "maya",
    points: 1,
    priority: "low",
    component: "Onboarding",
  });

  // PLT
  const eLat = mk("PLT", "epic", "Usage API p95 under 300ms", {
    statusId: "inprogress",
    assigneeId: "tomas",
    priority: "highest",
    startDate: d(-24),
    dueDate: d(12),
    component: "Usage API",
    docIds: ["pg-runbook-latency"],
  });
  const eObs = mk("PLT", "epic", "Observability baseline", {
    statusId: "inprogress",
    assigneeId: "tomas",
    priority: "high",
    startDate: d(-14),
    dueDate: d(21),
    component: "Observability",
  });
  const cache = mk("PLT", "story", "Cache daily usage aggregates in Redis", {
    parentId: eLat.id,
    statusId: "inprogress",
    assigneeId: "dele",
    reporterId: "tomas",
    points: 8,
    sprintId: "plt-s7",
    priority: "high",
    component: "Usage API",
    startDate: d(-8),
    dueDate: d(2),
    docIds: ["pg-decision-cache", "pg-runbook-latency"],
    comments: [c("tomas", "Decision record is approved, go ahead with 24h TTL plus invalidation on ingest.", 6)],
  });
  mk("PLT", "task", "Profile slow queries on /v1/usage", {
    parentId: eLat.id,
    statusId: "done",
    assigneeId: "tomas",
    points: 3,
    sprintId: "plt-s6",
    component: "Usage API",
    startDate: d(-22),
    dueDate: d(-17),
    docIds: ["pg-runbook-latency"],
  });
  mk("PLT", "task", "Index meter_readings by (meter_id, ts)", {
    parentId: eLat.id,
    statusId: "done",
    assigneeId: "dele",
    points: 2,
    sprintId: "plt-s6",
    component: "Usage API",
    startDate: d(-17),
    dueDate: d(-13),
  });
  mk("PLT", "task", "p95 latency alert in Grafana", {
    parentId: eObs.id,
    statusId: "review",
    assigneeId: "tomas",
    points: 2,
    sprintId: "plt-s7",
    component: "Observability",
    docIds: ["pg-runbook-latency"],
    dueDate: d(1),
  });
  mk("PLT", "story", "OpenTelemetry tracing for ingest workers", {
    parentId: eObs.id,
    statusId: "inprogress",
    assigneeId: "tomas",
    points: 5,
    sprintId: "plt-s7",
    component: "Observability",
    startDate: d(-5),
    dueDate: d(6),
  });
  mk("PLT", "task", "Structured JSON logs for API gateway", {
    parentId: eObs.id,
    assigneeId: "dele",
    points: 3,
    sprintId: "plt-s7",
    component: "Observability",
    priority: "low",
  });
  const ingest = mk("PLT", "bug", "Month-end ingest job fails on duplicate readings", {
    statusId: "done",
    assigneeId: "dele",
    reporterId: "lucas",
    points: 5,
    sprintId: "plt-s6",
    priority: "highest",
    component: "Ingest",
    docIds: ["pg-postmortem"],
    startDate: d(-23),
    dueDate: d(-19),
    labels: ["incident"],
    comments: [
      c("dele", "Root cause: upstream retried the batch and our unique constraint aborted the whole transaction.", 20),
      c("tomas", "Postmortem is in Engineering space.", 18),
    ],
  });
  const idem = mk("PLT", "story", "Idempotency keys for ingest batches", {
    assigneeId: "dele",
    reporterId: "tomas",
    points: 5,
    sprintId: "plt-s7",
    priority: "high",
    component: "Ingest",
    docIds: ["pg-postmortem"],
    dueDate: d(3),
    labels: ["incident-followup"],
  });
  mk("PLT", "task", "Backfill missing month-end readings", {
    assigneeId: "lucas",
    points: 2,
    component: "Ingest",
    docIds: ["pg-postmortem"],
    labels: ["incident-followup"],
  });
  mk("PLT", "task", "Load test usage API at 3x peak", { assigneeId: "lucas", points: 3, component: "Usage API" });
  mk("PLT", "task", "Update on-call rotation in runbook", {
    assigneeId: "tomas",
    points: 1,
    priority: "low",
    component: "Observability",
  });

  // WEB
  const ePricing = mk("WEB", "epic", "Pricing page relaunch", {
    statusId: "inprogress",
    assigneeId: "hana",
    priority: "high",
    startDate: d(-10),
    dueDate: d(14),
    component: "Pricing",
  });
  const eBlog = mk("WEB", "epic", "Blog migration", {
    assigneeId: "tomas",
    priority: "medium",
    startDate: d(0),
    dueDate: d(30),
    component: "Blog",
  });
  mk("WEB", "story", "Plan comparison table", {
    parentId: ePricing.id,
    statusId: "inprogress",
    assigneeId: "hana",
    points: 5,
    sprintId: "web-s3",
    component: "Pricing",
    startDate: d(-3),
    dueDate: d(6),
    priority: "high",
  });
  mk("WEB", "story", "Pricing FAQ section", {
    parentId: ePricing.id,
    assigneeId: "maya",
    points: 3,
    sprintId: "web-s3",
    component: "Pricing",
    dueDate: d(8),
  });
  mk("WEB", "task", "Monthly / annual billing toggle", {
    parentId: ePricing.id,
    statusId: "review",
    assigneeId: "tomas",
    points: 2,
    sprintId: "web-s3",
    component: "Pricing",
  });
  mk("WEB", "story", "Migrate 120 posts from WordPress", {
    parentId: eBlog.id,
    statusId: "inprogress",
    assigneeId: "tomas",
    points: 8,
    sprintId: "web-s3",
    component: "Blog",
    startDate: d(-2),
    dueDate: d(12),
  });
  mk("WEB", "task", "301 redirects for old blog URLs", {
    parentId: eBlog.id,
    assigneeId: "dele",
    points: 3,
    sprintId: "web-s3",
    component: "SEO",
    priority: "high",
    dueDate: d(9),
  });
  mk("WEB", "bug", "Broken images in migrated posts", {
    parentId: eBlog.id,
    assigneeId: "lucas",
    reporterId: "lucas",
    points: 2,
    sprintId: "web-s3",
    priority: "high",
    component: "Blog",
  });
  mk("WEB", "task", "SEO metadata for pricing page", {
    parentId: ePricing.id,
    assigneeId: "maya",
    points: 1,
    sprintId: "web-s4",
    component: "SEO",
    priority: "low",
  });
  mk("WEB", "task", "QA the redirect map", {
    parentId: eBlog.id,
    assigneeId: "lucas",
    points: 2,
    sprintId: "web-s4",
    component: "SEO",
  });

  // links
  solar.links.push({ type: "blocks", issueId: card.id });
  card.links.push({ type: "is blocked by", issueId: solar.id });
  api.links.push({ type: "relates to", issueId: cache.id });
  cache.links.push({ type: "relates to", issueId: api.id });
  ingest.links.push({ type: "relates to", issueId: idem.id });
  idem.links.push({ type: "relates to", issueId: ingest.id });

  const spaces: Space[] = [
    {
      id: "sp-prod",
      key: "PROD",
      name: "Product",
      icon: "🧭",
      description: "Specs, research and roadmap.",
      homePageId: "pg-prod-home",
    },
    {
      id: "sp-eng",
      key: "ENG",
      name: "Engineering",
      icon: "🛠️",
      description: "Architecture, runbooks and decisions.",
      homePageId: "pg-eng-home",
    },
    {
      id: "sp-team",
      key: "TEAM",
      name: "Team Handbook",
      icon: "📗",
      description: "How we work together.",
      homePageId: "pg-team-home",
    },
  ];
  let pi = 0;
  const pg = (
    id: string,
    spaceId: string,
    parentId: string | null,
    title: string,
    emoji: string,
    body: string,
    by = "maya",
    ago = 5,
  ): Page => ({
    id,
    spaceId,
    parentId,
    title,
    emoji,
    body,
    archived: false,
    createdAt: t(-40 + pi++),
    updatedAt: t(-ago),
    updatedBy: by,
    createdBy: by,
    comments: [],
    versions: [],
  });
  const pages: Page[] = [
    pg(
      "pg-prod-home",
      "sp-prod",
      null,
      "Product home",
      "🧭",
      `<h2>Welcome to Product</h2><p>Everything the Orbit and Website teams need to decide what to build next.</p><ul><li><b>Specs</b> — approved and in-review feature specs</li><li><b>Research</b> — interviews and synthesis</li><li><b>Roadmap</b> — what is shipping this quarter</li></ul><div class="callout">💡 Specs link to their delivery issues. Click an issue chip to open it.</div>`,
      "maya",
      9,
    ),
    pg(
      "pg-specs",
      "sp-prod",
      "pg-prod-home",
      "Specs",
      "📄",
      `<p>Feature specs for Orbit. Each spec owns a problem statement, success metrics and links to delivery issues.</p>`,
      "maya",
      12,
    ),
    pg(
      "pg-forecast",
      "sp-prod",
      "pg-specs",
      "Bill forecast spec",
      "💡",
      `<div class="callout">Status: <b>Approved</b> · Owner: Maya Okafor · Eng: Dele, Priya</div><h2>Problem</h2><p>Customers are surprised by their bill. 41% of support contacts in Q3 were about unexpected cost.</p><h2>Goals</h2><ul><li>Show projected month-end bill on the home screen</li><li>Forecast within ±10% for 80% of households by day 10</li></ul><h2>Delivery</h2><ul><li>${chip("ORB-7", "Bill forecast API endpoint /v1/forecast")}</li><li>${chip("ORB-8", "Forecast home card")}</li><li>${chip("ORB-12", "Backtest forecast accuracy")}</li></ul><h2>Open questions</h2><ul class="checklist"><li data-checked="true">Use tariff from account or meter?</li><li>How do we explain solar households?</li></ul><h3>Response shape</h3><pre>{ "projected": 142.30, "low": 131.00, "high": 155.80, "currency": "EUR" }</pre>`,
      "maya",
      1,
    ),
    pg(
      "pg-alerts",
      "sp-prod",
      "pg-specs",
      "High-usage alerts spec",
      "🔔",
      `<div class="callout">Status: <b>In review</b></div><h2>Problem</h2><p>Households only learn about a spike when the bill arrives.</p><h2>Proposal</h2><ol><li>Users set a daily threshold (default: 130% of 30-day median)</li><li>Push when the threshold is crossed, at most once per day</li></ol><table><tbody><tr><th>Channel</th><th>Default</th><th>Owner</th></tr><tr><td>Push</td><td>On</td><td>Dele</td></tr><tr><td>Email digest</td><td>Off</td><td>Maya</td></tr></tbody></table><p>Delivery: ${chip("ORB-16", "Configurable high usage thresholds")} ${chip("ORB-17", "Push notification when usage spikes")}</p>`,
      "maya",
      3,
    ),
    pg(
      "pg-research",
      "sp-prod",
      "pg-prod-home",
      "Research",
      "🔎",
      `<p>Research plans, raw notes and synthesis.</p>`,
      "hana",
      20,
    ),
    pg(
      "pg-interviews",
      "sp-prod",
      "pg-research",
      "Customer interviews",
      "🎙️",
      `<h2>October round · 8 households</h2><ul><li>6 of 8 check the app only after receiving the bill</li><li>Solar owners distrust totals — "it says I used more than I did"</li><li>Everyone wanted a single number: "what will I pay?"</li></ul><div class="callout">Strongest signal: forecast first, charts second.</div>`,
      "hana",
      14,
    ),
    pg(
      "pg-roadmap",
      "sp-prod",
      "pg-prod-home",
      "Roadmap",
      "🗺️",
      `<h2>This quarter</h2><table><tbody><tr><th>Theme</th><th>Status</th></tr><tr><td>Bill forecast</td><td>In progress</td></tr><tr><td>High usage alerts</td><td>Next</td></tr><tr><td>Website relaunch</td><td>In progress</td></tr></tbody></table>`,
      "maya",
      7,
    ),
    pg(
      "pg-sprint-notes",
      "sp-prod",
      "pg-prod-home",
      "Sprint planning notes",
      "🗓️",
      `<h2>ORB Sprint 12 planning</h2><p><b>Attendees:</b> Maya, Tomas, Priya, Dele, Hana, Lucas</p><h3>Decisions</h3><ul><li>Solar export fix ${chip("ORB-14", "Solar export credited as consumption")} goes first</li><li>Forecast card ships behind a flag</li></ul><h3>Action items</h3><ul class="checklist"><li data-checked="true">Maya: update forecast spec</li><li>Lucas: solar regression plan</li></ul>`,
      "maya",
      6,
    ),
    pg(
      "pg-eng-home",
      "sp-eng",
      null,
      "Engineering home",
      "🛠️",
      `<h2>Engineering</h2><p>Architecture notes, runbooks, postmortems and decision records.</p><div class="callout">On-call? Start with <b>Runbooks</b>.</div>`,
      "tomas",
      10,
    ),
    pg(
      "pg-arch",
      "sp-eng",
      "pg-eng-home",
      "Architecture",
      "🏗️",
      `<h2>Usage platform</h2><ol><li>Meters push readings to the ingest service</li><li>Ingest writes to <code>meter_readings</code> and refreshes daily aggregates</li><li>The Usage API serves aggregates to Orbit</li></ol><pre>meter → ingest → postgres → aggregates (redis) → usage api → orbit</pre>`,
      "tomas",
      15,
    ),
    pg(
      "pg-runbooks",
      "sp-eng",
      "pg-eng-home",
      "Runbooks",
      "📕",
      `<p>Step-by-step guides for on-call.</p>`,
      "tomas",
      18,
    ),
    pg(
      "pg-runbook-latency",
      "sp-eng",
      "pg-runbooks",
      "Usage API latency",
      "⏱️",
      `<div class="callout">⚠️ Page when p95 &gt; 300ms for 10 minutes.</div><h2>Triage</h2><ol><li>Check the Grafana "Usage API" dashboard</li><li>Look for cache hit rate below 85%</li><li>Check slow query log for <code>meter_readings</code></li></ol><h2>Mitigation</h2><ul><li>Warm aggregates: <code>make warm-cache</code></li><li>Scale API pods to 6</li></ul><p>Related: ${chip("PLT-3", "Cache daily usage aggregates in Redis")} ${chip("PLT-6", "p95 latency alert in Grafana")}</p>`,
      "tomas",
      2,
    ),
    pg(
      "pg-postmortem",
      "sp-eng",
      "pg-eng-home",
      "Month-end ingest postmortem",
      "🧯",
      `<div class="callout">Severity 2 · Duration 3h 40m · Owner: Dele Adeyemi</div><h2>Summary</h2><p>The month-end ingest job aborted after upstream retried a batch, leaving 12% of meters without closing readings.</p><h2>Timeline</h2><ul><li>00:10 job starts</li><li>00:42 duplicate key violation, transaction aborted</li><li>04:20 manual re-run completes</li></ul><h2>Follow-ups</h2><ul class="checklist"><li data-checked="true">${chip("PLT-9", "Month-end ingest job fails on duplicate readings")}</li><li>${chip("PLT-10", "Idempotency keys for ingest batches")}</li><li>${chip("PLT-11", "Backfill missing month-end readings")}</li></ul>`,
      "dele",
      8,
    ),
    pg(
      "pg-decision-cache",
      "sp-eng",
      "pg-eng-home",
      "Cache aggregates decision record",
      "✅",
      `<div class="callout">Decision: <b>Accepted</b> · Deciders: Tomas, Dele</div><h2>Context</h2><p>Daily aggregates are recomputed on every request, causing p95 of 900ms.</p><h2>Decision</h2><p>Cache daily aggregates in Redis with a 24h TTL, invalidated by ingest.</p><h2>Consequences</h2><ul><li>Forecast API can read aggregates cheaply</li><li>New dependency on Redis availability</li></ul>`,
      "tomas",
      6,
    ),
    pg(
      "pg-team-home",
      "sp-team",
      null,
      "Team Handbook",
      "📗",
      `<h2>How we work</h2><p>Our rituals, norms and onboarding.</p>`,
      "maya",
      30,
    ),
    pg(
      "pg-rituals",
      "sp-team",
      "pg-team-home",
      "Rituals",
      "🔁",
      `<h2>Weekly</h2><ul><li><b>Monday</b> — planning (30 min)</li><li><b>Daily</b> — async standup in chat</li><li><b>Thursday</b> — demo</li></ul><h2>Every sprint</h2><ul><li>Retro, rotating facilitator</li></ul>`,
      "maya",
      25,
    ),
  ];
  const forecast = pages.find((x) => x.id === "pg-forecast")!;
  forecast.comments.push({
    id: "pc1",
    authorId: "dele",
    body: "Added the response shape — confidence band is ±1 std dev.",
    at: t(-2),
  });
  forecast.versions.push({
    id: "pv1",
    at: t(-4),
    by: "maya",
    title: "Bill forecast spec",
    body: "<h2>Problem</h2><p>Customers are surprised by their bill.</p>",
  });

  return {
    id: "ws-demo",
    name: "Product workspace",
    projects,
    sprints,
    issues,
    spaces,
    pages,
    notifications: [
      {
        id: "n1",
        userId: "maya",
        text: "Lucas Ferreira reported ORB-14 Solar export credited as consumption",
        kind: "issue",
        ref: "orb-14",
        read: false,
        at: t(-0.2),
      },
      {
        id: "n2",
        userId: "maya",
        text: "Dele Adeyemi commented on Bill forecast spec",
        kind: "page",
        ref: "pg-forecast",
        read: false,
        at: t(-0.6),
      },
      {
        id: "n3",
        userId: "maya",
        text: "Priya Raman moved ORB-5 to In Review",
        kind: "issue",
        ref: "orb-5",
        read: true,
        at: t(-1.2),
      },
      {
        id: "n4",
        userId: "dele",
        text: "Maya Okafor assigned ORB-7 to you",
        kind: "issue",
        ref: "orb-7",
        read: false,
        at: t(-3),
      },
      {
        id: "n5",
        userId: "tomas",
        text: "Dele Adeyemi updated Month-end ingest postmortem",
        kind: "page",
        ref: "pg-postmortem",
        read: false,
        at: t(-1),
      },
      {
        id: "n6",
        userId: "priya",
        text: "Hana Sato commented on ORB-5",
        kind: "issue",
        ref: "orb-5",
        read: false,
        at: t(-3),
      },
    ],
    activity: [
      {
        id: "a1",
        actorId: "priya",
        verb: "moved to In Review",
        kind: "issue",
        ref: "orb-5",
        label: "ORB-5 Energy breakdown by appliance category",
        at: t(-0.1),
      },
      {
        id: "a2",
        actorId: "maya",
        verb: "updated",
        kind: "page",
        ref: "pg-forecast",
        label: "Bill forecast spec",
        at: t(-0.3),
      },
      {
        id: "a3",
        actorId: "dele",
        verb: "commented on",
        kind: "issue",
        ref: "orb-7",
        label: "ORB-7 Bill forecast API endpoint",
        at: t(-0.5),
      },
      {
        id: "a4",
        actorId: "tomas",
        verb: "updated",
        kind: "page",
        ref: "pg-runbook-latency",
        label: "Usage API latency",
        at: t(-1.1),
      },
      {
        id: "a5",
        actorId: "lucas",
        verb: "created",
        kind: "issue",
        ref: "orb-14",
        label: "ORB-14 Solar export credited as consumption",
        at: t(-1.6),
      },
      { id: "a6", actorId: "hana", verb: "started", kind: "sprint", ref: "web", label: "WEB Sprint 3", at: t(-3) },
      {
        id: "a7",
        actorId: "tomas",
        verb: "moved to In Review",
        kind: "issue",
        ref: "plt-6",
        label: "PLT-6 p95 latency alert in Grafana",
        at: t(-3.4),
      },
      {
        id: "a8",
        actorId: "dele",
        verb: "created",
        kind: "page",
        ref: "pg-postmortem",
        label: "Month-end ingest postmortem",
        at: t(-8),
      },
    ],
    stars: [
      { kind: "project", id: "orb" },
      { kind: "page", id: "pg-forecast" },
      { kind: "space", id: "sp-eng" },
    ],
    filters: [
      { id: "f1", name: "My open work", query: "assignee = me AND statusCategory != done ORDER BY priority DESC" },
      { id: "f2", name: "Open bugs", query: "type = bug AND statusCategory != done ORDER BY priority DESC" },
    ],
  };
}

export function makeEmptyWorkspace(id: string, name: string, leadId: string, now: number = Date.now()): Workspace {
  const at = new Date(now).toISOString();
  const spaceId = `${id}-spec`;
  const homeId = `${id}-spec-home`;
  return {
    id,
    name,
    projects: [
      {
        id: `${id}-owi`,
        key: "OWI",
        name: "Open Workshop integration",
        color: "#ea580c",
        leadId,
        spaceId,
        statuses: [
          { id: "todo", name: "To Do", category: "todo" },
          { id: "inprogress", name: "In Progress", category: "inprogress" },
          { id: "done", name: "Done", category: "done" },
        ],
        components: [],
        nextNum: 1,
        description: "",
        createdAt: at,
      },
    ],
    sprints: [],
    issues: [],
    spaces: [
      {
        id: spaceId,
        key: "SPEC",
        name: "Specifications",
        icon: "📐",
        description: "Specs for this workspace.",
        homePageId: homeId,
      },
    ],
    pages: [
      {
        id: homeId,
        spaceId,
        parentId: null,
        title: "Specifications",
        emoji: "📐",
        body: "<p>Start writing specs here. Use the + next to a page to add child pages.</p>",
        archived: false,
        createdAt: at,
        updatedAt: at,
        updatedBy: leadId,
        createdBy: leadId,
        comments: [],
        versions: [],
      },
    ],
    notifications: [],
    activity: [],
    stars: [],
    filters: [],
  };
}

/** A truly blank workspace for people to set up themselves: no projects, spaces or pages. */
export function makeBlankWorkspace(id: string, name: string): Workspace {
  return {
    id,
    name,
    projects: [],
    sprints: [],
    issues: [],
    spaces: [],
    pages: [],
    notifications: [],
    activity: [],
    stars: [],
    filters: [],
  };
}

/** The signed-in account and teammates in the open cloud workspace appear as extra people, so issues, comments and pickers use real profiles. */
export const accountUserId = (authId: string) => `u:${authId}`;
let account: User | null = null;
let members: User[] = [];
let membersWorkspace: string | null = null;
function rebuild() {
  for (let i = USERS.length - 1; i >= 0; i--) if (USERS[i]!.id.startsWith("u:")) USERS.splice(i, 1);
  USERS.unshift(...[account, ...members.filter((m) => m.id !== account?.id)].filter((u): u is User => !!u));
}
export function setAccountUser(u: User | null) {
  account = u;
  rebuild();
}
export function setWorkspaceMembers(list: User[], workspaceId: string | null) {
  members = list;
  membersWorkspace = workspaceId;
  rebuild();
}

export function workspacePeople(workspaceKey: string): User[] {
  if (workspaceKey === "ws-demo") return DEMO_PEOPLE;
  const people = membersWorkspace && workspaceKey === `cloud:${membersWorkspace}` ? members : [];
  return account ? [account, ...people.filter((person) => person.id !== account?.id)] : people;
}
