import { useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { Paperclip } from 'lucide-react'
import { openAttachment } from '@/lib/tessera/cloud/attachments.functions'
import { isCloudKey } from '@/lib/tessera/cloud/snapshot'
import { useT } from '@/lib/tessera/store'

/** Opens a privately stored plan attachment through a short-lived link created after access checks. */
export function AttachmentLink({ path, name }: { path: string; name: string }) {
  const workspaceId = useT(s => s.workspaceId)
  const open = useServerFn(openAttachment)
  const [state, setState] = useState<{ busy: boolean; error: string }>({ busy: false, error: '' })
  if (!isCloudKey(workspaceId)) return null
  const click = async () => {
    // Open the tab synchronously so pop-up blockers allow it, then point it at the signed link.
    const tab = window.open('', '_blank')
    setState({ busy: true, error: '' })
    try {
      const { url } = await open({ data: { workspaceId: workspaceId.slice(6), path } })
      if (tab) { tab.opener = null; tab.location.href = url } else window.location.assign(url)
      setState({ busy: false, error: '' })
    } catch (e) {
      tab?.close()
      setState({ busy: false, error: e instanceof Error ? e.message : 'Could not open the attachment.' })
    }
  }
  return <span className="mt-1 inline-flex flex-wrap items-center gap-2">
    <button type="button" onClick={() => void click()} disabled={state.busy} aria-label={`Open attachment ${name}`}
      className="inline-flex items-center gap-1 rounded-md text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
      <Paperclip size={12} aria-hidden />{state.busy ? 'Opening…' : 'Open attachment'}
    </button>
    {state.error && <span role="alert" className="text-xs text-destructive">{state.error}</span>}
  </span>
}
