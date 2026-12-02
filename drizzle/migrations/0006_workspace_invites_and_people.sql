CREATE TABLE public.tessera_workspace_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.tessera_workspaces(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email = lower(email) AND length(email) BETWEEN 3 AND 320),
  role text NOT NULL DEFAULT 'editor' CHECK (role IN ('owner','editor')),
  invited_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, email)
);
GRANT SELECT ON public.tessera_workspace_invites TO authenticated;
GRANT ALL ON public.tessera_workspace_invites TO service_role;
ALTER TABLE public.tessera_workspace_invites ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.tessera_is_owner(_workspace_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.tessera_workspace_members m WHERE m.workspace_id = _workspace_id AND m.user_id = auth.uid() AND m.role = 'owner');
$$;
CREATE POLICY "Owners read invites" ON public.tessera_workspace_invites FOR SELECT TO authenticated USING (public.tessera_is_owner(workspace_id));

CREATE OR REPLACE FUNCTION public.tessera_invite_member(_workspace_id uuid, _email text, _role text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e text := lower(trim(_email));
BEGIN
  IF NOT public.tessera_is_owner(_workspace_id) THEN RAISE EXCEPTION 'Only workspace owners can invite' USING ERRCODE = '42501'; END IF;
  IF _role NOT IN ('owner','editor') THEN RAISE EXCEPTION 'invalid_role'; END IF;
  IF e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Enter a valid email address'; END IF;
  INSERT INTO public.tessera_workspace_invites(workspace_id, email, role, invited_by) VALUES (_workspace_id, e, _role, auth.uid())
  ON CONFLICT (workspace_id, email) DO UPDATE SET role = EXCLUDED.role;
END $$;

CREATE OR REPLACE FUNCTION public.tessera_cancel_invite(_invite_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.tessera_workspace_invites i WHERE i.id = _invite_id AND public.tessera_is_owner(i.workspace_id);
END $$;

-- Joins every workspace that invited the caller's confirmed email.
CREATE OR REPLACE FUNCTION public.tessera_accept_invites()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); e text; n integer;
BEGIN
  IF uid IS NULL THEN RETURN 0; END IF;
  SELECT lower(email) INTO e FROM auth.users WHERE id = uid AND email_confirmed_at IS NOT NULL;
  IF e IS NULL THEN RETURN 0; END IF;
  INSERT INTO public.tessera_workspace_members(workspace_id, user_id, role)
    SELECT workspace_id, uid, role FROM public.tessera_workspace_invites WHERE email = e
    ON CONFLICT (workspace_id, user_id) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM public.tessera_workspace_invites WHERE email = e;
  RETURN n;
END $$;

-- Names and roles of people sharing a workspace; only callable by its members.
CREATE OR REPLACE FUNCTION public.tessera_workspace_people(_workspace_id uuid)
RETURNS TABLE(user_id uuid, role text, display_name text, title text, avatar_url text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.tessera_is_member(_workspace_id) THEN RAISE EXCEPTION 'not_member' USING ERRCODE = '42501'; END IF;
  RETURN QUERY SELECT m.user_id, m.role, coalesce(p.display_name, ''), coalesce(p.title, ''), coalesce(p.avatar_url, '')
    FROM public.tessera_workspace_members m LEFT JOIN public.profiles p ON p.id = m.user_id
    WHERE m.workspace_id = _workspace_id ORDER BY m.created_at;
END $$;

CREATE OR REPLACE FUNCTION public.tessera_remove_member(_workspace_id uuid, _user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.tessera_is_owner(_workspace_id) THEN RAISE EXCEPTION 'Only workspace owners can remove members' USING ERRCODE = '42501'; END IF;
  IF (SELECT count(*) FROM public.tessera_workspace_members WHERE workspace_id = _workspace_id AND role = 'owner' AND user_id <> _user_id) = 0 THEN
    RAISE EXCEPTION 'A workspace needs at least one owner';
  END IF;
  DELETE FROM public.tessera_workspace_members WHERE workspace_id = _workspace_id AND user_id = _user_id;
END $$;

REVOKE ALL ON FUNCTION public.tessera_is_owner(uuid), public.tessera_invite_member(uuid, text, text), public.tessera_cancel_invite(uuid), public.tessera_accept_invites(), public.tessera_workspace_people(uuid), public.tessera_remove_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tessera_is_owner(uuid), public.tessera_invite_member(uuid, text, text), public.tessera_cancel_invite(uuid), public.tessera_accept_invites(), public.tessera_workspace_people(uuid), public.tessera_remove_member(uuid, uuid) TO authenticated;