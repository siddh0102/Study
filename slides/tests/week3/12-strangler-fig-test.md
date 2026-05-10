# Test — Strangler Fig Pattern

> Sources: Martin Fowler, *StranglerFigApplication*; AWS Prescriptive Guidance
> Questions: 10 scenario-based

---

## Q1: You are presenting a strangler fig migration plan to a non-technical executive board. They ask: "Why can't we just rewrite it all at once? It would be faster." How do you explain the risk of big-bang rewrites vs. incremental migration?

### Key Points (self-grade checklist)
- [ ] Big-bang rewrites spend months/years building without user feedback, accumulating risk until the switch
- [ ] When the switch happens, everything breaks at once with no partial rollback — it is all-or-nothing
- [ ] Strangler fig delivers value incrementally — each extracted capability can be validated in production
- [ ] Rollback is trivial (route back to monolith) vs. impossible in big-bang (months of diverged data)
- [ ] Historical failure rate of big-bang rewrites is very high (Netscape, many enterprise projects)

### Red Flags
- Not addressing the risk accumulation problem of big-bang
- Using only technical arguments without business impact framing
- Not explaining rollback simplicity as a risk management tool

### Reference Answer
Big-bang rewrites fail because you accumulate risk without validation for months or years. When you finally flip the switch: everything changes at once, bugs surface in dozens of places simultaneously, users cannot revert to the old system (data has diverged), and there is no partial rollback. Strangler fig is the opposite: each capability is extracted and validated independently in production. If something goes wrong, you route traffic back to the monolith (which is still running) in seconds. The board gets visibility into progress every sprint, not a binary "done/not done" after 18 months. We deliver value continuously rather than accumulating a massive bet that pays off all-at-once or fails all-at-once.

---

## Q2: You have placed an API Gateway in front of your monolith as the first step of a strangler fig migration. After deploying, you notice P99 latency increased by 15ms across all endpoints. Stakeholders are concerned. How do you address this?

### Key Points (self-grade checklist)
- [ ] The extra network hop (client → gateway → monolith) adds latency — this is expected and normal
- [ ] 15ms at P99 is typically acceptable for the architectural optionality it provides
- [ ] If unacceptable, optimize: co-locate gateway and monolith, use efficient protocols, reduce TLS negotiation overhead
- [ ] Frame the trade-off: 15ms latency now enables zero-downtime migration for months to come
- [ ] This was a known cost that should have been communicated upfront as part of the plan

### Red Flags
- Panicking about 15ms without contextualizing it
- Removing the gateway to eliminate latency (abandoning the migration approach)
- Not having anticipated and communicated this trade-off upfront

### Reference Answer
The 15ms increase is the expected cost of the extra network hop — client to gateway to monolith instead of client to monolith directly. This is the price of architectural optionality: the gateway enables zero-downtime, zero-risk traffic shifting for every future extraction. Trade-off framing for stakeholders: "15ms buys us the ability to migrate any endpoint without downtime or user impact for the next 18 months." If 15ms is genuinely problematic (latency-sensitive trading system), optimize: co-locate gateway and monolith in the same availability zone, use HTTP/2 keep-alive connections, minimize TLS renegotiation. But for most systems, 15ms is well within acceptable tolerance. This cost should have been communicated in the migration plan upfront — no surprises.

---

## Q3: Six months into a strangler fig migration, you check metrics and discover that while you have been extracting services, new features are ALSO being added to the monolith faster than capabilities are being removed. The monolith is growing. What is wrong and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Identifies the "asset capture" principle violation — the monolith should shrink monotonically
- [ ] If the monolith grows, the migration will never complete (new features accumulate faster than old ones are extracted)
- [ ] Root cause: organizational misalignment — product teams still adding to the monolith instead of the new services
- [ ] Fix: policy change — new features in migrated domains must be built in the new services
- [ ] Requires routing layer to direct new-feature traffic to new services from day one

### Red Flags
- Accepting monolith growth as normal during migration
- Only blaming the migration team without addressing the organizational policy
- Not recognizing this as a systemic problem that will prevent migration completion

### Reference Answer
This is the most common strangler fig failure mode: the monolith grows because new feature development continues there while migration extracts old features. It is a losing race. The monolith must shrink monotonically — if it grows, something is systematically wrong. Root cause: product teams are not aligned with the migration. New features in already-migrated or in-progress bounded contexts are being built in the monolith because it is easier (familiar codebase, no new deployment pipeline). Fix: establish a policy — any new feature in a domain being migrated MUST be built in the new service. Enforce via routing: new endpoints go to new services only. This requires the migration and product backlogs to be integrated, not separate streams.

---

## Q4: Your monolith handles 500 req/sec across 30 API endpoints. You have successfully migrated 5 endpoints to a new service. A junior engineer asks: "When can we decommission the monolith?" What criteria must be met?

### Key Points (self-grade checklist)
- [ ] ALL traffic must be routed to new services — no remaining endpoints handled by the monolith
- [ ] All 30 endpoints must be migrated, not just 5
- [ ] Data owned by the monolith must be fully migrated to service-owned stores
- [ ] No other system should depend on the monolith (check for direct DB access, file dependencies, batch jobs)
- [ ] Sufficient production stability of all migrated services (no recent rollbacks)

