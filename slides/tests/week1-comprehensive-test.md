# Week 1 Comprehensive Test — Architecture Foundations

> Cross-cutting synthesis questions spanning all Week 1 topics
> Sources: Fundamentals of Software Architecture (Richards & Ford), Software Architecture: The Hard Parts (Richards & Ford)
> Questions: 15 scenario-based, requiring synthesis across multiple topics

---

## Q1: You're tasked with decomposing a monolithic insurance claims system into services. Walk me through how you'd identify service boundaries, what coupling metrics you'd track, how you'd handle shared data, and how you'd communicate the risks to leadership.

### Key Points (self-grade checklist)
- [ ] Use component decomposition techniques: identify actors/actions, then group by workflow or domain (not by technical layer)
- [ ] Apply coupling metrics: afferent/efferent coupling, abstractness, instability — track distance from main sequence
- [ ] Identify shared data (e.g., "claim" entity used by intake, adjudication, payment) and apply data ownership patterns (single owner, joint ownership via events, or data domain)
- [ ] Acknowledge that decomposition creates distributed data challenges — need eventual consistency strategy
- [ ] Use Architecture Risk Matrix to quantify risks (likelihood x impact) for leadership communication
- [ ] Document decisions via ADRs so leadership can trace the reasoning, not just the outcome

### Red Flags
- Decomposing by technical layer (UI service, data service) instead of by business capability
- No mention of data ownership — assuming the shared database can just stay shared
- Presenting risks as technical details rather than business impact (cost, timeline, reliability)

### Reference Answer
I'd start with actor/action identification — who interacts with claims and what workflows exist (intake, adjudication, payment, appeals). I'd group actions into candidate components using workflow-based decomposition, then measure coupling between them using afferent/efferent metrics. Shared data like the "claim" entity gets resolved via data ownership analysis: one service owns the canonical claim state and publishes events, others maintain local projections. I'd track instability (Ce/(Ca+Ce)) to ensure services aren't overly dependent on volatile components. For leadership, I'd present an Architecture Risk Matrix showing high-likelihood integration risks and mitigation timelines, backed by ADRs explaining each boundary decision and its trade-offs.

---

## Q2: Your team is debating between event-driven architecture and service-based architecture for a new order management platform. The system must handle 500 orders/second at peak, guarantee no lost orders, and support 12 dev teams. How do you structure this decision?

### Key Points (self-grade checklist)
- [ ] Identify driving architecture characteristics: performance (500/sec), reliability (no lost orders), team autonomy (12 teams)
- [ ] Analyze event-driven trade-offs: excellent scalability and decoupling, but complex error handling, eventual consistency, harder debugging
- [ ] Analyze service-based trade-offs: simpler transactions and debugging, but tighter coupling between services, shared database risks at scale
- [ ] Consider hybrid: event-driven for the hot path (order ingestion), service-based for complex workflows (fulfillment, returns)
- [ ] Use the choosing-style framework: map characteristics to topology star ratings, then validate with trade-off analysis
- [ ] Document the decision as an ADR with status, context, decision, consequences

### Red Flags
- Choosing purely on "modern = better" without mapping to specific characteristics
- Ignoring team topology — 12 teams need independent deployability
- No discussion of error handling strategy for lost messages in event-driven option

### Reference Answer
I'd apply the choosing-style framework: map our top-3 characteristics (performance, reliability, team autonomy) against architecture style ratings. Event-driven scores high on scalability and decoupling (enabling 12 teams), but reliability requires explicit handling — dead-letter queues, idempotent consumers, guaranteed delivery brokers. Service-based is simpler but creates coupling bottlenecks at our scale. My recommendation would be a hybrid: event-driven backbone for order ingestion and inter-service communication (achieving throughput and team independence), with choreography for simple flows and orchestration (saga) for complex multi-step processes like fulfillment. I'd document this via ADR, explicitly noting we accept eventual consistency complexity in exchange for scalability and team autonomy.

---

## Q3: You're reviewing a system where a "Customer" microservice has an instability of 0.95 and abstractness of 0.05. Meanwhile, a "Shared Utils" library has instability of 0.1 and abstractness of 0.9. What does this tell you, and what architectural actions would you take?

