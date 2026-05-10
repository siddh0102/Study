# Test — Service Granularity, Reuse & Data Ownership

> Source: *Software Architecture: The Hard Parts*, Ch. 7-9
> Questions: 10 scenario-based

---

## Q1: Your team is debating whether to split the "User" service into "Profile" service and "Authentication" service. Using the granularity disintegrators and integrators framework, how do you analyze this decision?

### Key Points (self-grade checklist)
- [ ] Applies specific disintegrators: different code volatility (auth changes rarely, profile changes often), different security requirements (auth is PCI-sensitive), different scaling needs (auth is high-throughput, profile is low)
- [ ] Applies specific integrators: do they share database transactions? How often do they call each other? Is there shared code that churns?
- [ ] Uses the heuristic: 2+ disintegrators and 0-1 integrators → split; otherwise keep together
- [ ] Makes the analysis concrete and evidence-based, not opinion-based
- [ ] Documents the decision as an ADR with named drivers

### Red Flags
- Deciding based on "feels right" without applying the framework
- Only looking at one side (only disintegrators or only integrators)
- Not counting the forces to make the decision structured

### Reference Answer
I'd apply the framework systematically. Disintegrators favoring the split: (1) Code volatility — profile features change weekly, auth logic changes quarterly → different deployment cadences. (2) Security — auth handles passwords and tokens, requiring PCI compliance; profile handles display names. (3) Scalability — auth validation runs on every API call (high throughput), profile reads are occasional. (4) Fault tolerance — auth failure is catastrophic, profile failure is cosmetic. That's 4 disintegrators. Integrators against the split: (1) Do they need database transactions? Probably not — profile updates and auth changes are independent. (2) Chatty communication? Minimal — auth might check a "disabled" flag but that's one lookup. That's 0-1 integrators. Verdict: 4 disintegrators, 0-1 integrators → strong case for splitting. Write the ADR documenting these specific forces.

---

## Q2: After decomposing into microservices, your team has created 60 services for a system with 15 engineers. A single user action (viewing a product page) triggers 12 internal API calls. Engineers complain that adding a field to the product display requires PRs in 5 services. What's wrong?

### Key Points (self-grade checklist)
- [ ] Diagnoses nano-services anti-pattern — services are too fine-grained
- [ ] Identifies all three symptoms: more inter-service calls than business calls, every change touches 4+ services, simple changes require coordinated PRs
- [ ] Notes the engineer-to-service ratio is unsustainable (4 services per engineer)
- [ ] Proposes merging related services back together — granularity is reversible
- [ ] Reframes: "merging isn't going backward; it's optimizing granularity"

### Red Flags
- Suggesting more tooling to manage the complexity rather than addressing the root cause
- Treating service merging as failure or "going backward"
- Not recognizing the nano-service symptoms

### Reference Answer
This is the nano-services anti-pattern — you've over-decomposed. The symptoms are textbook: 12 internal calls for one user action (more hops than business value), 5 PRs for one field (simple changes shouldn't cross boundaries), and 60 services for 15 engineers (each person manages 4 services). The fix is to merge services that are always deployed together, always called together, or whose data is constantly joined. If viewing a product page calls Product, Pricing, Reviews, Availability, and Images — and they're always needed together — they're one bounded context incorrectly split into five. Merge them into a "Catalog" service. Granularity optimization goes in both directions — merging isn't failure, it's mature engineering. Target: each engineer should own 1-2 services maximum, and a single user action shouldn't exceed 2-3 service hops.

---

## Q3: You have a shared logging library used by all 30 services. The library is updated frequently (new log formats, new correlation IDs, compliance changes). Every update forces all 30 services to upgrade. What's the right reuse pattern here?

### Key Points (self-grade checklist)
- [ ] Identifies this as a shared library that's causing tight coupling due to frequent changes
- [ ] Explains the problem: when a library changes weekly and all consumers must immediately upgrade, it creates tight coupling
- [ ] Evaluates alternatives: sidecar pattern (out-of-process, centrally managed), shared service (centralized), or accepting the library with better versioning discipline
- [ ] For logging specifically: recommends sidecar or service mesh for log collection, keeping in-process formatting stable as a thin library
- [ ] Notes semver discipline as a mitigation: allow services to stay on older major versions temporarily

