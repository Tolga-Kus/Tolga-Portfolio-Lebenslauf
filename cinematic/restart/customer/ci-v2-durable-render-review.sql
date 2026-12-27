-- DISPOSABLE CI REVIEW ONLY. Never apply to hosted data or register runtime.
-- Requires existing customer schema, V2, #206 disposable clock identity helper.
do $$ begin
 if current_database() <> 'customer_ci' or session_user <> 'postgres' then
  raise exception 'Disposable customer_ci required';
 end if;
end $$;
create role ci_dreview_definer nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
create role ci_dreview_stager nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
create role ci_dreview_reviewer nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema customer_private,public to ci_dreview_definer;
grant usage on schema customer_private to ci_dreview_stager,ci_dreview_reviewer;
grant execute on function customer_private.ci_artifact_identity_now(uuid,uuid) to ci_dreview_definer;
grant select(tenant_id,user_id,role,active) on public.customer_memberships to ci_dreview_definer;
grant select(id,tenant_id,status,goal) on public.customer_agent_orders to ci_dreview_definer;
grant select(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,input,approved_at,expires_at,protocol_version) on customer_private.jarvis_native_approvals to ci_dreview_definer;
grant select(request_id,approval_id,tenant_id,order_id,status,outcome) on customer_private.jarvis_native_receipts to ci_dreview_definer;
grant select(tenant_id,capability_id,core_project_ref,core_commit,evidence_hash,checked_at,expires_at,enabled) on customer_private.jarvis_native_capability_grants to ci_dreview_definer;
create policy ci_dreview_member on public.customer_memberships for select to ci_dreview_definer using (tenant_id::text=current_setting('ci_dreview.tenant',true) and user_id::text=current_setting('ci_dreview.user',true));
create policy ci_dreview_order on public.customer_agent_orders for select to ci_dreview_definer using (tenant_id::text=current_setting('ci_dreview.tenant',true) and id::text=current_setting('ci_dreview.order',true));
create policy ci_dreview_source on customer_private.jarvis_native_approvals for select to ci_dreview_definer using (tenant_id::text=current_setting('ci_dreview.tenant',true) and order_id::text=current_setting('ci_dreview.order',true) and requester::text=current_setting('ci_dreview.user',true) and session_id::text=current_setting('ci_dreview.session',true));
create policy ci_dreview_receipt on customer_private.jarvis_native_receipts for select to ci_dreview_definer using (tenant_id::text=current_setting('ci_dreview.tenant',true) and order_id::text=current_setting('ci_dreview.order',true));
create policy ci_dreview_grant on customer_private.jarvis_native_capability_grants for select to ci_dreview_definer using (tenant_id::text=current_setting('ci_dreview.tenant',true));

