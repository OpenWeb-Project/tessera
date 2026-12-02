import { RichEditor as NativeEditor } from '../RichEditor'
export function RichEditor({ content, editable, className }: { content: string; editable: boolean; className?: string }) {
  return <div className={className}><NativeEditor html={content} docKey={content} readOnly={!editable} onChange={() => {}} variant="compact" /></div>
}