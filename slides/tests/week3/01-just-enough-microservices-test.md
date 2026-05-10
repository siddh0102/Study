# Test — Just Enough Microservices

> Source: *Monolith to Microservices*, Sam Newman, Ch. 1
> Questions: 10 scenario-based

---

## Q1: Your team has split a monolith into 8 services, but every release still requires coordinated deployment of at least 3 services simultaneously. A VP asks you to diagnose why. What is your analysis and what do you recommend?

### Key Points (self-grade checklist)
- [ ] Identifies this as a distributed monolith — distributed-system costs without independent-deployment benefits
- [ ] Points to likely implementation coupling (shared database, leaked internals) as root cause
- [ ] Explains that independent deployability is the litmus test for true microservices
- [ ] Recommends auditing service boundaries for information hiding violations
- [ ] Suggests checking for shared database schemas, direct DB access across services, or circular API dependencies

### Red Flags
- Suggesting the fix is "better release coordination" rather than addressing architectural coupling
- Treating this as a tooling problem (better CI/CD) rather than a boundary design problem

### Reference Answer
This is a distributed monolith — the worst of both worlds. The coordinated deployments reveal that services are coupled at the implementation level, likely through shared databases or leaked internal contracts. I would audit each inter-service dependency to identify whether coupling is implementation (shared DB), temporal (sync calls), or domain (unavoidable). For each implementation coupling, I would introduce proper APIs with information hiding. The north star is: can you deploy any single service without touching another?

---

## Q2: You are advising a team that wants to extract a "User Service" from a monolith. They plan to expose the full internal user database schema as the service's API. What concerns do you raise and what approach do you recommend instead?

### Key Points (self-grade checklist)
- [ ] Identifies violation of information hiding (Parnas, 1971) — exposing internals creates rigid contracts
- [ ] Explains that every exposed field becomes a promise that must be maintained forever
- [ ] Recommends "outside-in" thinking — ask consumers what they need, then design a purpose-built interface
- [ ] Notes that internal schema will need to evolve (column renames, table splits) and this becomes impossible if exposed
- [ ] Suggests starting with the narrowest possible API surface

### Red Flags
- Accepting the full-schema approach "for speed" without raising long-term maintenance costs
- Not distinguishing between internal model and external contract

### Reference Answer
Exposing the full schema violates information hiding — you are making your internal implementation the public contract. Once consumers depend on those column names and data shapes, you can never refactor internally without breaking them. Instead, use outside-in design: interview each consumer about what data they actually need, then build a purpose-designed API exposing only that. The internal schema stays free to evolve independently. Every field you expose is a promise you must maintain, so be deliberate.

---

## Q3: A colleague argues that your organization should adopt microservices because "Netflix and Amazon use them." You have 4 development teams with about 20 developers total. How do you frame your response?

### Key Points (self-grade checklist)
- [ ] States that microservices are optimized for organizational autonomy and speed of change, not technical elegance
- [ ] Identifies that at 20 developers, delivery contention may not yet be a problem
- [ ] Suggests evaluating whether a modular monolith would address their actual pain points
- [ ] Mentions that monoliths are valid architectural choices (Shopify example)
- [ ] Asks "what problem are we solving?" before choosing an architecture

### Red Flags
- Agreeing that copying Netflix is a good reason
- Dismissing microservices entirely without evaluating the team's actual pain points
- Not asking about the specific problems the organization faces

### Reference Answer
Microservices solve specific problems: delivery contention across many teams, independent scaling needs, and technology diversity requirements. With 20 developers and 4 teams, you may not yet have these problems. I would ask: what is our actual pain? If it is confused ownership, a modular monolith with team-owned modules gives clear boundaries without distributed-system overhead. Microservices have real costs — network latency, data consistency challenges, operational complexity. Those costs only pay off when you have problems that microservices specifically solve.

---

## Q4: You discover that two microservices (Billing and Shipping) both read directly from the same `orders` table in a shared PostgreSQL database. What type of coupling is this, why is it dangerous, and how would you address it?

### Key Points (self-grade checklist)
- [ ] Identifies this as implementation coupling — the most pernicious type
- [ ] Explains there is no explicit contract; coupling is invisible in scattered SQL queries
- [ ] Notes that any schema change to `orders` requires coordinating both teams
- [ ] Explains this destroys independent deployability
- [ ] Recommends introducing an Order Service that owns the table and exposes data via API