### Key Points (self-grade checklist)
- [ ] Customer service: high instability + low abstractness = Zone of Uselessness risk (distance from main sequence is high)
- [ ] This means Customer depends on many things (high Ce) but nothing depends on it — it's volatile AND concrete
- [ ] Shared Utils: low instability + high abstractness = near the ideal for a stable, abstract component
- [ ] However, question whether Shared Utils creates hidden coupling — if 20 services depend on it, changes cascade
- [ ] Action for Customer: reduce efferent coupling by introducing abstractions (contracts/interfaces), or merge with what it depends on
- [ ] Action for Shared Utils: verify it's truly abstract (interfaces, not leaked implementation) and monitor for "god library" anti-pattern

### Red Flags
- Confusing instability direction (thinking high instability means the component is heavily depended upon)
- Not recognizing that Zone of Uselessness means the component is fragile and expendable
- Treating Shared Utils as automatically healthy without checking for coupling amplification

### Reference Answer
The Customer service (I=0.95, A=0.05) sits in the Zone of Uselessness — it's highly volatile (many outgoing dependencies, few incoming) and fully concrete. This means it's fragile: any dependency change breaks it, yet nothing else relies on it, suggesting it may be doing too much or wrapping too many external calls. I'd refactor by introducing abstractions (interfaces/contracts) to reduce direct coupling, or consolidate it with its dependencies if it's too thin. Shared Utils (I=0.1, A=0.9) is near ideal on the main sequence — stable and abstract. But I'd verify it's not a "god library" creating invisible coupling: if all 20 services import it, even abstract changes require coordinated releases. I might split it into focused packages to limit blast radius.

---

## Q4: A product owner asks you to add real-time fraud detection to an existing synchronous payment processing pipeline. The current system uses layered architecture with a single Oracle database. Design the evolution path, addressing architecture style transition, data ownership, and saga coordination.

### Key Points (self-grade checklist)
- [ ] Recognize layered architecture's limitations: single deployment unit, shared DB, no independent scaling of fraud logic
- [ ] Propose event-driven addition: payment events published to a stream, fraud service consumes and scores in parallel
- [ ] Address data ownership: fraud service needs its own data store for ML models and scores; payment service owns transaction state
- [ ] Design saga for the workflow: payment initiated → fraud check (async) → approve/reject → complete payment
- [ ] Handle the transition: strangler-fig approach — intercept at the API layer, route fraud-sensitive payments through new path
- [ ] Address trade-off: real-time fraud adds latency to the payment path; define SLA (e.g., 200ms max fraud check)

### Red Flags
- Proposing to rebuild the entire system rather than surgically adding the fraud capability
- Ignoring the data ownership question — assuming fraud service can query the payment database directly
- No latency budget discussion — fraud detection that takes 5 seconds would kill the payment experience

### Reference Answer
I'd evolve incrementally using a strangler-fig approach. First, introduce an event stream: the existing payment pipeline publishes a "PaymentInitiated" event. A new fraud detection service subscribes, runs its ML scoring against its own feature store, and publishes a "FraudDecision" event within a 200ms SLA. The payment pipeline implements a saga: it waits for the fraud decision before proceeding to settlement, with a timeout fallback (approve if no response in 200ms, flag for async review). Data ownership is clear — payment service owns transaction records, fraud service owns model state and score history. The Oracle DB stays for now but the fraud service uses its own store. This avoids big-bang rewrite while adding the real-time capability.

---

## Q5: You're presenting a C4 model of your proposed microservices architecture to three audiences: executive leadership, a platform engineering team, and new developers joining the project. How do you tailor the C4 levels, and what architectural decisions would you embed at each level?

### Key Points (self-grade checklist)
- [ ] Executives get Level 1 (System Context): show the system boundaries, external actors, and key integrations — focus on business capabilities
- [ ] Platform team gets Level 2 (Container) + Level 3 (Component): deployment units, communication protocols, infrastructure boundaries
- [ ] New developers get Level 3 (Component) + Level 4 (Code): internal component structure, key patterns, how to extend
- [ ] Embed ADR references at each level — executives see "why this boundary," platform sees "why this protocol," developers see "why this pattern"
- [ ] Recognize C4 as a communication tool, not just documentation — tailor detail to audience decision-making needs
- [ ] Include architecture characteristics annotations: which containers are performance-critical, which need high availability

