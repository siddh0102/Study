# Test — Anti-Corruption Layer (ACL)

> Source: Microsoft Azure Architecture Center; Eric Evans, *Domain-Driven Design*
> Questions: 10 scenario-based

---

## Q1: A developer on your team has been integrating directly with a legacy mainframe SOAP API. Their new Java service now contains methods named `getCUST_REC()`, variables like `acctTypCd`, and EBCDIC conversion utilities scattered throughout the business logic. Diagnose the problem and propose the fix.

### Key Points (self-grade checklist)
- [ ] Identifies model corruption — legacy concepts and naming have leaked into the clean domain
- [ ] This happens gradually without an ACL: one "temporary" compromise leads to the next
- [ ] The fix is introducing an ACL between the service and the legacy API
- [ ] Move all legacy translation (naming, encoding, protocol) into the ACL
- [ ] The domain service should only speak its own Ubiquitous Language (clean types, meaningful names)

### Red Flags
- Suggesting "just rename the variables" without addressing the structural problem
- Not recognizing this as model corruption
- Treating it as a cosmetic rather than architectural issue

### Reference Answer
This is textbook model corruption — the legacy system's data structures, naming conventions, and encodings have colonized the new codebase. Without an ACL, it happens incrementally: one developer maps a legacy field directly, another adds EBCDIC conversion inline, and gradually the "new" service mirrors the old system's internal model. Fix: introduce an ACL as a separate layer. Move ALL legacy-specific code (SOAP client, EBCDIC conversion, field mapping from `CUST_REC` to `Customer`) into the ACL. The domain service communicates with the ACL using clean types from its Ubiquitous Language: `Customer`, `AccountType`, proper UUIDs. The ACL is the one place where messy translation lives. Refactor the existing corruption out of the domain layer into the ACL. Never again does legacy naming appear in business logic.

---

## Q2: Your team is building an ACL between a new Claims Service and the legacy mainframe. They are debating whether to implement it as a separate microservice or as an in-process library within the Claims Service. What are the trade-offs and how do you decide?

### Key Points (self-grade checklist)
- [ ] Separate service: independent deployability, clear ownership, but adds network hop latency
- [ ] In-process library: eliminates network hop (lower latency), but couples deployment to the caller
- [ ] Decide based on latency sensitivity: real-time claims processing may need in-process; batch processing can tolerate extra hop
- [ ] Consider: will multiple services need this same translation? If yes, separate service is better (reuse)
- [ ] Consider: the ACL is temporary (dies when mainframe retires) — may not justify a full service lifecycle

### Red Flags
- Always choosing one approach without analyzing the specific context
- Not considering latency implications
- Not mentioning that the ACL is temporary and should be designed for eventual removal

### Reference Answer
The decision hinges on latency sensitivity and reuse requirements. For the Claims Service processing real-time user requests: in-process library eliminates the network hop (critical if mainframe calls already add 50ms; you do not want another 15ms on top). The trade-off: Claims Service deploys include the ACL code. For batch processing or multiple consumers needing the same translation: separate service provides independence and reuse — other services can call the same ACL without each implementing their own translation. In both cases, design the ACL for removal: clean interfaces, no business logic in the ACL itself (only translation). When the mainframe retires, you delete the ACL layer/service and rewire to the replacement, with minimal impact on domain code.

---

## Q3: During a strangler fig migration, a new Order Service calls the mainframe for customer data through an ACL. The ACL is experiencing 200ms latency due to mainframe response times. The product team says this is unacceptable. What are your options?

### Key Points (self-grade checklist)
- [ ] Option 1: Cache translated results in the ACL for data that does not change frequently
- [ ] Option 2: Pre-populate a local read model from the mainframe (via CDC) so the ACL serves from cache
- [ ] Option 3: Accelerate migration of customer data to a new Customer Service (eliminate the mainframe call entirely)
- [ ] Notes that adding caching requires TTL and invalidation strategy (stale data risk)
- [ ] The ACL must scale with the caller, not be bottlenecked by mainframe response times

