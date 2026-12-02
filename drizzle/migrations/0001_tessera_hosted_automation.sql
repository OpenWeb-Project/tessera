ALTER TABLE public.tessera_workspaces ADD COLUMN IF NOT EXISTS import_key text;
CREATE UNIQUE INDEX IF NOT EXISTS tessera_workspaces_import_key_uidx ON public.tessera_workspaces(created_by, import_key) WHERE import_key IS NOT NULL;

CREATE OR REPLACE FUNCTION public.tessera_import_workspace(_import_key text, _native_id text, _name text, _snapshot jsonb)
RETURNS public.tessera_workspaces LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); row public.tessera_workspaces;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000'; END IF;
  IF length(coalesce(_import_key, '')) < 8 OR length(_import_key) > 200 THEN RAISE EXCEPTION 'invalid_import_key'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(uid::text || ':' || _import_key));
  SELECT * INTO row FROM public.tessera_workspaces w WHERE w.created_by = uid AND w.import_key = _import_key;
  IF FOUND THEN RETURN row; END IF;
  row := public.tessera_create_workspace(_native_id, _name, _snapshot);
  UPDATE public.tessera_workspaces w SET import_key = _import_key WHERE w.id = row.id RETURNING * INTO row;
  RETURN row;
END $$;

CREATE TABLE public.tessera_publish_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.tessera_workspaces(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('documents', 'work', 'plan', 'recurring')),
  revision_before integer NOT NULL,
  revision_after integer NOT NULL,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, idempotency_key)
);
GRANT SELECT ON public.tessera_publish_receipts TO authenticated;
GRANT ALL ON public.tessera_publish_receipts TO service_role;
ALTER TABLE public.tessera_publish_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read receipts" ON public.tessera_publish_receipts FOR SELECT TO authenticated USING (public.tessera_is_member(workspace_id));

-- Atomic publish: the snapshot write, revision bump and receipt commit together or not at all.
CREATE OR REPLACE FUNCTION public.tessera_publish(_workspace_id uuid, _expected_revision integer, _idempotency_key text, _kind text, _snapshot jsonb, _result jsonb)
RETURNS TABLE(status text, revision integer, receipt jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); cur integer; r public.tessera_publish_receipts;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000'; END IF;
  IF NOT public.tessera_is_member(_workspace_id) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF length(coalesce(_idempotency_key, '')) < 8 THEN RAISE EXCEPTION 'invalid_idempotency_key'; END IF;
  IF jsonb_typeof(_snapshot) <> 'object' OR jsonb_typeof(_snapshot->'issues') <> 'array' OR jsonb_typeof(_snapshot->'pages') <> 'array' THEN RAISE EXCEPTION 'invalid_snapshot'; END IF;
  SELECT w.revision INTO cur FROM public.tessera_workspaces w WHERE w.id = _workspace_id FOR UPDATE;
  SELECT * INTO r FROM public.tessera_publish_receipts p WHERE p.workspace_id = _workspace_id AND p.idempotency_key = _idempotency_key;
  IF FOUND THEN RETURN QUERY SELECT 'duplicate'::text, cur, to_jsonb(r); RETURN; END IF;
  IF cur IS DISTINCT FROM _expected_revision THEN RETURN QUERY SELECT 'conflict'::text, cur, NULL::jsonb; RETURN; END IF;
  UPDATE public.tessera_workspaces w SET snapshot = _snapshot, revision = w.revision + 1, updated_by = uid, updated_at = now() WHERE w.id = _workspace_id;
  INSERT INTO public.tessera_publish_receipts(workspace_id, idempotency_key, kind, revision_before, revision_after, result, created_by)
  VALUES (_workspace_id, _idempotency_key, _kind, cur, cur + 1, coalesce(_result, '{}'::jsonb), uid) RETURNING * INTO r;
  RETURN QUERY SELECT 'published'::text, cur + 1, to_jsonb(r);
END $$;

CREATE TABLE public.tessera_recurring_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.tessera_workspaces(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('triage', 'summary', 'roadmap')),
  dedupe_key text NOT NULL,
  title text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'dismissed')),
  created_by uuid NOT NULL,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, dedupe_key)
);
GRANT SELECT, INSERT, UPDATE ON public.tessera_recurring_proposals TO authenticated;
GRANT ALL ON public.tessera_recurring_proposals TO service_role;
ALTER TABLE public.tessera_recurring_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read proposals" ON public.tessera_recurring_proposals FOR SELECT TO authenticated USING (public.tessera_is_member(workspace_id));
CREATE POLICY "Members add proposals" ON public.tessera_recurring_proposals FOR INSERT TO authenticated WITH CHECK (public.tessera_is_member(workspace_id) AND created_by = auth.uid() AND status = 'pending');
CREATE POLICY "Members decide proposals" ON public.tessera_recurring_proposals FOR UPDATE TO authenticated USING (public.tessera_is_member(workspace_id) AND status = 'pending') WITH CHECK (public.tessera_is_member(workspace_id) AND decided_by = auth.uid());

REVOKE ALL ON FUNCTION public.tessera_import_workspace(text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.tessera_publish(uuid, integer, text, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tessera_import_workspace(text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tessera_publish(uuid, integer, text, text, jsonb, jsonb) TO authenticated;

CREATE POLICY "Members read workspace files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'tessera-files' AND public.tessera_is_member(((storage.foldername(name))[1])::uuid));
CREATE POLICY "Members upload workspace files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'tessera-files' AND public.tessera_is_member(((storage.foldername(name))[1])::uuid));
CREATE POLICY "Members delete workspace files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'tessera-files' AND public.tessera_is_member(((storage.foldername(name))[1])::uuid));