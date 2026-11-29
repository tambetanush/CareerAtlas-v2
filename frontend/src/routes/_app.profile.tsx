import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  Github,
  MapPin,
  Mail,
  ExternalLink,
  Loader2,
  X,
  Plus,
  Pencil,
  Check,
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";

import {
  useEducation,
  useExperience,
  useProfile,
  useSkills,
  useProjects,
  useTargetRoles,
  useUpdateTargetRole,
  useAddSkill,
  useRemoveSkill,
  useUpdateExperience,
} from "@/hooks/queries";
import { NoProfileView } from "@/components/no-profile-view";
import { AiProviderPanel } from "@/components/ai-provider-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/profile")({
  head: () => ({
    meta: [
      { title: "Profile — CareerAtlas" },
      { name: "description", content: "Your extracted profile, skills with evidence, education, projects, and GitHub signal." },
    ],
  }),
  component: Profile,
});

const categoryOrder = [
  "Languages",
  "Frameworks",
  "Data",
  "Cloud & DevOps",
  "Tools",
  "Keywords",
  "Experience",
  "Projects",
  "Soft Skills",
];

const levelStyles: Record<string, string> = {
  advanced: "bg-success/15 text-success border-success/30",
  intermediate: "bg-primary-soft text-primary border-primary/20",
  beginner: "bg-warm/40 text-warm-foreground border-warm/40",
};

function asStringList(value: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (item: unknown) => {
    if (item == null) return;
    if (typeof item === "string") {
      const text = item.trim();
      if (text && !seen.has(text)) {
        seen.add(text);
        out.push(text);
      }
      return;
    }
    if (Array.isArray(item)) {
      item.forEach(push);
      return;
    }
    if (typeof item === "object") {
      const obj = item as Record<string, unknown>;
      for (const key of ["name", "title", "skill", "value", "label", "text"]) {
        push(obj[key]);
      }
      for (const key of ["technologies", "tech", "skills", "keywords", "tags"]) {
        push(obj[key]);
      }
    }
  };
  push(value);
  return out;
}

function normalizeProject(p: any) {
  const title =
    p?.name ||
    p?.title ||
    p?.project_name ||
    p?.label ||
    "Untitled project";
  const technologies = asStringList(
    p?.technologies || p?.tech || p?.skills || p?.keywords || [],
  );
  return {
    ...p,
    name: title,
    title,
    technologies,
    link: p?.link || p?.url || p?.website || null,
  };
}