### Red Flags
- Accepting 200ms as permanent without exploring mitigations
- Suggesting removing the ACL (which would mean accepting mainframe model corruption)
- Not considering caching as the immediate tactical fix

### Reference Answer
Three options, in order of implementation speed: (1) Immediate: cache translated customer data in the ACL. Customer data changes rarely (address updates, not millisecond-level mutations), so a 5-minute TTL gives us fresh-enough data while reducing latency from 200ms to <5ms for cache hits. Define an invalidation strategy for when customers DO update their profiles. (2) Medium-term: populate a local read model via CDC from the mainframe's customer table. The ACL serves from this local store — sub-millisecond reads, asynchronously updated. (3) Long-term: accelerate Customer Service extraction from the mainframe. Once customers live in a new service, the ACL and mainframe dependency disappear entirely. Start with caching today while planning the extraction.

---

## Q4: An architect proposes building a "universal ACL" — one service that translates ALL communications between ALL new services and the legacy mainframe. Evaluate this design.

### Key Points (self-grade checklist)
- [ ] Risk: the universal ACL becomes a bottleneck and single point of failure
- [ ] Risk: it accumulates logic from many different bounded contexts, becoming a new monolith at the boundary
- [ ] Different services need different translations — a universal ACL becomes overloaded with varied concerns
- [ ] Better: decompose into multiple ACLs, one per bounded context or per consuming service
- [ ] Each ACL should be thin and focused on one translation concern, owned by the downstream team

### Red Flags
- Accepting a universal ACL without questioning scaling and ownership
- Not recognizing it would become a new monolith
- Not considering different scaling and latency requirements per consumer

### Reference Answer
A universal ACL violates the same principles that made the monolith problematic. It would accumulate translation logic for Orders, Claims, Payments, Customers — becoming a fat service with confused ownership, mixed scaling requirements, and change contention (every team touches the same codebase). Different services have different translation needs, different latency requirements (real-time vs. batch), and different change frequencies. Better architecture: one ACL per bounded context, owned by the downstream team that understands its own translation needs. The Order ACL translates order-relevant mainframe data; the Claims ACL translates claims-relevant data. Each is thin, independently deployable, and owned by one team. A universal ACL is a distributed monolith at the boundary layer.

---

## Q5: You have built an ACL for a strangler fig migration. The legacy mainframe is scheduled for decommission in 18 months. A developer asks: "Should we invest in making the ACL production-grade with full monitoring, CI/CD, and high availability?" How do you balance temporary vs. robust?

### Key Points (self-grade checklist)
- [ ] The ACL IS production-grade NOW — it sits on the critical path serving real users
- [ ] Must have monitoring (it is the first place problems surface), CI/CD (it changes as migration progresses), and reasonable availability
- [ ] BUT do not over-engineer for the long term — no complex optimization, no features beyond translation
- [ ] Design it knowing it is temporary — avoid accumulating business logic that would be hard to remove
- [ ] Plan the decommission: as the mainframe retires, the ACL should simply be deleted with minimal impact

### Red Flags
- Treating the ACL as disposable prototype code while it serves production traffic
- Over-engineering it as if it will live forever
- Not monitoring it (blind spot on the critical path)

### Reference Answer
The ACL is temporary but it is production-critical RIGHT NOW. Users depend on it for every request that touches mainframe data. It needs: monitoring (instrument latency, error rates, cache hit ratios — it is the first place to look when mainframe issues surface), CI/CD (it changes frequently as you migrate more capabilities), and reasonable availability (if it goes down, the Order Service cannot serve customers). What you do NOT do: optimize for a 5-year lifespan, add business logic (keep it pure translation), or build complex frameworks around it. Design decisions should be biased toward "easy to delete" rather than "easy to extend." When the mainframe retires in 18 months, deleting the ACL should be a clean operation — remove the dependency, inline any remaining mappings if needed, done.

---

## Q6: Your system has TWO active versions: a new Policy Service and the legacy mainframe, both actively developed. Changes happen in both directions — the new service needs mainframe data AND the mainframe needs to react to events from the new service. Design the integration architecture.

