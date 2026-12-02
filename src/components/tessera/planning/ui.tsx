import { cloneElement, isValidElement, type ButtonHTMLAttributes, type ReactNode, useId } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Avatar as NativeAvatar, PriorityIcon, StatusPill as NativeStatusPill, TypeIcon } from '../primitives'
import { useUI } from './ui-store'
import { cn } from '@/lib/utils'
import type { User, Status } from '@/lib/tessera/planning/types'
export { PriorityIcon, TypeIcon }
export function StatusPill({ status }: { status?: Status | undefined }) { return status ? <NativeStatusPill name={status.name} category={status.category} /> : null }
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'ghost' | 'danger' | undefined; size?: 'sm' | 'md' | undefined; icon?: ReactNode }
export function Btn({ variant = 'outline', size = 'sm', icon, className, children, ...props }: BtnProps) {
  return <Button type="button" variant={variant === 'primary' ? 'default' : variant === 'danger' ? 'destructive' : variant} className={cn('h-7 gap-1.5 px-2 py-0 text-xs shadow-none', size === 'md' && 'h-8', className)} {...props}>{icon}{children}</Button>
}
export function IconBtn({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <Button type="button" variant="ghost" aria-label={label} title={label} className={cn('size-7 shrink-0 p-0 text-muted-foreground', className)} {...props} />
}
export function Field({ label, hint, children }: { label: string; hint?: string | undefined; children: ReactNode }) {
  const id = useId()
  const control = isValidElement<{ 'aria-label'?: string; 'aria-describedby'?: string | undefined }>(children) ? cloneElement(children, { 'aria-label': label, 'aria-describedby': hint ? id : undefined }) : children
  return <label className="block min-w-0 space-y-1 text-xs"><span className="block font-medium">{label}</span>{control}{hint && <span id={id} className="block text-muted-foreground">{hint}</span>}</label>
}
export function Empty({ title, hint }: { title: string; hint?: string | undefined }) {
  return <div className="px-4 py-8 text-center"><p className="text-sm font-medium">{title}</p>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</div>
}
export function Modal({ open, onClose, title, children, footer, width = 560 }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; width?: number }) {
  return <Dialog open={open} onOpenChange={value => { if (!value) onClose() }}><DialogContent aria-describedby={undefined} className={cn('flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-lg p-0', width <= 520 ? 'sm:max-w-lg' : 'sm:max-w-xl')}><DialogHeader className="border-b px-4 py-3"><DialogTitle className="text-sm">{title}</DialogTitle></DialogHeader><div className="min-h-0 overflow-y-auto p-4">{children}</div>{footer && <div className="flex flex-wrap justify-end gap-2 border-t px-4 py-3">{footer}</div>}</DialogContent></Dialog>
}
export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' }) {
  return <span className={cn('rounded px-1.5 py-0.5 text-xs', tone === 'accent' ? 'bg-primary-soft text-primary' : 'bg-muted text-muted-foreground')}>{children}</span>
}
export function Avatar({ user, size = 24 }: { user?: User | undefined; size?: number }) { return <NativeAvatar userId={user?.id} size={size} /> }
export function PlanningConfirmation() {
  const confirmation = useUI(state => state.confirmation)
  if (!confirmation) return null
  return <Modal open title={confirmation.title} onClose={() => useUI.getState().resolveConfirmation(false)} footer={<><Btn onClick={() => useUI.getState().resolveConfirmation(false)}>Cancel</Btn><Btn variant="danger" onClick={() => useUI.getState().resolveConfirmation(true)}>{confirmation.confirmLabel ?? 'Confirm'}</Btn></>}><p className="text-sm">{confirmation.message}</p></Modal>
}