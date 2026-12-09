import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Github } from "lucide-react"
import { toast } from "sonner"
import { CompassLoader, PagePlaceholder, WaitCard, WAIT_STEPS } from "@/components/atlas/compass-loader"
import { LogbookIcon } from "@/components/atlas/map-icons"
import { cn } from "@/lib/utils"
import { apiClient } from "@/lib/api"

export const Route = createFileRoute("/_app/github")({
  head: () => ({
    meta: [
      { title: "Connect GitHub - CareerAtlas" },
      { name: "description", content: "Pick the repositories CareerAtlas reads to match your code to skills." },
    ],
  }),
  component: GithubConnectPage,
})

const MAX_REPOS = 10

function GithubConnectPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [selectedRepos, setSelectedRepos] = useState<string[]>([])

  // 1. Check status
  const { data: statusData, isLoading: statusLoading } = useQuery({
    queryKey: ["github-status"],
    queryFn: () => apiClient.get("/api/github/status").then(r => r.data),
  })

  // 2. If connected, fetch repos
  const { data: reposData, isLoading: reposLoading } = useQuery({
    queryKey: ["github-repos"],
    queryFn: () => apiClient.get("/api/github/repos").then(r => r.data),
    enabled: !!statusData?.connected,
  })

  // 3. Analyze mutation
  const analyzeMutation = useMutation({
    mutationFn: (repos: string[]) => apiClient.post("/api/github/analyze", { repos }).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["github-insights"] })
      navigate({ to: "/github-insights" })
    },
    onError: (err: any) => toast.error("Repository analysis failed", { description: err?.message }),
  })

  const handleConnect = () => {
    // Initiate OAuth flow.
    // CATRK-6: least privilege within OAuth App limits. `repo` is the narrowest
    // scope that can still READ private repos (OAuth Apps have no read-only-private
    // scope — that needs a GitHub App: Contents:read + Metadata:read). Dropped the
    // redundant `read:user` (we only read the login, which any token returns).
    const clientId = import.meta.env.VITE_GITHUB_CLIENT_ID
    const redirectUri = window.location.origin + "/github/callback"
    // CSRF protection: random state round-trips through GitHub and is verified in
    // the callback before the code is exchanged, so an attacker can't trick a
    // victim into linking an account they didn't initiate.
    const state = crypto.randomUUID()
    sessionStorage.setItem("gh_oauth_state", state)
    window.location.href = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=repo&state=${state}`
  }

  const handleToggleRepo = (repoName: string) => {
    setSelectedRepos(prev =>
      prev.includes(repoName) ? prev.filter(r => r !== repoName) : [...prev, repoName]
    )
  }

  if (statusLoading) {
    return <PagePlaceholder cards={1} />
  }

  if (!statusData?.connected) {
    return (
      <div className="paper mx-auto max-w-2xl space-y-5 p-8 text-center sm:p-10">
        <p className="font-spine text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Ship's logbook</p>
        <LogbookIcon className="mx-auto h-14 w-14 text-primary" />
        <h1 className="font-display text-3xl font-bold tracking-tight">Connect GitHub</h1>
        <p className="mx-auto max-w-md text-muted-foreground">
          We read the repositories you choose and match your code to skills, so your profile shows what you've actually built.
        </p>
        <Button onClick={handleConnect} className="rounded-full bg-coral text-coral-foreground shadow-warm hover:bg-coral/90">
          <Github className="mr-2 h-4 w-4" /> Continue with GitHub
        </Button>
      </div>
    )
  }

  const repos: any[] = reposData?.repos ?? []
  const full = selectedRepos.length >= MAX_REPOS

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          <LogbookIcon className="h-9 w-9 text-primary" /> Select repositories
        </h1>
        <p className="mt-2 text-muted-foreground">
          {reposLoading
            ? "Looking up the repositories you own or contributed to."
            : `We found ${repos.length} repositories you own or contributed to. Pick up to ${MAX_REPOS} for a closer look.`}
        </p>
      </div>

      {analyzeMutation.isPending ? (
        <WaitCard steps={WAIT_STEPS.github} note="This can take a minute or two for larger repositories." />
      ) : reposLoading ? (
        <CompassLoader label="Fetching your repositories…" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y divide-border/60">
              {repos.map((repo) => {
                const checked = selectedRepos.includes(repo.name)
                return (
                  <li key={repo.name}>
                    <label
                      htmlFor={`repo-${repo.name}`}
                      className={cn(
                        "flex cursor-pointer items-start gap-4 p-4 transition-colors hover:bg-gold/10",
                        checked && "bg-coral/[0.06]",
                        !checked && full && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <Checkbox
                        id={`repo-${repo.name}`}
                        checked={checked}
                        disabled={!checked && full}
                        onCheckedChange={() => handleToggleRepo(repo.name)}
                        className="mt-1"
                      />
                      <span className="min-w-0 flex-1 space-y-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-semibold">{repo.name}</span>
                          <span className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
                            repo.isOwner ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                          )}>
                            {repo.isOwner ? "Owner" : "Contributor"}
                          </span>
                        </span>
                        <span className="line-clamp-1 block text-sm text-muted-foreground">{repo.description || "No description"}</span>
                        <span className="flex items-center gap-4 text-xs text-muted-foreground">
                          {repo.primaryLanguage && <span>{repo.primaryLanguage}</span>}
                          <span aria-label={`${repo.stargazerCount} stars`}>★ {repo.stargazerCount}</span>
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
              {repos.length === 0 && (
                <li className="p-8 text-center text-sm text-muted-foreground">No repositories found on this GitHub account.</li>
              )}
            </ul>
          </CardContent>
          <CardFooter className="flex items-center justify-between border-t border-border/60 p-4">
            <span className="text-sm text-muted-foreground">{selectedRepos.length} of {MAX_REPOS} selected</span>
            <Button
              onClick={() => analyzeMutation.mutate(selectedRepos)}
              disabled={selectedRepos.length === 0}
              className="rounded-full bg-coral text-coral-foreground hover:bg-coral/90"
            >
              Analyze selected
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  )
}
