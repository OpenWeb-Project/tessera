import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";
import { accountUserId, setWorkspaceMembers } from "../seed";
import { useT } from "../store";

export interface Person {
  user_id: string;
  role: "owner" | "editor";
  display_name: string;
  title: string;
  avatar_url: string;
}
export interface Invite {
  id: string;
  email: string;
  role: "owner" | "editor";
  created_at: string;
}
type Res<T> = Promise<{ data: T | null; error: { message: string } | null }>;
const db = () =>
  supabase as unknown as {
    rpc<T>(fn: string, a?: Record<string, unknown>): Res<T>;
    from(t: string): { select(c: string): { eq(c: string, v: string): Res<Invite[]> } };
  };

export const useMembers = create<{ workspaceId: string; people: Person[]; invites: Invite[] }>(() => ({
  workspaceId: "",
  people: [],
  invites: [],
}));
const palette = ["#0f766e", "#c2410c", "#be185d", "#15803d", "#a16207", "#4338ca"];

/** Loads teammates for a cloud workspace (members only, enforced in the database) and registers them as people. */
export async function loadMembers(wsUuid: string | null) {
  if (!wsUuid) {
    useMembers.setState({ workspaceId: "", people: [], invites: [] });
    setWorkspaceMembers([], null);
    bump();
    return;
  }
  const workspaceKey = `cloud:${wsUuid}`;
  if (useT.getState().workspaceId !== workspaceKey) return;
  const { data, error } = await db().rpc<Person[]>("tessera_workspace_people", { _workspace_id: wsUuid });
  if (useT.getState().workspaceId !== workspaceKey) return;
  if (error) throw new Error(error.message);
  const people = data ?? [];
  setWorkspaceMembers(
    people.map((p, i) => ({
      id: accountUserId(p.user_id),
      name: p.display_name || "Teammate",
      role: p.title || (p.role === "owner" ? "Owner" : "Editor"),
      color: palette[i % palette.length]!,
    })),
    wsUuid,
  );
  const inv = await db()
    .from("tessera_workspace_invites")
    .select("id,email,role,created_at")
    .eq("workspace_id", wsUuid);
  if (useT.getState().workspaceId !== workspaceKey) return;
  useMembers.setState({ workspaceId: wsUuid, people, invites: inv.data ?? [] });
  bump();
}
// People live outside the store; nudge subscribers so names re-render.
const bump = () => useT.setState((s) => ({ peopleVersion: s.peopleVersion + 1 }));

export async function inviteMember(wsUuid: string, email: string, role: "owner" | "editor") {
  const { error } = await db().rpc("tessera_invite_member", { _workspace_id: wsUuid, _email: email, _role: role });
  if (error) throw new Error(error.message);
  await loadMembers(wsUuid);
}
export async function cancelInvite(wsUuid: string, id: string) {
  const { error } = await db().rpc("tessera_cancel_invite", { _invite_id: id });
  if (error) throw new Error(error.message);
  await loadMembers(wsUuid);
}
export async function removeMember(wsUuid: string, userId: string) {
  const { error } = await db().rpc("tessera_remove_member", { _workspace_id: wsUuid, _user_id: userId });
  if (error) throw new Error(error.message);
  await loadMembers(wsUuid);
}
export async function acceptInvites(): Promise<number> {
  const { data } = await db().rpc<number>("tessera_accept_invites");
  return data ?? 0;
}
