# MASCHINE OS Customer Cloud

## Current pilot status · 14 December 2026

Only the isolated Frankfurt customer project is in scope. This release is for an invitation-only pilot with synthetic data. The sections below “Historical implementation notes” describe earlier milestones, not the current release decision.

- Two email confirmations and authenticated user lookups succeeded on the real Auth service. Both users saw no rows before being assigned. Each now has exactly one active member role in a different synthetic pilot company. Keep email addresses and session credentials out of Git.
- All five tables denied anonymous REST reads. Migration 20261214120345 adds a restrictive live-session check on memberships, indexes, title limits and separate 100-row limits for tasks/projects, file nodes and communication records per company. All three applications consult the membership policy. No data is pruned automatically. Only synthetic pilot data is permitted pending retention and deletion decisions.
- The hosted database passed 54 checks with simulated claims derived from the two pilot identities and a separate membership revocation check, all rolled back. This is separate from signed REST access after assignment. The new CI fixture runs only on a disposable database.
- The client accepts numeric codes or the full original Supabase sign-in link on explicit submission. It sends only the proof to the pinned Auth endpoint, ignores redirects, checks the email and binds the returned user ID to the gateway response. Recovery links are excluded. The preferred template is a numeric email code. Account creation is disabled in this client.
- The gateway will deny customer routes if the provider allows public signup, anonymous sign-in, email auto-confirmation or cannot be verified. Valid settings are cached for at most 30 seconds. This application check cannot change the project's Auth settings or protect direct REST access. RLS is mandatory.

## Repeatable checks

The live Auth settings were verified on 14 December with signup disabled, anonymous sign-in disabled, email enabled and auto-confirmation disabled. Keep these settings in place. The deployment checks them again at runtime. A second hosted sign-in is independent of the confirmation step.

For a new test, provide CUSTOMER_PUBLISHABLE_KEY and the selected PILOT_EMAIL_A or PILOT_EMAIL_B through the local environment, without committing any values. The test only requests a login for an existing account. Run each account separately if the provider rate limit prevents consecutive messages.

```sh
node cinematic/restart/customer/hosted-pilot-check.mjs --pilot=A
node cinematic/restart/customer/hosted-pilot-check.mjs --pilot=B
```

Add `--received` to reuse an unconsumed sign-in link without another email and `--gateway` to check the deployed gateway too. Enter the proof only at the hidden terminal prompt. The harness signs out and checks RLS denial after logout. Neither the browser test nor ordinary CI runs this live command. A browser page exit now requests local logout on a best-effort basis. Explicit sign-out is preferred for confirmation.

## Release checklist

1. Disable new signups and anonymous sign-ins. Keep email confirmation required. Check the email template, redirect destinations, rate limits and delivery. Keep production customers out of the built-in test mail service.
2. Run the interactive hosted check against both invited test users. Keep the two email addresses and the publishable key outside Git. Verify cross-tenant restrictions on real REST reads and writes, logout and denied access after logout. Check the security advisor and avoid password login for this pilot.
3. Before any release, confirm the build and browser checks, validate the hosted gateway and test the actual login from the customer page. Retain the disabled flags until the applicable checks pass. Never pass a secret key to the gateway or static site.
4. Keep model access off. No billing, sending, booking, owner actions or data from the private MASCHINE OS project are part of this test.

## Historical implementation notes

### V72 customer account foundation (review only)

This is not a live customer portal. Existing public chat and shared beta access are unchanged. The new GET /account/me endpoint is disabled unless CUSTOMER_ACCOUNTS_ENABLED=true, CUSTOMER_SUPABASE_URL and CUSTOMER_SUPABASE_PUBLISHABLE_KEY are configured. Use a dedicated customer-only Supabase project, never the owner's MASCHINE OS project. Do not configure any service-role key. Keep public registration off during initial invite-only testing.

## Proposed database contract (not applied)
Generate and review a migration against a dedicated test database before deployment. The following is a provisioning proposal, not a verified migration.

