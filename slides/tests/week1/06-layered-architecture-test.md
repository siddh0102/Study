# Test — Layered (n-Tier) Architecture

> Source: *Fundamentals of Software Architecture*, Ch. 10
> Questions: 9 scenario-based

---

## Q1: You're reviewing a layered architecture where the presentation layer directly queries the database for read-only data "because it's faster." The team says the business layer adds no value for these queries. What's your guidance?

### Key Points (self-grade checklist)
- [ ] This violates the closed-layer principle — the whole point of layered architecture is isolation through indirection
- [ ] Recognize this is the "architecture sinkhole" tension — some requests genuinely pass through without logic
- [ ] Apply the 80/20 rule: if 80%+ of requests are sinkholes, the architecture may be wrong; if it's 20%, live with the indirection cost
- [ ] Alternatives: mark a layer as "open" (explicit escape hatch), or consider whether a different style (CQRS, modular monolith) fits better
- [ ] The cost of bypassing is that DB schema changes now ripple to the presentation layer — breaking isolation

### Red Flags
- Flatly forbidding the bypass without acknowledging the sinkhole problem
- Allowing unrestricted bypassing without recognizing it destroys the architecture's value proposition
- Not mentioning the 80/20 heuristic

### Reference Answer
The team has identified a real problem (sinkhole requests) but chosen a dangerous solution (bypassing layers). If the presentation layer talks directly to the database, then schema changes break the UI — you've lost the isolation that justifies having layers at all. My guidance: if this is a minority of requests (<20%), accept the passthrough cost in the business layer as the price of isolation. If it's the majority (>80%), the architecture is wrong — consider CQRS (separate read model), or a modular monolith where read paths are naturally shorter. If you must bypass, make it an explicit "open layer" decision, documented as an architectural decision, not ad-hoc developer shortcuts.

---

## Q2: Your company has a 15-year-old layered monolith. It works, but deployments take 4 hours and happen monthly because of risk. Leadership wants weekly deployments. What's your migration strategy?

### Key Points (self-grade checklist)
- [ ] Recognize that 1-star deployability is inherent to layered monoliths — you can't fix it within the style
- [ ] First step: improve within the monolith (automated testing, CI/CD pipeline, blue-green deploys) to reduce deployment risk
- [ ] Second step: modular monolith — re-partition by domain within the same deployment to enable feature toggles and reduced blast radius
- [ ] Third step: extract high-churn domains as coarse-grained services (service-based architecture)
- [ ] The goal is not "microservices" — it's "weekly deployments with acceptable risk"

### Red Flags
- Proposing a full rewrite as the first step
- Jumping directly to microservices without intermediate steps
- Not addressing the testing and CI/CD foundation first

### Reference Answer
The 4-hour monthly deployment isn't just an architecture problem — it's a testing and process problem. Phase 1 (weeks): Automate testing and create a CI/CD pipeline with blue-green deployment. This alone might halve deployment time and risk. Phase 2 (months): Re-partition the monolith by domain (modular monolith). Now you can use feature flags to release individual domain changes independently, reducing blast radius. Phase 3 (quarters): Extract the highest-churn domains (the ones that drive the monthly deployment cadence) as separate services. Each now deploys independently on its own schedule. You're not migrating to microservices — you're buying deployability incrementally, stopping as soon as weekly deployments are achievable.

---

## Q3: A junior developer asks "Why can't I just call the database from my controller? Adding a service layer and a repository layer is just boilerplate." How do you explain the value of closed layers without sounding dogmatic?

### Key Points (self-grade checklist)
- [ ] Explain isolation: if DB schema changes, only the persistence layer changes — controllers remain untouched
- [ ] Explain testability: each layer can be tested with mocks of the layer below
- [ ] Acknowledge the cost: yes, it's more code; the question is whether the protection is worth it for this system
- [ ] For simple CRUD with no business logic, the layers may genuinely be over-engineering (sinkhole anti-pattern)
- [ ] The architecture serves the system's needs, not the other way around — if layers add no value, question the style choice

### Red Flags
- Dogmatically insisting on layers "because that's the architecture" without articulating the benefit
- Not acknowledging that for simple systems, layers can be pure overhead
- Failing to connect the abstraction cost to concrete scenarios (schema migration, testing, etc.)

