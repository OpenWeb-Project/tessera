import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";
import { accountUserId, setAccountUser } from "../seed";
import { useT } from "../store";

function applyIdentity(p: Profile | null, email = "") {
  if (!p) {
    setAccountUser(null);
    if (useT.getState().userId.startsWith("u:")) useT.setState({ userId: "maya" });
    return;
  }
  const id = accountUserId(p.id);
  setAccountUser({
    id,
    name: p.display_name || email.split("@")[0] || "You",
    role: p.title || "Member",
    color: "#3a4af8",
  });
  useT.setState((state) => ({ userId: id, peopleVersion: state.peopleVersion + 1 }));
}

export interface Profile {
  id: string;
  display_name: string;
  title: string;
  avatar_url: string;
}
export const useProfile = create<{ profile: Profile | null }>(() => ({ profile: null }));

export async function loadProfile(userId: string | null, email = "") {
  if (!userId) {
    applyIdentity(null);
    useProfile.setState({ profile: null });
    return;
  }
  const { data } = await supabase
    .from("profiles")
    .select("id,display_name,title,avatar_url")
    .eq("id", userId)
    .maybeSingle();
  const profile = data ?? { id: userId, display_name: "", title: "", avatar_url: "" };
  applyIdentity(profile, email);
  useProfile.setState({ profile });
}

export async function saveProfile(p: Profile) {
  const clean = {
    id: p.id,
    display_name: p.display_name.trim().slice(0, 80),
    title: p.title.trim().slice(0, 80),
    avatar_url: /^https:\/\//.test(p.avatar_url.trim()) ? p.avatar_url.trim().slice(0, 500) : "",
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("profiles").upsert(clean);
  if (error) throw new Error(error.message);
  applyIdentity(clean);
  useProfile.setState({ profile: clean });
}
