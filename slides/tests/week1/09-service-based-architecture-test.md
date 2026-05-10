# Test — Service-Based Architecture

> Source: *Fundamentals of Software Architecture*, Ch. 13
> Questions: 10 scenario-based

---

## Q1: A team is decomposing a monolith and proposes going directly to microservices (50+ services with per-service databases). You recommend stopping at service-based architecture first. Justify this to a skeptical engineering director who thinks you're being "too conservative."

### Key Points (self-grade checklist)
- [ ] Going directly from monolith to microservices is a "triple jump": decompose domain + distribute data + build infrastructure — all at once
- [ ] Service-based is the intermediate step: decompose domain while keeping shared DB (ACID preserved)
- [ ] Prove the boundaries work at coarse granularity before committing to fine granularity
- [ ] Avoid paying saga/outbox complexity until you've validated the decomposition is correct
- [ ] "The monolith-to-microservices migration is two steps, not one" — skipping the intermediate step is the #1 failure mode

### Red Flags
- Not being able to articulate what risks the intermediate step mitigates
- Agreeing that "if we're going to microservices eventually, let's just do it now"
- Not mentioning the ACID → eventual consistency shift as a major risk

### Reference Answer
I'm not being conservative — I'm being risk-aware. The monolith-to-microservices jump requires simultaneously: decomposing the domain (finding correct boundaries), distributing the data (per-service DBs, losing ACID), and building distributed infrastructure (service mesh, saga orchestration, distributed tracing). Each is hard alone; together they overwhelm teams. Service-based architecture lets us prove step one (domain boundaries) without paying for steps two and three. If our decomposition is wrong, refactoring coarse-grained services with a shared DB is dramatically cheaper than refactoring fine-grained microservices with independent data stores. Once stable, we can further decompose individual services to microservices IF the benefits justify it — which they often don't.

---

## Q2: Your service-based architecture has 6 services sharing a single database. The DBA complains that schema changes require coordinating with all 6 service teams. How do you improve this without going to full per-service databases?

### Key Points (self-grade checklist)
- [ ] Move to "domain DBs" variant: separate schemas within the same database server (or separate databases)
- [ ] Each service owns its schema — schema changes are local to one team
- [ ] Cross-domain queries now require API calls between services (not direct JOINs)
- [ ] This is a middle ground: you get data isolation without the full operational cost of separate database clusters
- [ ] Logical separation (schemas) gives most of the ownership benefit with lower infrastructure cost than physical separation

### Red Flags
- Jumping straight to per-service databases without considering the intermediate option
- Suggesting "just coordinate better" without architectural improvement
- Not recognizing that schema ownership is the core of the problem

### Reference Answer
Move to the "domain DBs" variant: give each service its own schema (or database) on the shared server. The Customer service owns the customer schema; the Order service owns the order schema. Schema changes are now local — the Customer team modifies their tables without coordinating with Order, Inventory, or anyone else. The trade-off: cross-domain queries that previously used JOINs must now go through service APIs (the Order service calls the Customer service to get customer data, rather than JOINing the tables). This is stricter than the shared-DB variant but cheaper than fully separate database clusters. You get 90% of the data ownership benefit at 20% of the operational cost of full database separation.

---

## Q3: Your service-based architecture has a thin API gateway. A developer proposes putting business logic in the gateway (orchestrating calls to multiple services, transforming responses, handling retries). What are the risks?

### Key Points (self-grade checklist)
- [ ] The API layer should handle cross-cutting concerns only: auth, routing, rate limiting, response aggregation
- [ ] Business logic in the gateway creates a "smart pipe" anti-pattern — the gateway becomes a god service
- [ ] This couples the gateway to every domain service's internal logic — it must change whenever any service changes
- [ ] The gateway becomes a single point of failure AND a deployment bottleneck (every domain change requires gateway changes)
- [ ] Domain logic belongs in domain services; the gateway composes, it doesn't think

