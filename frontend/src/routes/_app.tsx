import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { CompassLoader } from "@/components/atlas/compass-loader";
import { useEffect } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/context/auth-context";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/" });
    }
  }, [loading, user, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <CompassLoader />
      </div>
    );
  }

  if (!user) {
    return null; // redirecting to landing
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
