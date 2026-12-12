"use client";

/* IGA-03 / S054 - the reviewer's access recertification queue. Pending items (who holds what, due) →
   Certify (still needed, resets the yearly clock) or Revoke (no longer needed, removes the access). */

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RecertPanel, type RecertItemView } from "@/components/recert-panel";

export default function MyReviewsPage() {
  const [items, setItems] = useState<RecertItemView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const mine = await api<RecertItemView[]>("/recertifications/mine");
      setItems(mine ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    let active = true;
    api<RecertItemView[]>("/recertifications/mine")
      .then((mine) => active && (setItems(mine ?? []), setError(null)))
      .catch((err) => active && setError(err instanceof ApiError ? err.message : String(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const onCertify = async (id: string) => {
    try {
      await api(`/recertifications/${id}/certify`, { method: "POST" });
      toast.success("Access certified (next review in ~1 year)");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  const onRevoke = async (id: string) => {
    try {
      await api(`/recertifications/${id}/revoke`, { method: "POST" });
      toast.success("Access revoked");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  return (
    <AppShell title="My reviews">
      <p className="mb-5 text-sm text-muted-foreground">
        Access you own is <strong>re-reviewed once a year</strong>. For each item, confirm it is still needed
        (Certify) or remove it (Revoke). Un-reviewed access is auto-revoked after the grace window.
      </p>
      {error && <Card className="mb-4 border-destructive/40 p-4 text-sm text-destructive">Error: {error}</Card>}
      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <RecertPanel items={items} onCertify={onCertify} onRevoke={onRevoke} />
      )}
    </AppShell>
  );
}
