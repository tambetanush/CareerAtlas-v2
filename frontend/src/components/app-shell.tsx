import { Fragment } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, User, Map, Briefcase, Target, Github, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/auth-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SpineBar, SpineBand, giltAction } from "@/components/atlas/spine-bar";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/profile", label: "Profile", icon: User },
  { to: "/roadmap", label: "Roadmap", icon: Map },
  { to: "/gaps", label: "Gaps", icon: Target },
  { to: "/jobs", label: "Jobs", icon: Briefcase },
  { to: "/github-insights", label: "GitHub", icon: Github },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const targetingRole =
    typeof window !== "undefined"
      ? window.localStorage.getItem("careeratlas:selected_role_title")
      : null;
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) || user?.email || "User";
  const initial = displayName.charAt(0).toUpperCase();

  const isActive = (to: string) => location.pathname === to || location.pathname.startsWith(to + "/");

  const handleSignOut = async () => {
    try {
      await signOut();
    } finally {
      navigate({ to: "/" });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-warm">
      <SpineBar
        below={
          /* Mobile: the nav stays on the spine, as a second row of gilt tabs. */
          <nav className="border-t border-gold/30 lg:hidden" aria-label="Main">
            <div className="flex items-center justify-between gap-1 overflow-x-auto px-2 py-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={isActive(item.to) ? "page" : undefined}
                    className={cn(
                      "gilt flex min-w-[3.25rem] flex-col items-center gap-0.5 rounded-[2px] px-1.5 py-1 text-[9px] uppercase tracking-[0.12em]",
                      isActive(item.to) ? "bg-gold/15 ring-1 ring-gold/60" : "opacity-75",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        }
      >
          <nav className="hidden items-center gap-2 lg:flex" aria-label="Main">
            <SpineBand />
            {navItems.map((item) => (
              <Fragment key={item.to}>
                <Link
                  to={item.to}
                  aria-current={isActive(item.to) ? "page" : undefined}
                  className={cn(
                    giltAction,
                    isActive(item.to)
                      ? "bg-gold/15 text-[oklch(0.9_0.12_88)] ring-1 ring-gold/60"
                      : "opacity-80 hover:bg-white/5 hover:opacity-100",
                  )}
                >
                  {item.label}
                </Link>
                <SpineBand />
              </Fragment>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {targetingRole && (
              <div className="gilt hidden max-w-[12rem] items-center gap-1.5 truncate text-[11px] uppercase tracking-[0.14em] 2xl:flex">
                <span className="opacity-70">Bound for</span>
                <span className="truncate font-bold">{targetingRole}</span>
              </div>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger
                className="grid h-10 w-10 place-items-center rounded-full bg-coral font-spine text-base font-bold text-[oklch(0.9_0.05_60)] shadow-[inset_0_2px_3px_rgba(255,255,255,0.25),inset_0_-3px_4px_rgba(0,0,0,0.4),0_2px_4px_rgba(0,0,0,0.5)] outline-none ring-2 ring-[oklch(0.38_0.14_28)] transition-transform duration-200 hover:scale-105 active:scale-95 focus-visible:ring-gold"
                aria-label="Account menu"
              >
                {initial}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
                  {displayName}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile" className="cursor-pointer">
                    <User className="mr-2 h-4 w-4" /> Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="cursor-pointer text-coral focus:text-coral"
                >
                  <LogOut className="mr-2 h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
      </SpineBar>

      <main className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6">{children}</main>
    </div>
  );
}