### Key Points (self-grade checklist)
- [ ] This requires a bidirectional ACL — each system protects its own model from the other's
- [ ] ACL A→B: translates new service requests into mainframe format (for data the mainframe still owns)
- [ ] ACL B→A: translates mainframe data/events into new service format (for data flowing the other direction)
- [ ] The two ACLs may be owned by different teams — each protecting their own domain
- [ ] As migration progresses, one direction shrinks until it can be removed

### Red Flags
- Building one-directional ACL only
- Letting either system directly consume the other's model
- Not planning for the eventual removal of one direction

### Reference Answer
Active development on both sides requires bidirectional protection. Design: ACL-New→Legacy translates when the new Policy Service needs mainframe data (e.g., customer history still on mainframe). ACL-Legacy→New translates when the mainframe needs to push data to or query the new service (e.g., mainframe batch job needs new policy status). Each ACL protects its owner's model: the Policy team owns ACL-New→Legacy (they control what they accept); the mainframe integration team owns ACL-Legacy→New (they control what the mainframe sees). As migration progresses: ACL-New→Legacy shrinks as data migrates to new services. ACL-Legacy→New shrinks as mainframe batch jobs are replaced. Eventually both ACLs are deleted when the mainframe is fully decommissioned. This is the messy but necessary reality of active coexistence.

---

## Q7: A team is building an ACL that translates between their gRPC-based service and a legacy SOAP endpoint. The ACL currently has 3 components: a Facade, an Adapter, and a Translator. A new developer asks: "Why three layers instead of one?" Explain the responsibility of each.

### Key Points (self-grade checklist)
- [ ] Facade: simplifies the interface — legacy has 200 operations, domain needs 5. Exposes only what is needed.
- [ ] Adapter: handles protocol conversion — gRPC ↔ SOAP wire-level translation, serialization, transport
- [ ] Translator: handles semantic mapping — converts between domain models (UUID ↔ region-encoded ID, Money ↔ packed decimal)
- [ ] Separation of concerns: protocol changes (Adapter) are independent of model changes (Translator) are independent of surface area changes (Facade)
- [ ] Each can be tested independently and changed without affecting the others

### Red Flags
- Suggesting one monolithic translation class is sufficient
- Confusing protocol conversion (Adapter) with semantic mapping (Translator)
- Not explaining why separation matters for maintainability

### Reference Answer
Each layer handles a different dimension of the translation problem. **Facade**: the legacy SOAP API has 200 operations. Our service needs 5. The Facade exposes a clean interface with only the 5 operations we need — simplifying the surface area. **Adapter**: translates at the protocol level — gRPC binary framing and Protobuf serialization on one side, SOAP XML envelope and HTTP/1.1 on the other. This is mechanical wire-level translation. **Translator**: converts between domain models — our `CustomerId` (UUID) maps to their `CUST_NUM` (region-encoded string); our `Money` value object maps to their packed-decimal field. This is semantic translation. The separation matters because these concerns change independently: if the legacy system upgrades from SOAP to REST, only the Adapter changes. If they rename a field, only the Translator changes. If we need a new operation, only the Facade changes. Each is independently testable.

---

## Q8: Your organization decides the legacy system will NOT be retired — it will remain indefinitely as a system of record for regulatory purposes. The ACL was designed as temporary. How does this change your approach?

### Key Points (self-grade checklist)
- [ ] If the legacy system stays permanently, the ACL becomes a permanent architectural component, not temporary
- [ ] Must invest in: production-grade monitoring, scalability planning, documented ownership, proper testing
- [ ] Consider: should it become a proper service with its own team, SLA, and roadmap?
- [ ] The ACL contract becomes a long-lived API — needs versioning, backward-compatibility strategy
- [ ] May need to reclassify from "migration infrastructure" to "integration service" in the architecture

### Red Flags
- Keeping the ACL in "temporary" mode indefinitely (no ownership, no investment)
- Not adjusting the operational posture when the timeline changes
- Treating this as bad news rather than a design decision to manage