### Red Flags
- Accepting the status quo without addressing the coupling
- Jumping to "code replication" (duplicating in 30 services is worse for compliance changes)
- Not distinguishing between stable library interfaces and frequently-changing implementations

### Reference Answer
A shared library that changes frequently and forces immediate upgrades across 30 services is coupling disguised as reuse. For logging specifically, I'd split the concern: the log FORMAT (what fields, what structure) is a thin, stable library that changes rarely — keep that as a shared library with semver discipline. The log COLLECTION and SHIPPING (how logs get to the central system) moves to a sidecar or service mesh — each service gets a log collector sidecar that can be updated centrally without touching service code. For compliance changes (new required fields): if it's additive, add to the library as a minor version (no forced upgrade). If it's breaking, use the sidecar to enrich logs post-emission rather than changing every service's code. The principle: stabilize the interface between service and library; put frequently-changing logic out-of-process.

---

## Q4: Two services — Order and Fulfillment — both need to write to an `order_status` field. Order service sets it to "placed" and "cancelled," while Fulfillment sets it to "shipped" and "delivered." Who owns this data?

### Key Points (self-grade checklist)
- [ ] Identifies this as a joint ownership scenario — two services writing to the same logical field
- [ ] Evaluates the four resolution techniques: table split, data domain, delegate, service consolidation
- [ ] Recommends either "table split" (Order owns status for pre-fulfillment states, Fulfillment owns for post-fulfillment) or "delegate" (one service is canonical, the other calls its API)
- [ ] Notes that joint ownership is often a smell indicating a boundary error
- [ ] Questions whether "order status" should be owned by a single service with a more complete lifecycle view

### Red Flags
- Allowing both services to write freely without coordination (leads to conflicts)
- Not recognizing this as joint ownership requiring a resolution strategy
- Defaulting to "shared database" as the solution

### Reference Answer
This is textbook joint ownership — two services legitimately need to update the same field. Four resolution options: (1) Table split: Order owns pre-fulfillment states (placed, cancelled, payment_failed), Fulfillment owns post-fulfillment states (shipped, delivered, returned). Each writes only their columns/states. (2) Delegate: Order is canonical owner of the order record; Fulfillment calls Order's API to update status to "shipped." Simpler to reason about but adds a network hop. (3) Service consolidation: maybe Order and Fulfillment aren't really separate services if they're constantly writing to the same entity. (4) Event-driven: each service publishes state changes as events; a single order-status view is materialized from the event stream. I'd lean toward the delegate pattern — Order owns the order record and exposes a "transition status" API that Fulfillment calls, ensuring consistent state machine transitions and audit trails.

---

## Q5: Your organization has a critical fraud detection algorithm used by Payment, Order, and Registration services. It's currently in a shared library that's becoming complex and changing frequently. What reuse pattern should you move to?

