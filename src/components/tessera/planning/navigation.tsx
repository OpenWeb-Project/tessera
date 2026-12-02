import { Link as RouterLink, useNavigate as useRouterNavigate, useRouterState } from '@tanstack/react-router'
import { useCallback, type ReactNode } from 'react'
// Reference links resolve to existing typed routes; no alternate router or raw app navigation.
export function Link({ to, state, children, ...props }: { to: string; state?: { sourceId: string }; children?: ReactNode; className?: string; title?: string }) {
  const url = new URL(to, 'https://tessera.invalid')
  const parts = url.pathname.split('/').filter(Boolean)
  if (parts[0] === 'issue' && parts[1]) return <RouterLink to="/issue/$key" params={{ key: parts[1] }} {...props}>{children}</RouterLink>
  if (parts[0] === 's' && parts[1] && parts[2]) return <RouterLink to="/s/$key/$pageId" params={{ key: parts[1], pageId: parts[2] }} {...props}>{children}</RouterLink>
  if (parts[0] === 'p' && parts[1] && parts[2] === 'timeline') return <RouterLink to="/p/$key/timeline" params={{ key: parts[1] }} {...props}>{children}</RouterLink>
  if (parts[0] === 'p' && parts[1]) return <RouterLink to="/p/$key/backlog" params={{ key: parts[1] }} {...props}>{children}</RouterLink>
  if (url.pathname === '/automation/sources') return <RouterLink to="/automation/sources" search={{ source: url.searchParams.get('source') ?? undefined }} {...props}>{children}</RouterLink>
  if (url.pathname === '/automation/recurring') return <RouterLink to="/automation/recurring" {...props}>{children}</RouterLink>
  return <RouterLink to="/automation" search={{ source: state?.sourceId }} {...props}>{children}</RouterLink>
}
export function useLocation() {
  return useRouterState({ select: router => ({ pathname: router.location.pathname, state: { sourceId: new URLSearchParams(router.location.searchStr).get('source') ?? undefined } }) })
}
export function useNavigate() {
  const navigate = useRouterNavigate()
  return useCallback((_pathname: string, options?: { replace: boolean; state: null }) => { void navigate({ to: '/automation', search: { source: undefined }, replace: options?.replace ?? false }) }, [navigate])
}