-- Synthetic admin-seeded independent intent/provenance fixture. This is NOT a
-- render approval. Neither runtime can write/seed this or the old #206 tables.
create table customer_private.ci_dreview_intent(
 id uuid primary key,tenant_id uuid not null,order_id uuid not null,user_id uuid not null,session_id uuid not null,source_approval_id uuid not null,
 expected_descriptor jsonb not null,source_outcome_hash text not null check(source_outcome_hash~'^[a-f0-9]{64}$'),
 grant_evidence_hash text not null check(grant_evidence_hash~'^[a-f0-9]{64}$'),expires_at timestamptz not null,
 foreign key(source_approval_id,tenant_id,order_id) references customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id) on delete restrict,
 foreign key(source_approval_id) references customer_private.jarvis_native_receipts(request_id) on delete restrict,
 unique(id,tenant_id,order_id,user_id,session_id),
 check(id<>source_approval_id),check(jsonb_typeof(expected_descriptor)='object' and octet_length(expected_descriptor::text)<=8192)
);
create table customer_private.ci_dreview_pending(
 review_id uuid primary key,intent_id uuid not null unique,tenant_id uuid not null,order_id uuid not null,user_id uuid not null,session_id uuid not null,
 envelope_bytes bytea not null check(octet_length(envelope_bytes) between 2 and 16384),
 envelope jsonb not null,review_digest text not null check(review_digest=encode(sha256(envelope_bytes),'hex')),
 created_ms bigint not null check(created_ms>0),
 expires_ms bigint not null check(expires_ms>created_ms),
 foreign key(intent_id,tenant_id,order_id,user_id,session_id) references customer_private.ci_dreview_intent(id,tenant_id,order_id,user_id,session_id) on delete restrict,
 check(review_id=(envelope->'descriptor'->>'renderApprovalId')::uuid),
 check(intent_id=(envelope->>'intentId')::uuid)
);
create table customer_private.ci_dreview_decision(
 review_id uuid primary key references customer_private.ci_dreview_pending(review_id) on delete restrict,
 decision text not null check(decision in ('approve_render','reject_render')),
 decision_bytes bytea not null check(octet_length(decision_bytes) between 2 and 2048),
 decision_digest text not null check(decision_digest=encode(sha256(decision_bytes),'hex')),
 decided_ms bigint not null check(decided_ms>0),
 unique(review_id,decision_digest,decision)
);
create table customer_private.ci_dreview_revoke(
 review_id uuid primary key references customer_private.ci_dreview_pending(review_id) on delete restrict
);
create table customer_private.ci_dreview_artifact(
 review_id uuid primary key,decision_digest text not null,decision text not null check(decision='approve_render'),
 artifact_id uuid not null unique,version_id uuid not null unique,descriptor jsonb not null,html bytea not null,
 foreign key(review_id,decision_digest,decision) references customer_private.ci_dreview_decision(review_id,decision_digest,decision) on delete restrict,
 check(artifact_id<>version_id),check(octet_length(html) between 1 and 2097152),
 check(coalesce(descriptor->>'mimeType'='text/html; charset=utf-8' and descriptor->>'version'='1' and descriptor->>'renderApprovalId'=review_id::text and descriptor->>'artifactId'=artifact_id::text and descriptor->>'versionId'=version_id::text and descriptor->>'byteLength'=octet_length(html)::text and descriptor->>'contentHash'=encode(sha256(html),'hex'),false))
);
alter table customer_private.ci_dreview_intent enable row level security;
alter table customer_private.ci_dreview_intent force row level security;
alter table customer_private.ci_dreview_pending enable row level security;
alter table customer_private.ci_dreview_pending force row level security;
alter table customer_private.ci_dreview_decision enable row level security;
alter table customer_private.ci_dreview_decision force row level security;
alter table customer_private.ci_dreview_revoke enable row level security;
alter table customer_private.ci_dreview_revoke force row level security;
alter table customer_private.ci_dreview_artifact enable row level security;
alter table customer_private.ci_dreview_artifact force row level security;
revoke all on customer_private.ci_dreview_intent,customer_private.ci_dreview_pending,customer_private.ci_dreview_decision,customer_private.ci_dreview_revoke,customer_private.ci_dreview_artifact from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_dreview_stager,ci_dreview_reviewer;
grant select on customer_private.ci_dreview_intent,customer_private.ci_dreview_pending,customer_private.ci_dreview_decision,customer_private.ci_dreview_revoke,customer_private.ci_dreview_artifact to ci_dreview_definer;
grant insert on customer_private.ci_dreview_pending,customer_private.ci_dreview_decision,customer_private.ci_dreview_revoke,customer_private.ci_dreview_artifact to ci_dreview_definer;
create policy ci_dreview_intent_scope on customer_private.ci_dreview_intent for select to ci_dreview_definer using(id::text=current_setting('ci_dreview.intent',true) and tenant_id::text=current_setting('ci_dreview.tenant',true) and order_id::text=current_setting('ci_dreview.order',true) and user_id::text=current_setting('ci_dreview.user',true) and session_id::text=current_setting('ci_dreview.session',true));
create policy ci_dreview_pending_read on customer_private.ci_dreview_pending for select to ci_dreview_definer using(review_id::text=current_setting('ci_dreview.review',true) and tenant_id::text=current_setting('ci_dreview.tenant',true) and order_id::text=current_setting('ci_dreview.order',true) and user_id::text=current_setting('ci_dreview.user',true) and session_id::text=current_setting('ci_dreview.session',true));
create policy ci_dreview_pending_write on customer_private.ci_dreview_pending for insert to ci_dreview_definer with check(review_id::text=current_setting('ci_dreview.review',true) and intent_id::text=current_setting('ci_dreview.intent',true) and tenant_id::text=current_setting('ci_dreview.tenant',true) and order_id::text=current_setting('ci_dreview.order',true) and user_id::text=current_setting('ci_dreview.user',true) and session_id::text=current_setting('ci_dreview.session',true));
create policy ci_dreview_decision_read on customer_private.ci_dreview_decision for select to ci_dreview_definer using(review_id::text=current_setting('ci_dreview.review',true) and exists(select 1 from customer_private.ci_dreview_pending p where p.review_id=ci_dreview_decision.review_id));
create policy ci_dreview_decision_write on customer_private.ci_dreview_decision for insert to ci_dreview_definer with check(review_id::text=current_setting('ci_dreview.review',true) and exists(select 1 from customer_private.ci_dreview_pending p where p.review_id=ci_dreview_decision.review_id));
create policy ci_dreview_revoke_read on customer_private.ci_dreview_revoke for select to ci_dreview_definer using(review_id::text=current_setting('ci_dreview.review',true) and exists(select 1 from customer_private.ci_dreview_pending p where p.review_id=ci_dreview_revoke.review_id));
create policy ci_dreview_revoke_write on customer_private.ci_dreview_revoke for insert to ci_dreview_definer with check(review_id::text=current_setting('ci_dreview.review',true) and exists(select 1 from customer_private.ci_dreview_pending p where p.review_id=ci_dreview_revoke.review_id));
create policy ci_dreview_artifact_read on customer_private.ci_dreview_artifact for select to ci_dreview_definer using(review_id::text=current_setting('ci_dreview.review',true) and exists(select 1 from customer_private.ci_dreview_pending p where p.review_id=ci_dreview_artifact.review_id));
create policy ci_dreview_artifact_write on customer_private.ci_dreview_artifact for insert to ci_dreview_definer with check(review_id::text=current_setting('ci_dreview.review',true) and exists(select 1 from customer_private.ci_dreview_pending p where p.review_id=ci_dreview_artifact.review_id));