### Red Flags
- Accepting business logic in the gateway as normal
- Not recognizing the coupling and deployment bottleneck this creates
- Confusing response aggregation (acceptable) with business orchestration (problematic)

### Reference Answer
The risks are significant: (1) Coupling amplification — the gateway becomes coupled to every service's internal behavior, meaning any domain change requires a gateway change. (2) Deployment bottleneck — the gateway must be redeployed for every domain logic change across all 6 services. (3) Single point of failure — all business logic flows through one component that, if misconfigured, breaks everything. (4) Testing complexity — the gateway becomes the hardest thing to test because it contains cross-domain logic. The API layer should be "dumb": route requests, enforce auth, rate-limit, and aggregate responses (combining data from multiple services into one client response). Business orchestration belongs in a dedicated orchestration service or in the domain services themselves.

---

## Q4: Two of your 8 services need to update data atomically (debit one account, credit another). In service-based architecture with a shared database, how do you handle this? How would it differ if you had per-service databases?

### Key Points (self-grade checklist)
- [ ] Shared DB: use a database transaction — both updates in one ACID transaction. Simple, proven, correct.
- [ ] Per-service DB: need saga pattern (debit, then credit; if credit fails, compensate by reversing the debit)
- [ ] This is the primary advantage of shared DB in service-based: cross-service ACID is trivial
- [ ] The saga alternative adds: eventual consistency window, compensation logic, idempotency requirements
- [ ] This trade-off is why "shared DB" isn't a weakness — it's a deliberate choice that simplifies transactional domains

### Red Flags
- Not knowing how to achieve cross-service transactions in either model
- Dismissing shared DB as always inferior to per-service DB
- Not appreciating the complexity that sagas introduce

### Reference Answer
With a shared database: wrap both operations in a single database transaction. The Account service and Transfer service both write to the same DB — the DB engine guarantees atomicity. If the credit fails, the debit is automatically rolled back. Simple, proven, zero additional complexity. With per-service databases: you need a saga. The Debit service debits the account and emits a "DebitCompleted" event. The Credit service processes it and credits the receiving account. If the credit fails, it emits "CreditFailed," and the Debit service must execute a compensating transaction (reverse the debit). You also need idempotency keys (what if the credit event is delivered twice?) and a stale-data window (between debit and credit, the system is inconsistent). This is exactly why service-based architecture deliberately keeps the shared DB — for domains where ACID matters, it's dramatically simpler.

---

## Q5: A new team member says "Service-based is just poorly-done microservices — we should do it properly with fine-grained services." Correct this misconception by explaining the deliberate trade-offs service-based makes.

### Key Points (self-grade checklist)
- [ ] Service-based is deliberately coarse-grained — this is a design choice, not a failure to decompose further
- [ ] Coarse granularity means fewer inter-service calls, less operational overhead, easier reasoning
- [ ] The shared-DB option is a deliberate trade-off: lose data independence, gain ACID and simpler queries
- [ ] 4-12 services is manageable for a team without dedicated platform engineering
- [ ] The star ratings show service-based beats microservices on cost, simplicity, and performance while scoring adequately elsewhere

### Red Flags
- Agreeing that service-based is a lesser version of microservices
- Not being able to articulate the specific trade-offs that make coarse granularity advantageous
- Treating more decomposition as always better

### Reference Answer
Service-based isn't "microservices done poorly" — it's "microservices done pragmatically." The coarse granularity is deliberate: each service handles an entire domain (all of Order management), not a single capability (just Order validation). This means: fewer inter-service calls (lower latency, less failure surface), a service count manageable without a platform team (4-12 vs. 50+), and the option to keep ACID transactions via shared database. You trade independent data ownership and per-capability scaling for transactional simplicity and operational sanity. For most business systems, "good enough at everything" (service-based: 3-4 stars across the board) beats "exceptional at scalability but terrible at cost and simplicity" (microservices). Fine granularity is an optimization — apply it where you've proven you need it.

---