### Red Flags
- Showing the same diagram to all three audiences
- Using C4 Level 4 (code) for executives or C4 Level 1 (context) for developers doing implementation
- No mention of how decisions/trade-offs are communicated alongside the structural diagrams

### Reference Answer
For executives, I'd use Level 1 (System Context) showing our system as a black box with its external dependencies and user types — annotated with business capabilities and key ADR summaries ("we chose event-driven because..."). For the platform team, Level 2 (Container) diagrams showing deployment units, communication patterns (sync vs. async), data stores, and infrastructure requirements — annotated with architecture characteristics (this container is the scalability bottleneck, this one needs 99.99% availability). For new developers, Level 3 (Component) diagrams of the services they'll work on, showing internal structure, design patterns in use, and extension points — with links to relevant ADRs explaining why patterns were chosen. Each audience gets the abstraction level matching their decision-making scope.

---

## Q6: Your microservices system has 15 services. During a production incident, you discover Service A calls Service B, which calls Service C, which calls Service D synchronously — a 4-hop chain with no timeouts. Apply coupling analysis, identify the architectural style violation, and propose a concrete fix using concepts from distributed workflows and contracts.

### Key Points (self-grade checklist)
- [ ] Identify this as dynamic connascence (connascence of timing/execution order) — the worst kind in distributed systems
- [ ] Recognize the "distributed monolith" anti-pattern: synchronous chains negate microservices benefits
- [ ] Calculate compound availability: if each service is 99.9%, the chain is 99.9%^4 = 99.6% (3.5 hours downtime/year)
- [ ] Propose breaking the chain: introduce async communication (events or orchestrated saga) for non-time-critical paths
- [ ] Define contracts at each boundary: consumer-driven contracts ensure each service can evolve independently
- [ ] Add circuit breakers and timeouts at each hop as immediate tactical fix; async decoupling as strategic fix

### Red Flags
- Only suggesting "add timeouts" without addressing the structural coupling problem
- Not calculating the compound availability impact
- Proposing to merge services back together without considering if async decoupling solves it

### Reference Answer
This is a distributed monolith masquerading as microservices. The 4-hop synchronous chain creates connascence of timing — all four services must be available simultaneously, yielding compound availability of ~99.6% at best. Tactically, I'd immediately add timeouts and circuit breakers at each hop to prevent cascade failures. Strategically, I'd analyze which calls truly need synchronous responses. Likely only A→B needs to be synchronous (user-facing). B→C→D can become an asynchronous workflow: B publishes an event, an orchestrator (saga) coordinates C and D, and B gets notified on completion. Each boundary gets a formal contract (consumer-driven) so services evolve independently. This converts temporal coupling into eventual consistency — a deliberate trade-off we'd document in an ADR.

---

## Q7: You've been asked to choose between orchestration and choreography for a new order fulfillment workflow that spans inventory, payment, shipping, and notification services. The company has limited distributed-systems experience. Apply the trade-off analysis framework and document your recommendation as an ADR.

### Key Points (self-grade checklist)
- [ ] Choreography pros: loose coupling, each service acts on events independently, no single point of failure
- [ ] Choreography cons: hard to understand the full workflow, difficult error recovery, "emergent behavior" problems
- [ ] Orchestration pros: centralized workflow visibility, easier error handling and compensation, team can reason about the full flow
- [ ] Orchestration cons: orchestrator becomes a coupling point, single point of failure, potential bottleneck
- [ ] Given limited distributed-systems experience, orchestration is likely better — explicit state machine is easier to debug and operate
- [ ] ADR structure: Status (Accepted), Context (workflow complexity, team experience), Decision (orchestration via saga orchestrator), Consequences (accept coupling at orchestrator, gain operational visibility)

### Red Flags
- Choosing choreography for a team with limited distributed experience (operational burden is too high)
- Not acknowledging that this decision can be revisited as team maturity grows
- Failing to mention saga compensating transactions for error handling in either pattern

