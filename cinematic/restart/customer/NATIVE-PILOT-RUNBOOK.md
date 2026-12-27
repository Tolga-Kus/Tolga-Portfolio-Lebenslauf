# Native Jarvis pilot – release gates (V101)

## Confirmed release
Portfolio and gateway Render deploys live at 3340defdac2dc1f017faa105747a629d69bfc843. Browser QA passed desktop, mobile, WebKit with mock customer network. Customer schema migrations 20261214231107 and 20261214231131 applied to dedicated project. Runtime login NOLOGIN, zero grants at migration; native feature remains disabled. No live signed exchange proven. No owner credentials may be used.

## Required order of operations
1. Owner reviews and authorizes merge/deployment of Core #672 and #673. Verify current CI, actual merged SHA and security review. Do not equate merge with live.
2. Deploy dedicated customer-jarvis-draft Edge entry point using reviewed source. HMAC server-to-server only, default disabled. Review JWT gateway configuration against the handler. Provision fresh dedicated HMAC secret via approved secret manager on both sides. Never paste secrets into issues, chat, source or logs. No service-role key.
3. Securely provision the dedicated database login in the customer project with a strong secret, no elevated privileges. Confirm enforced TLS and correct CA. Render API must install locked dependencies (npm ci --ignore-scripts --no-audit --no-fund) and preserve existing invite-only configuration. Verify restricted role and project marker. Leave local worker and unrelated model disabled.
4. Independently validate the exact deployed Core code and tenant isolation with synthetic data. Admin-managed, expiring grant only for pilot A and this one draft capability; do not mark general production ready. The grant cannot be issued by runtime.
5. Turn on native pilot flags only after prior gates. Read-only preflight:
   node cinematic/restart/customer/native-hosted-acceptance.mjs
6. For the actual two-account pilot, set PILOT_EMAIL_A/B to existing invited synthetic test accounts locally, request login links via normal login, then:
   node cinematic/restart/customer/native-hosted-acceptance.mjs --live-pilot
   Enter already received codes/links in hidden terminal input. This command creates one synthetic order, two native exchanges and durable audit receipts; no publication, purchase, or model call. No automatic retry. Stop on any failure. A synthetic order and receipts remain due audit retention. Do not reuse real customer information.
7. Record only PASS labels, release identifiers, test scope and sanitized evidence. Verify live browser UI independently. Keep external effects disabled. Do not grant public or general tenant access based on this pilot. Roll back by disabling native feature and grant, not deleting records.

## Known blockers
Core PRs await owner review/merge; dedicated secret provisioning is not available in the connected Supabase tool set; production login remains disabled until approved setup. The prior hosted synthetic SQL mutation was blocked and was not retried. Actual external HTTP reachability and two real OTP sessions still require verification. The test script is not itself a live success.
