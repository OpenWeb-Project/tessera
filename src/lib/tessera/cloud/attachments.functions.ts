import { createServerFn } from '@tanstack/react-start'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const ATTACHMENT_LINK_SECONDS = 60

/** Returns a 60-second link to a plan attachment, only for members of the workspace that references it. */
export const openAttachment = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { workspaceId: string; path: string }) => {
    if (!UUID.test(input.workspaceId) || typeof input.path !== 'string' || input.path.length > 300 || input.path.includes('..')) throw new Error('Invalid attachment request.')
    if (!input.path.startsWith(`${input.workspaceId}/`)) throw new Error('This attachment does not belong to the workspace.')
    return input
  })
  .handler(async ({ data, context }) => {
    // RLS: the row is only readable by members of this workspace.
    const { data: row } = await context.supabase.from('tessera_workspaces').select('snapshot').eq('id', data.workspaceId).maybeSingle()
    if (!row) throw new Error('You do not have access to this workspace.')
    if (!JSON.stringify(row.snapshot).includes(JSON.stringify(data.path))) throw new Error('This attachment is no longer part of a plan in this workspace.')
    // Storage policies check membership again for the signed link.
    const { data: link, error } = await context.supabase.storage.from('tessera-files').createSignedUrl(data.path, ATTACHMENT_LINK_SECONDS)
    if (error || !link) throw new Error('You do not have access to this attachment.')
    return { url: link.signedUrl, expiresIn: ATTACHMENT_LINK_SECONDS }
  })