## Q6: Your organization has a service-based architecture with 8 services. One service (Inventory) is consistently the performance bottleneck during peak season, needing 10x capacity while others are fine. The architecture rates 2-star on elasticity. What are your options?

### Key Points (self-grade checklist)
- [ ] Option 1: scale just the Inventory service horizontally (if it's stateless or uses DB connection pooling)
- [ ] Option 2: further decompose Inventory into finer-grained microservices so the hot-path component scales independently
- [ ] Option 3: add caching/CQRS within the Inventory service to reduce DB pressure
- [ ] The 2-star elasticity means the style wasn't designed for this — but individual services CAN scale if designed for it
- [ ] This might be the legitimate trigger to evolve one service to microservices while keeping the rest service-based

### Red Flags
- Proposing to scale the entire architecture to handle one service's bottleneck
- Jumping to "decompose everything into microservices" when only one service has the problem
- Not considering that individual services in service-based CAN scale independently

### Reference Answer
The 2-star elasticity is a style-level default, but individual services can still scale if designed for it. My approach: First, try scaling the Inventory service itself — add instances behind a load balancer with shared DB (simplest). If the DB becomes the bottleneck, add read replicas and CQRS within Inventory (read model for stock queries, write model for updates). If even that isn't enough, this is the legitimate case for further decomposition: extract the hot path within Inventory (stock-level checking during peak) as a fine-grained microservice with its own data store (Redis for real-time stock counts), while keeping the rest of Inventory coarse-grained. This is surgical microservices extraction — not a wholesale architecture change. Only the component that proved it needs extreme elasticity gets the complexity tax.

---

## Q7: You're designing a service-based architecture for a legacy modernization. The existing monolith has 40 tightly-coupled modules. How do you identify the right 4-12 services? What's your decomposition methodology?

### Key Points (self-grade checklist)
- [ ] Don't decompose by current modules (they're technically partitioned, not domain-aligned)
- [ ] Use domain analysis: identify business capabilities (Customer Management, Policy Administration, Claims Processing, Billing)
- [ ] Apply Event Storming or Actor/Actions to find natural domain boundaries
- [ ] Look for seams: different change cadences, different team ownership, different scalability needs
- [ ] Validate candidates against the component-to-service criteria: different release cadence, different scaling, different teams

### Red Flags
- Decomposing along existing module boundaries (perpetuating technical partitioning)
- Creating too many services (> 12 is likely too fine for service-based)
- Not using any methodology — just "it feels like these should be separate"

### Reference Answer
Step 1: Ignore the existing 40 modules — they're technically partitioned and will mislead you. Step 2: Identify the business capabilities this system supports. For insurance, typically: Customer Management, Policy Administration, Underwriting, Claims Processing, Billing, and Reporting. That's 6 services — right in the sweet spot. Step 3: Validate each candidate using the service extraction criteria. Do these capabilities have different change cadences? (Claims changes quarterly for regulations; Billing is stable.) Different team ownership? (Claims team vs. Billing team.) Different scalability profiles? (Quoting spikes seasonally; Reporting is batch.) Step 4: Check for hidden coupling — if two candidates always change together or share transactional data inextricably, merge them. Target 4-12 services that map to business domains, not technical layers.

---

## Q8: Your service-based system has been running for 2 years. The business now says the Claims service needs 99.99% availability (multi-region, zero downtime), but all other services are fine at 99.9%. How does the architecture accommodate this?

### Key Points (self-grade checklist)
- [ ] Service-based architecture supports this: independent services can have independent SLAs
- [ ] Claims service gets: multi-region deployment, active-active, automated failover, dedicated monitoring
- [ ] Other services stay: single-region, simpler deployment, standard monitoring
- [ ] If Claims shares a DB with other services, the DB becomes a shared dependency that must also be 99.99% (or Claims needs its own DB)
- [ ] This is the architecture quantum concept: Claims becomes its own quantum with its own characteristics

### Red Flags
- Saying the entire system must now be 99.99% (the monolith mistake)
- Not recognizing that shared database could undermine Claims' independent availability
- Not connecting this to the architecture quantum concept