### Reference Answer
Using the trade-off analysis framework, I'd score both patterns against our priorities: operational simplicity (team is junior in distributed systems), debuggability (4-service workflow is complex), and resilience. Orchestration wins on simplicity and debuggability — the team can see the entire workflow as a state machine, add logging at each step, and implement compensating transactions explicitly. Choreography would require the team to mentally reconstruct the workflow from scattered event handlers. My ADR: "Context: 4-service fulfillment workflow, team new to distributed systems. Decision: Use saga orchestrator pattern. Consequences: Accept orchestrator as coupling point (mitigated by keeping it stateless and replayable); gain centralized monitoring, explicit error recovery, and a single place to understand the business process. Revisit when team builds event-driven maturity."

---

## Q8: A data team wants to build a company-wide analytics platform but your microservices each own their data. They propose all services write to a shared data lake. Using data ownership principles, analytical data patterns, and coupling analysis, design a solution that satisfies both teams.

### Key Points (self-grade checklist)
- [ ] Reject shared write access to a common store — this creates afferent coupling from all services to the data lake schema
- [ ] Apply the Data Mesh / analytical data approach: each service publishes domain events or change data capture (CDC) streams
- [ ] Data team consumes events and builds analytical projections in their own bounded context
- [ ] Ownership remains with source services — they define the event schema (the contract)
- [ ] Use the "data product" concept: services treat their published data as a product with SLAs, schema versioning, and documentation
- [ ] Address schema evolution: events should use backward-compatible formats (additive changes only, or versioned topics)

### Red Flags
- Allowing services to write directly to a shared database/lake (shared ownership anti-pattern)
- Ignoring schema evolution — assuming event formats never change
- Not acknowledging the trade-off: this adds operational complexity to every service team

### Reference Answer
I'd apply data ownership principles: each service remains the single owner of its domain data and publishes curated domain events to a stream (Kafka/Kinesis). The analytics team subscribes to these streams and builds their own materialized views in the data lake — they own the analytical projections, not the source data. This preserves service autonomy while giving analytics full visibility. The contract is the event schema: services publish versioned events with backward-compatible evolution (new fields are optional, old fields never removed). Each service treats its event stream as a "data product" with documented SLAs (freshness, completeness). The trade-off is increased per-service responsibility — we'd mitigate this with a shared event publishing library and schema registry.

---

## Q9: You inherit a system with 40+ microservices that was decomposed two years ago. You discover: services average 200 lines of code, most "services" are just CRUD wrappers around a single table, and the team complains about "death by a thousand network calls." Diagnose the architectural problem using modularity metrics and component decomposition principles, then propose a fix.

### Key Points (self-grade checklist)
- [ ] Diagnose: entity trap anti-pattern — services decomposed by database table, not by business capability or workflow
- [ ] Modularity violation: these "services" have no meaningful cohesion (functional, sequential, or communicational)
- [ ] High connascence of identity between services (they all share the same entity IDs) and connascence of timing (synchronous calls)
- [ ] Propose reconsolidation: merge related CRUD services into coarser-grained services aligned with business domains
- [ ] Use service-based architecture as an intermediate step — fewer, larger services with clear domain boundaries
- [ ] Apply the "pulling apart vs. putting back together" analysis — sometimes the right answer is re-merging

### Red Flags
- Suggesting even finer decomposition
- Not recognizing the entity trap as the root cause
- Treating "microservices = many small services" as always correct without considering cohesion

### Reference Answer
This is the textbook entity trap: decomposition by data entity (one service per table) rather than by business capability. The result is services with no cohesion — they're just network-accessible CRUD operations, adding latency and operational complexity with zero benefit. Each "service" has high efferent coupling (needs other services for any real business operation) and no standalone value. The fix is reconsolidation: identify actual business capabilities (order management, customer lifecycle, inventory), merge the entity services into domain-aligned, coarser-grained services that encapsulate complete workflows. A service should represent a business operation, not a database table. I'd use service-based architecture (5-12 services instead of 40+) as the target, with each service containing enough logic to handle its domain's workflows independently.