-- Fixed ASCII scalar descriptor only. Reconstruct the exact JavaScript
-- insertion order, not generic JSONB text or numeric reserialization.
create function customer_private.ci_dreview_descriptor(d jsonb) returns bytea language plpgsql immutable set search_path='' as $$
declare ks text[]:=array['schemaVersion','tenantId','userId','sessionId','orderId','approvalId','requestId','renderApprovalId','missionId','stepIndex','capabilityId','resultRef','coreCommit','approvedInputHash','designId','registryVersion','designSourceCommit','registryReviewCommit','registryManifestSha256','renderReceiptHash','artifactId','versionId','version','contentHash','byteLength','mimeType','approvalExpiresAt','renderApprovalExpiresAt'];
 ids text[]:=array['tenantId','userId','sessionId','orderId','approvalId','requestId','renderApprovalId','missionId','resultRef','artifactId','versionId'];
 nums text[]:=array['schemaVersion','stepIndex','registryVersion','version','byteLength','approvalExpiresAt','renderApprovalExpiresAt'];
 k text; v text; s text; generated text[];
begin
 if d is null or jsonb_typeof(d)<>'object' or not(d ?& ks) or d-ks<>'{}'::jsonb then return null;end if;
 foreach k in array ks loop
  if k=any(nums) then
   if jsonb_typeof(d->k)<>'number' or (d->>k)!~'^(0|[1-9][0-9]{0,15})$' or (d->>k)::numeric>9007199254740991 then return null;end if;
  elsif jsonb_typeof(d->k)<>'string' then return null;
  end if;
 end loop;
 foreach k in array ids loop if (d->>k)!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then return null;end if;end loop;
 foreach k in array array['coreCommit','designSourceCommit','registryReviewCommit'] loop if (d->>k)!~'^[a-f0-9]{40}$' then return null;end if;end loop;
 foreach k in array array['approvedInputHash','registryManifestSha256','renderReceiptHash','contentHash'] loop if (d->>k)!~'^[a-f0-9]{64}$' then return null;end if;end loop;
 if d->>'schemaVersion'<>'1' or d->>'version'<>'1' or d->>'registryVersion'<>'1' or d->>'designId'<>'murmur' or d->>'capabilityId'<>'landing_page.draft.generate' or d->>'mimeType'<>'text/html; charset=utf-8' or d->>'approvalId'<>d->>'requestId' or (d->>'stepIndex')::numeric>10000 or (d->>'byteLength')::numeric not between 1 and 2097152 or (d->>'approvalExpiresAt')::numeric<=0 or (d->>'renderApprovalExpiresAt')::numeric<=0 then return null;end if;
 generated:=array[d->>'renderApprovalId',d->>'artifactId',d->>'versionId'];
 if generated[1]=generated[2] or generated[1]=generated[3] or generated[2]=generated[3] then return null;end if;
 foreach k in array array['tenantId','userId','sessionId','orderId','approvalId','requestId','missionId','resultRef'] loop if (d->>k)=any(generated) then return null;end if;end loop;
 select string_agg(to_json(key)::text||':'||(d->key)::text,',' order by ord) into s from unnest(ks) with ordinality as x(key,ord);
 return convert_to('{'||s||'}','UTF8');
