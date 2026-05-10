# Test — Contracts

> Source: *Software Architecture: The Hard Parts*, Ch. 13 — "Contracts"
> Questions: 10 scenario-based

---

## Q1: You're extracting a Shipping Service from a monolith. The new service's API currently returns the full 47-field Order object because "that's what the internal model looks like." Three consumer services each use only 3-5 of those fields. What's the problem, and how do you fix it?

### Key Points (self-grade checklist)
- [ ] Identifies this as stamp coupling — passing far more data than consumers need
- [ ] Explains the consequence: any change to any of the 47 fields potentially breaks all consumers' deserialization, even for fields they never use
- [ ] Proposes creating targeted DTOs (Data Transfer Objects) per consumer or a minimal API response containing only commonly-needed fields
- [ ] Discusses the "contract-first" approach where consumers declare what they need
- [ ] Mentions the rule of thumb: if consumers ignore >50% of the payload, you have stamp coupling

### Red Flags
- Defending the full-object response because "it's simpler to maintain one endpoint"
- Not recognizing that serializing your internal domain model as the API is the root cause
- Proposing GraphQL as the only solution without discussing simpler alternatives (field filtering, separate DTOs)

### Reference Answer
This is textbook stamp coupling — the most common contract anti-pattern when extracting from a monolith. Teams default to serializing their internal model as the API because that's what the monolith did internally. The problem: every schema change to any of the 47 fields forces all three consumers to update their deserialization, even for fields they never read. The fix: create focused response DTOs. Either (a) define separate endpoints per consumer use case (shipping needs address + weight; billing needs amounts + tax), or (b) use a minimal base response with consumers specifying needed fields via query parameters or GraphQL. The principle is: the API contract should reflect what consumers need, not what the producer's database looks like. Consumer-driven contracts (Pact) formalize this by having each consumer publish their expected fields.

---

## Q2: Two teams are integrating: Team A owns the Producer service and Team B owns the Consumer. Team A makes a "minor" change — renaming a JSON field from `customer_name` to `customerName` (camelCase consistency). Team B's production service breaks. How could this have been prevented, and what process would you implement?

### Key Points (self-grade checklist)
- [ ] Identifies field renaming as a breaking change (rename = remove + add)
- [ ] Proposes consumer-driven contracts (Pact) as the prevention mechanism — Team B's pact specifies `customer_name`, and Team A's CI would have caught the break before deploy
- [ ] Discusses the schema evolution rule: renaming is always breaking, even when semantically equivalent
- [ ] Recommends a migration path: add new field alongside old, migrate consumers, then remove old field
- [ ] Addresses the organizational fix: cross-team changes require contract verification in CI

### Red Flags
- Blaming Team B for not "keeping up" with changes
- Not recognizing that a field rename is a breaking change
- Suggesting only documentation as the fix (documentation does not prevent production breaks)

### Reference Answer
A field rename is semantically equivalent to removing one field and adding another — it is always a breaking change. Prevention requires moving detection from production to CI. Consumer-driven contracts (Pact) would have caught this: Team B publishes a pact saying "I expect field `customer_name`." When Team A renames it, their CI pipeline runs pact verification, discovers Team B's expectation fails, and blocks the deploy. The safe migration path for renaming: (1) add `customerName` alongside `customer_name` in the response, (2) Team B migrates to the new field, (3) Team B updates their pact to use `customerName`, (4) Team A removes `customer_name`. This is more work, but it guarantees zero downtime. The organizational fix: any cross-team API change must pass contract verification before merge.

---

## Q3: Your organization has 15 microservices with no contract versioning strategy. Teams are afraid to change their APIs because they don't know who will break. A new feature requires changing the Order API response format. How do you introduce versioning to an existing unversioned system?

### Key Points (self-grade checklist)
- [ ] Acknowledges that retrofitting versioning is painful — it requires coordinating with all existing consumers simultaneously
- [ ] Proposes a phased approach: start with the service that needs the change, not a big-bang across all 15
- [ ] Recommends a versioning strategy (header-based or URL-based) with rationale for the choice
- [ ] Discusses the transition: current unversioned API becomes "v1" implicitly; new format becomes "v2"
- [ ] Mentions consumer discovery as the first step — you must know who calls you before you can migrate them