---

## Q10: Your organization wants to adopt microservices but currently has a single monolithic application with a shared Oracle database. The CTO wants a 6-month plan. Using architecture characteristics analysis, risk assessment, and the choosing-style framework, build the strategy and identify where it could fail.

### Key Points (self-grade checklist)
- [ ] Start with "why microservices?" — identify which characteristics are failing (scalability? team autonomy? deployment frequency?)
- [ ] Apply choosing-style framework: verify microservices actually maps to the needed characteristics; maybe service-based is sufficient
- [ ] Risk assessment: shared database is the hardest problem — data decomposition takes longer than code decomposition
- [ ] 6-month plan phases: (1) identify domain boundaries, (2) extract one service as pilot, (3) solve data ownership for that service, (4) establish patterns, (5) parallelize extraction
- [ ] Identify failure modes via risk matrix: data coupling (high likelihood, high impact), team skill gap (high likelihood, medium impact), scope creep
- [ ] Document "what success looks like at 6 months" — probably 2-3 extracted services, not full decomposition

### Red Flags
- Promising full microservices in 6 months from a monolith with shared database
- Not addressing the database decomposition challenge explicitly
- Skipping the "do we actually need microservices?" validation step

### Reference Answer
First, I'd validate the "why" — what characteristics are we failing at? If it's deployment frequency and team autonomy, microservices help. If it's performance, microservices might make it worse. Assuming valid drivers, I'd use the choosing-style framework to confirm microservices (vs. service-based as a simpler intermediate). For the 6-month plan: Month 1-2: domain modeling and boundary identification (DDD-lite). Month 2-3: extract one bounded context as a pilot service, solving data ownership (database-per-service with sync via events). Month 3-5: establish platform patterns (CI/CD, observability, contracts). Month 5-6: extract second service in parallel, validate patterns hold. Risk matrix: highest risk is data decomposition (shared database foreign keys across boundaries) — likelihood: certain, impact: project failure. Mitigation: start with the least-coupled domain. Realistic 6-month outcome: 2-3 extracted services, proven patterns, and a roadmap for the rest — not a fully decomposed system.

---

## Q11: Design the event-driven architecture for a ride-sharing platform that must handle driver location updates (50,000/second), match riders to drivers in real-time, and process payments after trip completion. Address the topology choice (broker vs. mediator), data ownership across the workflow, and how you'd handle the saga when payment fails after the trip is already completed.

### Key Points (self-grade checklist)
- [ ] Use broker topology for location updates — fire-and-forget, high throughput, no orchestration needed
- [ ] Use mediator topology for the ride lifecycle (request → match → trip → payment) — needs coordination and error handling
- [ ] Data ownership: Location service owns GPS streams, Matching service owns supply/demand state, Trip service owns trip records, Payment service owns financial transactions
- [ ] Saga for payment failure: compensating transaction isn't "undo the trip" (it happened!) — it's "flag for manual review" or "retry with fallback payment method"
- [ ] Distinguish between events that can be compensated and those that represent physical reality (trip completion is irreversible)
- [ ] Address back-pressure: location updates at 50K/sec need partitioning strategy (by geographic region or driver ID)