end $$;
create function customer_private.ci_dreview_envelope(raw bytea,digest text) returns jsonb language plpgsql immutable set search_path='' as $$
declare e jsonb; d bytea; s text; k text;
begin
 if raw is null or octet_length(raw) not between 2 and 16384 or digest is null or digest!~'^[a-f0-9]{64}$' or encode(sha256(raw),'hex')<>digest then return null;end if;
 begin e:=convert_from(raw,'UTF8')::jsonb;exception when invalid_text_representation or character_not_in_repertoire or untranslatable_character or numeric_value_out_of_range then return null;end;
 if jsonb_typeof(e)<>'object' or not(e ?& array['schemaVersion','descriptor','sourceOutcomeHash','intentId','grantEvidenceHash','challengeHash']) or e-array['schemaVersion','descriptor','sourceOutcomeHash','intentId','grantEvidenceHash','challengeHash']<>'{}'::jsonb or e->'schemaVersion'<>'1'::jsonb then return null;end if;
 foreach k in array array['sourceOutcomeHash','grantEvidenceHash','challengeHash'] loop if jsonb_typeof(e->k)<>'string' or (e->>k)!~'^[a-f0-9]{64}$' then return null;end if;end loop;
 if jsonb_typeof(e->'intentId')<>'string' or (e->>'intentId')!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then return null;end if;
 d:=customer_private.ci_dreview_descriptor(e->'descriptor');if d is null then return null;end if;
 foreach k in array array['approvalId','renderApprovalId','artifactId','versionId'] loop if e->>'intentId'=e->'descriptor'->>k then return null;end if;end loop;
 s:='{"schemaVersion":1,"descriptor":'||convert_from(d,'UTF8')||',"sourceOutcomeHash":'||to_json(e->>'sourceOutcomeHash')::text||',"intentId":'||to_json(e->>'intentId')::text||',"grantEvidenceHash":'||to_json(e->>'grantEvidenceHash')::text||',"challengeHash":'||to_json(e->>'challengeHash')::text||'}';
 if convert_to(s,'UTF8')<>raw then return null;end if;
 return e;