### Red Flags
- Proposing to change the API and "let consumers figure it out"
- Suggesting a big-bang versioning rollout across all 15 services simultaneously
- Not addressing the discovery problem (who are the current consumers?)

### Reference Answer
Retrofitting versioning is painful but necessary. My approach: (1) First, discover consumers — analyze access logs, API gateway data, or introduce consumer-driven contracts to learn who calls the Order API and which fields they use. (2) Declare the current format as "v1" implicitly — existing consumers continue working without changes. (3) Introduce the new format as "v2" alongside v1 (using header-based versioning: `Accept: application/vnd.orders.v2+json`). The default (no version header) returns v1 for backward compatibility. (4) Migrate consumers to v2 incrementally, team by team. (5) Set a sunset date for v1 with monitoring on usage. I prefer header-based versioning for internal APIs (clean URLs, version in metadata). Start with this one service as the pilot; establish the pattern and governance, then roll out the versioning standard to other services organically as they need to make breaking changes.

---

## Q4: A tech lead proposes using strict protobuf contracts for all service-to-service communication in a new platform. Three teams (12 developers) will build 8 services over 6 months. The domain is not fully understood yet — requirements are expected to evolve significantly. What's your assessment?

### Key Points (self-grade checklist)
- [ ] Identifies the tension: strict contracts are safe but rigid; evolving requirements need flexibility
- [ ] Argues that premature strictness during active domain exploration creates busywork (every iteration requires formal schema management)
- [ ] Proposes starting with loose contracts (JSON with schema validation) and tightening to protobuf after boundaries stabilize
- [ ] Discusses the "start loose, tighten later" principle from the modernization context
- [ ] Acknowledges protobuf's strengths (performance, type safety, codegen) but argues the timing is wrong

### Red Flags
- Accepting strict contracts without considering the domain instability
- Rejecting protobuf entirely without acknowledging its valid benefits
- Not considering that 3 teams with cross-team dependencies is exactly where contracts matter most

### Reference Answer
Strict protobuf contracts are powerful but the timing is premature. With an evolving domain, service boundaries will shift — strict schemas mean every boundary change requires formal schema updates, version bumps, and cross-team coordination during a phase where rapid iteration is needed. My recommendation: start with loose JSON contracts with schema validation (JSON Schema or OpenAPI) for the first 2-3 months while boundaries stabilize. Add consumer-driven contracts (Pact) early for cross-team boundaries to catch breaks in CI. Once the domain model stabilizes (around month 3-4), migrate high-traffic, stable interfaces to protobuf for performance and type safety. The principle is "start loose, tighten later" — premature strictness during discovery creates friction that slows learning. The exception: if any interfaces cross organizational boundaries (external partners), make those strict from day one.

---

## Q5: Your team adopted consumer-driven contracts (Pact) six months ago. It worked initially, but now several consumer teams have stopped maintaining their pacts. The contract broker shows stale pacts from 3 months ago. The producer team just merged a breaking change that passed verification (against stale pacts) but broke 2 consumers in production. What went wrong and how do you fix the process?

### Key Points (self-grade checklist)
- [ ] Identifies the organizational discipline problem: consumer-driven contracts require active maintenance by all consumers
- [ ] Explains why stale pacts create false confidence: verification passes against outdated expectations, not current reality
- [ ] Proposes enforcement mechanisms: pact freshness checks in CI, pact age alerting, blocking deploys if pact is older than N days
- [ ] Discusses the governance challenge: consumer-driven contracts are an organizational commitment, not just a technical tool
- [ ] Suggests automating pact generation from consumer integration tests to reduce maintenance burden

### Red Flags
- Blaming the tool (Pact) rather than the process around it
- Not addressing the organizational/governance aspect (just adding more technical checks)
- Proposing to abandon consumer-driven contracts entirely instead of fixing the discipline problem

### Reference Answer
Consumer-driven contracts fail when they become a chore that teams stop doing. The technical fix: add a pact freshness gate — the broker should flag pacts older than 2 weeks, and producer CI should warn (or fail) when verifying against stale pacts. But the real fix is organizational: (1) automate pact generation from consumer integration tests — if teams write integration tests (they should), generate pacts as a side effect rather than requiring separate maintenance. (2) Make pact freshness a team health metric visible in engineering dashboards. (3) Include "pact maintenance" in cross-team dependency SLOs. The deeper lesson: consumer-driven contracts are an organizational commitment masquerading as a technical tool. If your org cannot sustain the discipline, fall back to strict schemas with versioning (producer-driven) — less powerful but less reliant on cross-team discipline.

