"use client";

/* IGA-05 / S049 - the admin Segregation-of-Duties panel (pure/presentational, axe-testable). Shows the
   standing violations (who holds a toxic pair), and the rule catalog with create + retire/reactivate. */

import { useState } from "react";
import { FileCheck, ShieldAlert, Scale } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export type SodSeverity = "low" | "medium" | "high";
export type SodRuleView = {
  id: string;
  roleA: string;
  roleB: string;
  severity: SodSeverity;
  rationale: string;
  active: boolean;
};
export type SodViolationView = {
  userId: string;
  ruleId: string;
  roleA: string;
  roleB: string;
  severity: SodSeverity;
};
export type RoleOption = { id: string; name: string };
export type SodExceptionView = {
  id: string;
  userId: string;
  roleA: string;
  roleB: string;
  justification: string;
  status: "pending" | "active" | "expired" | "denied";
  expiresAt: string | null;
};

function severityBadge(s: SodSeverity) {
  const variant = s === "high" ? "destructive" : s === "medium" ? "warning" : "secondary";
  return <Badge variant={variant as never}>{s}</Badge>;
}

function CreateRuleForm({
  roles,
  onCreate,
}: {
  roles: RoleOption[];
  onCreate: (roleAId: string, roleBId: string, severity: SodSeverity, rationale: string) => void;
}) {
  const [roleAId, setRoleAId] = useState("");
  const [roleBId, setRoleBId] = useState("");
  const [severity, setSeverity] = useState<SodSeverity>("high");
  const [rationale, setRationale] = useState("");
  return (
    <Card className="p-4">
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          onCreate(roleAId, roleBId, severity, rationale);
          setRoleAId("");
          setRoleBId("");
          setRationale("");
        }}
      >
        <div>
          <Label htmlFor="sod-role-a">Role A</Label>
          <select
            id="sod-role-a"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={roleAId}
            onChange={(e) => setRoleAId(e.target.value)}
            required
          >
            <option value="">Select a role…</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="sod-role-b">Role B (incompatible with A)</Label>
          <select
            id="sod-role-b"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={roleBId}
            onChange={(e) => setRoleBId(e.target.value)}
            required
          >
            <option value="">Select a role…</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="sod-severity">Severity</Label>
          <select
            id="sod-severity"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={severity}
            onChange={(e) => setSeverity(e.target.value as SodSeverity)}
          >
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
          </select>
        </div>
        <div>
          <Label htmlFor="sod-rationale">Rationale</Label>
          <Input
            id="sod-rationale"
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
            placeholder="Why this pair is toxic"
            required
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" variant="brand" size="sm">
            Add rule
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ExceptionsSection({
  exceptions,
  onDecide,
}: {
  exceptions: SodExceptionView[];
  onDecide: (id: string, approved: boolean) => void;
}) {
  const pending = exceptions.filter((e) => e.status === "pending");
  const active = exceptions.filter((e) => e.status === "active");
  return (
    <section aria-labelledby="sod-exceptions-h">
      <h2 id="sod-exceptions-h" className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        <FileCheck className="size-4" aria-hidden="true" /> Exceptions
      </h2>
      {pending.length === 0 && active.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No SoD exceptions.
        </p>
      ) : (
        <div className="space-y-3">
          {pending.map((e) => (
            <Card key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold">
                  {e.userId} : {e.roleA} ⊗ {e.roleB} <Badge variant="warning">pending</Badge>
                </p>
                <p className="text-xs text-muted-foreground">{e.justification}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="success" onClick={() => onDecide(e.id, true)}>
                  Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => onDecide(e.id, false)}>
                  Deny
                </Button>
              </div>
            </Card>
          ))}
          {active.map((e) => (
            <Card key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-semibold">
                  {e.userId} : {e.roleA} ⊗ {e.roleB} <Badge variant="success">active</Badge>
                </p>
                <p className="text-xs text-muted-foreground">{e.justification}</p>
              </div>
              {e.expiresAt && (
                <span className="text-xs text-muted-foreground">
                  expires {new Date(e.expiresAt).toLocaleDateString()}
                </span>
              )}
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

export function SodPanel({
  rules,
  violations,
  exceptions,
  roles,
  onCreateRule,
  onSetActive,
  onDecideException,
}: {
  rules: SodRuleView[];
  violations: SodViolationView[];
  exceptions: SodExceptionView[];
  roles: RoleOption[];
  onCreateRule: (roleAId: string, roleBId: string, severity: SodSeverity, rationale: string) => void;
  onSetActive: (id: string, active: boolean) => void;
  onDecideException: (id: string, approved: boolean) => void;
}) {
  return (
    <div className="space-y-8">
      <section aria-labelledby="sod-violations-h">
        <h2 id="sod-violations-h" className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <ShieldAlert className="size-4" aria-hidden="true" /> Standing violations
        </h2>
        {violations.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            No standing Segregation-of-Duties violations.
          </p>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th scope="col" className="p-3">User</th>
                  <th scope="col" className="p-3">Conflicting pair</th>
                  <th scope="col" className="p-3">Severity</th>
                </tr>
              </thead>
              <tbody>
                {violations.map((v) => (
                  <tr key={`${v.userId}-${v.ruleId}`} className="border-b last:border-0">
                    <td className="p-3 font-medium">{v.userId}</td>
                    <td className="p-3">{v.roleA} ⊗ {v.roleB}</td>
                    <td className="p-3">{severityBadge(v.severity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <ExceptionsSection exceptions={exceptions} onDecide={onDecideException} />

      <section aria-labelledby="sod-rules-h">
        <h2 id="sod-rules-h" className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <Scale className="size-4" aria-hidden="true" /> Toxic-combination rules
        </h2>
        <div className="space-y-3">
          <CreateRuleForm roles={roles} onCreate={onCreateRule} />
          {rules.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              No SoD rules defined yet.
            </p>
          ) : (
            rules.map((r) => (
              <Card key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-semibold">
                    {r.roleA} ⊗ {r.roleB} {severityBadge(r.severity)}{" "}
                    {!r.active && <Badge variant="outline">retired</Badge>}
                  </p>
                  <p className="text-xs text-muted-foreground">{r.rationale}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => onSetActive(r.id, !r.active)}>
                  {r.active ? "Retire" : "Reactivate"}
                </Button>
              </Card>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
