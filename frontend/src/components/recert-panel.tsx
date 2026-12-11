"use client";

/* IGA-03 / S054 — the reviewer's recertification queue (pure/presentational, axe-testable). Each pending
   item (who holds what, due date) → Certify (still needed) or Revoke (no longer needed). */

import { ClipboardCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PersonLabel } from "@/components/person-label";

export type RecertItemView = {
  id: string;
  user: string;
  role: string;
  dueAt: string;
};

export function RecertPanel({
  items,
  nameOf,
  onCertify,
  onRevoke,
}: {
  items: RecertItemView[];
  nameOf?: (m?: string | null) => string | undefined;
  onCertify: (id: string) => void;
  onRevoke: (id: string) => void;
}) {
  return (
    <section aria-labelledby="recert-h">
      <h2 id="recert-h" className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        <ClipboardCheck className="size-4" aria-hidden="true" /> Access to recertify
      </h2>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          Nothing to review right now.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <Card key={it.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold">{it.role}</p>
                <p className="text-xs text-muted-foreground">
                  Held by <PersonLabel matricule={it.user} name={nameOf?.(it.user)} /> · due{" "}
                  {new Date(it.dueAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="success" onClick={() => onCertify(it.id)}>
                  Certify
                </Button>
                <Button size="sm" variant="outline" onClick={() => onRevoke(it.id)}>
                  Revoke
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
