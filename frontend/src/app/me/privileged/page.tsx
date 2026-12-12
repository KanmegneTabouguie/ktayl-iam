"use client";

/* IGA-07 / S036 - self-service Privileged Access (PIM / JIT). Eligible roles → activate for a bounded
   window → active windows with remaining time → deactivate. Pending-gate activations are surfaced. */

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PimPanel, type EligibleRole, type PimActivation } from "@/components/pim-panel";

export default function PrivilegedAccessPage() {
  const [eligible, setEligible] = useState<EligibleRole[]>([]);
  const [activations, setActivations] = useState<PimActivation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [e, a] = await Promise.all([
        api<EligibleRole[]>("/pim/activations/eligible"),
        api<PimActivation[]>("/pim/activations/me"),
      ]);
      setEligible(e ?? []);
      setActivations(a ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<EligibleRole[]>("/pim/activations/eligible"),
      api<PimActivation[]>("/pim/activations/me"),
    ])
      .then(([e, a]) => {
        if (!active) return;
        setEligible(e ?? []);
        setActivations(a ?? []);
        setError(null);
      })
      .catch((err) => active && setError(err instanceof ApiError ? err.message : String(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const onActivate = async (roleId: string, reason: string, hours: number) => {
    try {
      const r = await api<{ status: string }>("/pim/activations", {
        method: "POST",
        body: JSON.stringify({ roleId, reason, hours }),
      });
      toast.success(r.status === "pending" ? "Activation requested - awaiting approval / MFA" : "Activated");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  const onDeactivate = async (id: string) => {
    try {
      await api(`/pim/activations/${id}/deactivate`, { method: "POST" });
      toast.success("Deactivated");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  return (
    <AppShell title="Privileged access">
      <p className="mb-5 text-sm text-muted-foreground">
        Just-in-time privileged access: you hold <strong>eligibility</strong>, not standing admin. Activate a
        role for a bounded window with a reason; it expires automatically.
      </p>
      {error && (
        <Card className="mb-4 border-destructive/40 p-4 text-sm text-destructive">Error: {error}</Card>
      )}
      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <PimPanel
          eligible={eligible}
          activations={activations}
          onActivate={onActivate}
          onDeactivate={onDeactivate}
        />
      )}
    </AppShell>
  );
}
