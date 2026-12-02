import { createFileRoute } from '@tanstack/react-router'

// Demo-only build: there is no server data, so the scheduled worker is switched off.
export const Route = createFileRoute('/api/public/jobs/recurring')({
  server: {
    handlers: {
      POST: async () => Response.json({ error: 'Disabled in the demo build' }, { status: 410 }),
    },
  },
})
