"use client";

/* IGA-09 / S065 - the admin workload-authz panel (pure/presentational, axe-testable). Per service account:
   its least-privilege scopes + purpose (editable), a mint/rotate-credential action (secret shown once), and
   the agent-action evidence (workload token/action/denied audit events). */

import { useState } from "react";
import { Bot, KeyRound, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type WorkloadAccountView = {
  id: string;
  name: string;
  status: string;
  scopes: string[];
  purpose: string | null;
  workloadClientId: string | null;
};
export type WorkloadEventView = {
  actor: string;
  action: string;
  entityId: string;
  detail: Record<string, unknown>;
  at: string;
};

function AccountCard({
  account,
  onSavePolicy,
  onMint,
}: {
  account: WorkloadAccountView;
  onSavePolicy: (id: string, scopes: string[], purpose: string) => void;
  onMint: (id: string) => void;
}) {
  const [scopes, setScopes] = useState(account.scopes.join(" "));
  const [purpose, setPurpose] = useState(account.purpose ?? "");
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          <Bot className="mr-1 inline size-4" aria-hidden="true" />
          {account.name} <span className="text-xs font-normal text-muted-foreground">· {account.status}</span>
        </p>
        {account.workloadClientId ? (
          <Badge variant={"success" as never}>credential set</Badge>
        ) : (
          <Badge variant={"secondary" as never}>no credential</Badge>
        )}
      </div>
      <div className="space-y-1">
        <Label htmlFor={`scopes-${account.id}`} className="text-xs text-muted-foreground">
          Scopes (space-separated, least-privilege) - e.g. contracts:read
        </Label>
        <Input
          id={`scopes-${account.id}`}
          value={scopes}
          onChange={(e) => setScopes(e.target.value)}
          placeholder="contracts:read"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`purpose-${account.id}`} className="text-xs text-muted-foreground">
          Purpose (what the agent is for - reviewed at recertification)
        </Label>
        <Input
          id={`purpose-${account.id}`}
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="e.g. HR assistant: read contracts only"
        />
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => onSavePolicy(account.id, scopes.split(/\s+/).filter(Boolean), purpose)}
        >
          Save policy
        </Button>
        <Button size="sm" variant="outline" onClick={() => onMint(account.id)}>
          <KeyRound className="size-4" aria-hidden="true" />
          {account.workloadClientId ? "Rotate credential" : "Mint credential"}
        </Button>
      </div>
    </Card>
  );
}

function EvidenceTable({ events }: { events: WorkloadEventView[] }) {
  if (events.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        No agent actions recorded yet.
      </p>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Action</TableHead>
          <TableHead>Identity</TableHead>
          <TableHead>Scope / reason</TableHead>
          <TableHead>When</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((e, i) => (
          <TableRow key={`${e.at}-${i}`}>
            <TableCell>
              {e.action === "workload.denied" ? (
                <Badge variant={"destructive" as never}>{e.action}</Badge>
              ) : (
                <span className="font-medium">{e.action}</span>
              )}
            </TableCell>
            <TableCell className="font-mono text-xs">{e.actor}</TableCell>
            <TableCell className="text-xs">
              {String(e.detail?.scope ?? e.detail?.required ?? e.detail?.reason ?? "")}
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">{new Date(e.at).toLocaleString()}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function WorkloadAdminPanel({
  accounts,
  events,
  onSavePolicy,
  onMint,
}: {
  accounts: WorkloadAccountView[];
  events: WorkloadEventView[];
  onSavePolicy: (id: string, scopes: string[], purpose: string) => void;
  onMint: (id: string) => void;
}) {
  return (
    <div className="space-y-8">
      <section aria-labelledby="wl-accounts-h">
        <h2
          id="wl-accounts-h"
          className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          <Bot className="size-4" aria-hidden="true" /> Agent / workload authorization
        </h2>
        <div className="space-y-3">
          {accounts.map((a) => (
            <AccountCard key={a.id} account={a} onSavePolicy={onSavePolicy} onMint={onMint} />
          ))}
        </div>
      </section>

      <section aria-labelledby="wl-evidence-h">
        <h2
          id="wl-evidence-h"
          className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          <ShieldAlert className="size-4" aria-hidden="true" /> Agent-action evidence
        </h2>
        <EvidenceTable events={events} />
      </section>
    </div>
  );
}
