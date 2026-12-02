import { sourceLink, type PlanSource } from './automation'

export const sourceTypes = ['slackish', 'parallax', 'gmail', 'document'] as const
export type SourceType = typeof sourceTypes[number]
export const sourceLabels: Record<SourceType, string> = {
  slackish: 'Slackish', parallax: 'Parallax', gmail: 'Email', document: 'Document',
}
export interface ImportedSource {
  provider: SourceType
  key: string
  name: string
  text: string
  url?: string | undefined
  detail?: string | undefined
  truncated?: boolean | undefined
}
export interface LibrarySource extends ImportedSource {
  id: string
  importedAt: string
}
export const maxLibraryText = 24_000
export const maxLibraryEntries = 300

export function normalizeSource(source: ImportedSource): ImportedSource {
  if (!sourceTypes.includes(source.provider)) throw new Error('Choose a supported source.')
  const key = source.key.trim().slice(0, 1600)
  const name = source.name.trim().slice(0, 180)
  const text = source.text.trim()
  const url = sourceLink(source.url)
  if (!key || !name || !text || text.includes('\0')) throw new Error('Add a title and readable text.')
  if (source.url && !url) throw new Error('Use an HTTP or HTTPS source link.')
  return {
    provider: source.provider, key, name, text: text.slice(0, maxLibraryText), url,
    detail: source.detail?.trim().slice(0, 300), truncated: source.truncated || text.length > maxLibraryText,
  }
}

export function slackishCopy(value: string) {
  try {
    const item = JSON.parse(value)
    if (item.format !== 'slackish-source-v1' || typeof item.url !== 'string' || typeof item.text !== 'string') return undefined
    const url = sourceLink(item.url)
    if (!url || !/^#\/[^/]+\/[^/]+$/.test(new URL(url).hash)) return undefined
    return normalizeSource({
      provider: 'slackish', key: url, url, text: item.text,
      name: typeof item.title === 'string' ? item.title : 'Slackish message',
      detail: typeof item.detail === 'string' ? item.detail : undefined,
    })
  } catch { return undefined }
}

export function searchLibrary(entries: LibrarySource[], query: string, provider?: SourceType) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  return entries.filter(item => {
    if (provider && item.provider !== provider) return false
    const content = [item.name, item.detail, item.text, item.url, sourceLabels[item.provider]].join(' ').toLowerCase()
    return terms.every(term => content.includes(term))
  })
}

export function sourceExcerpt(text: string, query: string) {
  const clean = text.replace(/\s+/g, ' ').trim()
  const queryTerms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const lower = clean.toLowerCase()
  const matches = queryTerms.map(term => lower.indexOf(term)).filter(index => index >= 0)
  const start = matches.length ? Math.max(0, Math.min(...matches) - 45) : 0
  return `${start ? '…' : ''}${clean.slice(start, start + 190)}${clean.length > start + 190 ? '…' : ''}`
}

export function asPlanSource(item: LibrarySource): PlanSource {
  return { id: item.id, name: item.name, text: item.text, kind: 'library', url: item.url }
}