### Key Points (self-grade checklist)
- [ ] Recommends shared service for high-value computation that requires centralization
- [ ] Explains why: fraud detection is complex, changes frequently, and needs to be consistent across all consumers (a fraudster shouldn't pass in one service but fail in another)
- [ ] Acknowledges the trade-offs: network call cost, shared service becomes critical path
- [ ] Plans for reliability: the fraud service needs high availability, caching, circuit breakers in callers
- [ ] Notes that legally-required centralization and high-value computation are the primary use cases for shared services

### Red Flags
- Keeping it as a shared library despite frequent changes (coupling problem persists)
- Suggesting code replication for fraud detection (inconsistent enforcement)
- Choosing sidecar (fraud rules are too complex and domain-specific for infrastructure-level sidecar)

### Reference Answer
Fraud detection should be a shared service. The reasoning: it's high-value computation (incorrect fraud detection costs real money), it requires consistency (the same input should get the same fraud score regardless of which service checks), it changes frequently (new fraud patterns), and it may have legal/compliance requirements for centralized audit. A shared library forces all 3 consumers to upgrade simultaneously when rules change; a shared service updates once and all consumers immediately get the new behavior. The trade-offs are real: it becomes critical path infrastructure (if fraud service is down, can you process payments?), so invest accordingly — multi-AZ deployment, sub-50ms p99 latency, circuit breakers in all callers with a fallback policy (maybe "allow with human review" when fraud service is unavailable). This is one of the legitimate cases where shared service is clearly superior to shared library.

---

## Q6: A dataset (customer preferences) is written by both the Customer service and the Marketing service. Neither team wants to own it exclusively, and neither wants to go through the other's API. How do you resolve this?

### Key Points (self-grade checklist)
- [ ] Identifies this as common ownership — many services need to write the same data
- [ ] Proposes the event-driven common ownership pattern: all writers publish to a topic, a single consumer writes to the store
- [ ] Explains why direct common writes are problematic: no coordination means conflicts, no single source of truth
- [ ] Distinguishes from joint ownership (small number of services with clear column splits) — this is "many writers, one dataset"
- [ ] Questions whether this is actually a sign of a missing service (a "Personalization" service)

### Red Flags
- Letting both services write directly to the same table (conflict city)
- Suggesting one team should "just own it" without addressing the legitimate need
- Not considering whether a new service should own this concern

### Reference Answer
This is a common ownership pattern — multiple services need to write the same logical data. The solution: neither service writes directly. Both publish "preference changed" events to a message topic, and a dedicated consumer (either a thin Preferences service or a stream processor) writes to the store. This eliminates write conflicts, provides a single audit trail, and allows adding new preference sources without changing existing services. I'd also question whether this signals a missing bounded context: "customer preferences" sounds like it could be a "Personalization" service that owns the preference data and provides a read API to both Customer and Marketing. When nobody wants to own something, it often means it's a distinct concern that deserves its own service rather than being shared.

---

## Q7: Your team is considering using two-phase commit (2PC) to maintain consistency across three services during an order placement flow. What's your advice?

### Key Points (self-grade checklist)
- [ ] Strongly advises against 2PC for modern distributed services
- [ ] Explains why 2PC fails: blocks all participants if coordinator crashes, requires XA-capable databases (cloud managed DBs don't support it), kills throughput under load
- [ ] Proposes the saga pattern as the alternative: series of local transactions with compensating actions
- [ ] Acknowledges the trade-off: sagas provide eventual consistency, not immediate consistency
- [ ] Notes that accepting eventual consistency is a prerequisite for data decomposition

### Red Flags
- Recommending 2PC without acknowledging its problems
- Not knowing that cloud managed databases don't expose XA interfaces
- Not offering a concrete alternative (saga)

### Reference Answer
Don't use 2PC. It's the textbook answer for distributed transactions but fails in practice for three reasons: (1) it blocks all participants if the coordinator crashes between "prepare" and "commit" — everyone holds locks indefinitely, (2) cloud managed databases (RDS, Cloud SQL, DynamoDB) don't even expose XA transaction interfaces, and (3) the blocking nature means throughput drops dramatically under load. Instead, use the saga pattern: each service performs a local ACID transaction for its step, and if a later step fails, earlier steps are undone by compensating actions (refund the payment, release the inventory, mark the order failed). The trade-off: the system is temporarily inconsistent during failure recovery (an order might be "pending" for several seconds). This is a fundamental consequence of distributing data — you traded ACID for independence, and the saga is how you maintain correctness without it.

---

## Q8: You have a service with single ownership of the Customer table. Five other services need customer data for various purposes — some need it real-time for auth, some need it for display, some need it for analytics. How do you serve these different consumers without turning Customer service into a bottleneck?

### Key Points (self-grade checklist)
- [ ] Applies different cross-service data patterns based on consumer needs, not one-size-fits-all
- [ ] Auth (real-time, critical): lightweight API call with aggressive caching or JWT claims
- [ ] Display (sub-second, tolerant): replicated caching or column replication
- [ ] Analytics (batch, delayed): event streaming to data warehouse
- [ ] Emphasizes choosing per-consumer based on freshness, frequency, and criticality
- [ ] Notes that a single service serving 5 consumers with different needs benefits from multiple patterns simultaneously

### Red Flags
- Using the same pattern for all 5 consumers regardless of their different needs
- Making all 5 consumers call the Customer API synchronously (creates a bottleneck)
- Not considering the different freshness/frequency requirements

### Reference Answer
Different consumers need different patterns — don't force a one-size-fits-all approach. For auth (real-time, every request): embed essential customer claims in the JWT token so auth validation never calls Customer service. For display in other services (sub-second freshness): replicated caching — Customer publishes change events, consuming services maintain a local read cache. For display of specific fields (customer name on orders): column replication — copy the field at write time. For analytics (daily reports): stream customer events to the data warehouse for batch processing. The Customer service remains the single owner and source of truth, but different consumers access that truth through patterns optimized for their specific freshness, frequency, and criticality requirements. This prevents Customer from becoming a 5x-traffic bottleneck while preserving single ownership.

---

## Q9: A team proposes creating a "shared data domain" where 4 services all read and write to the same set of tables because "they all need the same data." Under what (rare) circumstances would you allow this, and what safeguards would you require?

### Key Points (self-grade checklist)
- [ ] States that common/joint ownership should be questioned — the default is single ownership
- [ ] Lists the rare valid cases: genuinely co-owned datasets where no single service is the natural authority
- [ ] If allowed: requires coordination mechanisms (optimistic locking, non-overlapping write patterns)
- [ ] Requires clear documentation of which service writes which columns/rows
- [ ] Strongly suggests this is usually a signal that service boundaries are wrong — consider whether a new service should own this data

### Red Flags
- Allowing shared data domains casually without questioning boundaries
- Treating this as normal rather than exceptional
- Not requiring any coordination mechanism for concurrent writes

### Reference Answer
Joint/common ownership is almost always a smell that boundaries are wrong. Before allowing a shared data domain, I'd challenge: "If 4 services all need the same data, is there actually a 5th service hiding here that should own it?" If after analysis it's genuinely co-owned (rare example: a shared audit log, or a workflow state that naturally transitions between services), I'd allow it with strict safeguards: (1) non-overlapping write patterns — each service owns specific columns or row states and can only write those, (2) optimistic locking to prevent conflict, (3) explicit documentation of ownership boundaries, (4) monitoring for write conflicts. Even with safeguards, I'd set a review date: "Let's re-evaluate in 3 months whether this is still the right boundary." In most cases, careful analysis reveals that one of the 4 services is the natural authority and the others should use its API.

---

## Q10: You're designing the data architecture for a new distributed system. For each of these datasets, determine the ownership model: (a) customer profile, (b) audit trail, (c) order/fulfillment status, (d) product pricing cache. Walk through your reasoning.

### Key Points (self-grade checklist)
- [ ] (a) Customer profile → Single ownership (Customer service is canonical authority)
- [ ] (b) Audit trail → Common ownership (many services write; use messaging pattern with single consumer)
- [ ] (c) Order/fulfillment status → Joint ownership or delegate (Order and Fulfillment both write; needs resolution technique)
- [ ] (d) Product pricing cache → Replicated read cache (Catalog is single owner; others cache locally)
- [ ] Demonstrates the decision process for each: who writes, how many writers, what coordination is needed

### Red Flags
- Assigning the same ownership model to all four without analysis
- Not recognizing that audit trail has a different pattern than customer profile
- Not distinguishing between "who owns the source of truth" and "who reads a copy"

### Reference Answer
Each dataset maps to a different ownership model based on write patterns: (a) Customer profile — **single ownership**. Customer service is the canonical authority. Other services read via API or cached replicas but never write customer data directly. (b) Audit trail — **common ownership**. Every service needs to write audit entries. Pattern: each service publishes audit events to a topic; a dedicated audit consumer writes to the audit store. This prevents write conflicts and provides a single, ordered audit log. (c) Order/fulfillment status — **joint ownership requiring resolution**. Both Order and Fulfillment legitimately transition the status. Resolution: delegate pattern (Order owns the record, Fulfillment calls Order's API to transition status) or table split (Order owns pre-ship states, Fulfillment owns post-ship states). (d) Product pricing — **single ownership with replicated caching**. Catalog service owns prices and publishes changes; consumers maintain local read caches. The cache isn't ownership — it's a performance optimization of the read path.

---