end $$;
create function customer_private.ci_dreview_decision_value(raw bytea,digest text,review uuid,review_digest text) returns jsonb language plpgsql immutable set search_path='' as $$
declare d jsonb; s text;
begin
 if raw is null or octet_length(raw) not between 2 and 2048 or digest is null or digest!~'^[a-f0-9]{64}$' or encode(sha256(raw),'hex')<>digest then return null;end if;
 begin d:=convert_from(raw,'UTF8')::jsonb;exception when invalid_text_representation or character_not_in_repertoire or untranslatable_character or numeric_value_out_of_range then return null;end;
 if jsonb_typeof(d)<>'object' or not(d ?& array['schemaVersion','reviewId','reviewDigest','decision','decidedAt']) or d-array['schemaVersion','reviewId','reviewDigest','decision','decidedAt']<>'{}'::jsonb or d->'schemaVersion'<>'1'::jsonb or jsonb_typeof(d->'reviewId')<>'string' or d->>'reviewId'<>review::text or jsonb_typeof(d->'reviewDigest')<>'string' or d->>'reviewDigest'<>review_digest or jsonb_typeof(d->'decision')<>'string' or d->>'decision' not in ('approve_render','reject_render') or jsonb_typeof(d->'decidedAt')<>'number' or (d->>'decidedAt')!~'^[1-9][0-9]{0,15}$' or (d->>'decidedAt')::numeric>9007199254740991 then return null;end if;
 s:='{"schemaVersion":1,"reviewId":'||to_json(d->>'reviewId')::text||',"reviewDigest":'||to_json(d->>'reviewDigest')::text||',"decision":'||to_json(d->>'decision')::text||',"decidedAt":'||(d->>'decidedAt')||'}';
 if convert_to(s,'UTF8')<>raw then return null;end if;
 return d;
end $$;

create function customer_private.ci_dreview_scope(p_review uuid,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_intent uuid) returns void language plpgsql volatile set search_path='' as $$
begin
 perform set_config('ci_dreview.review',coalesce(p_review::text,''),true),set_config('ci_dreview.tenant',coalesce(p_tenant::text,''),true),set_config('ci_dreview.order',coalesce(p_order::text,''),true),set_config('ci_dreview.user',coalesce(p_user::text,''),true),set_config('ci_dreview.session',coalesce(p_session::text,''),true),set_config('ci_dreview.intent',coalesce(p_intent::text,''),true);
end $$;
create function customer_private.ci_dreview_owner(p_tenant uuid,p_user uuid,p_session uuid) returns boolean language sql volatile set search_path='' as $$
 select customer_private.ci_artifact_identity_now(p_user,p_session) and exists(select 1 from public.customer_memberships where tenant_id=p_tenant and user_id=p_user and active and role='owner')
$$;
create function customer_private.ci_dreview_live(e jsonb,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid) returns boolean language plpgsql volatile set search_path='' as $$
declare d jsonb:=e->'descriptor'; now_ms bigint:=floor(extract(epoch from clock_timestamp())*1000)::bigint;expiry_ms bigint:=(d->>'renderApprovalExpiresAt')::bigint;
begin
 if not customer_private.ci_dreview_owner(p_tenant,p_user,p_session) or expiry_ms<=now_ms or expiry_ms>now_ms+300000 then return false;end if;
 return exists(select 1 from customer_private.ci_dreview_intent i
 join customer_private.jarvis_native_approvals a on a.approval_id=i.source_approval_id and a.tenant_id=i.tenant_id and a.order_id=i.order_id and a.requester=i.user_id and a.session_id=i.session_id
 join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id
 join public.customer_agent_orders o on o.id=i.order_id and o.tenant_id=i.tenant_id
 join customer_private.jarvis_native_capability_grants g on g.tenant_id=i.tenant_id and g.capability_id=a.capability_id
 where i.id=(e->>'intentId')::uuid and i.tenant_id=p_tenant and i.order_id=p_order and i.user_id=p_user and i.session_id=p_session
 and i.expected_descriptor=d and i.source_outcome_hash=e->>'sourceOutcomeHash' and i.grant_evidence_hash=e->>'grantEvidenceHash'
 and i.expires_at>clock_timestamp() and expiry_ms<=floor(extract(epoch from i.expires_at)*1000)::bigint
 and a.expires_at>clock_timestamp() and a.approved_at<=clock_timestamp() and a.protocol_version=2
 and a.approval_id=(d->>'approvalId')::uuid and a.capability_id='landing_page.draft.generate'
 and o.status='draft' and o.goal=a.goal and r.status='draft_ready' and r.request_id=a.approval_id
 and r.outcome->>'resultRef'=d->>'resultRef' and r.outcome->>'requestId'=a.approval_id::text and r.outcome->>'approvalId'=a.approval_id::text and r.outcome->>'tenantId'=p_tenant::text and r.outcome->>'orderId'=p_order::text
 and r.outcome->>'status'='draft_ready' and r.outcome->'reviewRequired'='true'::jsonb and r.outcome->'productionReady'='false'::jsonb and r.outcome->'payload'->>'draft_status'='DRAFT_ONLY'
 and d->>'approvedInputHash'=encode(sha256(convert_to(a.input::text,'UTF8')),'hex') and e->>'sourceOutcomeHash'=encode(sha256(convert_to(r.outcome::text,'UTF8')),'hex')
 and d->>'approvalExpiresAt'=floor(extract(epoch from a.expires_at)*1000)::bigint::text and expiry_ms<=floor(extract(epoch from a.expires_at)*1000)::bigint
 and g.enabled and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=d->>'coreCommit' and g.evidence_hash='sha256:'||(e->>'grantEvidenceHash')
 and g.checked_at<=clock_timestamp() and g.checked_at>clock_timestamp()-interval '24 hours' and g.expires_at>clock_timestamp()
 and expiry_ms<=floor(extract(epoch from g.expires_at)*1000)::bigint and expiry_ms<=floor(extract(epoch from (g.checked_at+interval '24 hours'))*1000)::bigint);
