"use client";

/* IGA-04 / S060 - the admin SCIM panel (pure/presentational, axe-testable). Two sections: the per-app
   connectors (enable + base URL; a badge shows whether a token is actually wired) and the provisioning
   status / evidence (every scim_link: who is provisioned where, with errors). A "Run reconcile" action. */

import { useState } from "react";
import { PlugZap, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PersonLabel } from "@/components/person-label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type ScimAppView = {
  id: string;
  name: string;
  tier: string;
  scimEnabled: boolean;
  scimBaseUrl: string | null;
  configured: boolean;
};
export type ScimLinkView = {
  id: string;
  app: string;
  user: string;
  externalId: string | null;
  status: "active" | "deprovisioned" | "error";
  lastError: string | null;
  lastSyncedAt: string | null;
};

function statusBadge(s: ScimLinkView["status"]) {
  const variant = s === "error" ? "destructive" : s === "active" ? "success" : "secondary";
  return <Badge variant={variant as never}>{s}</Badge>;
}

function ConnectorRow({
  app,
  onSave,
}: {
  app: ScimAppView;
  onSave: (id: string, enabled: boolean, baseUrl: string) => void;
}) {
  const [enabled, setEnabled] = useState(app.scimEnabled);
  const [baseUrl, setBaseUrl] = useState(app.scimBaseUrl ?? "");
  return (
    <Card className="flex flex-wrap items-end justify-between gap-3 p-4">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold">
          {app.name} <span className="text-xs font-normal text-muted-foreground">· {app.tier}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={`scim-url-${app.id}`} className="text-xs text-muted-foreground">
            SCIM base URL
          </Label>
          <Input
            id={`scim-url-${app.id}`}
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://app/scim/v2"
            className="h-8 w-72"
          />
          {app.scimEnabled &&
            (app.configured ? (
              <Badge variant={"success" as never}>token wired</Badge>
            ) : (
              <Badge variant={"warning" as never}>no token</Badge>
            ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            aria-label={`Enable SCIM for ${app.name}`}
          />
          SCIM enabled
        </label>
        <Button size="sm" variant="outline" onClick={() => onSave(app.id, enabled, baseUrl)}>
          Save
        </Button>
      </div>
    </Card>
  );
}

function LinksTable({ links, nameOf }: { links: ScimLinkView[]; nameOf?: (m?: string | null) => string | undefined }) {
  if (links.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        No provisioning records yet.
      </p>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Application</TableHead>
          <TableHead>User</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>External id</TableHead>
          <TableHead>Last error</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {links.map((l) => (
          <TableRow key={l.id}>
            <TableCell className="font-medium">{l.app}</TableCell>
            <TableCell>
              <PersonLabel matricule={l.user} name={nameOf?.(l.user)} />
            </TableCell>
            <TableCell>{statusBadge(l.status)}</TableCell>
            <TableCell className="font-mono text-xs">{l.externalId ?? "-"}</TableCell>
            <TableCell className="max-w-xs truncate text-xs text-destructive">{l.lastError ?? ""}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function ScimAdminPanel({
  apps,
  links,
  nameOf,
  onSaveConnector,
  onReconcile,
}: {
  apps: ScimAppView[];
  links: ScimLinkView[];
  nameOf?: (m?: string | null) => string | undefined;
  onSaveConnector: (id: string, enabled: boolean, baseUrl: string) => void;
  onReconcile: () => void;
}) {
  return (
    <div className="space-y-8">
      <section aria-labelledby="scim-connectors-h">
        <h2
          id="scim-connectors-h"
          className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          <PlugZap className="size-4" aria-hidden="true" /> SCIM connectors
        </h2>
        <div className="space-y-3">
          {apps.map((a) => (
            <ConnectorRow key={a.id} app={a} onSave={onSaveConnector} />
          ))}
        </div>
      </section>

      <section aria-labelledby="scim-status-h">
        <div className="mb-3 flex items-center justify-between">
          <h2
            id="scim-status-h"
            className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Provisioning status
          </h2>
          <Button size="sm" variant="outline" onClick={onReconcile}>
            <RefreshCw className="size-4" aria-hidden="true" /> Run reconcile
          </Button>
        </div>
        <LinksTable links={links} nameOf={nameOf} />
      </section>
    </div>
  );
}
