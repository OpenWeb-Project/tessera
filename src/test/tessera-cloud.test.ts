import { describe, expect, it } from "vitest";
import { makeDemoWorkspace, makeEmptyWorkspace } from "@/lib/tessera/seed";
import { checkSnapshot, cloudKey, interpretSave, isCloudKey, toSnapshot } from "@/lib/tessera/cloud/snapshot";

describe("cloud snapshot import", () => {
  it("accepts the demo workspace and keeps every id", () => {
    const ws = makeDemoWorkspace();
    const r = checkSnapshot(toSnapshot(ws));
    expect(r.errors).toEqual([]);
    expect(r.counts.issues).toBe(ws.issues.length);
    expect(toSnapshot(ws).issues.map((i) => i.id)).toEqual(ws.issues.map((i) => i.id));
  });
  it("rejects duplicate issue keys", () => {
    const ws = makeDemoWorkspace();
    ws.issues[1]!.key = ws.issues[0]!.key;
    expect(checkSnapshot(ws).ok).toBe(false);
  });
  it("rejects a key counter behind existing issues", () => {
    const ws = makeDemoWorkspace();
    ws.projects[0]!.nextNum = 1;
    expect(checkSnapshot(ws).ok).toBe(false);
  });
  it("accepts an empty workspace and rejects non-objects", () => {
    expect(checkSnapshot(makeEmptyWorkspace("w", "Empty", "maya")).ok).toBe(true);
    expect(checkSnapshot(null).ok).toBe(false);
  });
});

describe("revision compare-and-swap", () => {
  it("a stale save is a conflict carrying the remote revision", () => {
    expect(interpretSave(3, { ok: false, revision: 5 })).toEqual({ kind: "conflict", remoteRevision: 5 });
    expect(interpretSave(3, { ok: true, revision: 4 })).toEqual({ kind: "saved", revision: 4 });
  });
  it("cloud cache keys never collide with browser workspace ids", () => {
    expect(isCloudKey(cloudKey("abc"))).toBe(true);
    expect(isCloudKey("ws-demo")).toBe(false);
  });
});
