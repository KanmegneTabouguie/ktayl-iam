"use client";

/* IGA-09 / S065 - admin workload/AI-agent authorization: per service account, its least-privilege scopes +
   purpose, mint/rotate the client credential (secret shown once), and the agent-action evidence trail. */

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  WorkloadAdminPanel,
  type WorkloadAccountView,
  type WorkloadEventView,
} from "@/components/workload-admin-panel";

export default function WorkloadAdminPage() {
  const [accounts, setAccounts] = useState<WorkloadAccountView[]>([]);
  const [events, setEvents] = useState<WorkloadEventView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [a, e] = await Promise.all([
      api<WorkloadAccountView[]>("/service-accounts"),
      api<{ data: WorkloadEventView[] }>("/access/audit?entityType=workload&limit=100"),
    ]);
    setAccounts(a ?? []);
    setEvents(e?.data ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<WorkloadAccountView[]>("/service-accounts"),
      api<{ data: WorkloadEventView[] }>("/access/audit?entityType=workload&limit=100"),
    ])
      .then(([a, e]) => active && (setAccounts(a ?? []), setEvents(e?.data ?? []), setError(null)))
      .catch((err) => active && setError(err instanceof ApiError ? err.message : String(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const onSavePolicy = async (id: string, scopes: string[], purpose: string) => {
    try {
      await api(`/service-accounts/${id}/workload-policy`, {
        method: "PATCH",
        body: JSON.stringify({ scopes, purpose: purpose.trim() || null }),
      });
      toast.success("Policy updated");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  const onMint = async (id: string) => {
    try {
      const res = await api<{ clientId: string; clientSecret: string }>(
        `/service-accounts/${id}/workload-credential`,
        { method: "POST" },
      );
      // The secret is shown ONCE and never retrievable again.
      toast.success(`Credential minted - copy the secret now (shown once):\n${res?.clientId}\n${res?.clientSecret}`, {
        duration: 30000,
      });
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  return (
    <AppShell title="Workload / agent authorization">
      <p className="mb-5 text-sm text-muted-foreground">
        Non-human identities get <strong>least-privilege</strong> authorization: a set of scopes + a declared
        purpose, delivered as a short-lived scoped token (OAuth2 client-credentials). The evidence trail below
        records every token issuance, allowed call, and denied (out-of-scope) attempt.
      </p>
      {error && <Card className="mb-4 border-destructive/40 p-4 text-sm text-destructive">Error: {error}</Card>}
      {loading ? (
        <Skeleton className="h-60 w-full" />
      ) : (
        <WorkloadAdminPanel accounts={accounts} events={events} onSavePolicy={onSavePolicy} onMint={onMint} />
      )}
    </AppShell>
  );
}
