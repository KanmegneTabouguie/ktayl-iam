import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { axe } from "jest-axe";
import { PersonLabel } from "@/components/person-label";
import { StatusStepper } from "@/components/status-stepper";
import { RequestCard } from "@/components/access/request-card";
import { PimPanel } from "@/components/pim-panel";
import { SodPanel } from "@/components/sod-panel";
import { RecertPanel } from "@/components/recert-panel";
import { ScimAdminPanel } from "@/components/scim-admin-panel";
import { WorkloadAdminPanel } from "@/components/workload-admin-panel";
import type { AccessRequest } from "@/hooks/use-access-data";

/**
 * The a11y gate (RGAA / BC02) — axe structural checks on the custom UI building blocks (roles,
 * accessible names, aria correctness). Pure components only, so no app-boot/auth is needed. Colour
 * contrast is verified separately (tokens tuned for AA) — axe cannot compute it in jsdom.
 */

const STEPS = [
  { key: "a", label: "Filed" },
  { key: "b", label: "Security" },
  { key: "c", label: "Owner" },
  { key: "d", label: "Active" },
];

const REQ: AccessRequest = {
  id: "r1",
  requesterId: "100001",
  status: "pending",
  managerApprover: "100002",
  ownerApprover: "100006",
  managerDecision: null,
  ownerDecision: null,
  role: { name: "Viewer", application: { name: "Grafana" } },
};

describe("a11y (axe) — custom components have no violations", () => {
  it("PersonLabel (name · matricule)", async () => {
    const { container } = render(<PersonLabel matricule="100001" name="Sophie K." />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("PersonLabel (matricule only)", async () => {
    const { container } = render(<PersonLabel matricule="100001" />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("StatusStepper", async () => {
    const { container } = render(<StatusStepper steps={STEPS} activeIndex={1} />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("StatusStepper (failed leg)", async () => {
    const { container } = render(<StatusStepper steps={STEPS} activeIndex={2} failed />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("RequestCard — read-only", async () => {
    const { container } = render(<RequestCard req={REQ} me="100099" nameOf={() => "Name"} />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("RequestCard — admin per-leg override", async () => {
    const { container } = render(
      <RequestCard req={REQ} me="100099" nameOf={() => "Name"} onLegDecide={() => {}} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("PimPanel (eligible + active + pending) — S036", async () => {
    const { container } = render(
      <PimPanel
        eligible={[{ roleId: "r1", role: "Platform — admin", maxHours: 8, requiresApproval: true, requiresMfa: false }]}
        activations={[
          { id: "a1", status: "active", role: "Platform — admin", reason: "prod hotfix", expiresAt: null, remainingSeconds: 3600 },
          { id: "a2", status: "pending", role: "Vault — admin", reason: "rotate", expiresAt: null, remainingSeconds: null },
        ]}
        onActivate={() => {}}
        onDeactivate={() => {}}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("SodPanel (violations + rules + create form) — S049", async () => {
    const { container } = render(
      <SodPanel
        rules={[
          { id: "s1", roleA: "Finance / create-supplier", roleB: "Finance / approve-payment", severity: "high", rationale: "fraud", active: true },
        ]}
        violations={[
          { userId: "900009", ruleId: "s1", roleA: "Finance / create-supplier", roleB: "Finance / approve-payment", severity: "high" },
        ]}
        exceptions={[
          { id: "e1", userId: "900009", roleA: "Finance / create-supplier", roleB: "Finance / approve-payment", justification: "month-end", status: "pending", expiresAt: null },
        ]}
        roles={[
          { id: "r1", name: "Finance / create-supplier" },
          { id: "r2", name: "Finance / approve-payment" },
        ]}
        onCreateRule={() => {}}
        onSetActive={() => {}}
        onDecideException={() => {}}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("RecertPanel (reviewer queue) — S054", async () => {
    const { container } = render(
      <RecertPanel
        items={[{ id: "rc1", user: "900009", role: "Finance / approve-payment", dueAt: new Date().toISOString() }]}
        nameOf={() => "Jane Doe"}
        onCertify={() => {}}
        onRevoke={() => {}}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("ScimAdminPanel (connectors + provisioning status) — S060", async () => {
    const { container } = render(
      <ScimAdminPanel
        apps={[
          { id: "app-1", name: "Claims", tier: "internal", scimEnabled: true, scimBaseUrl: "https://claims/scim/v2", configured: true },
        ]}
        links={[
          { id: "l1", app: "Claims", user: "900009", externalId: "ext-9", status: "active", lastError: null, lastSyncedAt: null },
        ]}
        nameOf={() => "Jane Doe"}
        onSaveConnector={() => {}}
        onReconcile={() => {}}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("WorkloadAdminPanel (agent authz + evidence) — S065", async () => {
    const { container } = render(
      <WorkloadAdminPanel
        accounts={[
          { id: "sa-1", name: "ktayl-agent-rh", status: "active", scopes: ["contracts:read"], purpose: "HR assistant", workloadClientId: "wl-1" },
        ]}
        events={[
          { actor: "wl-1", action: "workload.action", entityId: "wl-1", detail: { scope: "contracts:read" }, at: new Date().toISOString() },
          { actor: "wl-1", action: "workload.denied", entityId: "wl-1", detail: { reason: "out_of_scope", required: "salaries:write" }, at: new Date().toISOString() },
        ]}
        onSavePolicy={() => {}}
        onMint={() => {}}
      />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