```sql
create table public.customer_tenants (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(name) between 1 and 150)
);
create table public.customer_memberships (
 tenant_id uuid not null references public.customer_tenants(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('owner','member')),
 active boolean not null default true,
 primary key (tenant_id,user_id)
);
alter table public.customer_tenants enable row level security;
alter table public.customer_memberships enable row level security;
revoke all on public.customer_tenants, public.customer_memberships from public, anon, authenticated;
grant select on public.customer_memberships to authenticated;
create policy customer_membership_self_read on public.customer_memberships for select to authenticated
 using (user_id = (select auth.uid()) and active and coalesce((select auth.jwt()->>'is_anonymous'),'true') = 'false');
```

No customer may insert, change or remove their own membership. Provision memberships through an authorized administrative procedure outside the public gateway. User metadata does not grant authorization. Account identity returns only user ID and active membership IDs/roles; neither customer nor beta access authorizes owner operations.

## Release gates
- Verify actual Auth project isolation and email-confirmation settings.
- Verify RLS with two real test accounts in different tenants, an unassigned user, and an anonymous/expired session. Test direct REST calls as well as gateway.
- Test revoked membership, wrong project token, CORS, provider outages and rate limiting; verify no secrets in responses or logs.
- Add customer login/logout UI and session lifecycle, passwordless email delivery, abuse protection and tenant-specific workspace storage.
- Keep existing beta code and public model restrictions unchanged; customer login must not unlock paid model access.
- Run existing Render build and Node tests. Do not merge or publish until checks pass. No database or paid infrastructure was provisioned by this change.

## Customer portal integration
The static portal is built into /customer/. It requests public config from /account/config, then uses email OTP, no self-registration, with a dedicated Supabase Auth project. Set CUSTOMER_PROJECT_ISOLATION_CONFIRMED=true only after verifying that project has no owner data and invite-only Auth, OTP template ({{ .Token }}), appropriate SMTP, rate limits and tested RLS. The current owner bridge project is explicitly rejected. Browser tokens are held in memory only, no refresh or persistent session; sign-out attempts provider logout. Public 3D demo links are not private storage. The new portal and its tests are present in this branch; full Render build, real email delivery and real two-tenant tests remain release gates. Verify provider REST request contracts against the dedicated test deployment before enabling. Do not repurpose the inactive project without auditing its data and configuration.

## V73 workspace pilot
Project, task and flat folder records with status changes, no uploads or external actions. Direct REST uses the end user's access token and a publishable key, not service role. The SQL proposal is not applied. The separate CUSTOMER_WORKSPACE_RLS_VERIFIED flag must remain false until the customer-only database has been provisioned and tested with real identities. The flag is only a UI gate, not a data authorization boundary: verify direct REST access for tenant A/B, anonymous, expired/revoked accounts, cross-tenant POST/PATCH, and attempts to change tenant_id or membership. Verify row and storage quotas before external pilot. No production deployment until those checks and the full static build pass. 

## V73.2 nested file manager pilot
Added root/subfolder navigation, folder creation, TXT/MD/CSV import with strict UTF-8 decoding and 32 KiB limit, text-only preview, tenant and parent validation, and UI clearing on tenant change/logout. No binary upload, HTML rendering, edit, rename, delete, move, or owner tools. The proposed schema has composite tenant/parent/kind foreign keys, sibling uniqueness, no client-chosen IDs, and select/insert-only RLS. CUSTOMER_FILES_RLS_VERIFIED must remain false until a dedicated test database validates direct REST queries and mutations, cross-tenant parent references, document-as-parent attempts, duplicate names, oversized bodies, revoked memberships, and quotas/retention. The UI flag alone is not authorization. Actual provider REST behavior, SQL, browser interaction and complete Render build still require integration testing. No schema has been applied.

## V73.3 customer office
A separate CSS 3D desk is rendered within the authenticated customer portal and routes to the actual existing workspace and file panels based on their verified feature flags. The original public WebGL engine remains unchanged, except for a launcher link from its desktop to the customer portal in a separate tab with noopener/noreferrer. The portal passes no token, tenant ID, data, postMessage or session to the public engine. This is not yet a private WebGL world or an authenticated computer screen inside that engine. Verify full build and real browser navigation, mobile layout, accessibility, logout and tenant switches before release. Existing data and auth gates remain in force.

