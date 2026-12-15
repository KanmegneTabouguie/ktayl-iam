"""
Create (idempotently) the Authentik OIDC application+provider for ktayl-iam, by MIRRORING an existing
working provider (the house rule — operate Authentik via the ak-shell ORM, never the dead API path;
see the `authentik-app-onboarding` runbook). Run ON THE BOX against the shared Authentik:

    docker exec -i shared-authentik-server ak shell < deploy/authentik-ktayl-iam.py
    # (adjust the container name: `docker ps | grep authentik` → the *server* container)

It prints the client_id / client_secret to paste into deploy/.env.prod
(KTAYL_IAM_OIDC_CLIENT_ID / KTAYL_IAM_OIDC_CLIENT_SECRET). Re-runnable (get-or-create).
"""

from authentik.core.models import Application
from authentik.providers.oauth2.models import OAuth2Provider, ScopeMapping

NAME = "ktayl-iam"
SLUG = "ktayl-iam"  # → issuer https://auth.kanmegne.com/application/o/ktayl-iam/
REDIRECT = "https://iam.kanmegne.com/api/auth/callback"

# 1. A known-good provider to mirror (flow + signing key + scope mappings) — version-safe.
ref = OAuth2Provider.objects.exclude(name__iexact=NAME).order_by("pk").first()
if ref is None:
    raise SystemExit("No existing OAuth2Provider to mirror — create one app via the UI first, then re-run.")
print(f"[mirror] copying flow/signing-key/scopes from provider '{ref.name}'")

prov, created = OAuth2Provider.objects.get_or_create(name=NAME)
prov.authorization_flow = ref.authorization_flow
if hasattr(ref, "invalidation_flow"):
    prov.invalidation_flow = getattr(ref, "invalidation_flow", None)
prov.signing_key = ref.signing_key
prov.client_type = getattr(ref, "client_type", "confidential") or "confidential"
prov.sub_mode = getattr(ref, "sub_mode", "hashed_user_id")
prov.include_claims_in_id_token = True
# grant_types: MUST include authorization_code (+ refresh_token) or Authentik rejects the authorize
# request with "invalid_request / otherwise malformed". Default [] does NOT allow the code flow — mirror
# the reference provider's grant types (the bug that broke the first login — fixed live + here).
prov.grant_types = list(getattr(ref, "grant_types", []) or ["authorization_code", "refresh_token"])

# redirect_uris: version-safe — CLONE the mirror's own RedirectURI (keeps its matching_mode/type) and
# just swap the URL. (Authentik 2026.8 stores typed RedirectURI dataclasses; the enum name varies by
# version, so we never name it — we reuse the mirror's object.)
import dataclasses

ru = ref.redirect_uris
if isinstance(ru, list) and ru and dataclasses.is_dataclass(ru[0]):
    prov.redirect_uris = [dataclasses.replace(ru[0], url=REDIRECT)]
elif isinstance(ru, list) and ru and isinstance(ru[0], dict):
    prov.redirect_uris = [{**ru[0], "url": REDIRECT}]
else:
    from authentik.providers.oauth2.models import RedirectURI  # last resort

    prov.redirect_uris = [RedirectURI("strict", REDIRECT)]
prov.save()

# scopes: openid/profile/email (+ groups, so isAdmin resolves). Reuse the mirror's if present.
wanted = ["openid", "profile", "email", "groups"]
mappings = list(
    ScopeMapping.objects.filter(scope_name__in=wanted)
) or list(ref.property_mappings.all())
prov.property_mappings.set(mappings)
prov.save()
print(f"[provider] {'created' if created else 'updated'} '{NAME}' · scopes={[getattr(m,'scope_name',m) for m in mappings]}")

# 2. The Application bound to it (slug drives the issuer path).
app, acreated = Application.objects.get_or_create(slug=SLUG, defaults={"name": NAME})
app.name = NAME
app.provider = prov
app.save()
print(f"[application] {'created' if acreated else 'updated'} slug='{SLUG}'")

print("\n===== PASTE INTO deploy/.env.prod =====")
print(f"KTAYL_IAM_OIDC_CLIENT_ID={prov.client_id}")
print(f"KTAYL_IAM_OIDC_CLIENT_SECRET={prov.client_secret}")
print("=======================================")
print("Then grant access to the app (group/policy) in the Authentik UI, and ensure the users who")
print("should be admins are in the group named by KTAYL_IAM_ADMIN_GROUP (default 'Platform Admins').")