### Red Flags
- Using a single topology for both location streaming and business workflows
- Proposing to "undo the trip" as a compensating transaction (you can't un-drive someone)
- Not addressing the throughput challenge of 50K location updates/second

### Reference Answer
I'd use dual topology: broker (Kafka) for the high-volume location stream — partitioned by geographic cell, consumed by the matching service for real-time supply indexing. For the ride lifecycle, a mediator (saga orchestrator) coordinates: RideRequested → DriverMatched → TripStarted → TripCompleted → PaymentProcessed. Data ownership: Location service (GPS state), Matching (supply/demand index), Trip (ride records), Payment (financial transactions). For payment failure after trip completion: the trip is physical reality — it can't be compensated. The saga's "compensation" is business-level: retry payment with backup method, escalate to manual review, or create a debt record. This is a semantic saga where some steps are irreversible, so compensation means "handle the business consequence" not "reverse the action." Location throughput handled via geographic partitioning and consumer groups per region.

---

## Q12: A VP of Engineering asks you to justify your architecture decisions for an upcoming board presentation. She wants to know: How do you quantify that your microservices architecture is "better" than the monolith it's replacing? Using architecture characteristics, modularity metrics, and risk analysis, build the justification framework.

### Key Points (self-grade checklist)
- [ ] Define measurable architecture characteristics: deployment frequency (before/after), mean time to recovery, independent scalability, team velocity
- [ ] Use modularity metrics as leading indicators: coupling between services (should decrease), cohesion within services (should increase), distance from main sequence
- [ ] Present risk reduction: show how blast radius shrinks (failure in one service doesn't cascade), deployment risk decreases (smaller changes)
- [ ] Acknowledge costs: operational complexity increased, network latency added, debugging harder — show these as managed trade-offs, not ignored
- [ ] Frame as business outcomes: "We can deploy 10x more frequently" → "We deliver features to customers faster"
- [ ] Use Architecture Risk Matrix showing risks that were mitigated vs. new risks introduced

### Red Flags
- Only presenting technical metrics without mapping to business outcomes
- Claiming microservices are "better" in absolute terms rather than "better for our specific goals"
- Ignoring the costs and new risks introduced by the migration

### Reference Answer
I'd build a before/after framework around measurable architecture characteristics. Deployment frequency: monolith deployed monthly (high risk, large batch) → services deploy daily (low risk, small batch). MTTR: monolith failure takes the whole system down (hours to recover) → service failure is isolated (minutes). Scalability: monolith scales as one unit (expensive) → hot services scale independently (cost-efficient). Supporting metrics: coupling decreased (measured by inter-service call graph density), team autonomy increased (measured by % of deployments requiring cross-team coordination). For the board: frame everything as business impact — faster feature delivery, reduced downtime cost, lower cloud spend through targeted scaling. Explicitly acknowledge trade-offs: we invested in observability and platform engineering to manage the new operational complexity. Present the Architecture Risk Matrix showing eliminated risks (cascade failures, deployment collisions) alongside new risks (network partitions, data consistency) and their mitigations.

---

## Q13: You're designing a new system and can't decide between space-based architecture and event-driven architecture. The system is a flash-sale e-commerce platform expecting 100,000 concurrent users for 2-hour windows, then near-zero traffic otherwise. Apply the architecture style decision framework, considering characteristics, cost, team capability, and operational complexity.

### Key Points (self-grade checklist)
- [ ] Space-based excels at: extreme elasticity, in-memory speed, handling spiky loads — ideal for flash-sale burst pattern
- [ ] Event-driven excels at: decoupled processing, scalable consumers, resilient workflows — good for sustained high throughput
- [ ] Key differentiator: space-based handles the "thundering herd" better because data is in-memory and replicated across processing units
- [ ] Cost analysis: space-based requires always-on replication infrastructure or rapid scale-up; event-driven can scale consumers from zero
- [ ] Team capability: space-based requires expertise in data grids, replication, and cache coherence — rare skills
- [ ] Decision: likely space-based for the purchase/inventory hot path (in-memory grid for real-time stock), event-driven for post-purchase workflows (order fulfillment, notification)

### Red Flags
- Choosing purely on theoretical throughput without considering operational reality and team skills
- Ignoring the cost model — space-based with always-on infrastructure for 2 hours of use per day is expensive
- Not considering a hybrid approach

### Reference Answer
For a flash-sale platform with extreme spikes, I'd apply the style decision framework. Space-based architecture handles the burst pattern naturally: processing units with in-memory data grids can handle 100K concurrent users without database bottleneck, and the replicated caching prevents inventory oversell. Event-driven handles high throughput but still has database/broker bottlenecks under thundering-herd scenarios. My recommendation: space-based for the hot path (product browsing, cart, inventory check, purchase) — data replicated in-memory across processing units, no shared database during the 2-hour window. Event-driven for everything after purchase (fulfillment, shipping, notification) — these can process asynchronously. Key trade-offs to document: space-based requires investment in data grid expertise (Hazelcast/Coherence), costs more during idle periods (mitigated by elastic scaling), and adds complexity for data synchronization to the system of record post-sale.

---

## Q14: During a design review, a developer proposes using a shared library for all cross-cutting concerns (logging, auth, retry logic, circuit breaking) across 20 microservices. Using coupling analysis, contracts thinking, and the sidecar/service mesh alternative, evaluate this proposal and its long-term architectural implications.

### Key Points (self-grade checklist)
- [ ] Shared library creates stamp coupling: all 20 services depend on the same artifact version — coordinated upgrades required
- [ ] Violates independent deployability: library update means redeploying all services (even if only logging changed)
- [ ] Creates connascence of identity (shared type names) and connascence of algorithm (shared implementation details)
- [ ] Alternative: sidecar pattern extracts cross-cutting concerns into a separate process alongside each service — independently deployable
- [ ] Contracts perspective: define the interface (what logging/auth must provide), then allow different implementations per service or via sidecar
- [ ] Trade-off: shared library is simpler initially (single dependency) but creates scaling pain; sidecar is more complex initially but enables independent evolution

### Red Flags
- Accepting the shared library without acknowledging the coupling implications
- Proposing a complete service mesh for a 20-service system without justifying the complexity
- Not distinguishing between what belongs in a library (truly stable abstractions) vs. what should be externalized

### Reference Answer
The shared library approach creates dangerous coupling at scale. With 20 services depending on one artifact, any change (even a logging format update) requires coordinated redeployment — this is the "distributed monolith via shared library" anti-pattern. The coupling is both afferent (20 consumers) and static (compile-time dependency), meaning the library must be extremely stable or it becomes a bottleneck. My counterproposal: split concerns into two categories. Truly stable, thin interfaces (like a logging API contract) can remain as a lightweight library with strict semantic versioning. Infrastructure concerns (retry logic, circuit breaking, auth token management) should move to a sidecar — each service gets an independently upgradable sidecar handling these, giving the platform team the ability to roll out improvements without touching application code. This preserves independent deployability while still standardizing cross-cutting behavior.

---

## Q15: You're the lead architect on a greenfield project. In Week 1, the team has identified 8 architecture characteristics as "critical." You know from experience this is too many. How do you facilitate narrowing to the top 3, resolve disagreements between stakeholders, document the decision, and design a system that can evolve when priorities change?

### Key Points (self-grade checklist)
- [ ] Explain the "too many characteristics" problem: supporting all 8 means optimizing for nothing — every characteristic has cost and structural implications
- [ ] Facilitation technique: force-rank by asking "if you could only have 3, which would you sacrifice last?" — makes trade-offs explicit
- [ ] Resolve disagreements by mapping each characteristic to business KPIs: which characteristics directly protect revenue or reputation?
- [ ] Document via ADR: record all 8 considered, the top 3 chosen, and WHY the other 5 were deprioritized (not eliminated — just not driving structural decisions)
- [ ] Design for evolution: use architecture fitness functions to monitor all 8, even if only 3 drive the structure — when priorities shift, you detect it early
- [ ] Apply the "least worst architecture" principle: every style sacrifices something — be explicit about what you're choosing to be mediocre at

### Red Flags
- Claiming you can optimize for all 8 simultaneously
- Using seniority/authority to resolve disagreements rather than business-outcome reasoning
- Not documenting the deprioritized characteristics — they'll resurface as surprised stakeholders later

### Reference Answer
Eight "critical" characteristics means none are truly critical — you can't structurally optimize for all of them. I'd facilitate a priority session: present each characteristic's structural cost (e.g., "high availability requires redundancy, which increases cost and deployment complexity") and force-rank by asking stakeholders, "If the system could only guarantee 3 of these, which must it be?" Disagreements get resolved by mapping to business outcomes: "Scalability protects us during Black Friday (revenue risk), but configurability only helps internal teams (productivity risk) — which has higher business impact?" The chosen top-3 drive architectural style selection and structural decisions. The other 5 become monitored fitness functions — we track them and revisit if business priorities shift. Document everything in an ADR: "We chose performance, availability, and scalability as driving characteristics. We deprioritized testability and configurability — here's why, and here's when we'd revisit."

---
