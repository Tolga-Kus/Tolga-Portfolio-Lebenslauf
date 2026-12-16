-- Review only. Do not apply to a hosted database.
-- Reuse immutable approvals; one V2 step per approval, request_id = approval_id.
-- Existing V1 inserts retain default 1. V2 registration must explicitly use 2.
-- Before enabling V2, restrict legacy history/exchange to protocol_version=1
-- and qualify a separate V2 registration + receipt path. No new grants.
alter table customer_private.jarvis_native_approvals
 add column protocol_version smallint not null default 1
 check (protocol_version in (1,2));
-- No V2 row may be inserted until server-side membership, explicit approval,
-- capability grant, session expiry and exact input have been verified.
-- Existing runtime remains insert/select only; no UPDATE or DELETE.