## V73.4 internal communications
Adds shared company records for email drafts, contacts, date-only internal appointments and internal project requests. No Gmail/Outlook account, mail delivery, invitations, calendar sync, external API or owner access is connected. All active members of a tenant can read and add these shared entries; this is not personal/private correspondence. Proposed schema is not applied. CUSTOMER_COMMS_RLS_VERIFIED remains false until the dedicated database verifies grants and real cross-tenant read/write denial, anonymous and revoked identities, quotas, retention/deletion, and browser behavior. Actual sending and calendar booking require separate per-tenant OAuth, explicit action authorization, audit and delivery proof. This stage uses no paid services.

## V74.1 local customer Jarvis
Read-only rule-based reports and title search using existing user-token scoped workspace, root-file and communication list clients. Retrieval only follows explicit user analysis requests. Maximum 100 items per source; root folder only; no document content analysis, no external model, no mutation or autonomous action. Communication list responses may contain details, but the report context retains only titles, types and appointment dates. Unavailable sources are distinguished from empty sources. Output is cleared on session/tenant changes and stale requests cannot render after switching. Existing database/RLS and deployment gates remain. Real browser and two-tenant integration tests are still required.

## V74.2 local knowledge retrieval
Explicit literal case-insensitive search through authorized TXT/MD/CSV documents using existing file client, no new database grants or model provider. Bounded breadth-first traversal (12 folders including root, depth 4, 20 documents, 15 displayed hits, 3 per document); returned excerpts include source path and line. No index persisted; failed or truncated retrieval is labelled. Tenant/parent/document metadata checked, stale requests stop further reads and do not render after logout or tenant switch. Fixed missing comms.show() on initial account dashboard. No semantic retrieval, PDF extraction or external provider calls. Existing dedicated customer database, RLS verification, quotas, browser checks and full deployment gates remain.

## V74.3 generative customer advice pilot
Separate authenticated POST /account/ask, disabled by default. Requires CUSTOMER_MODEL_ENABLED=true, CUSTOMER_MODEL_BUDGET_CONFIRMED=true, CUSTOMER_MODEL_DATA_TERMS_CONFIRMED=true, a dedicated CUSTOMER_MODEL_KEY distinct from the public beta key, CUSTOMER_MODEL_NAME, and explicit CUSTOMER_MODEL_TENANTS UUID allowlist. Each request requires current customer membership and affirmative per-question transfer confirmation. Only the typed question reaches the model; no automatic document, mail, tenant identifier, tool or owner-data transfer. API response storage is disabled with store:false; this is not a guarantee of zero provider retention. Maximum 2000 input characters, 600 generated tokens including reasoning, 1 active provider request, 3-second spacing, 10 requests by default (1–30 configurable) per gateway process. This in-memory counter resets on restart and is NOT a durable billing cap. Before enabling: verify provider-side limits, dedicated project, privacy/data terms, membership revocation, actual provider contract, browser behavior and live tenant isolation. No real API key added, model request made, paid service activated or deployment performed in this development step. Local analysis continues independently. No conversational memory or autonomous tools yet.

## V74.4 specialist advice profiles
Eight fixed specialist profiles (logistics, office, sales, commerce, coding, automation, marketing, quality) plus general Jarvis route through the existing authenticated question-only model endpoint. A server-owned allowlist determines instructions; unknown profile IDs are denied before provider calls. All share the same membership checks, affirmative per-question transfer confirmation, allowlist, output and process-local quota. These are specialized advisory prompts, not autonomous workers, tool access, independent model instances or execution privileges. No new external service, key or paid model call. Existing database, privacy, persistent budget and deployment gates remain.

## V74.5 advisory coordinator
Session-local routing of an explicit goal and chosen domain to one to three fixed specialist profiles. Separate confirmation per model request, ordered execution, retryable failed steps and stale-session guard. The result is a local concatenation of advisory drafts, not an automatic model synthesis. No previous output or documents are sent to later agents. Quality criteria are independent, not verification of previous responses. Existing model quotas apply; rapid successive requests may receive 429. No persistent job queue, autonomous execution, durable approvals or external business actions. Clear on logout and tenant switch. Release remains gated on actual database, provider, privacy, budget and browser tests.