end $$;

create function customer_private.ci_dreview_stage(p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_envelope bytea,p_review_digest text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare e jsonb; d jsonb; review uuid; intent uuid; created bigint; saved uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then return null;end if;
 e:=customer_private.ci_dreview_envelope(p_envelope,p_review_digest);if e is null then return null;end if;
 d:=e->'descriptor';review:=(d->>'renderApprovalId')::uuid;intent:=(e->>'intentId')::uuid;
 if p_tenant is distinct from (d->>'tenantId')::uuid or p_order is distinct from (d->>'orderId')::uuid or p_user is distinct from (d->>'userId')::uuid or p_session is distinct from (d->>'sessionId')::uuid then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('ci_dreview:'||review::text,0));
 perform pg_advisory_xact_lock(hashtextextended('ci_dreview:intent:'||intent::text,0));
 perform customer_private.ci_dreview_scope(review,p_tenant,p_order,p_user,p_session,intent);
 if not customer_private.ci_dreview_live(e,p_tenant,p_order,p_user,p_session) then return null;end if;
 created:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if created>=(d->>'renderApprovalExpiresAt')::bigint then return null;end if;
 insert into customer_private.ci_dreview_pending values(review,intent,p_tenant,p_order,p_user,p_session,p_envelope,e,p_review_digest,created,(d->>'renderApprovalExpiresAt')::bigint) on conflict do nothing returning review_id into saved;
 if saved is null then return null;end if;
 return jsonb_build_object('reviewId',saved,'reviewDigest',p_review_digest,'state','pending_review_fixture');
