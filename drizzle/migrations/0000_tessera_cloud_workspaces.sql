-- Tessera hosted workspaces: membership-enforced, revision-checked snapshots of the full native workspace state.
CREATE TABLE public.tessera_workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  native_id text NOT NULL,
  name text NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  snapshot jsonb NOT NULL,
  created_by uuid NOT NULL,
  updated_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tessera_workspaces TO authenticated;
GRANT ALL ON public.tessera_workspaces TO service_role;
ALTER TABLE public.tessera_workspaces ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.tessera_workspace_members (
  workspace_id uuid NOT NULL REFERENCES public.tessera_workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'editor' CHECK (role IN ('owner', 'editor')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);
CREATE INDEX tessera_workspace_members_user_idx ON public.tessera_workspace_members(user_id);
GRANT SELECT ON public.tessera_workspace_members TO authenticated;
GRANT ALL ON public.tessera_workspace_members TO service_role;
ALTER TABLE public.tessera_workspace_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.tessera_user_prefs (
  user_id uuid PRIMARY KEY,
  theme text NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  active_workspace_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.tessera_user_prefs TO authenticated;
GRANT ALL ON public.tessera_user_prefs TO service_role;
ALTER TABLE public.tessera_user_prefs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.tessera_is_member(_workspace_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.tessera_workspace_members m WHERE m.workspace_id = _workspace_id AND m.user_id = auth.uid());
$$;

CREATE POLICY "Members read their workspaces" ON public.tessera_workspaces FOR SELECT TO authenticated USING (public.tessera_is_member(id));
CREATE POLICY "Members read own membership" ON public.tessera_workspace_members FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users read own prefs" ON public.tessera_user_prefs FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own prefs" ON public.tessera_user_prefs FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND (active_workspace_id IS NULL OR public.tessera_is_member(active_workspace_id)));
CREATE POLICY "Users update own prefs" ON public.tessera_user_prefs FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND (active_workspace_id IS NULL OR public.tessera_is_member(active_workspace_id)));

-- Creates a new cloud workspace owned by the caller. Never overwrites an existing workspace.
CREATE OR REPLACE FUNCTION public.tessera_create_workspace(_native_id text, _name text, _snapshot jsonb)
RETURNS public.tessera_workspaces LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); row public.tessera_workspaces;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000'; END IF;
  IF length(coalesce(trim(_name), '')) = 0 OR length(_name) > 120 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF jsonb_typeof(_snapshot) <> 'object' OR jsonb_typeof(_snapshot->'issues') <> 'array' OR jsonb_typeof(_snapshot->'projects') <> 'array' OR jsonb_typeof(_snapshot->'pages') <> 'array' THEN
    RAISE EXCEPTION 'invalid_snapshot';
  END IF;
  INSERT INTO public.tessera_workspaces(native_id, name, snapshot, created_by, updated_by)
  VALUES (_native_id, trim(_name), _snapshot, uid, uid) RETURNING * INTO row;
  INSERT INTO public.tessera_workspace_members(workspace_id, user_id, role) VALUES (row.id, uid, 'owner');
  RETURN row;
END $$;

-- Compare-and-swap save: succeeds only when _expected_revision is the stored revision.
CREATE OR REPLACE FUNCTION public.tessera_save_workspace(_workspace_id uuid, _expected_revision integer, _snapshot jsonb, _name text)
RETURNS TABLE(ok boolean, revision integer, updated_at timestamptz) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); cur integer;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.tessera_is_member(_workspace_id) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF jsonb_typeof(_snapshot) <> 'object' OR jsonb_typeof(_snapshot->'issues') <> 'array' THEN RAISE EXCEPTION 'invalid_snapshot'; END IF;
  SELECT w.revision INTO cur FROM public.tessera_workspaces w WHERE w.id = _workspace_id FOR UPDATE;
  IF cur IS DISTINCT FROM _expected_revision THEN
    RETURN QUERY SELECT false, cur, (SELECT w.updated_at FROM public.tessera_workspaces w WHERE w.id = _workspace_id);
    RETURN;
  END IF;
  RETURN QUERY UPDATE public.tessera_workspaces w
    SET snapshot = _snapshot, name = coalesce(nullif(trim(_name), ''), w.name), revision = w.revision + 1, updated_by = uid, updated_at = now()
    WHERE w.id = _workspace_id RETURNING true, w.revision, w.updated_at;
END $$;

REVOKE ALL ON FUNCTION public.tessera_is_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.tessera_create_workspace(text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.tessera_save_workspace(uuid, integer, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tessera_is_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tessera_create_workspace(text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tessera_save_workspace(uuid, integer, jsonb, text) TO authenticated;