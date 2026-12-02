import { createFileRoute, redirect } from "@tanstack/react-router";

// Demo-only build: accounts are disabled, so this old address goes to Home.
export const Route = createFileRoute("/onboarding")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
