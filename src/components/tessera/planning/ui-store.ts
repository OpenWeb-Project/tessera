import { create } from 'zustand'
import { toast } from 'sonner'
interface Confirmation { title: string; message: string; confirmLabel?: string | undefined; resolve: (accepted: boolean) => void }
export const useUI = create<{
  confirmation: Confirmation | null
  confirm: (options: Omit<Confirmation, 'resolve'>) => Promise<boolean>
  resolveConfirmation: (accepted: boolean) => void
  showToast: (text: string) => void
}>((set, get) => ({
  confirmation: null,
  confirm: options => new Promise(resolve => { get().confirmation?.resolve(false); set({ confirmation: { ...options, resolve } }) }),
  resolveConfirmation: accepted => { get().confirmation?.resolve(accepted); set({ confirmation: null }) },
  showToast: text => { toast(text) },
}))