### Red Flags
- Suggesting a database view as a permanent solution rather than a stepping stone
- Not recognizing the invisible contract problem
- Treating this as acceptable because "it works today"

### Reference Answer
This is implementation coupling — both services are coupled to how Order data is stored internally rather than through a defined interface. It is the most dangerous coupling type because it is invisible: there is no explicit contract, just SQL queries scattered across codebases. Any schema change (column rename, table normalization) breaks consumers silently. The fix is introducing an Order Service that owns the `orders` table exclusively and exposes data through a well-defined API. Billing and Shipping call that API. Now the schema can evolve freely behind the interface.

---

## Q5: You are assessing a legacy system for potential migration. It is a Java monolith where the code is organized into Controller, Service, and Repository packages (horizontal layers). How do you identify candidate service boundaries despite this technical layering?

### Key Points (self-grade checklist)
- [ ] Recommends using DDD bounded contexts as the guide — look for business capabilities, not technical layers
- [ ] Suggests starting with domain modeling (Event Storming) to find the business boundaries
- [ ] Notes that bounded contexts are natural seams even when code is organized differently
- [ ] Recommends identifying which classes/packages change together for the same business reasons (cohesion analysis)
- [ ] Suggests starting with coarse boundaries (full bounded contexts) before splitting into per-aggregate services

### Red Flags
- Proposing to split along existing technical layers (controller service, repository service)
- Jumping straight to code splitting without domain analysis
- Suggesting extracting one layer at a time (e.g., "extract the API layer first")

### Reference Answer
Technical layering obscures domain boundaries, but the business capabilities are still there. I would run Event Storming with domain experts to identify bounded contexts regardless of code structure. Then I would trace those contexts through the layered code: which Controllers, Services, and Repositories serve each business capability? This mapping reveals the vertical slices hidden in horizontal layers. Start with services encompassing entire bounded contexts. The modeled-around-business-domain property is key — split by capability (Order Management, Inventory), not by layer.

---

## Q6: During a migration, one team is experiencing cascading delays because their service depends on another team's service via synchronous REST calls. The downstream service has frequent brief outages (30-60 seconds). What coupling type is this and what are your options?

### Key Points (self-grade checklist)
- [ ] Identifies this as temporal coupling — both services must be available simultaneously
- [ ] Proposes mitigation options: caching responses, switching to async messaging, using a message broker
- [ ] Discusses circuit breaker pattern to fail fast during downstream outages
- [ ] Mentions that this is common in synchronous REST architectures
- [ ] Notes the trade-off between sync simplicity and async resilience

### Red Flags
- Suggesting "just make the downstream service more reliable" as the only solution
- Not recognizing this as a coupling problem (treating it purely as an availability problem)

### Reference Answer
This is temporal coupling — the upstream service requires the downstream to be available at the exact moment of the call. For brief outages, immediate options include: caching recent responses to serve stale data during downtime, implementing a circuit breaker to fail fast instead of accumulating blocked threads, and adding retries with exponential backoff for transient failures. Longer-term, consider shifting to asynchronous messaging via a broker, which decouples availability entirely. The trade-off: async adds eventual consistency complexity but eliminates temporal coupling.

---

## Q7: A team lead proposes that since their domain coupling between Order Service and Payment Service is "unavoidable," they should just share a database to simplify things. How do you respond?

### Key Points (self-grade checklist)
- [ ] Acknowledges that domain coupling IS unavoidable — services must share some concepts to collaborate
- [ ] Distinguishes between domain coupling (acceptable, minimized) and implementation coupling (shared DB — unacceptable)
- [ ] Explains that sharing a database converts manageable domain coupling into destructive implementation coupling
- [ ] Recommends minimizing the surface of domain coupling (share only what is needed — e.g., a Pick Instruction vs. full Order)
- [ ] Notes that shared DB destroys independent deployability and creates invisible contracts

### Red Flags
- Agreeing that a shared database is acceptable because coupling already exists
- Not distinguishing between different types of coupling
- Failing to explain why a shared DB is specifically worse than API-mediated domain coupling

