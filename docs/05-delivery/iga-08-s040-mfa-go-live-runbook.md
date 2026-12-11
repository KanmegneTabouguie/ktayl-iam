# Runbook — S040 Restricted-tier MFA activation (go-live step)

> **BMAD artefact — GO-LIVE RUNBOOK (deferred activation).** S040 authors + activates the Authentik
> **require-MFA** control that the platform binds to restricted-tier applications. **Deliberately NOT
> activated during development** — enabling MFA on the live Authentik affects every login and can lock
> users out if misconfigured, so it is the **final pre-delivery step**. The code it depends on (S038
> binding foundation + S039 bind-at-provision + drift reconcile) is **already built + merged**; this
> runbook only flips it on. Elaborates [ADR-019](../02-architecture/adr/000-index.md#adr-019) +
> [sprint plan S040](./iga-08-conditional-access-sprint-plan.md). **Status: READY — execute at go-live.**

## Why deferred

Activating MFA on the shared Authentik immediately changes the login experience for the operator and every
user, and a misconfigured flow/binding can **lock accounts out** (the classic MFA go-live hazard). It is
therefore decoupled from development: build + merge the code (done), then **flip the switch once, at
delivery, with a rollback ready**. SEC-C2 (restricted ⇒ MFA) is satisfied the moment this runs — not before.

## Mechanism (decision)

Restricted-tier enforcement = a **require-MFA ExpressionPolicy bound to the restricted app's Authentik
Application** (the S038/S039 PolicyBinding model). Two cooperating pieces, both **native Authentik** (SEC-C1,
nothing re-implemented in the platform):

1. **Challenge** — the existing `default-authentication-mfa-validation` `authenticator_validate` stage
   (already in `default-authentication-flow`) challenges any user who holds an enrolled factor.
2. **Enforce** — the ExpressionPolicy bound to the restricted app **denies access without an enrolled MFA
   factor**, so "no MFA" cannot reach a restricted app. Mandatory *enrollment* (so users actually have a
   factor) is **S041**; the TOTP setup flow `default-authenticator-totp-setup` already exists.

> Confirm at go-live whether the per-app **challenge** needs a dedicated authorization flow (validate stage
> in the app's `authorization_flow`) rather than relying on the authentication-flow stage — this is
> Authentik-version-specific. The deny-without-factor policy below is the invariant; the challenge wiring is
> the tuning.

## Preconditions

- The backend can reach the Authentik **API** (runtime binding needs a token — blank in local dev, wired via
  **Vault→ESO** in the cluster). Confirm `authentik.configured` is true in the target env.
- The restricted apps exist as **Authentik Applications** (true in the cluster Authentik; locally only the
  `ktayl-iam` app exists, so local live-verify is limited to that one app).

## Steps (go-live)

### 1. Author the require-MFA policy (ak-shell, one-off)
```python
# docker exec -i <authentik-server> ak shell -c "..."
from authentik.policies.expression.models import ExpressionPolicy
expr = (
    "from authentik.stages.authenticator import devices_for_user\n"
    "return bool(list(devices_for_user(request.user)))"
)
p, created = ExpressionPolicy.objects.get_or_create(
    name="ktayl-ca-require-mfa",
    defaults={"expression": expr},
)
print("POLICY_PK", p.pk, "created", created)
```
Record `POLICY_PK` — this is the value for `CA_RESTRICTED_POLICY`.

### 2. Wire the mapping
Set the backend env (cluster: the Vault→ESO secret; local: `backend/.env`):
```
CA_RESTRICTED_POLICY=<POLICY_PK>
# CA_INTERNAL_POLICY left blank → internal apps require only a valid authenticated session
```
Restart/redeploy the backend so `conditionalAccess.restrictedPolicy` picks it up.

### 3. Activate the bindings
Mark the target apps `restricted` in the catalog (they already are for Vault/ArgoCD/Kargo), then let the
platform bind — either eagerly (next provision) or immediately via the reconcile:
```bash
# trigger the binding reconcile (or wait for the hourly @Cron iam-ca-binding-reconcile)
curl -s -X POST https://<iam>/api/sync/reconcile   # admin-gated; or call reconcileBindings
```
`ensureBound` binds `ktayl-ca-require-mfa` to each restricted app and stores `authentik_policy_ref`.

### 4. Verify live (the S040 DoD)
- Log into a **restricted** app (e.g. Vault) → **MFA is challenged / access denied without a factor**.
- Log into an **internal** app → **no MFA challenge** (authenticated session suffices).
- `ak-shell`: a PolicyBinding(`ktayl-ca-require-mfa` → the restricted app) exists.
- The binding drift test: remove the binding out-of-band → the next reconcile **re-binds + audits** (T20).

## Rollback (if it locks anyone out)
```python
# ak-shell — remove the bindings, then the policy
from authentik.policies.models import PolicyBinding
from authentik.policies.expression.models import ExpressionPolicy
PolicyBinding.objects.filter(policy__name="ktayl-ca-require-mfa").delete()
ExpressionPolicy.objects.filter(name="ktayl-ca-require-mfa").delete()
```
Unset `CA_RESTRICTED_POLICY` + restart the backend → `resolvePolicyForTier('restricted')` throws (fail-safe)
only when a restricted app is reconciled, so also **pause the binding reconcile** during rollback, or set the
tier of the affected apps down temporarily. Break-glass admin login (Vaultwarden) is unaffected by app-level
MFA.

### 5. Mandatory admin MFA enrollment (S041 go-live)
The S041 gap report (`GET /conditional-access/admin-mfa-gaps`) is already live (read-only). Its enforcement is
bound here, at go-live:
1. Bind the **admin group** (`ADMIN_GROUP`, e.g. `Platform Admins`) to an Authentik **MFA-enrollment** flow
   (the `default-authenticator-totp-setup` flow already exists; assign it so an admin without a factor is
   forced to enroll at next login). Author/bind via ak-shell, mirroring an existing flow binding.
2. Run the gap report → drive each flagged admin to enroll (the report is the worklist). SEC-C3 is satisfied
   once the report is empty **and** the enrollment flow is bound.

## After activation
- S042 (PIM step-up verification) becomes live-testable once MFA is on (a `requires_mfa` activation then
  needs a fresh step-up); S041's gap report should read empty.
- Record the activation in the change log + the IGA-08 evidence (S043).