### Reference Answer
The value of layers is insurance against change. Today, calling the DB from the controller seems simpler. But when the DBA renames a column, adds a table, or you switch from SQL Server to Postgres, every controller that touches the DB directly must change. With a persistence layer, that change is isolated — controllers never know. Same for testing: you can test business logic without a real database by mocking the persistence layer. The honest caveat: if this is a simple CRUD app with no real business logic, layers are overhead (that's the sinkhole anti-pattern). In that case, maybe a layered architecture is the wrong style. The layers aren't sacred — they're a tool with a cost and a benefit.

---

## Q4: You've been asked to add a "shared services" layer (logging, caching, authentication utilities) to an existing 3-tier architecture. Should this layer be open or closed, and what are the implications?

### Key Points (self-grade checklist)
- [ ] Shared services should be an open layer — allowing any layer to access it without traversing intermediate layers
- [ ] If closed, the business layer would have to proxy logging/caching calls from the presentation layer — absurd indirection
- [ ] The implication of "open": any layer can depend on shared services, which increases coupling to that layer
- [ ] Mitigation: shared services should be highly stable and abstract (interfaces) since many things depend on it
- [ ] Document the open-layer decision explicitly — undocumented open layers lead to arbitrary bypassing

### Red Flags
- Making it closed without recognizing the impracticality
- Making it open without acknowledging the coupling implications
- Not documenting the decision or setting boundaries on what qualifies for "shared services"

### Reference Answer
Open. If the shared services layer were closed, the business layer would have to provide pass-through methods for every logging call, every cache read, every auth check from the presentation layer — adding code with zero value. Making it open allows any layer to access logging, caching, and auth directly. The trade-off: shared services becomes a high-Ca (afferent coupling) component — everyone depends on it, so it must be extremely stable. I'd mandate: (1) only pure infrastructure utilities belong here (no domain logic creeps in), (2) access via interfaces only (so implementations can change without ripple), (3) this is explicitly documented as the one open layer — not a precedent for bypassing other layers.

---

## Q5: Your team is building a new internal tool for 20 users. Another architect argues for microservices "to future-proof it." Using the layered architecture's strengths, make the case for starting with a layered monolith.

### Key Points (self-grade checklist)
- [ ] Star ratings: 5-star cost and simplicity — exactly what an internal tool for 20 users needs
- [ ] The system's likely characteristics: low scalability needs, fast delivery (tight budget/timeline), small team
- [ ] Future-proofing is speculation — YAGNI (You Aren't Gonna Need It) for internal tools
- [ ] If the tool grows, modular monolith is the intermediate step — not microservices
- [ ] The operational cost of microservices (CI/CD per service, monitoring, distributed tracing) is disproportionate for 20 users

### Red Flags
- Agreeing that "future-proofing" justifies microservices for an internal tool
- Not quantifying the operational overhead of distributed systems for a small user base
- Being unable to articulate when layered IS the right choice

### Reference Answer
For 20 internal users: layered monolith is the right architecture. It scores 5-star on cost and simplicity — the two things that matter most for an internal tool with a tight budget. Scalability needs are negligible (20 users). Deployment frequency is moderate (internal tools can tolerate weekly releases). The microservices "future-proofing" argument fails because: the operational tax (per-service pipelines, monitoring, distributed tracing, container orchestration) costs more than the tool itself provides in value. If by some miracle this tool grows to serve 2000 users, the migration path is: layered → modular monolith → service-based. But that's a problem for the version of us that actually faces it.

---

## Q6: You discover that in your layered architecture, 85% of API endpoints are simple CRUD operations that pass through the business layer without any transformation. What does this tell you, and what do you do?

### Key Points (self-grade checklist)
- [ ] This is the architecture sinkhole anti-pattern at scale (>80% threshold)
- [ ] It signals the architecture is over-engineered for the domain's actual complexity
- [ ] Options: (1) remove the unnecessary layer for CRUD paths, (2) switch to a different style entirely (API-first, modular monolith), (3) accept it if the 15% with business logic justifies the layer
- [ ] The 80% threshold from the study material says: if most requests are sinkholes, reconsider the architecture
- [ ] Don't conflate "the business layer adds no value for CRUD" with "we don't need a business layer for complex operations"

### Red Flags
- Ignoring the 85% and keeping the architecture unchanged
- Removing all layers because most requests don't need them (losing protection for the 15% that do)
- Not knowing the 80/20 heuristic for sinkhole evaluation

### Reference Answer
85% sinkhole rate exceeds the 80% threshold — the architecture is mismatched to the domain. This tells me either: the domain is simpler than the architecture assumes (it's primarily CRUD), or the business logic hasn't been implemented at the right layer. I'd investigate the 15% that uses real business logic — are they concentrated in specific domains? If so, consider a hybrid: simple CRUD endpoints go through a thin API layer (no unnecessary business layer), while the complex 15% gets full layered treatment. Or, refactor to a modular monolith where simple domains are thin and complex domains have internal layers. The key insight: not every endpoint in the system needs the same architectural depth.

---

## Q7: Two teams share a layered monolith. Team A (Checkout) needs to deploy daily; Team B (Reporting) deploys monthly. The coupling of the shared deployment is causing friction. How do you resolve this within or beyond the layered style?

### Key Points (self-grade checklist)
- [ ] This is the "different release cadences" anti-pattern that layered architecture can't solve (all layers deploy together)
- [ ] This directly maps to the "When Not to Use" criteria for layered architecture
- [ ] Options: (1) modular monolith with feature flags (can release checkout daily without touching reporting), (2) extract checkout as a separate service
- [ ] The architecture quantum concept applies: if they have different deployment cadences, they want to be different quanta
- [ ] Conway's Law: two teams contending on one deployment = organizational friction

### Red Flags
- Suggesting "better coordination" without recognizing the structural problem
- Keeping the single deployment and expecting process to solve an architectural limitation
- Proposing full microservices when extracting one service would suffice

### Reference Answer
This is the exact scenario where layered architecture fails: different release cadences within one deployment. Layered scores 1-star on deployability precisely because everything ships together. The minimum viable solution: extract Checkout as a separate service with its own deployment pipeline, leaving Reporting in the monolith. This creates two quanta: Checkout deploys daily, Reporting deploys monthly, neither blocks the other. You don't need microservices — you need two deployable units aligned to team cadence. If extraction is too expensive short-term, intermediate fix: feature flags + branch-by-abstraction so Checkout changes can be toggled independently without requiring Reporting to co-deploy.

---

## Q8: You're evaluating a modular monolith as an alternative to a traditional layered architecture. A skeptical tech lead asks "If it's still deployed as one unit, what do we actually gain?" Make the case.

### Key Points (self-grade checklist)
- [ ] Domain-partitioned means adding a feature touches one module, not three layers — faster development
- [ ] Clean module boundaries mean future extraction to services is straightforward (boundaries already exist)
- [ ] Teams can own modules independently (less merge conflict, clearer ownership) even with shared deployment
- [ ] Each module contains its own layers internally — no cross-module layer coupling
- [ ] You keep all monolith benefits (ACID, simple debugging, single deploy) while gaining modularity

### Red Flags
- Not being able to articulate concrete benefits beyond "better organization"
- Conflating modular monolith with microservices (they're fundamentally different in deployment model)
- Not acknowledging that modular monolith still has the deployment coupling limitation

### Reference Answer
The gain is in two areas: development velocity today and options tomorrow. Today: a new feature (say, loyalty program) is one new module with its own internal layers — no coordination across existing modules. Each module has clear ownership, reducing merge conflicts and cognitive load. Team A can refactor their module without touching Team B's code. Tomorrow: when you need to extract a service, the boundary is already clean — the module becomes a service with minimal refactoring. What you keep from the monolith: ACID transactions, simple debugging, single deployment. What you gain over traditional layers: domain isolation, team independence, and a smooth migration path to services when (and if) you need them.

---

## Q9: A system built on layered architecture is experiencing performance issues. The team blames "too many layers causing latency." Is this diagnosis likely correct? What else should they investigate?

### Key Points (self-grade checklist)
- [ ] Layered architecture scores 2-star on performance — but the layers themselves (in-process function calls) add negligible latency (nanoseconds)
- [ ] The real performance issues in layered architectures are usually: inefficient database queries, N+1 problems, missing indexes, lack of caching
- [ ] Layer traversal is in-memory method calls — the overhead is code complexity, not runtime latency
- [ ] The 2-star rating is about inability to optimize independently, not about inherent layer overhead
- [ ] Investigate: what's the actual bottleneck? Profile the request path — it's almost certainly not the layer transitions

### Red Flags
- Agreeing that removing layers will solve performance problems
- Not distinguishing between in-process layer overhead (nanoseconds) and actual bottlenecks (database, network)
- Proposing architectural change for what's likely a code-level optimization issue

### Reference Answer
The diagnosis is almost certainly wrong. In-process layer traversal (controller calls service calls repository) adds nanoseconds — invisible compared to a database query (milliseconds) or a network call (tens of milliseconds). The 2-star performance rating for layered architecture isn't about layer overhead — it's about inability to optimize individual components independently (can't cache one layer separately, can't scale the business tier without scaling everything). The real culprits are nearly always: unoptimized database queries, missing indexes, N+1 query patterns, lack of caching, or unnecessary data loading. Profile the request path, identify the actual bottleneck, and optimize there. Removing layers won't help; fixing the query that takes 800ms will.

---