---

## Q6: You're designing the API contract for a new Payment Service that will be consumed by 5 internal services and 2 external partner integrations. The internal services deploy daily; external partners deploy quarterly. How does this influence your contract strategy?

### Key Points (self-grade checklist)
- [ ] Recognizes that different consumers have different evolution speeds — one contract strategy cannot serve both
- [ ] Proposes strict contracts with URL-based versioning for external partners (discoverability, long support windows)
- [ ] Proposes loose contracts with header-based or consumer-driven contracts for internal services (agility)
- [ ] Discusses the version support window: external APIs need long-lived versions (12+ months); internal can sunset quickly
- [ ] Mentions API gateway or facade pattern to present different contract styles to different consumer classes

### Red Flags
- Applying the same contract strategy to both internal and external consumers
- Not considering the version lifecycle difference (quarterly vs daily deployment cadence)
- Ignoring that external partners cannot update quickly even if notified of changes

### Reference Answer
This requires a dual-contract strategy. External partners deploy quarterly — they need strict, URL-versioned contracts (`/api/v1/payments`) with a minimum 12-month support window per version, comprehensive documentation, and deprecation notices well in advance. Internal services deploy daily — they need loose contracts with consumer-driven verification (Pact), where breaking changes are detected in CI and migrations happen within days. I would implement this via an API gateway: external consumers hit versioned, stable endpoint facades; internal consumers hit a more agile contract layer. The Payment Service internally evolves freely, and a translation layer maps between external v1/v2 contracts and the internal representation. The key insight: your contract strategy should reflect your consumers' ability to adapt to change, not just your ability to make changes.

---

## Q7: During a modernization effort, the team extracting the Customer Service asks: "Should we define the API contract or write the service code first?" What's your guidance and why does the order matter?

### Key Points (self-grade checklist)
- [ ] Strongly advocates contract-first (define the contract before writing implementation)
- [ ] Explains why: the contract IS the service boundary — if you can't define it clearly, the boundary is wrong
- [ ] Discusses that code-first leads to implementation details leaking into the API (internal models becoming the contract)
- [ ] Mentions that contract-first enables parallel work: consumers can develop against the contract while the service is built
- [ ] Notes that contract-first serves as a litmus test for boundary quality

### Red Flags
- Saying "it doesn't matter" or "either order is fine"
- Advocating code-first because "you can always change the contract later" (changing contracts after consumers depend on them is expensive)
- Not connecting the contract definition to boundary validation

### Reference Answer
Always define the contract first. Three reasons: (1) The contract IS the boundary definition — if you struggle to articulate what data crosses the boundary and in what shape, your boundary is wrong. Better to discover this during contract design than after building the service. (2) Code-first leaks implementation details into the API. If you write the service first, the path of least resistance is to serialize your internal model as the response — creating stamp coupling from day one. (3) Contract-first enables parallel development — consumers can build and test against the contract (using mocks or contract stubs) while the service implementation proceeds. In modernization specifically, this is how you validate that the extracted service can satisfy all existing consumers: define the contract, verify the monolith's callers can work with it, then build the service behind it.

---

## Q8: A service team adopts additive-only schema evolution (new fields are always optional). Six months later, their API response has 85 fields — only 12 of which any consumer uses. The team is afraid to remove any field because they don't know who uses what. How do you untangle this?

### Key Points (self-grade checklist)
- [ ] Identifies this as the consequence of additive-only evolution without usage tracking
- [ ] Proposes introducing consumer-driven contracts to discover which fields are actually used
- [ ] Discusses API analytics/logging to track field access patterns as an alternative to full Pact adoption
- [ ] Recommends a deprecation process: mark fields as deprecated, monitor usage, remove after confirmation
- [ ] Notes that this scenario is the strongest argument for adopting consumer-driven contracts proactively

### Red Flags
- Suggesting removal of fields without any evidence of non-usage (hoping nothing breaks)
- Accepting the 85-field response as "just how it is" without proposing a path to simplification
- Not recognizing that this is a governance failure, not a technical one

