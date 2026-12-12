"use client";

/* IGA-07 / S036 - the self-service PIM panel (pure/presentational, axe-testable). Shows the user's
   eligible privileged roles (activate with reason + duration), their active windows (remaining time +
   deactivate), and any activation pending an approval/MFA gate. */

import { useState } from "react";
import { Clock, Hourglass, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export type EligibleRole = {
  roleId: string;
  role: string;
  maxHours: number;
  requiresApproval: boolean;
  requiresMfa: boolean;
};
export type PimActivation = {
  id: string;
  status: string;
  role: string | null;
  reason: string;
  expiresAt: string | null;
  remainingSeconds: number | null;
};

export function formatRemaining(seconds: number | null): string {
  if (seconds == null) return "-";
  if (seconds <= 0) return "expiring…";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
}

function EligibleRow({
  role,
  onActivate,
}: {
  role: EligibleRole;
  onActivate: (roleId: string, reason: string, hours: number) => void;
}) {
  const [reason, setReason] = useState("");
  const [hours, setHours] = useState(Math.min(1, role.maxHours));
  const rid = role.roleId;
  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{role.role}</p>
        <div className="flex flex-wrap gap-1">
          {role.requiresApproval && <Badge variant="warning">Needs approval</Badge>}
          {role.requiresMfa && <Badge variant="secondary">Step-up MFA</Badge>}
          <Badge variant="outline">Max {role.maxHours}h</Badge>
        </div>
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          onActivate(rid, reason, hours);
          setReason("");
        }}
      >
        <div className="min-w-[12rem] flex-1">
          <Label htmlFor={`reason-${rid}`}>Reason</Label>
          <Input
            id={`reason-${rid}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why do you need this now?"
            required
          />
        </div>
        <div className="w-24">
          <Label htmlFor={`hours-${rid}`}>Hours</Label>
          <Input
            id={`hours-${rid}`}
            type="number"
            min={1}
            max={role.maxHours}
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
          />
        </div>
        <Button type="submit" variant="brand" size="sm">
          Activate
        </Button>
      </form>
    </Card>
  );
}

export function PimPanel({
  eligible,
  activations,
  onActivate,
  onDeactivate,
}: {
  eligible: EligibleRole[];
  activations: PimActivation[];
  onActivate: (roleId: string, reason: string, hours: number) => void;
  onDeactivate: (id: string) => void;
}) {
  const active = activations.filter((a) => a.status === "active");
  const pending = activations.filter((a) => a.status === "pending");

  return (
    <div className="space-y-8">
      <section aria-labelledby="pim-active-h">
        <h2 id="pim-active-h" className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Active windows
        </h2>
        {active.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No privileged access is active right now.
          </p>
        ) : (
          <div className="space-y-3">
            {active.map((a) => (
              <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-semibold">{a.role}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3" aria-hidden="true" />
                    <Badge variant="success">{formatRemaining(a.remainingSeconds)}</Badge>
                    <span className="ml-1">{a.reason}</span>
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => onDeactivate(a.id)}>
                  Deactivate
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      {pending.length > 0 && (
        <section aria-labelledby="pim-pending-h">
          <h2 id="pim-pending-h" className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Awaiting a gate
          </h2>
          <div className="space-y-3">
            {pending.map((a) => (
              <Card key={a.id} className="flex items-center gap-2 p-4 text-sm">
                <Hourglass className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="font-semibold">{a.role}</span>
                <span className="text-muted-foreground">- pending an approval or step-up MFA</span>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="pim-eligible-h">
        <h2 id="pim-eligible-h" className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <ShieldCheck className="size-4" aria-hidden="true" /> Eligible privileged roles
        </h2>
        {eligible.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            You have no privileged (just-in-time) roles to activate.
          </p>
        ) : (
          <div className="space-y-3">
            {eligible.map((r) => (
              <EligibleRow key={r.roleId} role={r} onActivate={onActivate} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
