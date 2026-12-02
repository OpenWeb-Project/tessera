import { describe, expect, it } from "vitest";
import { makeDemoWorkspace, makeEmptyWorkspace } from "@/lib/tessera/seed";
import { parseQuery, searchIssues } from "@/lib/tessera/query";
import { statusOf } from "@/lib/tessera/store";

const ws = makeDemoWorkspace(Date.UTC(2026, 10, 21));

describe("issue search", () => {
  it("project = ORB returns only Orbit issues", () => {
    const { results } = searchIssues(ws, "project = ORB", "maya");
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((i) => i.key.startsWith("ORB-"))).toBe(true);
  });
  it("assignee = me uses the current demo user", () => {
    const { results } = searchIssues(ws, "assignee = me", "priya");
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((i) => i.assigneeId === "priya")).toBe(true);
  });
  it("statusCategory != done excludes finished issues", () => {
    const { results } = searchIssues(ws, "statusCategory != done", "maya");
    expect(results.some((i) => statusOf(ws, i).category === "done")).toBe(false);
  });
  it("explains unsupported OR syntax", () => {
    expect(parseQuery("project = ORB OR project = PLT").errors.length).toBe(1);
  });
  it("ORDER BY priority DESC puts highest first", () => {
    const { results } = searchIssues(ws, "project = PLT ORDER BY priority DESC", "maya");
    expect(results[0]?.priority).toBe("highest");
  });
});

describe("seed data", () => {
  it("has 35-50 issues with unique keys", () => {
    expect(ws.issues.length).toBeGreaterThanOrEqual(35);
    expect(ws.issues.length).toBeLessThanOrEqual(50);
    expect(new Set(ws.issues.map((i) => i.key)).size).toBe(ws.issues.length);
  });
  it("empty workspace starts with Specifications space and a 3-status project", () => {
    const e = makeEmptyWorkspace("x", "Open Workshop", "maya");
    expect(e.spaces[0]?.name).toBe("Specifications");
    expect(e.projects[0]?.statuses.map((s) => s.name)).toEqual(["To Do", "In Progress", "Done"]);
    expect(e.issues.length).toBe(0);
  });
});
