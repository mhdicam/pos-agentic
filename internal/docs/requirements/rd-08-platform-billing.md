# Platform Super Admin, Billing & Fleet — Domain Requirements (RD)
Status: draft (for review, not signed off)
Date: 2026-11-03
Baseline: Orbis Commerce PRD v1.4.5 + Phase 2.3 handoff
## Source and traceability
Baseline FR: FR-01, FR-13, FR-PLT (Phase 2.2N). Primary crosswalk: [`handoff traceability`](../handoff/PHASE_2_3_SCREEN_FR_API_DATA_PERMISSION_TRACEABILITY.csv).

## Canonical product requirements / proposed technical contract
**Platform control plane:** tenant 360, lifecycle approvals, plan catalog, invoices/subscription, entitlements/quotas, provider status, device fleet, background job health, support tickets, incident tracking, backups.

**Security:** high-privilege MFA; sensitive changes have maker/checker; per-tenant support grant requires reason/scope/expiry. Platform roles do not get unrestricted PII/content read by default. Revocation has online and bounded offline device semantics.

## Acceptance Criteria (EARS)
- **RD08-01** (Ubiquitous): The system shall require MFA for high-privilege platform roles. Tests: `P23-ROLE-001`, `P23-UX-n22-security`
- **RD08-02** (Ubiquitous): The system shall deny platform roles unrestricted PII or content read by default. Tests: `P23-ROLE-002`, `P23-ROLE-015`
- **RD08-03** (Event): When an admin creates a suspension request, the tenant shall stay active until an independent reviewer approves. Tests: `P23-ROLE-001`, `P23-ROLE-013`, `P23-X40`
- **RD08-04** (Event): When an invoice is settled, the system shall update subscription and entitlement state. Tests: `P23-X38`, `P23-UX-n22-billing`
- **RD08-05** (Event): When revocation is issued, the system shall apply it online immediately and to offline devices within the bounded policy defined in `rd-11-open-decisions.md`. Tests: `P23-X07`, `P23-UX-n22-fleet`
- **RD08-06** (State): While a tenant is in grace or suspended state, the system shall apply the approved plan lifecycle restrictions. Tests: `P23-UX-subscription`
- **RD08-07** (Optional): Where a support grant is requested, the system shall require reason, scope and expiry. Tests: `P23-ROLE-002`, `P23-ROLE-016`
- **RD08-08** (Unwanted): If a plan excludes a module, then the API shall deny direct requests to it even when client navigation shows an old link. Tests: `P23-ROLE-018`, `P23-X39`, `P23-UX-n22-entitlements`
- **RD08-09** (Unwanted): If a maker and checker are the same identity, then the system shall reject the approval. Tests: `P23-ROLE-013`, `P23-X40`
- **RD08-10** (Event): When a tenant owner requests a plan change, the system shall record one PENDING request per tenant and leave the active plan unchanged until a platform admin approves it. Tests: `tests/tenant.test.js` (requestPlan, reject plan request) — prototype only
- **RD08-11** (Unwanted): If a requested lower plan is below current outlet or staff usage, then the system shall reject the request with `DOWNGRADE_BLOCKED` and keep all data. Tests: `tests/tenant.test.js` (requestPlan)
- **RD08-12** (Unwanted): If a platform admin rejects a tenant plan request without a reason of at least 5 characters, then the system shall refuse the rejection. Tests: `tests/tenant.test.js` (reject plan request)
- **RD08-13** (Ubiquitous): The system shall let only owner and finance roles read their own tenant's plan usage and invoices; only the owner may request plan changes. Tests: `tests/tenant.test.js` (billing read)
- **RD08-14** (Ubiquitous): The platform dashboard shall show a needs-attention queue sorted by severity (high, medium, low) and then by age, and every item shall link to the screen that resolves it. Tests: `tests/platform-dash.test.js` (attention order and links) — prototype only
- **RD08-15** (State): While a platform invoice has stayed UNPAID for more than 14 days, the queue shall list it as a high-severity overdue invoice with the tenant and amount. Tests: `tests/platform-dash.test.js` (overdue invoice)
- **RD08-16** (State): While a TRIALING tenant's trial ends within 7 days, the queue shall list it as medium severity; once the trial end date has passed, as high severity. Tests: `tests/platform-dash.test.js` (trial ending)
- **RD08-17** (State): While offline-sync conflicts, pending approval or plan requests, support grants expiring within 30 minutes, or unresolved incidents exist, the queue shall list each as its own item (conflicts grouped per tenant). Tests: `tests/platform-dash.test.js` (queue sources)
- **RD08-18** (Ubiquitous): The dashboard shall show the last 6 months of new tenants and paid-invoice revenue (by payment date), plus MRR, average revenue per active tenant, tenant counts by status, plan mix and the share of suspended tenants. Tests: `tests/platform-dash.test.js` (trends)
- **RD08-19** (Event): When a platform admin reports an incident with a title of at least 5 characters, a severity (MINOR, MAJOR or CRITICAL) and optional affected tenants, the system shall create it as INVESTIGATING with a timeline entry and an audit record. Tests: `tests/platform-dash.test.js` (report incident)
- **RD08-20** (Event): When a platform admin changes an incident status (INVESTIGATING, IDENTIFIED, MONITORING, RESOLVED) with a note of at least 5 characters, the system shall append a timeline entry; moving to RESOLVED shall record the resolution time. Tests: `tests/platform-dash.test.js` (update incident)
- **RD08-21** (Unwanted): If an incident is already RESOLVED, then the system shall refuse further status changes (`INCIDENT_CLOSED`). Tests: `tests/platform-dash.test.js` (closed incident)
- **RD08-22** (Unwanted): If a support or tenant role reports or updates an incident, then the system shall refuse it (`FORBIDDEN`); support may read incidents. Tests: `tests/platform-dash.test.js` (incident permissions)
- **RD08-23** (State): While a MAJOR or CRITICAL incident is not RESOLVED, the queue shall list it as high severity. Tests: `tests/platform-dash.test.js` (queue sources)

## Primary workflow
Plan/entitlement edit → invoice issue/settle → tenant state → monitor fleet sync conflicts → support access approval → audit/recovery.

## API, state and data handoff
- All proposed endpoints and schemas must be finalized via `architecture/api-contract.md`, `architecture/data-model.md`, and an ADR where architectural boundaries change.
- Include `tenant_id`, `outlet_id`/`brand_id` as relevant, actor identity, version/expected state, idempotency and immutable audit/correlation IDs.
- Unit, integration, negative and UI tests must be linked to actual `P23-*` IDs before development ticket is accepted.

## Open review gates
Full business E2E, server authorization, concurrent writes, migration/recovery and production integrations are not covered by the current browser-local prototype. Consult `rd-11-open-decisions.md` and `qa/2026-11-03-mvp-acceptance-spec.md`.