### Reference Answer
Domain coupling is indeed unavoidable — Order and Payment must share some concepts. But there is a critical difference between domain coupling (services share concepts through defined APIs) and implementation coupling (both services read the same table). A shared database converts explicit, manageable API contracts into invisible schema dependencies. The mitigation for domain coupling is minimizing surface area: Payment only needs order amount and customer ID, not the full Order model. Keep them communicating through narrow APIs. This preserves independent deployability while acknowledging the necessary business relationship.

---

## Q8: Your CTO asks whether you should recommend a modular monolith or microservices for a greenfield project with unclear domain boundaries. The team has 8 developers. What do you recommend and why?

### Key Points (self-grade checklist)
- [ ] Recommends modular monolith for unclear domains — wrong boundaries in microservices are very expensive to fix
- [ ] Explains that a modular monolith provides organizational clarity without distributed-system complexity
- [ ] Notes that bounded contexts can be explored and refined within a monolith before committing to physical separation
- [ ] Mentions Newman's advice: microservices are a bad idea when the domain is unclear
- [ ] Suggests using the monolith time to discover domain boundaries via techniques like Event Storming

### Red Flags
- Recommending microservices for a greenfield with unclear domains
- Not mentioning the cost of wrong boundaries in a distributed system
- Treating "modular monolith" as settling for less rather than a deliberate strategic choice

### Reference Answer
For unclear domains with a small team, I strongly recommend a modular monolith. Drawing microservice boundaries incorrectly is extremely expensive — you end up merging services back or living with a distributed monolith. A modular monolith lets you organize code into well-defined modules with explicit interfaces, giving you most of the organizational clarity of microservices without network overhead. As you learn the domain (through techniques like Event Storming), refine the module boundaries. Once boundaries are proven stable, you can extract modules into services if scaling or autonomy demands it. At 8 developers, delivery contention is unlikely to justify microservice overhead.

---

## Q9: You are explaining to a new architect why a "distributed monolith" is considered the worst architectural outcome. They ask: "If it has services communicating over the network, isn't that already better than a monolith?" How do you explain the problem?

### Key Points (self-grade checklist)
- [ ] Explains distributed monolith = distributed-system complexity with zero independent-deployment benefit
- [ ] Lists what you pay: network latency, partial failure modes, operational complexity of multiple deployments
- [ ] Lists what you get: nothing — still must deploy everything together, still have coupled teams
- [ ] Explains how it happens: creating service boundaries without enforcing information hiding
- [ ] Contrasts with both a well-designed monolith (simple, works) and true microservices (complex, but delivers autonomy)

### Red Flags
- Agreeing that network boundaries automatically improve architecture
- Not quantifying what is lost vs. gained
- Failing to explain the mechanism that creates distributed monoliths

### Reference Answer
A distributed monolith gives you all the costs of distributed systems — network latency, partial failures, complex debugging, operational overhead of deploying multiple processes — while delivering none of the benefits. You still cannot deploy independently because services share databases or have circular dependencies. A well-designed monolith is simpler and cheaper to operate. True microservices are complex but deliver independent deployability, team autonomy, and scaling flexibility. The distributed monolith sits in the valley between them: maximum complexity, minimum benefit. It happens when teams create service boundaries without enforcing information hiding.

---

## Q10: You are modernizing a third-party black-box ERP system that your company cannot modify internally. An engineer asks why you cannot use Branch by Abstraction. What pattern do you recommend instead and why?

### Key Points (self-grade checklist)
- [ ] Explains that Branch by Abstraction requires modifying the source code (inserting interfaces, refactoring callers)
- [ ] Identifies the system as a "black-box monolith" — one of Newman's three monolith types
- [ ] Recommends Strangler Fig since it requires no changes to the monolith
- [ ] Mentions Change Data Capture as another option for reacting to data changes
- [ ] Notes that Decorating Collaborator could add new behavior without touching the ERP

### Red Flags
- Suggesting modifying the third-party system
- Not understanding the "can you change the code?" decision point in pattern selection
- Recommending a big-bang replacement

### Reference Answer
Branch by Abstraction requires inserting interfaces and refactoring callers inside the application — impossible with a black-box system you cannot modify. For a third-party ERP, Strangler Fig is the primary pattern: place a proxy in front of the ERP, build replacement services behind it, and redirect traffic incrementally. The ERP does not know it is being replaced. Change Data Capture is another option — read the ERP's database transaction log to react to data changes without touching application code. Decorating Collaborator can add new capabilities by intercepting ERP responses. All three work without internal modifications.

---