## V74.5 release preparation (14 December 2026)
The membership proposal is also available as account-schema-proposal.sql. GitHub CI now provisions a disposable PostgreSQL 17.6 service, installs all four schema proposals, and tests row-level isolation and privileges using synthetic users and simulated JWT claims. This is a real PostgreSQL policy/constraint test, not a hosted Supabase Auth or PostgREST end-to-end test. CI also runs the full site build and checks customer and public desktop entry files. Keep hosted flags false until full browser/auth/REST tests with actual test users, quotas, privacy and budget checks succeed. Never run ci-db-bootstrap.sql or ci-db-rls.test.sql against a hosted or existing database. Existing owner project and inactive project are unchanged. Supabase organization selection is required before provisioning a fresh customer project; any nonzero cost requires approval. The changelog was not accessible during review; current Supabase testing documentation was consulted.

## Hosted customer pilot provisioning (14 December 2026)
User approved a new dedicated free-tier Frankfurt customer project. Provisioning succeeded and project is ACTIVE_HEALTHY. The four schema proposals were applied together as customer_portal_initial_schema (migration version 20261214113335). Verified five customer tables with RLS enabled and eight policies in total. The security advisor reports one informational no-policy finding on customer_tenants, intentional because all client grants on that table are revoked. The disposable SQL RLS test and full website build passed in GitHub CI run 49276367743. Hosted Auth, direct REST tests with actual test identities, registration restrictions, email delivery, quotas/retention, browser tests and deployment remain open. No existing project modified, no model activated. Keep customer feature gates disabled until these checks pass.

## Hosted pilot identity acceptance
The full SQL RLS fixture was rerun on the new hosted Customer Cloud in a rollback transaction with synthetic identities, verified HOSTED_RLS_TRANSACTION_PASS and zero remaining users/tenants. Two explicitly labelled test tenants were subsequently provisioned with one synthetic workspace task, document, and internal request each: A 71000000-0000-4000-8000-000000000001 (Logistik), B 71000000-0000-4000-8000-000000000002 (Verwaltung). No persistent Auth users or memberships were created. The available Supabase connector lacks Auth administrative user creation and Auth settings operations. In the Customer Cloud dashboard, disable public signup and anonymous sign-in, configure the email OTP template with {{ .Token }}, verify SMTP and create two distinct test accounts under the operator's control; assign exactly one pilot membership each through admin SQL after verifying identities. Do not insert persistent users directly into auth.users. Run hosted-pilot-check.mjs from the branch with environment variables CUSTOMER_PUBLISHABLE_KEY, PILOT_EMAIL_A, PILOT_EMAIL_B and enter OTPs locally; never commit secrets. The harness verifies actual OTP, gateway account-reader membership, own and foreign REST reads and anonymous denial, without business writes or model calls. This harness has not yet been executed because the real accounts and email delivery are not configured. Hardened local logout while busy, stale pending login generation checks, expiry deadline and workspace form clearing. Full auth/browser and hosted REST mutation tests, quotas/retention and production configuration remain release gates. No paid services or owner-project changes. Changelog endpoint unavailable; current Supabase testing docs consulted.

## Browser acceptance gate
Added a real Chromium test with pinned Playwright 1.56.1, all requests intercepted, synthetic identities and no live network calls. Covers disabled feature gates, mock OTP login, workspace/files/comms, local Jarvis, tenant switching, logout, revoked membership, pagehide during pending identity verification and no persisted tokens. This does not substitute for hosted Auth/REST acceptance. The preceding full CI run 49277501278 passed. Browser gate is required before promotion. No privileged provisioning Edge Function was deployed: the available Supabase tools do not expose Auth admin/settings directly, and a public service-role provisioning workaround would add unnecessary risk. Use the dashboard's Auth administration or an authorized local admin CLI with a dedicated project key, never a service-role key in the public site. Metered browser automation was not used. No hosted data changes in this step.