### Reference Answer
This is the inevitable outcome of additive-only evolution without consumer feedback. The fix requires discovering actual usage. Approach 1: introduce consumer-driven contracts — each consumer publishes which fields they read. Any field not claimed by any consumer is safe to remove. Approach 2 (less rigorous): add field-level access logging at the API gateway — track which response fields are actually parsed by consumers (this requires consumer cooperation or proxy-level inspection). Approach 3 (pragmatic): mark unused-looking fields as deprecated in the schema documentation, announce a 60-day sunset window, and monitor for complaints. The long-term fix: adopt consumer-driven contracts so you always know field usage. This situation is the strongest argument for Pact — it gives producers the information needed to safely evolve. The principle: additive-only keeps you safe from breaking changes but creates bloat without removal governance.

---

## Q9: Your company's event bus uses Avro schemas with a schema registry. A developer asks: "Is this a strict or loose contract?" How do you explain the nuance, and what does the schema registry buy you for event-driven contracts?

### Key Points (self-grade checklist)
- [ ] Explains that Avro + schema registry is a hybrid: it provides structural validation (strict enough to prevent bad data) with evolution support (loose enough to add fields without breaking consumers)
- [ ] Discusses schema compatibility modes: backward, forward, full — these determine what changes are safe
- [ ] Explains the registry's role: centralized schema storage, compatibility enforcement on publish, consumer auto-discovery of new schemas
- [ ] Distinguishes from REST contracts: events are consumed by unknown/future subscribers, making consumer-driven contracts impractical — schema registry fills the gap
- [ ] Notes that this is the recommended approach for async/event-driven contracts

### Red Flags
- Categorizing Avro as purely "strict" or purely "loose" without explaining the spectrum
- Not understanding what the schema registry actually enforces (it is not just a documentation tool)
- Confusing schema format (Avro/protobuf) with contract philosophy (strict/loose)

### Reference Answer
Avro with a schema registry sits between strict and loose — it provides structural enforcement with built-in evolution support. The schema is strict in that events must conform to a registered schema (preventing garbage data), but it supports evolution through compatibility modes. Backward-compatible mode (the default): new schemas can add optional fields; consumers using old schemas can still read new events by ignoring unknown fields. The registry enforces this: if you try to register a schema that removes a field (breaking change), it rejects the registration. For event-driven systems, this is the sweet spot: you cannot use consumer-driven contracts because you do not know all subscribers (events are broadcast), so the registry becomes the safety net. It provides the "tolerant reader" guarantee at the infrastructure level rather than relying on each consumer to implement it correctly. This is why schema registry + Avro is the recommended default for async contracts.

---

## Q10: You're in an architecture review where a team shows their service diagram. Every service communicates via a shared "canonical data model" — one giant schema that all services use for all messages. The team says it "reduces integration complexity." What concerns do you raise?

### Key Points (self-grade checklist)
- [ ] Identifies the canonical data model as creating massive stamp coupling at the system level
- [ ] Explains that any change to the canonical model potentially affects all services (the monolithic schema problem)
- [ ] Discusses how this defeats the purpose of service decomposition — services are independently deployable but not independently evolvable
- [ ] Proposes bounded context-specific schemas with mapping at integration points instead
- [ ] Recognizes this as a common enterprise integration anti-pattern (from ESB-era SOA)

### Red Flags
- Accepting the canonical model as a valid simplification without questioning the coupling implications
- Not recognizing this as the distributed monolith problem (independent deployment, coupled evolution)
- Being unable to articulate what bounded context-specific schemas look like in practice

### Reference Answer
A shared canonical data model is the number one path to a distributed monolith. It creates system-wide stamp coupling: every service deserializes the same giant schema, so any change to any field is a potential break for all services. This defeats the core benefit of microservices — independent evolvability. The team's "reduced integration complexity" is real but temporary: it simplifies the initial build but creates an ever-growing coordination cost for every future change. The alternative: each service boundary has its own contract (anti-corruption layer / bounded context schemas). Integration points translate between schemas explicitly. Yes, this means writing mapping code — but that mapping code is the decoupling that enables independent evolution. The canonical data model is a pattern from the ESB era that was abandoned precisely because it created the same coupling problems as a monolith, just distributed across a network.

---
