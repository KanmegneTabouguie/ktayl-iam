"use client";

/* IGA-05 / S049 - admin Segregation of Duties: standing violations + toxic-combination rule catalog
   (create / retire / reactivate). Role names are resolved from the catalog; the create form uses dropdowns. */

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SodPanel,
  type SodRuleView,
  type SodViolationView,
  type SodExceptionView,
  type RoleOption,
  type SodSeverity,
} from "@/components/sod-panel";

type RawRule = { id: string; roleAId: string; roleBId: string; severity: SodSeverity; rationale: string; active: boolean };
type RawReport = {
  violations: { userId: string; rule: { id: string; roleAId: string; roleBId: string; severity: SodSeverity } }[];
};
type RawException = {
  id: string;
  userId: string;
  ruleId: string;
  justification: string;
  status: SodExceptionView["status"];
  expiresAt: string | null;
};
type RawApp = { id: string; name: string };
type RawRole = { id: string; name: string };

/** Build a role-id -> "App / Role" name map + the dropdown options from the catalog. */
async function loadRoleCatalog(): Promise<{ options: RoleOption[]; nameOf: (id: string) => string }> {
  const apps = (await api<RawApp[]>("/applications")) ?? [];
  const perApp = await Promise.all(
    apps.map(async (a) => {
      const roles = (await api<RawRole[]>(`/applications/${a.id}/roles`).catch(() => [])) ?? [];
      return roles.map((r) => ({ id: r.id, name: `${a.name} / ${r.name}` }));
    }),
  );
  const options = perApp.flat();
  const map = new Map(options.map((o) => [o.id, o.name]));
  return { options, nameOf: (id: string) => map.get(id) ?? id.slice(0, 8) };
}

export default function SodAdminPage() {
  const [rules, setRules] = useState<SodRuleView[]>([]);
  const [violations, setViolations] = useState<SodViolationView[]>([]);
  const [exceptions, setExceptions] = useState<SodExceptionView[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hydrate = useCallback(
    (rawRules: RawRule[], report: RawReport, rawExceptions: RawException[], nameOf: (id: string) => string) => {
      setRules(
        rawRules.map((r) => ({
          id: r.id,
          roleA: nameOf(r.roleAId),
          roleB: nameOf(r.roleBId),
          severity: r.severity,
          rationale: r.rationale,
          active: r.active,
        })),
      );
      setViolations(
        (report.violations ?? []).map((v) => ({
          userId: v.userId,
          ruleId: v.rule.id,
          roleA: nameOf(v.rule.roleAId),
          roleB: nameOf(v.rule.roleBId),
          severity: v.rule.severity,
        })),
      );
      const ruleMap = new Map(rawRules.map((r) => [r.id, r]));
      setExceptions(
        (rawExceptions ?? []).map((e) => {
          const r = ruleMap.get(e.ruleId);
          return {
            id: e.id,
            userId: e.userId,
            roleA: nameOf(r?.roleAId ?? ""),
            roleB: nameOf(r?.roleBId ?? ""),
            justification: e.justification,
            status: e.status,
            expiresAt: e.expiresAt,
          };
        }),
      );
    },
    [],
  );

  const load = useCallback(async () => {
    try {
      const [{ options, nameOf }, rawRules, report, rawExceptions] = await Promise.all([
        loadRoleCatalog(),
        api<RawRule[]>("/sod/rules"),
        api<RawReport>("/sod/report"),
        api<RawException[]>("/sod/exceptions"),
      ]);
      setRoles(options);
      hydrate(rawRules ?? [], report ?? { violations: [] }, rawExceptions ?? [], nameOf);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    }
  }, [hydrate]);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadRoleCatalog(),
      api<RawRule[]>("/sod/rules"),
      api<RawReport>("/sod/report"),
      api<RawException[]>("/sod/exceptions"),
    ])
      .then(([{ options, nameOf }, rawRules, report, rawExceptions]) => {
        if (!active) return;
        setRoles(options);
        hydrate(rawRules ?? [], report ?? { violations: [] }, rawExceptions ?? [], nameOf);
        setError(null);
      })
      .catch((err) => active && setError(err instanceof ApiError ? err.message : String(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [hydrate]);

  const onCreateRule = async (roleAId: string, roleBId: string, severity: SodSeverity, rationale: string) => {
    try {
      await api("/sod/rules", { method: "POST", body: JSON.stringify({ roleAId, roleBId, severity, rationale }) });
      toast.success("SoD rule added");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  const onSetActive = async (id: string, active: boolean) => {
    try {
      await api(`/sod/rules/${id}`, { method: "PATCH", body: JSON.stringify({ active }) });
      toast.success(active ? "Rule reactivated" : "Rule retired");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  const onDecideException = async (id: string, approved: boolean) => {
    try {
      await api(`/sod/exceptions/${id}/decide`, { method: "POST", body: JSON.stringify({ approved }) });
      toast.success(approved ? "Exception approved (time-boxed)" : "Exception denied");
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : String(e));
    }
  };

  return (
    <AppShell title="Segregation of Duties">
      <p className="mb-5 text-sm text-muted-foreground">
        Define <strong>toxic role combinations</strong> that must never be held together. A conflicting grant is
        blocked unless a four-eyes exception covers it; standing violations are listed below.
      </p>
      {error && <Card className="mb-4 border-destructive/40 p-4 text-sm text-destructive">Error: {error}</Card>}
      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <SodPanel
          rules={rules}
          violations={violations}
          exceptions={exceptions}
          roles={roles}
          onCreateRule={onCreateRule}
          onSetActive={onSetActive}
          onDecideException={onDecideException}
        />
      )}
    </AppShell>
  );
}
