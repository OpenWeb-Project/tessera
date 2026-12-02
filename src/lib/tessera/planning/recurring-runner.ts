import { A, useT } from '../store'
import { planningData } from './data'
import { routineDue } from './recurring'
export async function withCurrentWorkspace(action: () => void) {
  const run = async () => {
    // Re-read persistent records under a shared tab lock; draft version checks reject stale approvals.
    await useT.persist.rehydrate()
    action()
  }
  if (navigator.locks) await navigator.locks.request('tessera-automation-publish', run)
  else await run()
}
export function startRecurringPlanning() {
  let running = false
  let retryAfter = 0
  const tick = () => {
    if (running || document.hidden || Date.now() < retryAfter) return
    const state = useT.getState(), at = new Date()
    if (!state.hydrated || !Object.entries(state.workspaces).some(([key, ws]) => !key.startsWith('cloud:') && routineDue(planningData(ws), ws.recurring, at))) return
    running = true
    void withCurrentWorkspace(() => A.processRoutines(new Date())).catch(error => {
      retryAfter = Date.now() + 30_000
      console.warn('Tessera could not save recurring planning results.', error)
    }).finally(() => { running = false })
  }
  const timer = window.setInterval(tick, 30_000)
  const schedule = () => { queueMicrotask(tick) }
  window.addEventListener('focus', schedule)
  document.addEventListener('visibilitychange', schedule)
  const unsubscribe = useT.subscribe((state, previous) => { if (state.workspaces !== previous.workspaces && !running) schedule() })
  schedule()
  return () => { window.clearInterval(timer); window.removeEventListener('focus', schedule); document.removeEventListener('visibilitychange', schedule); unsubscribe() }
}