### Reference Answer
Service-based architecture handles this naturally — each service is independently deployable, so each can have its own operational profile. Claims gets the expensive treatment: multi-region active-active, automated failover, dedicated database cluster with synchronous replication, enhanced monitoring with sub-minute alerting. Other services stay at 99.9% with simpler, cheaper infrastructure. The critical caveat: if Claims shares a database with other services, that shared DB becomes the weak link — Claims' availability is limited by the database's availability. The solution is either: elevate the shared DB to 99.99% (expensive, over-provisions for other services) or give Claims its own database (better, but introduces cross-service data access via APIs). The latter effectively makes Claims its own architecture quantum with independent failure domain.

---

## Q9: An architect proposes adding a 13th service to your 12-service architecture "because the new business domain doesn't fit in existing services." At what point does service count signal you need a different approach?

### Key Points (self-grade checklist)
- [ ] Service-based sweet spot is 4-12; 13 isn't automatically wrong but warrants examination
- [ ] The question is whether services are staying coarse-grained (one per business domain) or fragmenting
- [ ] If the new domain is truly independent (different team, different cadence), 13 is fine
- [ ] If services are creeping toward microservice granularity (splitting existing domains thinner), you're drifting
- [ ] Warning signs: services becoming chatty, many inter-service calls per request, operational overhead growing non-linearly

### Red Flags
- Rigidly enforcing "max 12" without examining whether the new domain genuinely warrants a service
- Allowing unchecked growth without evaluating whether the architecture is evolving toward microservices inadvertently
- Not discussing the operational capacity to manage additional services

### Reference Answer
13 services isn't inherently problematic — the number isn't the issue, the granularity and operational capacity are. I'd ask: (1) Is this a genuinely new business domain (e.g., we're entering a new market) or a sub-capability being split from an existing service? If the latter, you're drifting toward microservices granularity — is that intentional? (2) Does the team have operational capacity? Each service needs CI/CD, monitoring, on-call rotation. Going from 12 to 13 is fine; going from 12 to 20 over 6 months is a red flag. (3) Are services becoming chattier? If the 13th service needs 5+ synchronous calls to existing services for every request, it may not be the right boundary. My answer: add it if it's a genuine domain at coarse granularity. But track the trend — if service count is growing quarterly, you need an explicit architectural strategy (embrace microservices with platform investment, or consolidate back to coarser boundaries).

---

## Q10: Leadership asks: "We've been on service-based architecture for 18 months and it's working well. Should we evolve to microservices?" How do you frame this decision?

### Key Points (self-grade checklist)
- [ ] "Working well" is a reason NOT to change — don't fix what isn't broken
- [ ] Microservices is not an upgrade from service-based — it's a different set of trade-offs
- [ ] Ask: what specific problem would microservices solve that service-based can't? (Independent data ownership? Per-capability scaling? Team autonomy?)
- [ ] If no specific problem exists, the migration cost (sagas, eventual consistency, service mesh, platform team) has no ROI
- [ ] Consider selective extraction: only the services that demonstrably need finer granularity should decompose further

### Red Flags
- Treating microservices as the "natural next step" regardless of whether problems exist
- Not quantifying the cost of the migration (operational complexity, lost ACID, new tooling)
- Recommending wholesale migration when selective extraction would suffice

### Reference Answer
I'd push back firmly: "What problem are we solving?" If the system is working well, microservices is a migration cost without business benefit. The cost is real: per-service databases (lose ACID → implement sagas), service mesh infrastructure, distributed tracing, a platform team to manage 50+ services, and 6-12 months of migration. That cost is justified only if you have specific, measurable problems: "the Inventory team can't deploy without coordinating with Claims" (autonomy), "we need 100x scaling on one sub-capability" (granular elasticity), or "we need different databases per capability" (polyglot persistence). If you don't have these problems, you're paying a massive tax for bragging rights. My recommendation: stay on service-based, and surgically extract to microservices only the specific services that prove they need it.

---
