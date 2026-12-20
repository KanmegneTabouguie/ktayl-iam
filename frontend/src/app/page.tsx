/* ktayl Access Governance - pre-auth landing page. Static server component; the only action is
   "Sign in" -> the backend OIDC entry (/api/auth/login), which redirects to Authentik.

   Design: one design system (shadcn/ui + Tailwind tokens, zero inline styles) - the same system the
   authed console uses, per docs/04-capabilities/frontend-redesign.md. The hero shows the product's
   signature artefact - an access request moving through four-eyes approval - using the real
   StatusStepper component, so the landing page *shows* what the console does. */

import { Boxes, PlugZap, Scale, ScrollText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusStepper, type Step } from "@/components/status-stepper";

const GUARANTEES: { icon: typeof Boxes; title: string; body: string }[] = [
  {
    icon: Boxes,
    title: "Per-application roles",
    body: "Every app declares its own roles. People get exactly the role they need, nothing more.",
  },
  {
    icon: Scale,
    title: "Four-eyes approval",
    body: "Each request is validated by both the manager and the role owner before anything is granted.",
  },
  {
    icon: PlugZap,
    title: "Provisioned automatically",
    body: "Approved access syncs into Authentik groups, so login enforces it. No secret handed out by hand.",
  },
  {
    icon: ScrollText,
    title: "Auditable by default",
    body: "Who has what, who approved it, and when - an immutable trail for DORA and ISO-27001.",
  },
];

// The product's lifecycle (frontend-redesign.md §5.1), shown here as a worked example mid-journey.
const LIFECYCLE: Step[] = [
  { key: "filed", label: "Filed" },
  { key: "security", label: "Security" },
  { key: "owner", label: "Owner" },
  { key: "provision", label: "Provision" },
  { key: "active", label: "Active" },
];

export default function Home() {
  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-[1fr_minmax(360px,440px)] lg:gap-16 lg:py-20">
        {/* Left: the pitch + sign-in + what the console guarantees */}
        <section className="max-w-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/ktayl-logo.svg" alt="ktayl-solution" width={200} height={44} />

          <h1 className="mt-10 text-4xl font-bold tracking-tight text-primary sm:text-5xl">
            Access Governance
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Manage who can do what across every ktayl-solution application. Request a role, have it
            double-validated, and watch it get provisioned into Authentik — governed, least-privilege,
            and auditable.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button asChild variant="brand" size="lg">
              <a href="/api/auth/login">Sign in with Authentik</a>
            </Button>
            <a
              href="/me"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              Already signed in? Open your console
            </a>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Any employee can sign in to request access and approve what&apos;s assigned to them.
          </p>

          <ul className="mt-12 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {GUARANTEES.map((g) => {
              const Icon = g.icon;
              return (
                <li key={g.title} className="flex gap-3">
                  <Icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">{g.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{g.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right: the signature artefact - a real request mid-journey, four-eyes in progress */}
        <aside className="lg:justify-self-end">
          <div className="w-full rounded-xl border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Grafana · Viewer</p>
                <p className="text-xs text-muted-foreground">
                  Requested by André K. · 100001 — 2m ago
                </p>
              </div>
              <Badge variant="warning">Pending four-eyes</Badge>
            </div>

            <div className="mt-6">
              <StatusStepper steps={LIFECYCLE} activeIndex={2} />
            </div>

            <div className="mt-6 space-y-3 border-t pt-5">
              <ApproverRow
                role="Security"
                person="Sophie K. · 100002"
                state="approved"
              />
              <ApproverRow role="Role owner" person="André K. · 100006" state="pending" />
            </div>
          </div>

          <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-success" aria-hidden />
            An illustrative request. Nothing is granted until both approvers sign off.
          </p>
        </aside>
      </div>

      <footer className="border-t">
        <div className="mx-auto w-full max-w-6xl px-6 py-5 text-sm text-muted-foreground">
          ktayl-solution · Information System · internal
        </div>
      </footer>
    </main>
  );
}

/** One approver line in the worked example: role, the person (name · matricule), and their verdict. */
function ApproverRow({
  role,
  person,
  state,
}: {
  role: string;
  person: string;
  state: "approved" | "pending";
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <div>
        <span className="text-muted-foreground">{role}</span>
        <span className="ml-2 font-medium text-foreground">{person}</span>
      </div>
      {state === "approved" ? (
        <Badge variant="success">Approved</Badge>
      ) : (
        <span className="text-xs font-medium text-muted-foreground">Awaiting decision</span>
      )}
    </div>
  );
}
