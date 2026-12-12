"use client";

/* IGA-04 / S060 - admin SCIM provisioning: per-app connectors (enable + base URL) + the provisioning
   status/evidence (who is provisioned where, with errors) + an on-demand reconcile. */

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ScimAdminPanel,
  type ScimAppView,
  type ScimLinkView,
} from "@/components/scim-admin-panel";

export default function ScimAdminPage() {
  const [apps, setApps] = useState<ScimAppView[]>([]);
  const [links, setLinks] = useState<ScimLinkView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [a, l] = await Promise.all([
      api<ScimAppView[]>("/scim/apps"),
      api<ScimLinkView[]>("/scim/links"),
    ]);
    setApps(a ?? []);
    setLinks(l ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api<ScimAppView[]>("/scim/apps"), api<ScimLinkView[]>("/scim/links")])
      .then(([a, l]) => active && (setApps(a ?? []), setLinks(l ?? []), setError(null)))
      .catch((err) => active && setError(err instanceof ApiError ? err.message : String(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const onSaveConnector = async (id: string, enabled: boolean, baseUrl: string) => {
    try {
      await api(`/scim/apps/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled, baseUrl: baseUrl.trim() || null }),
      });
      toast.success("Connector updated");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  const onReconcile = async () => {
    try {
      const reports = await api<{ app: string; created: number; deactivated: number }[]>("/scim/reconcile", {
        method: "POST",
      });
      const n = (reports ?? []).reduce((s, r) => s + r.created + r.deactivated, 0);
      toast.success(`Reconcile done - ${n} change(s) applied`);
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  return (
    <AppShell title="SCIM provisioning">
      <p className="mb-5 text-sm text-muted-foreground">
        Push joiner/leaver provisioning to a business app over <strong>SCIM 2.0</strong>. Enable a connector
        + its base URL; the bearer token is a server secret. The status table is the provisioning evidence.
      </p>
      {error && <Card className="mb-4 border-destructive/40 p-4 text-sm text-destructive">Error: {error}</Card>}
      {loading ? (
        <Skeleton className="h-60 w-full" />
      ) : (
        <ScimAdminPanel apps={apps} links={links} onSaveConnector={onSaveConnector} onReconcile={onReconcile} />
      )}
    </AppShell>
  );
}
