CREATE TABLE public.tessera_recurring_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.tessera_workspaces(id) ON DELETE CASCADE,
  slot_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  proposals_added integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, slot_key)
);
GRANT SELECT ON public.tessera_recurring_runs TO authenticated;
GRANT ALL ON public.tessera_recurring_runs TO service_role;
ALTER TABLE public.tessera_recurring_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read recurring runs" ON public.tessera_recurring_runs FOR SELECT TO authenticated USING (public.tessera_is_member(workspace_id));

CREATE TABLE public.tessera_job_leases (
  name text PRIMARY KEY,
  held_until timestamptz NOT NULL
);
GRANT ALL ON public.tessera_job_leases TO service_role;
ALTER TABLE public.tessera_job_leases ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.tessera_take_lease(_name text, _seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE got text;
BEGIN
  INSERT INTO public.tessera_job_leases(name, held_until) VALUES (_name, now() + make_interval(secs => _seconds))
  ON CONFLICT (name) DO UPDATE SET held_until = EXCLUDED.held_until WHERE public.tessera_job_leases.held_until < now()
  RETURNING name INTO got;
  RETURN got IS NOT NULL;
END $$;

CREATE OR REPLACE FUNCTION public.tessera_release_lease(_name text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.tessera_job_leases WHERE name = _name;
$$;

-- Applies one scheduled slot: replaces only snapshot.recurring, bumps the revision, adds pending proposals and marks the slot done, atomically.
-- _recurring NULL records a failed attempt. A slot that is done, or failed 3 times, is never applied again.
CREATE OR REPLACE FUNCTION public.tessera_apply_recurring_run(_workspace_id uuid, _expected_revision integer, _slot_key text, _recurring jsonb, _proposals jsonb, _error text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cur integer; owner uuid; run public.tessera_recurring_runs; added integer := 0;
BEGIN
  INSERT INTO public.tessera_recurring_runs(workspace_id, slot_key) VALUES (_workspace_id, _slot_key) ON CONFLICT (workspace_id, slot_key) DO NOTHING;
  SELECT * INTO run FROM public.tessera_recurring_runs r WHERE r.workspace_id = _workspace_id AND r.slot_key = _slot_key FOR UPDATE;
  IF run.status = 'done' THEN RETURN 'duplicate'; END IF;
  IF run.attempts >= 3 THEN RETURN 'exhausted'; END IF;
  SELECT w.revision, w.created_by INTO cur, owner FROM public.tessera_workspaces w WHERE w.id = _workspace_id FOR UPDATE;
  IF _recurring IS NULL OR cur IS DISTINCT FROM _expected_revision THEN
    UPDATE public.tessera_recurring_runs r SET attempts = r.attempts + 1, last_error = coalesce(_error, 'revision_changed'),
      status = CASE WHEN r.attempts + 1 >= 3 THEN 'failed' ELSE 'pending' END, updated_at = now() WHERE r.id = run.id;
    RETURN CASE WHEN _recurring IS NULL THEN 'failed' ELSE 'conflict' END;
  END IF;
  UPDATE public.tessera_workspaces w SET snapshot = jsonb_set(w.snapshot, '{recurring}', _recurring), revision = w.revision + 1, updated_at = now() WHERE w.id = _workspace_id;
  INSERT INTO public.tessera_recurring_proposals(workspace_id, kind, dedupe_key, title, payload, created_by)
  SELECT _workspace_id, p->>'kind', p->>'dedupe_key', left(p->>'title', 200), p->'payload', owner FROM jsonb_array_elements(coalesce(_proposals, '[]'::jsonb)) p
  ON CONFLICT (workspace_id, dedupe_key) DO NOTHING;
  GET DIAGNOSTICS added = ROW_COUNT;
  UPDATE public.tessera_recurring_runs r SET status = 'done', attempts = r.attempts + 1, last_error = NULL, proposals_added = added, updated_at = now() WHERE r.id = run.id;
  RETURN 'applied';
END $$;

REVOKE ALL ON FUNCTION public.tessera_take_lease(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tessera_release_lease(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tessera_apply_recurring_run(uuid, integer, text, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tessera_take_lease(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.tessera_release_lease(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.tessera_apply_recurring_run(uuid, integer, text, jsonb, jsonb, text) TO service_role;