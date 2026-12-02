DROP POLICY IF EXISTS "Members decide proposals" ON public.tessera_recurring_proposals;
REVOKE UPDATE ON public.tessera_recurring_proposals FROM authenticated;

-- Proposal decisions are copied from the workspace's committed snapshot (written only via revision-checked saves/publishes), never from caller input.
CREATE OR REPLACE FUNCTION public.tessera_sync_proposal_decisions(_workspace_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE changed integer;
BEGIN
  IF NOT public.tessera_is_member(_workspace_id) THEN RAISE EXCEPTION 'not a member'; END IF;
  UPDATE public.tessera_recurring_proposals p
  SET status = CASE WHEN s->>'review' = 'applied' THEN 'approved' ELSE 'dismissed' END,
      decided_by = auth.uid(), decided_at = now()
  FROM public.tessera_workspaces w,
       jsonb_array_elements(coalesce(w.snapshot->'recurring'->'suggestions', '[]'::jsonb)) s
  WHERE w.id = _workspace_id AND p.workspace_id = w.id AND p.status = 'pending'
    AND p.payload->>'id' = s->>'id' AND coalesce(s->>'review', 'pending') <> 'pending';
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed;
END $$;
REVOKE ALL ON FUNCTION public.tessera_sync_proposal_decisions(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tessera_sync_proposal_decisions(uuid) TO authenticated;