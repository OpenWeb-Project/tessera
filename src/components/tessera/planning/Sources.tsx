import { useMemo, useRef, useState } from 'react'
import { useSearch } from '@tanstack/react-router'
import { ArrowLeft, ArrowUpRight, FileText, Plus, Search, Upload } from 'lucide-react'
import { Link } from './navigation'
import { Btn, Empty, Field, Modal } from './ui'
import { useUI } from './ui-store'
import { useStore } from '@/lib/tessera/planning/adapter'
import { sourceLink } from '@/lib/tessera/planning/automation'
import { maxLibraryText, normalizeSource, searchLibrary, slackishCopy, sourceExcerpt, sourceLabels, sourceTypes, type ImportedSource, type SourceType } from '@/lib/tessera/planning/sources'

function SourcePreview({ item }: { item: ImportedSource }) {
  const url = sourceLink(item.url)
  return <div className="p-4"><div className="flex items-start gap-2"><FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div className="min-w-0"><h3 className="break-words text-sm font-medium">{item.name}</h3><p className="text-xs text-muted-foreground">{sourceLabels[item.provider]}{item.detail && ` · ${item.detail}`}</p></div></div><div className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md border bg-muted p-3 text-sm">{item.text}</div>{item.truncated && <p className="mt-2 text-xs text-warning">First {maxLibraryText.toLocaleString()} characters retained.</p>}{url && <a href={url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 break-all text-xs text-primary">Open original <ArrowUpRight className="size-3" /></a>}</div>
}
function SourceImport({ workspaceId, close, saved }: { workspaceId: string; close: () => void; saved: () => void }) {
  const [provider, setProvider] = useState<SourceType>('document')
  const [mode, setMode] = useState<'text' | 'slackish'>('text')
  const [title, setTitle] = useState('')
  const [link, setLink] = useState('')
  const [value, setValue] = useState('')
  const [preview, setPreview] = useState<ImportedSource>()
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  async function run(action: () => void | Promise<void>) { if (working) return; setWorking(true); setError(''); try { await action() } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not read this source.') } finally { setWorking(false) } }
  function review() {
    if (mode === 'slackish') { const source = slackishCopy(value); if (!source) throw new Error('Paste valid Slackish copied-source JSON, or choose Paste text.'); setPreview(source); return }
    const url = sourceLink(link.trim())
    if (link.trim() && !url) throw new Error('Enter an HTTP or HTTPS source link.')
    setPreview(normalizeSource({ provider, name: title, text: value, url, key: url || `pasted:${title.trim().toLowerCase()}:${value.trim().slice(0, 360)}`, detail: 'Manual text import' }))
  }
  return <Modal open title="Import source" onClose={close} width={600} footer={<><Btn onClick={close}>Cancel</Btn>{preview ? <><Btn onClick={() => setPreview(undefined)}>Back</Btn><Btn variant="primary" disabled={working} onClick={() => void run(() => { useStore.getState().importSource(workspaceId, preview); saved() })}>Save to sources</Btn></> : <Btn variant="primary" disabled={working || !value.trim() || (mode === 'text' && !title.trim())} onClick={() => void run(review)}>Preview source</Btn>}</>}>
    {preview ? <SourcePreview item={preview} /> : <div className="space-y-3">
      <Field label="Source"><select className="field" value={provider} onChange={event => { setProvider(event.target.value as SourceType); setMode('text'); setError('') }}>{sourceTypes.map(type => <option key={type} value={type}>{sourceLabels[type]}</option>)}</select></Field>
      <p className="text-xs text-muted-foreground">Remote Parallax, Gmail and Google Docs connections are unavailable on the web. Paste or upload a text snapshot.</p>
      {provider === 'slackish' && <div className="flex gap-1" aria-label="Import format"><Btn variant={mode === 'text' ? 'primary' : 'outline'} aria-pressed={mode === 'text'} onClick={() => setMode('text')}>Paste text</Btn><Btn variant={mode === 'slackish' ? 'primary' : 'outline'} aria-pressed={mode === 'slackish'} onClick={() => setMode('slackish')}>Copied-source JSON</Btn></div>}
      {mode === 'text' && <><Field label="Title"><input className="field" maxLength={180} value={title} onChange={event => setTitle(event.target.value)} /></Field><Field label="Source link (optional)"><input className="field" maxLength={1600} value={link} onChange={event => setLink(event.target.value)} /></Field></>}
      <Field label={mode === 'slackish' ? 'Copied Slackish message' : 'Source text'}><textarea className="field min-h-40 resize-y" rows={8} maxLength={mode === 'slackish' ? 65000 : 150000} value={value} onChange={event => setValue(event.target.value)} /></Field>
      <input ref={input} type="file" hidden accept=".txt,.md,.markdown,.csv,.tsv,.json,.log" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; void run(async () => { if (file.size > 150000 || !/\.(txt|md|markdown|csv|tsv|json|log)$/i.test(file.name)) throw new Error('Choose a text file up to 150 KB.'); const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()).trim(); if (!text || text.includes('\0')) throw new Error('This file is empty or contains binary data.'); setValue(text); if (!title) setTitle(file.name.replace(/\.[^.]+$/, '')) }) }} />
      <Btn icon={<Upload className="size-3.5" />} disabled={working} onClick={() => input.current?.click()}>Upload text file</Btn>
    </div>}{error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
  </Modal>
}
export function SourcesPage() {
  const params = useSearch({ from: '/automation/sources' })
  const library = useStore(state => state.library)
  const workspaceId = useStore(state => state.activeWorkspaceId)
  const workspaceName = useStore(state => state.workspaces.find(ws => ws.id === workspaceId)?.name)
  const published = useStore(state => !!state.automation?.published)
  const [query, setQuery] = useState('')
  const [provider, setProvider] = useState<SourceType>()
  const [selectedId, setSelectedId] = useState(params.source ?? '')
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')
  const results = useMemo(() => searchLibrary(library, query, provider), [library, query, provider])
  const item = results.find(source => source.id === selectedId) ?? results[0]
  async function remove(id: string, name: string) {
    if (!await useUI.getState().confirm({ title: 'Remove this source?', message: `Remove “${name}” from this workspace’s library. Plans and records that used it retain their copies.`, confirmLabel: 'Remove source' })) return
    try { useStore.getState().removeSource(workspaceId, id); setSelectedId(''); setError('') } catch (failure) { setError((failure as Error).message) }
  }
  return <div className="mx-auto max-w-[1380px] p-4 md:p-6"><div className="mb-4 flex items-end justify-between gap-2"><div><Link to="/automation" className="inline-flex items-center gap-1 text-xs text-muted-foreground"><ArrowLeft className="size-3" />Automation</Link><h1 className="text-xl font-medium">Sources</h1><p className="text-xs text-muted-foreground">{workspaceName}</p></div><Btn variant="primary" icon={<Plus className="size-3.5" />} onClick={() => setImporting(true)}>Import source</Btn></div>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"><section aria-label="Search sources" className="min-w-0"><div className="flex flex-wrap gap-2 border-b p-3"><div className="relative min-w-32 flex-1"><Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /><input aria-label="Search sources" type="search" className="field pl-7" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search titles and contents" /></div><select aria-label="Filter by source" className="field w-auto" value={provider ?? ''} onChange={event => setProvider((event.target.value || undefined) as SourceType | undefined)}><option value="">All sources</option>{sourceTypes.map(type => <option key={type} value={type}>{sourceLabels[type]}</option>)}</select></div>{results.length ? <ul className="max-h-[65vh] divide-y overflow-auto">{results.map(source => <li key={source.id}><Btn variant="ghost" aria-pressed={item?.id === source.id} className={`block h-auto w-full whitespace-normal px-3 py-3 text-left ${item?.id === source.id ? 'bg-nav-active' : ''}`} onClick={() => setSelectedId(source.id)}><span className="block break-words text-sm font-medium">{source.name}</span><span className="mt-0.5 block text-xs text-muted-foreground">{sourceLabels[source.provider]}</span><span className="mt-1 block break-words text-xs font-normal text-muted-foreground">{sourceExcerpt(source.text, query)}</span></Btn></li>)}</ul> : <Empty title={library.length ? 'No matching sources' : 'No sources yet'} hint={library.length ? 'Try another search or source type.' : 'Import a message, brief, email thread or document snapshot.'} />}</section>
    {item && <section aria-label="Source details" className="min-w-0"><SourcePreview item={item} /><div className="flex flex-wrap justify-between gap-2 border-t px-4 py-3"><Btn onClick={() => void remove(item.id, item.name)}>Remove source</Btn>{published ? <span className="text-xs text-muted-foreground">Start a new plan to use this source.</span> : <Link to="/automation" state={{ sourceId: item.id }} className="btn btn-primary">Use in plan</Link>}</div></section>}</div>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}{importing && <SourceImport workspaceId={workspaceId} close={() => setImporting(false)} saved={() => { setImporting(false); setSelectedId(useStore.getState().library[0]?.id ?? ''); setQuery(''); setProvider(undefined) }} />}
  </div>
}