end $$;
create function customer_private.ci_dreview_decide(p_review uuid,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_review_digest text,p_challenge text,p_decision bytea,p_decision_digest text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p customer_private.ci_dreview_pending%rowtype; d jsonb; decided bigint; at_ms bigint; saved uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' or p_review is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('ci_dreview:'||p_review::text,0));
 perform customer_private.ci_dreview_scope(p_review,p_tenant,p_order,p_user,p_session,null);
 select * into p from customer_private.ci_dreview_pending where review_id=p_review;
 if not found or p.review_digest is distinct from p_review_digest or p_challenge is null or p_challenge!~'^[a-f0-9]{64}$' or encode(sha256(decode(p_challenge,'hex')),'hex')<>p.envelope->>'challengeHash' then return null;end if;
 perform customer_private.ci_dreview_scope(p_review,p_tenant,p_order,p_user,p_session,p.intent_id);
 if exists(select 1 from customer_private.ci_dreview_revoke where review_id=p_review) or not customer_private.ci_dreview_live(p.envelope,p_tenant,p_order,p_user,p_session) then return null;end if;
 d:=customer_private.ci_dreview_decision_value(p_decision,p_decision_digest,p_review,p_review_digest);if d is null then return null;end if;
 decided:=(d->>'decidedAt')::bigint;at_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if at_ms>=p.expires_ms or decided<p.created_ms or decided>at_ms or decided<at_ms-30000 or decided>=p.expires_ms then return null;end if;
 insert into customer_private.ci_dreview_decision values(p_review,d->>'decision',p_decision,p_decision_digest,decided) on conflict do nothing returning review_id into saved;
 if saved is null then return null;end if;
 return jsonb_build_object('reviewId',saved,'reviewDigest',p_review_digest,'decisionDigest',p_decision_digest,'state',case when d->>'decision'='approve_render' then 'approved_review_fixture' else 'rejected_review_fixture' end);
end $$;
create function customer_private.ci_dreview_claim(p_review uuid,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_review_digest text,p_decision_digest text,p_html bytea) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p customer_private.ci_dreview_pending%rowtype; d jsonb; saved uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' or p_review is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('ci_dreview:'||p_review::text,0));
 perform customer_private.ci_dreview_scope(p_review,p_tenant,p_order,p_user,p_session,null);
 select * into p from customer_private.ci_dreview_pending where review_id=p_review;
 if not found or p.review_digest is distinct from p_review_digest then return null;end if;
 perform customer_private.ci_dreview_scope(p_review,p_tenant,p_order,p_user,p_session,p.intent_id);
 d:=p.envelope->'descriptor';
 -- Serialize any cross-review artifact/version identity collision before
 -- re-reading current source/clock; no unique-index wait after authorization.
 perform pg_advisory_xact_lock(hashtextextended('ci_dreview:artifact:'||(d->>'artifactId'),0));
 perform pg_advisory_xact_lock(hashtextextended('ci_dreview:version:'||(d->>'versionId'),0));
 if exists(select 1 from customer_private.ci_dreview_revoke where review_id=p_review) or not exists(select 1 from customer_private.ci_dreview_decision where review_id=p_review and decision_digest=p_decision_digest and decision='approve_render') or not customer_private.ci_dreview_live(p.envelope,p_tenant,p_order,p_user,p_session) then return null;end if;
 if p_html is null or octet_length(p_html) not between 1 and 2097152 or d->>'byteLength'<>octet_length(p_html)::text or d->>'contentHash'<>encode(sha256(p_html),'hex') then return null;end if;
 begin perform convert_from(p_html,'UTF8');exception when character_not_in_repertoire or untranslatable_character then return null;end;
 if not customer_private.ci_dreview_live(p.envelope,p_tenant,p_order,p_user,p_session) or floor(extract(epoch from clock_timestamp())*1000)::bigint>=p.expires_ms then return null;end if;
 -- Unique decision+artifact row is the atomic claim; no separate claimed
 -- marker or generic artifact approval can bypass the exact review state.
 insert into customer_private.ci_dreview_artifact values(p_review,p_decision_digest,'approve_render',(d->>'artifactId')::uuid,(d->>'versionId')::uuid,d,p_html) on conflict do nothing returning review_id into saved;
 if saved is null then return null;end if;
 return jsonb_build_object('reviewId',saved,'reviewDigest',p_review_digest,'decisionDigest',p_decision_digest,'descriptor',d,'state','claimed_review_fixture');
end $$;
create function customer_private.ci_dreview_revoke_review(p_review uuid,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_review_digest text) returns boolean language plpgsql volatile security definer set search_path='' as $$
declare p customer_private.ci_dreview_pending%rowtype; saved uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' or p_review is null then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('ci_dreview:'||p_review::text,0));
 perform customer_private.ci_dreview_scope(p_review,p_tenant,p_order,p_user,p_session,null);
 select * into p from customer_private.ci_dreview_pending where review_id=p_review;
 if not found or p.review_digest is distinct from p_review_digest or not customer_private.ci_dreview_owner(p_tenant,p_user,p_session) then return false;end if;
 if exists(select 1 from customer_private.ci_dreview_artifact where review_id=p_review) or exists(select 1 from customer_private.ci_dreview_decision where review_id=p_review and decision='reject_render') then return false;end if;
 insert into customer_private.ci_dreview_revoke values(p_review) on conflict do nothing returning review_id into saved;
 return saved is not null;
end $$;
create function customer_private.ci_dreview_read_receipt(p_review uuid,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_review_digest text) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare p customer_private.ci_dreview_pending%rowtype; result jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' or p_review is null then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('ci_dreview:'||p_review::text,0));
 perform customer_private.ci_dreview_scope(p_review,p_tenant,p_order,p_user,p_session,null);
 select * into p from customer_private.ci_dreview_pending where review_id=p_review;
 if not found or p.review_digest is distinct from p_review_digest then return null;end if;
 perform customer_private.ci_dreview_scope(p_review,p_tenant,p_order,p_user,p_session,p.intent_id);
 if exists(select 1 from customer_private.ci_dreview_revoke where review_id=p_review) or not customer_private.ci_dreview_live(p.envelope,p_tenant,p_order,p_user,p_session) then return null;end if;
 select jsonb_build_object('reviewId',a.review_id,'reviewDigest',p.review_digest,'decisionDigest',a.decision_digest,'descriptor',a.descriptor,'state','claimed_review_fixture') into result from customer_private.ci_dreview_artifact a where a.review_id=p_review;
 return result;
end $$;

alter function customer_private.ci_dreview_descriptor(jsonb) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_envelope(bytea,text) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_decision_value(bytea,text,uuid,text) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_scope(uuid,uuid,uuid,uuid,uuid,uuid) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_owner(uuid,uuid,uuid) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_live(jsonb,uuid,uuid,uuid,uuid) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_stage(uuid,uuid,uuid,uuid,bytea,text) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_decide(uuid,uuid,uuid,uuid,uuid,text,text,bytea,text) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_claim(uuid,uuid,uuid,uuid,uuid,text,text,bytea) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_revoke_review(uuid,uuid,uuid,uuid,uuid,text) owner to ci_dreview_definer;
alter function customer_private.ci_dreview_read_receipt(uuid,uuid,uuid,uuid,uuid,text) owner to ci_dreview_definer;
revoke all on function customer_private.ci_dreview_descriptor(jsonb),customer_private.ci_dreview_envelope(bytea,text),customer_private.ci_dreview_decision_value(bytea,text,uuid,text),customer_private.ci_dreview_scope(uuid,uuid,uuid,uuid,uuid,uuid),customer_private.ci_dreview_owner(uuid,uuid,uuid),customer_private.ci_dreview_live(jsonb,uuid,uuid,uuid,uuid),customer_private.ci_dreview_stage(uuid,uuid,uuid,uuid,bytea,text),customer_private.ci_dreview_decide(uuid,uuid,uuid,uuid,uuid,text,text,bytea,text),customer_private.ci_dreview_claim(uuid,uuid,uuid,uuid,uuid,text,text,bytea),customer_private.ci_dreview_revoke_review(uuid,uuid,uuid,uuid,uuid,text),customer_private.ci_dreview_read_receipt(uuid,uuid,uuid,uuid,uuid,text) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_dreview_stager,ci_dreview_reviewer;
grant execute on function customer_private.ci_dreview_stage(uuid,uuid,uuid,uuid,bytea,text),customer_private.ci_dreview_claim(uuid,uuid,uuid,uuid,uuid,text,text,bytea),customer_private.ci_dreview_read_receipt(uuid,uuid,uuid,uuid,uuid,text) to ci_dreview_stager;
grant execute on function customer_private.ci_dreview_decide(uuid,uuid,uuid,uuid,uuid,text,text,bytea,text),customer_private.ci_dreview_revoke_review(uuid,uuid,uuid,uuid,uuid,text) to ci_dreview_reviewer;