### Red Flags
- Suggesting decommissioning when only 5/30 endpoints are migrated
- Not checking for non-HTTP dependencies (batch jobs, DB access, file systems)
- Not verifying that all data has been migrated

### Reference Answer
Decommissioning requires: (1) All 30 endpoints migrated and serving production traffic with stable error rates (not just 5). (2) All monolith-owned data migrated to service-owned stores — verify nothing reads from or writes to monolith databases. (3) All non-HTTP dependencies addressed: batch jobs, cron tasks, file processing, MQ consumers that still run on the monolith. (4) Zero inbound traffic to the monolith for a sustained period (weeks, not days) — verify via monitoring. (5) All downstream systems that might reference the monolith directly (DB connections from reporting tools, direct integrations from partners). Only when the monolith processes literally zero requests and owns zero data can you decommission. Until then, it stays alive as the rollback safety net.

---

## Q5: You are migrating a system that uses SOAP over MQ (not HTTP). A colleague says: "Strangler fig only works with HTTP — we need a different pattern." Correct their understanding and describe how to implement the routing layer for messaging.

### Key Points (self-grade checklist)
- [ ] Strangler fig is protocol-agnostic — HTTP is just the most common case
- [ ] For messaging: use content-based routing or selective consumption as the "proxy"
- [ ] Route by message type, topic, or header rather than by URL path
- [ ] The MQ broker itself (or a message router) serves as the routing layer
- [ ] Same principle applies: new service handles messages for migrated capabilities; monolith handles the rest

### Red Flags
- Agreeing that strangler fig is HTTP-only
- Suggesting a complete protocol change before migration can begin
- Not recognizing that message routing is analogous to URL path routing

### Reference Answer
Strangler fig is not HTTP-specific — it requires a routing layer that can direct traffic, regardless of protocol. For SOAP over MQ: the routing layer is a content-based message router (or selective subscription). Implementation: the new service subscribes to specific message types (e.g., `ClaimSubmission` messages) on the queue. The monolith continues processing all other message types. To migrate: change the routing rules so `ClaimSubmission` goes to the new service's queue instead of the monolith's. Rollback: revert the routing rule so messages flow back to the monolith queue. The mechanism is identical to HTTP path-based routing — just applied to message topics/types instead of URL paths. AWS SQS/SNS with message filtering, or RabbitMQ with routing keys, provide this natively.

---

## Q6: You are planning the migration order for a monolith with 12 bounded contexts. Three developers argue for different starting points: Dev A wants to start with the most critical (payments), Dev B with the simplest (static content), Dev C with the one causing the most developer pain (user management, heavily contended). How do you decide?

### Key Points (self-grade checklist)
- [ ] Uses the prioritization quadrant: benefit vs. ease-of-extraction
- [ ] Critical (payments) is high-value but high-risk — too dangerous as a learning exercise
- [ ] Simplest (static content) is easy but potentially low-value — may not prove the pattern for complex cases
- [ ] Developer pain (user management) has clear benefit IF it is reasonably extractable
- [ ] Recommends something in the "easy + high-benefit" sweet spot — builds confidence without excessive risk

### Red Flags
- Starting with the most critical system before the team has migration experience
- Starting with something so trivial that it does not prove the pattern for harder cases
- Not having explicit criteria for the decision

### Reference Answer
I use the benefit vs. ease-of-extraction quadrant. Payments (Dev A): high-value but high-risk — getting payments wrong is catastrophic, and it likely has many inbound dependencies. Bad first choice; save for when the team has proven the pattern. Static content (Dev B): easy but low-value — migrating a CDN-served page does not prove we can handle stateful, complex services. It is a warmup, not a first extraction. User management (Dev C): strong benefit (reduces contention pain that affects everyone daily) — check ease: how many services depend on it? If dependency count is moderate, this could work. My ideal first candidate has: clear business benefit (developers unblocked), moderate complexity (proves the pattern meaningfully), limited inbound dependencies (bounded blast radius). I would evaluate user management on the dependency axis — if acceptable, it is likely the right first choice.

---

## Q7: Three months after routing traffic to a new Order Service, you discover that the monolith still contains code for order processing and a developer accidentally deployed a fix to the monolith's order code instead of the new service. How do you prevent this?

### Key Points (self-grade checklist)
- [ ] The old code should have been removed (or clearly marked as dead) after migration was confirmed stable
- [ ] Recommends "Step 7" of strangler fig: remove migrated code from the monolith once stable
- [ ] Prevention: feature flags or routing indicators that reject traffic to deprecated monolith endpoints
- [ ] Code ownership/reviews should prevent accidental fixes to dead code paths
- [ ] Establish a "migration complete" ceremony: remove code, update documentation, alert on any traffic to old endpoints

### Red Flags
- Leaving dead code in the monolith indefinitely "just in case"
- Not having a process to remove migrated code
- Blaming the developer rather than the process