function Profile() {
  const { data: profile, isLoading: loadingProfile } = useProfile();
  const { data: skills = [], isLoading: loadingSkills } = useSkills();
  const { data: experience = [], isLoading: loadingExperience } = useExperience();
  const { data: education = [], isLoading: loadingEducation } = useEducation();
  const { data: projects = [], isLoading: loadingProjects } = useProjects();
  const { data: roles = [] } = useTargetRoles();
  const { data: githubData } = useQuery({
    queryKey: ["github-insights"],
    queryFn: () => apiClient.get("/api/github/profile").then((r) => r.data),
  });

  const addSkill = useAddSkill();
  const removeSkill = useRemoveSkill();

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editExp, setEditExp] = useState<any | null>(null);
  const [newSkill, setNewSkill] = useState("");

  if (loadingProfile || loadingSkills || loadingExperience || loadingEducation || loadingProjects) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!profile) return <NoProfileView feature="your profile" />;
  const displayName = profile.name || "Candidate";

  const grouped = categoryOrder.map((cat) => ({
    cat,
    skills: skills.filter((s: any) => s.category.toLowerCase() === cat.toLowerCase() || s.category === cat),
  })).filter(g => g.skills.length > 0);

  // UX-5: GitHub skills live in github_skill_evidence (CATRK-10 decoupled them
  // from resume skills). Show CONFIRMED ones here, deduped by name — the same
  // shared ["github-insights"] cache the GitHub page uses, so it stays in sync.
  const githubSkills = Array.from(
    new Set(
      (githubData?.skill_evidence || [])
        .filter((e: any) => e.confirmed)
        .map((e: any) => e.skill),
    ),
  ).map((name) => ({ name }));
  const normalizedProjects = projects.map(normalizeProject);

  const currentRole = roles.find((r: any) => r.id === profile.target_role_id);
  const roleTitle = currentRole?.title || profile.target_role_title || "Not set";

  const handleAddSkill = () => {
    const value = newSkill.trim();
    if (!value) return;
    addSkill.mutate(value, {
      onSuccess: () => {
        toast.success("Skill added", { description: value });
        setNewSkill("");
      },
      onError: (err: any) => toast.error("Could not add skill", { description: err?.message }),
    });
  };

  const handleRemoveSkill = (name: string) => {
    removeSkill.mutate(name, {
      onSuccess: () => toast.success("Skill removed", { description: name }),
      onError: (err: any) => toast.error("Could not remove skill", { description: err?.message }),
    });
  };

  return (
    <motion.div
      className="space-y-8"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* The manifest's cover sheet: who's aboard and where they're bound. */}
      <div className="paper p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b-2 border-double border-foreground/30 pb-3">
          <p className="font-spine text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Ship's manifest</p>
          <p className="font-display text-sm italic text-muted-foreground">Passenger record</p>
        </div>

        <div className="mt-5 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="font-spine text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Passenger</p>
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{displayName}</h1>
            {profile.headline && <p className="mt-1 font-display italic text-muted-foreground">{profile.headline}</p>}

            <dl className="mt-4 max-w-xl space-y-1.5 text-sm">
              {profile.location && <ManifestRow label="Port of origin" icon={MapPin}>{profile.location}</ManifestRow>}
              {profile.email && <ManifestRow label="Correspondence" icon={Mail}>{profile.email}</ManifestRow>}
              {profile.github && <ManifestRow label="Logbook" icon={Github}>{profile.github}</ManifestRow>}
            </dl>
          </div>

          {/* Destination, stamped on by the harbour master. */}
          <div className="flex shrink-0 flex-col items-center gap-2 self-center sm:self-start">
            <div
              className="-rotate-6 rounded-md border-[3px] border-double border-coral/80 px-4 py-2 text-center text-coral [filter:url(#atlas-ink)]"
              aria-label={`Bound for ${roleTitle}`}
            >
              <p className="font-spine text-[10px] uppercase tracking-[0.3em]">Bound for</p>
              <p className="max-w-[14rem] font-display text-lg font-bold uppercase leading-tight">{roleTitle}</p>
            </div>
            <Button size="sm" variant="ghost" className="rounded-full text-xs" onClick={() => setRoleModalOpen(true)}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> Change destination
            </Button>
          </div>
        </div>

        {profile.summary && (
          <p className="mt-6 border-t border-dashed border-foreground/25 pt-4 text-sm leading-relaxed text-muted-foreground">
            {profile.summary}
          </p>
        )}
      </div>

      {/* Skills: the cargo, stowed by hold, each item tagged. */}
      <section className="paper p-6 sm:p-8">
        <SectionHead title="Cargo" note="Skills from your resume and GitHub. Add what's missing, remove what's wrong." />

        <div className="mt-6 space-y-6">
          {grouped.map(({ cat, skills }, i) => (
            <div key={cat}>
              <h3 className="flex items-baseline gap-2 border-b border-foreground/20 pb-1 font-display text-sm font-semibold">
                <span className="font-spine text-[10px] tracking-[0.2em] text-muted-foreground">Hold {ROMAN[i] ?? i + 1}</span>
                {cat}
                <span className="ml-auto font-display text-xs italic text-muted-foreground">{skills.length} items</span>
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {skills.map((s: any) => (
                  <span
                    key={s.name}
                    title={`${s.level} level`}
                    className={cn(
                      // A cargo tag: square-cut card with a punched hole.
                      "relative inline-flex items-center gap-1.5 rounded-sm border py-1 pl-5 pr-1.5 text-xs font-medium",
                      "before:absolute before:left-1.5 before:top-1/2 before:h-1.5 before:w-1.5 before:-translate-y-1/2 before:rounded-full before:border before:border-current before:opacity-60",
                      levelStyles[s.level.toLowerCase()] || levelStyles["intermediate"],
                    )}
                  >
                    {s.name}
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(s.name)}
                      disabled={removeSkill.isPending}
                      aria-label={`Remove ${s.name}`}
                      className="grid h-4 w-4 place-items-center rounded-full opacity-50 transition-opacity hover:bg-background/60 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
          {grouped.length === 0 && <p className="text-muted-foreground text-sm">No skills found.</p>}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-dashed border-foreground/25 pt-4">
          <Input
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddSkill();
              }
            }}
            placeholder="Add a skill…"
            aria-label="Add a skill"
            className="h-9 w-56 rounded-full"
          />
          <Button size="sm" onClick={handleAddSkill} disabled={!newSkill.trim() || addSkill.isPending} className="rounded-full">
            <Plus className="mr-1 h-4 w-4" /> Load aboard
          </Button>
          <span className="ml-auto flex flex-wrap gap-3 text-[11px] text-muted-foreground">
            {(["advanced", "intermediate", "beginner"] as const).map((l) => (
              <span key={l} className="flex items-center gap-1 capitalize">
                <span className={cn("h-2.5 w-2.5 rounded-sm border", levelStyles[l])} /> {l}
              </span>
            ))}
          </span>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Experience: voyages logged, dates in the margin. */}
        <section className="paper p-6 sm:p-8 lg:col-span-2">
          <SectionHead title="Voyages" note="Where you've served." />
          <ol className="mt-4">
            {experience.map((e: any) => (
              <li key={e.id} className="group/exp grid gap-x-5 gap-y-1 border-b border-foreground/15 py-4 last:border-0 sm:grid-cols-[8.5rem_1fr]">
                <p className="font-display text-sm italic text-muted-foreground">
                  {e.start_date} — {e.end_date}
                </p>
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display font-semibold">{e.title || e.role}</h3>
                      <p className="text-sm text-primary">{e.company}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditExp(e)}
                      aria-label={`Edit ${e.title || e.role || "experience"}`}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border opacity-0 transition-opacity hover:bg-muted focus-visible:opacity-100 group-hover/exp:opacity-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {(e.description_bullets || e.bullets || []).map((b: string, i: number) => <li key={i}>{b}</li>)}
                  </ul>
                </div>
              </li>
            ))}
            {experience.length === 0 && <p className="text-sm text-muted-foreground">No experience details found.</p>}
          </ol>
        </section>

        {/* GitHub: skills countersigned by the code itself. */}
        <section className="paper p-6 sm:p-8">
          <SectionHead title="Verified by logbook" note="Skills your GitHub repositories back up." />
          <div className="mt-4 flex flex-wrap gap-2">
            {githubSkills.map((s: any) => (
              <span key={s.name} className="inline-flex items-center gap-1 rounded-sm border border-success/30 bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
                <Check className="h-3 w-3" /> {s.name}
              </span>
            ))}
            {githubSkills.length === 0 && <span className="text-sm text-muted-foreground">Connect GitHub to add skills proven by your code.</span>}
          </div>
          <Button asChild variant="outline" size="sm" className="mt-5 rounded-full">
            <Link to="/github-insights">{githubSkills.length > 0 ? "Open logbook" : "Analyze GitHub"}</Link>
          </Button>
        </section>
      </div>

      {/* Projects: expeditions mounted. */}
      <section className="paper p-6 sm:p-8">
        <SectionHead title="Expeditions" note="Projects you've led." />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {normalizedProjects.map((p: any) => (
            <article key={p.id} className="paper p-5">
              <h3 className="font-display font-semibold">{p.name || p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(p.technologies || p.tech || []).map((t: string) => (
                  <span key={t} className="rounded-sm border border-foreground/15 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{t}</span>
                ))}
              </div>
              {p.link && (
                <a href={p.link} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 font-display text-xs italic text-primary hover:underline">
                  View <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </article>
          ))}
          {projects.length === 0 && <p className="text-sm text-muted-foreground">No projects listed.</p>}
        </div>
      </section>

      {/* Education: training, as ledger lines. */}
      <section className="paper p-6 sm:p-8">
        <SectionHead title="Training" note="Where you learned the ropes." />
        <ul className="mt-4">
          {education.map((ed: any) => (
            <li key={ed.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-foreground/15 py-3 last:border-0">
              <div>
                <p className="font-display font-semibold">{ed.institution || ed.school}</p>
                <p className="text-sm text-muted-foreground">{ed.degree}</p>
              </div>
              <span className="font-display text-sm italic text-muted-foreground">{ed.start_date} — {ed.end_date}</span>
            </li>
          ))}
          {education.length === 0 && <p className="text-sm text-muted-foreground">No education listed.</p>}
        </ul>
      </section>

      <AiProviderPanel />

      <RolePickerDialog
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        roles={roles}
        currentRoleId={profile.target_role_id ?? undefined}
      />
      <ExperienceEditDialog exp={editExp} onClose={() => setEditExp(null)} />
    </motion.div>
  );
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

function SectionHead({ title, note }: { title: string; note: string }) {
  return (
    <div className="border-b-2 border-double border-foreground/25 pb-2">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{note}</p>
    </div>
  );
}

/** One line of the manifest: label, dotted leader, entry. */
function ManifestRow({ label, icon: Icon, children }: { label: string; icon: typeof MapPin; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="flex shrink-0 items-center gap-1.5 font-spine text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        <Icon className="h-3.5 w-3.5 self-center" /> {label}
      </dt>
      <span aria-hidden className="min-w-4 flex-1 border-b border-dotted border-foreground/30" />
      <dd className="min-w-0 truncate font-display">{children}</dd>
    </div>
  );
}

function RolePickerDialog({
  open,
  onClose,
  roles,
  currentRoleId,
}: {
  open: boolean;
  onClose: () => void;
  roles: any[];
  currentRoleId?: string;
}) {
  const mutation = useUpdateTargetRole();

  const pick = (role: any) => {
    if (role.id === currentRoleId) {
      onClose();
      return;
    }
    mutation.mutate(
      { roleId: role.id, roleTitle: role.title },
      {
        onSuccess: () => {
          toast.success("Target role updated", { description: role.title });
          onClose();
        },
        onError: (err: any) => toast.error("Could not change role", { description: err?.message }),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Change target role</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Your roadmap and gaps are saved per role — switch anytime without losing progress.
        </p>
        <div className="mt-2 grid max-h-[55vh] gap-3 overflow-y-auto sm:grid-cols-2">
          {roles.map((r) => {
            const selected = r.id === currentRoleId;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => pick(r)}
                disabled={mutation.isPending}
                className={cn(
                  "paper paper-pick p-4 text-left disabled:opacity-60",
                  selected && "paper-selected",
                )}
              >
                <div className="flex items-start justify-between">
                  <span className="text-xl">{r.emoji}</span>
                  {selected && <Check className="h-4 w-4 text-coral" />}
                </div>
                <h3 className="mt-2 font-display text-sm font-semibold">{r.title}</h3>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{r.blurb}</p>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ExperienceEditDialog({ exp, onClose }: { exp: any | null; onClose: () => void }) {
  return (
    <Dialog open={!!exp} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {exp && <ExperienceEditForm key={exp.id} exp={exp} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function ExperienceEditForm({ exp, onClose }: { exp: any; onClose: () => void }) {
  const [title, setTitle] = useState(exp.title || exp.role || "");
  const [company, setCompany] = useState(exp.company || "");
  const [startDate, setStartDate] = useState(exp.start_date || "");
  const [endDate, setEndDate] = useState(exp.end_date || "");
  const mutation = useUpdateExperience();

  const save = () => {
    mutation.mutate(
      {
        id: exp.id,
        fields: { title, company, start_date: startDate, end_date: endDate },
      },
      {
        onSuccess: () => {
          toast.success("Experience updated");
          onClose();
        },
        onError: (err: any) => toast.error("Could not save", { description: err?.message }),
      },
    );
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit experience</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Title</span>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Company</span>
          <Input value={company} onChange={(e) => setCompany(e.target.value)} className="mt-1" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Start date</span>
            <Input value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1" placeholder="Jan 2024" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">End date</span>
            <Input value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1" placeholder="Present" />
          </label>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button onClick={save} disabled={mutation.isPending}>
          {mutation.isPending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </>
  );
}