### Reference Answer
This fundamentally changes the ACL from migration infrastructure to permanent integration architecture. Implications: (1) Investment: it needs proper production support — monitoring, alerting, on-call, documentation, performance testing. "Temporary" quality is now permanent technical debt. (2) Ownership: assign a team explicitly. An unowned permanent ACL becomes an orphaned service. (3) Contract stability: the ACL's interface to consuming services becomes a long-lived API — version it, document it, maintain backward compatibility. (4) Performance: size the ACL for sustained traffic, not just "enough to get through migration." (5) Consider whether the ACL should evolve into an Open Host Service that formalizes the integration between new services and the legacy system of record. This is not uncommon — many regulated industries maintain mainframes indefinitely as systems of record.

---

## Q9: A junior developer asks: "If the ACL just translates data, why not use a simple API Gateway with request/response transformation rules instead of writing code?" When is a gateway sufficient and when do you need a coded ACL?

### Key Points (self-grade checklist)
- [ ] Gateway transformation works for: simple field renaming, format conversion (XML→JSON), header manipulation
- [ ] Coded ACL needed for: semantic translation (encoded IDs→UUIDs), business-aware mapping (status codes→domain enums), aggregation of multiple legacy calls
- [ ] Gateway limitations: cannot call multiple endpoints to compose a response, cannot apply business logic, limited transformation expressiveness
- [ ] If the translation is purely mechanical (1:1 field mapping), gateway is fine
- [ ] If translation requires business knowledge or multi-step logic, you need code

### Red Flags
- Saying a gateway is never sufficient (over-engineering simple cases)
- Saying a gateway is always sufficient (under-engineering complex cases)
- Not distinguishing between mechanical and semantic translation

### Reference Answer
It depends on the translation complexity. API Gateway transformations work when: the mapping is 1:1 field renaming (customerId → CUST_ID), format conversion is mechanical (JSON ↔ XML), or you just need header manipulation. This handles maybe 20% of real-world ACL needs. You need a coded ACL when: the translation is semantic (region-encoded `NE-00042387` must be decoded and mapped to a UUID via a lookup table), multiple legacy calls must be aggregated into one response (call Customer AND call Account to compose what your service needs), or business logic determines the mapping (status `7` means "approved" in context A but "pending review" in context B depending on the claim type). If your domain expert needs to explain the mapping rules, a gateway configuration is insufficient — you need code that captures that business knowledge.

---

## Q10: You are consulting for an organization that has 6 new microservices, each with its own ACL calling the same mainframe system. There is significant code duplication across the 6 ACLs (same EBCDIC conversion, same authentication handshake, same connection pooling). How do you reduce duplication without creating a universal ACL bottleneck?

### Key Points (self-grade checklist)
- [ ] Distinguishes between shared infrastructure concerns (protocol, auth, encoding) and service-specific translation (semantic mapping)
- [ ] Extract shared infrastructure into a library consumed by each ACL (not a separate service)
- [ ] Keep semantic translation logic in each team's ACL (they own their model mapping)
- [ ] A shared library provides reuse without introducing a network hop or shared service bottleneck
- [ ] Alternatively: a shared "mainframe connectivity sidecar" handles protocol while each service handles translation

### Red Flags
- Creating a universal ACL service (the problem from Q4)
- Accepting full duplication as permanent without optimizing
- Not distinguishing between what should be shared vs. what should remain per-service

### Reference Answer
The duplication is in infrastructure (EBCDIC, auth, connection pooling) — not in semantic translation (each service maps differently). Solution: extract shared infrastructure into a versioned library (e.g., `mainframe-client-lib`) that each ACL includes as a dependency. The library handles: EBCDIC↔UTF-8 conversion, mainframe authentication handshake, connection pool management, retry/timeout configuration. Each ACL still owns its OWN semantic translation: the Order ACL maps order concepts, the Claims ACL maps claims concepts — these are intentionally different per service. The library provides reuse at the infrastructure layer without a network hop or shared service. Each team depends on the library but deploys independently. If one team needs a different connection pool size, they configure their own instance. No bottleneck, no shared service, reduced duplication.

---