### Reference Answer
This is a process failure — the monolith's order code should have been removed (or disabled) once the new service was confirmed stable. Prevention: (1) After sustained stability (4-6 weeks with zero rollbacks), actively remove the migrated code from the monolith or make it return 410 Gone. (2) Add monitoring alerts on any traffic hitting deprecated monolith endpoints — these are canaries for routing misconfigurations. (3) Document in the service registry that order processing now lives in Order Service — the monolith's code is explicitly dead. (4) Code review rules: PRs touching deprecated areas are automatically flagged. The "monolith stays alive as rollback" principle applies during the validation period, not forever. Once confirmed, clean up.

---

## Q8: Your strangler fig migration plan calls for migrating 5 bounded contexts over 12 months. At month 4, the business needs a major new feature that spans 2 bounded contexts — one already migrated (Orders) and one still in the monolith (Inventory). How do you handle this?

### Key Points (self-grade checklist)
- [ ] Build the new feature in the migrated Order Service (already extracted)
- [ ] For the Inventory portion: either accelerate Inventory extraction, or build the feature with an integration to the monolith via ACL
- [ ] The ACL protects the Order Service from monolith internals while enabling the feature
- [ ] Do NOT add the feature to the monolith — that violates the "monolith shrinks monotonically" principle
- [ ] This is the "mix migration work with feature delivery" principle in action

### Red Flags
- Building the entire feature in the monolith because "Inventory is not migrated yet"
- Delaying the feature until Inventory is migrated (blocking business value)
- Not using an ACL to bridge the gap between migrated and unmigrated code

### Reference Answer
This is the exact scenario the ACL is designed for. The Order Service (already migrated) implements the new feature's order logic natively. For the Inventory portion: the Order Service calls the monolith's inventory capabilities through an Anti-Corruption Layer. The ACL translates between the Order Service's clean model and the monolith's legacy interfaces. Critically: do NOT add any new code to the monolith. The new feature lives in new services, communicating back to the monolith via ACL only for data/operations not yet migrated. When Inventory is eventually extracted (perhaps accelerated because this feature proves its value), the ACL is replaced with a direct service-to-service call. This is the "coexist" phase working as designed — new and old running simultaneously.

---

## Q9: You are tracking migration progress. The CTO asks for a single metric they can report to the board quarterly. What do you recommend and what supporting metrics provide context?

### Key Points (self-grade checklist)
- [ ] Headline metric: "% of API traffic routed to new services" — tangible, easy to understand
- [ ] Supporting: error rate delta (new services vs. monolith for same endpoints)
- [ ] Supporting: latency P50/P99 comparison
- [ ] Supporting: number of bounded contexts migrated (feature-level progress)
- [ ] Supporting: monolith deploy frequency (should decrease over time)

### Red Flags
- Choosing a technical metric the board cannot understand (lines of code removed)
- Having no supporting metrics that detect quality problems
- Only measuring speed without quality indicators

### Reference Answer
Headline metric for the board: "% of total API traffic routed to new services." Currently 25%, target 80% by year-end. This is tangible, monotonically increasing (if healthy), and easy to graph. Supporting metrics I monitor internally and surface if asked: (1) Error rate: new services should match or beat monolith for same endpoints. (2) Latency P50/P99: detect any regression. (3) Bounded contexts migrated: 3/12 complete — feature-level progress. (4) Monolith deploy frequency: decreasing from weekly to monthly means it is shrinking. (5) Rollback frequency: zero in 3 months means stability. If the headline number goes up but error rate also goes up, we are moving too fast. If it flatlines, we have a blocking issue. These together tell a complete story.

---

## Q10: Your system includes both HTTP APIs and nightly batch jobs that process files from an FTP server. The strangler fig proxy handles the HTTP migration well, but the batch jobs have no request/response pattern to intercept. How do you apply strangler fig principles to the batch workloads?

### Key Points (self-grade checklist)
- [ ] Acknowledges that batch systems lack the request/response flow that strangler fig typically routes
- [ ] Option 1: intercept at the file level — redirect FTP uploads to a new processing pipeline
- [ ] Option 2: parallel run — execute both old and new batch jobs, compare outputs
- [ ] Option 3: Change Data Capture — capture the batch output (DB writes) and feed to new services
- [ ] Maintains the same philosophy: incremental, rollback-safe, coexistence during transition

### Red Flags
- Saying strangler fig cannot apply to batch at all
- Proposing a big-bang rewrite of all batch jobs
- Not adapting the core principles (incremental, safe rollback, coexistence) to the batch context

### Reference Answer
Batch jobs lack the request/response routing that makes HTTP strangler fig elegant, but the principles (incremental, coexist, rollback) still apply. Approach 1: Intercept at the file level — build an adapter that picks up FTP files and routes them: some file types go to the new processing pipeline, others to the legacy batch. This is file-level routing analogous to URL-path routing. Approach 2: Parallel Run — execute both old batch and new pipeline on the same input data, compare outputs. Switch source of truth when confident. Approach 3: CDC — let the legacy batch write to its database, capture those writes via transaction log, and feed them to new event-driven services that will eventually replace the batch. In all cases: the legacy batch stays alive until the new pipeline is proven. One job type migrated at a time. Same philosophy, adapted to the medium.

---
